/**
 * What the capture route makes of what comes back from the Claude API.
 *
 * Kept apart from the route, and free of the SDK, for one reason: these decisions are the part of
 * the endpoint that can be tested without paying for a call. A reply is read here as plain data —
 * a stop reason and some content blocks — and a rejected request as the handful of fields the API
 * sent with it, so `npm run test:capture` exercises them with objects it builds itself. The clock
 * the route puts around the call (`withDeadline`) lives here for the same reason.
 */

/** The part of a Messages API reply this module reads. */
export type CaptureReply = {
  stop_reason: string | null;
  content: ReadonlyArray<{ type: string; text?: string }>;
};

export type PlanReading = { plan: unknown } | { error: string; status: number };

/**
 * Turn a reply into the plan it carries, or into the sentence explaining why it carries none.
 * "Plan" here is the parsed object as the schema shapes it: whether it proposes or asks first is
 * read afterwards, by `readCaptureOutcome`.
 *
 * The response format is pinned by a JSON schema, but that promise holds only when the model got to
 * finish: `stop_reason` is read before the text is, and only `end_turn` leads to a parse. Anything
 * else — a cut-off answer, a refusal, an answer that never fitted the schema, a stop reason added
 * after this was written — is treated as "no plan", because the text of such a reply can be valid
 * JSON that is merely half of what was meant.
 *
 * @returns The parsed plan, or a status and an Italian sentence the screen can show as it is.
 */
export const readPlanReply = (reply: CaptureReply): PlanReading => {
  if (reply.stop_reason === "max_tokens") {
    return {
      status: 502,
      error: "Le note producevano più di quanto ci stia in una risposta. Provane un pezzo per volta.",
    };
  }
  if (reply.stop_reason === "refusal") {
    return { status: 502, error: "Claude si è rifiutato di leggere queste note." };
  }
  // From Claude Opus 5.6 on, output that never matched the schema comes back as a successful
  // response with this stop reason instead of being forced into shape. Its content can be empty or
  // cut short, and the same request sent again can succeed — hence "Riprova".
  if (reply.stop_reason === "schema_enforcement_failed") {
    return {
      status: 502,
      error: "Claude non è riuscito a dare alla risposta la forma attesa. Riprova.",
    };
  }
  if (reply.stop_reason !== "end_turn") {
    return { status: 502, error: "Claude si è fermato prima di finire la risposta. Riprova." };
  }

  // The last text block that says something, not the first: the answer is whatever the model wrote
  // last, and an empty block trailing it is not an answer.
  const text = [...reply.content]
    .reverse()
    .find((block) => block.type === "text" && typeof block.text === "string" && block.text.trim())
    ?.text;
  if (typeof text !== "string") {
    return { status: 502, error: "Claude ha risposto senza testo." };
  }

  try {
    return { plan: JSON.parse(text) };
  } catch {
    return { status: 502, error: "La risposta di Claude non era leggibile." };
  }
};

/** What the API sent with a request it refused: the HTTP status and the fields of its error body. */
export type ApiRejection = {
  status: number | undefined;
  /** `error.type` in the body, e.g. `invalid_request_error`. */
  type?: string | null;
  /** `error.details.error_code`, which only some errors carry. */
  code?: string | null;
  message: string;
};

/**
 * The sentence for a request the Claude API answered with an error status.
 *
 * Most of these are not the user's doing and not a defect either: they are the state of the
 * Anthropic account. In production an empty credit balance showed as "errore (400)" and was taken
 * for a bug (2026-12-25), so each account state the API lets us recognise gets a sentence naming
 * it, and the generic 400 points at the account rather than at nothing.
 *
 * An empty balance is a plain 400 `invalid_request_error` with no code of its own: the wording of
 * the message is the only thing that tells it from a malformed request. If that wording changes,
 * the generic 400 sentence is shown — which is why that sentence also mentions the account. A
 * spend limit set in the Console is a 400 as well, and its wording is not documented, so it is
 * deliberately left to that same sentence rather than matched on a guess.
 */
export const describeRejection = ({ status, type, code, message }: ApiRejection): string => {
  if (status === 400 && /credit balance is too low/i.test(message)) {
    return "Il credito della Claude API è esaurito: va ricaricato.";
  }
  if (status === 402 || type === "billing_error") {
    return "La Claude API segnala un problema di fatturazione sull'account: va sistemato nella Console.";
  }
  if (status === 429) {
    // The tier's monthly cap is a 429 like any rate limit, but it stays shut until the month turns
    // or the cap is raised: "try again in a minute" would be a lie.
    return code === "enforced_spend_limit_reached"
      ? "L'account della Claude API ha raggiunto il tetto di spesa del mese."
      : "Claude è sotto pressione. Riprova fra un minuto.";
  }
  if (status === 400) {
    return "Claude ha rifiutato la richiesta (400). Se succede a ogni tentativo, controlla credito, limite di spesa e impostazioni dell'account nella Console.";
  }
  if (typeof status === "number" && status >= 500) {
    // Overload and server faults pass on their own; the SDK has already retried by the time this
    // is shown, so the remedy left is the user's.
    return `Claude ha avuto un problema dalla sua parte (${status}). Riprova fra poco.`;
  }
  return `Claude ha risposto con un errore (${status ?? "senza codice"}).`;
};

/** Thrown by `withDeadline` when the time ran out before the work finished. */
export class DeadlineError extends Error {
  constructor() {
    super("deadline exceeded");
    this.name = "DeadlineError";
  }
}

/**
 * Run `work`, and stop waiting for it after `ms` milliseconds.
 *
 * The SDK's own timeout is not this: it is per attempt, it stops counting once the response
 * headers arrive, and the pause between its retries ignores it. A function with a hard limit needs
 * one clock around the whole of `work` — attempts, pauses and the reading of the body — so that
 * the wait for it ends when the caller says. What the caller does before starting the clock is
 * outside it. The signal is handed to `work` so the request is
 * actually cancelled, not merely abandoned; the race is what guarantees the time.
 *
 * @throws {DeadlineError} when `ms` elapse first. Whatever `work` rejects with is passed through.
 */
export const withDeadline = async <T>(
  work: (signal: AbortSignal) => Promise<T>,
  ms: number,
): Promise<T> => {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      // Rejected before the abort: aborting runs the signal's listeners at once, and a `work` that
      // rejects from inside one would otherwise win the race with its own abort error.
      reject(new DeadlineError());
      controller.abort();
    }, ms);
  });
  try {
    // Inside the try so that a `work` that throws before returning a promise still stops the timer.
    return await Promise.race([work(controller.signal), deadline]);
  } finally {
    clearTimeout(timer);
  }
};
