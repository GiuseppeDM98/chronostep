/**
 * The only server endpoint in ChronoStep, and deliberately the narrowest one that could work.
 *
 * It exists for exactly one reason: an Anthropic API key cannot live in a browser. Everything else
 * about this app stays where it was — this route holds no Firebase credentials, opens no database
 * connection, and writes nothing. It receives notes, asks Claude for a plan — or, once, for the
 * questions to put to the person first — and hands the answer back to the client, which writes a
 * plan through the ordinary store under the ordinary Firestore rules. The boundary between two accounts' data is still `firestore.rules` and nothing else.
 *
 * Three things guard it, because a route holding a paid API key is a route somebody will try:
 *
 * 1. **A verified Firebase ID token.** Verified by asking Google's identity endpoint rather than by
 *    checking a signature here. `firebase-admin` was removed from this project during the security
 *    audit — it was a direct dependency no line of `src/` imported and it carried most of the
 *    project's CVEs — and hand-rolling JWT verification to replace it would be trading a dependency
 *    for a class of bug that is much harder to notice. A round trip costs milliseconds against a
 *    call that takes seconds.
 * 2. **An explicit list of addresses.** The demo account's credentials are printed on the sign-in
 *    screen, so "any authenticated user" means "anyone with the link", and this endpoint spends
 *    real money. With `AI_ALLOWED_EMAILS` unset the route is open in development and closed in
 *    production: a feature that is quietly dead is better than a bill that is quietly growing.
 * 3. **A frequency limit per account.** Best effort only — see the note on `recentCalls`.
 */
import Anthropic from "@anthropic-ai/sdk";
import {
  CAPTURE_JSON_SCHEMA,
  MAX_NOTES_LENGTH,
  buildCaptureSystemPrompt,
  buildCaptureUserMessage,
  type CaptureContextPayload,
} from "../../../../lib/aiPrompt";
import { readIdentityReply, type Caller, type Verification } from "../../../../lib/aiAccess";
import {
  readCaptureOutcome,
  readInterview,
  type CaptureOutcome,
  type InterviewEntry,
} from "../../../../lib/aiInterview";
import { DeadlineError, describeRejection, readPlanReply, withDeadline } from "../../../../lib/aiReply";

export const runtime = "nodejs";

/**
 * Vercel cuts a function off at its own limit, not at the SDK's.
 *
 * The default is ten seconds, and a request with thinking enabled routinely takes longer than that,
 * so without this line the feature would fail on the platform it is deployed to while working
 * perfectly in `next dev`. Sixty seconds is the ceiling on the Hobby plan.
 */
export const maxDuration = 60;

/**
 * How long this route waits for Claude, retries included, in milliseconds — below `maxDuration` on
 * purpose.
 *
 * Left to the SDK (ten minutes per attempt), the wait never ended before Vercel killed the
 * function: the user got a sentence about nothing in particular and the log got no line at all.
 * Giving up ourselves a few seconds early turns that into an error this route describes and logs.
 * It is one clock around the whole call (`withDeadline`), so the SDK's retries stay on: a refusal
 * that comes back in a second can be tried again when the pause it asks for fits, and a slow answer
 * cannot.
 */
const CLAUDE_TIMEOUT_MS = 50_000;

const MODEL = "claude-opus-5-6";

/**
 * `medium`, stated rather than left to the default.
 *
 * Turning notes into tasks is extraction with a little judgement, not a hard reasoning problem, and
 * the difference the top of the range makes here is small while the latency it costs is spent
 * inside a sixty-second window that also has to hold the network round trip. It is written out
 * because the default is not the same on every model, and a change of model should not quietly
 * change how long a request takes.
 */
const EFFORT = "medium";

/**
 * Room for a long proposal: notes near their limit gave three tasks with thirty-six steps, and were
 * not cut off (2027-01-02). The thirty changes a plan can hold were not tried all together.
 *
 * The model's thinking counts toward this limit even though it is never returned, and so can
 * output that was generated and then discarded while fitting the schema. A limit sized to the
 * visible answer alone cuts long proposals off; the schema, not this number, is what keeps the
 * response from sprawling.
 */
const MAX_TOKENS = 16000;

// ─── Access ──────────────────────────────────────────────────────────────────

/**
 * How long the question to Google may take. It is outside the clock around Claude, so the two add
 * up: this plus `CLAUDE_TIMEOUT_MS` has to stay under `maxDuration`, or a slow day at Google hands
 * the request back to the platform's kill switch.
 */
const VERIFY_TIMEOUT_MS = 8_000;

/** The reply asked instead of proposing, and what it asked cannot be shown. Another try is another paid call. */
const UNUSABLE_REPLY =
  "L'AI ha risposto con delle domande che non si possono mostrare, e senza una proposta. Riprova.";

const identityToolkitBase = () =>
  process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === "true"
    ? "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1"
    : "https://identitytoolkit.googleapis.com/v1";

/**
 * Resolve a Firebase ID token to the account it belongs to.
 *
 * Google validates the signature, the audience and the expiry. The API key is the public web key —
 * it identifies the project, it does not authorise anything.
 *
 * "Not a valid token" and "could not ask" are different answers (`readIdentityReply`), and the
 * second is logged: a request that never reached Google, timed out there, came back unreadable or
 * as an error of Google's own would otherwise tell the user their session had expired.
 *
 * @returns The caller; `invalid` when the token is not one of this project's; `unavailable` when
 *   the check itself could not be completed.
 */
const verifyIdToken = async (idToken: string): Promise<Verification> => {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!apiKey) {
    console.error("[ai/capture] verification unavailable: NEXT_PUBLIC_FIREBASE_API_KEY is not set");
    return "unavailable";
  }

  try {
    const response = await fetch(`${identityToolkitBase()}/accounts:lookup?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
      signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS),
    });
    // The body is read inside this `try`, not behind a `.catch`: the deadline can run out while it
    // is still arriving, and a reply cut off there is the check failing, never Google saying no.
    // Only the two statuses whose body decides something are read; for the rest the status is the
    // whole answer, and reading an error page as JSON would log a parse error in its place.
    const decides = response.ok || response.status === 400;
    const verification = readIdentityReply(response.status, decides ? await response.json() : null);
    if (verification === "unavailable") {
      console.error("[ai/capture] verification unavailable: status", response.status);
    }
    return verification;
  } catch (error) {
    // The name only: the request carries the token, and an error object can carry the request.
    console.error(
      "[ai/capture] verification unavailable:",
      error instanceof Error ? error.name : "unknown error",
    );
    return "unavailable";
  }
};

const allowedEmails = new Set(
  (process.env.AI_ALLOWED_EMAILS ?? "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean),
);

const isAllowed = (caller: Caller): boolean => {
  if (allowedEmails.size > 0) return allowedEmails.has(caller.email);
  // Unset: open locally so the feature can be developed, closed in production so it cannot be
  // reached by whoever finds the demo credentials on the sign-in screen.
  return process.env.NODE_ENV !== "production";
};

const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const RATE_LIMIT_CALLS = 30;

/**
 * Recent call timestamps per account.
 *
 * Module state, so it lives as long as the serverless instance and no longer: two instances mean
 * two independent counters, and a cold start forgets everything. It is a brake on a runaway loop or
 * a stuck retry, not a quota — the real ceiling is the allow list above and the spend limit on the
 * Anthropic account.
 */
const recentCalls = new Map<string, number[]>();

const takeRateLimitSlot = (uid: string, now: number): boolean => {
  const window = (recentCalls.get(uid) ?? []).filter((at) => now - at < RATE_LIMIT_WINDOW_MS);
  if (window.length >= RATE_LIMIT_CALLS) {
    recentCalls.set(uid, window);
    return false;
  }
  window.push(now);
  recentCalls.set(uid, window);
  return true;
};

// ─── Request ─────────────────────────────────────────────────────────────────

type CaptureRequest = {
  notes: string;
  today: string;
  context: CaptureContextPayload;
  /** The questions already asked with their answers. Empty on the first round. */
  interview: InterviewEntry[];
};

const fail = (status: number, message: string) =>
  Response.json({ error: message }, { status });

/** Read the body without trusting any of it. Returns a message on the first thing that is wrong. */
const readRequest = (body: unknown): CaptureRequest | string => {
  if (typeof body !== "object" || body === null) return "La richiesta non è leggibile.";
  const source = body as Record<string, unknown>;

  const notes = typeof source.notes === "string" ? source.notes.trim() : "";
  if (!notes) return "Non hai scritto niente da leggere.";
  if (notes.length > MAX_NOTES_LENGTH) {
    return `Le note sono troppo lunghe: ${notes.length} caratteri, il limite è ${MAX_NOTES_LENGTH}.`;
  }

  const today = typeof source.today === "string" ? source.today : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) return "La richiesta non porta una data valida.";

  const rawContext = (source.context ?? {}) as Record<string, unknown>;
  const context: CaptureContextPayload = {
    tasks: Array.isArray(rawContext.tasks) ? (rawContext.tasks as CaptureContextPayload["tasks"]) : [],
    tags: Array.isArray(rawContext.tags) ? (rawContext.tags as string[]) : [],
    closed: Array.isArray(rawContext.closed)
      ? (rawContext.closed as CaptureContextPayload["closed"])
      : [],
    focusTaskId: typeof rawContext.focusTaskId === "string" ? rawContext.focusTaskId : undefined,
  };

  const interview = readInterview(source.interview);
  if (typeof interview === "string") return interview;

  return { notes, today, context, interview };
};

// ─── The call ────────────────────────────────────────────────────────────────

/**
 * Ask Claude for a plan, or on the first round for the questions that come before one.
 *
 * The response format is pinned by a JSON schema; what a reply is worth once it is back —
 * including the replies that did not get to finish — is decided by `readPlanReply`, and whether
 * it is questions or a plan by `readCaptureOutcome`.
 *
 * @returns Questions or a plan, or a message explaining why there is neither.
 */
const askForPlan = async (
  client: Anthropic,
  request: CaptureRequest,
  signal: AbortSignal,
): Promise<Exclude<CaptureOutcome, { kind: "unusable" }> | { status: number; error: string }> => {
  const alreadyAsked = request.interview.length > 0;
  const response = await client.messages.create(
    {
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: buildCaptureSystemPrompt(request.today, alreadyAsked),
      output_config: {
        effort: EFFORT,
        format: { type: "json_schema", schema: CAPTURE_JSON_SCHEMA },
      },
      messages: [
        {
          role: "user",
          content: buildCaptureUserMessage(request.notes, request.context, request.interview),
        },
      ],
    },
    { signal },
  );

  const reading = readPlanReply(response);
  if ("error" in reading) {
    // The screen gets the sentence; the stop reason goes here, or a reply discarded in production
    // leaves nothing to diagnose it by. The content is not logged: it is the user's notes, reworded.
    console.error("[ai/capture] reply discarded", {
      stop_reason: response.stop_reason,
      reason: reading.error,
    });
    return reading;
  }
  const outcome = readCaptureOutcome(reading.plan, alreadyAsked);
  if (outcome.kind === "unusable") {
    console.error("[ai/capture] reply discarded", {
      stop_reason: response.stop_reason,
      reason: alreadyAsked ? "questions again, and no plan" : "no usable question, and no plan",
    });
    return { status: 502, error: UNUSABLE_REPLY };
  }
  return outcome;
};

/** Turn an SDK failure into a status and a sentence the user can act on. */
const describeApiError = (error: unknown): { status: number; message: string } => {
  if (error instanceof Anthropic.AuthenticationError) {
    return { status: 500, message: "La chiave della Claude API non è valida." };
  }
  // Our own clock, or the SDK's. Before the connection branch, because the SDK's timeout is a kind
  // of connection error. The sentence offers both remedies because the clock cannot tell a long
  // answer from retries that ran out of time (a 429 asking to wait longer than we can).
  if (error instanceof DeadlineError || error instanceof Anthropic.APIConnectionTimeoutError) {
    return {
      status: 504,
      message: "Claude non ha risposto in tempo. Riprova; se succede ancora, prova con meno note per volta.",
    };
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return { status: 502, message: "Non sono riuscito a raggiungere Claude. Riprova fra poco." };
  }
  if (error instanceof Anthropic.APIError) {
    // `error.error` is the response body as the API sent it; the SDK types it loosely because the
    // set of error codes grows.
    const body = error.error as { error?: { details?: { error_code?: unknown } } } | undefined;
    const code = body?.error?.details?.error_code;
    return {
      status: error.status === 429 ? 429 : 502,
      message: describeRejection({
        status: error.status,
        type: error.type,
        code: typeof code === "string" ? code : null,
        message: error.message,
      }),
    };
  }
  return { status: 500, message: "Qualcosa è andato storto mentre leggevo le note." };
};

// ─── Handlers ────────────────────────────────────────────────────────────────

/** The caller behind a request; `invalid` also when there is no bearer token at all. */
const callerFrom = async (request: Request): Promise<Verification> => {
  const header = request.headers.get("authorization") ?? "";
  const idToken = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!idToken) return "invalid";
  return verifyIdToken(idToken);
};

/** Said when the token could not be checked: nothing the person did, and nothing to sign out of. */
const VERIFICATION_UNAVAILABLE =
  "Non riesco a verificare il tuo accesso in questo momento. Riprova fra poco.";

/**
 * May this account use the AI?
 *
 * The screen asks before it offers anything, so an account that cannot use the feature meets a
 * disabled control and a sentence explaining why, rather than a working-looking button that fails
 * after it has been filled in and pressed. It answers from the same `isAllowed` the POST enforces:
 * a second copy of that rule on the client would eventually disagree with this one, and the copy
 * that matters is this one — the UI here is a courtesy, never the control.
 */
export async function GET(request: Request) {
  const caller = await callerFrom(request);
  if (caller === "unavailable") return fail(503, VERIFICATION_UNAVAILABLE);
  if (caller === "invalid") return fail(401, "Devi essere autenticato.");

  if (!isAllowed(caller)) {
    return Response.json({ allowed: false, reason: "not-allowed" });
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({ allowed: false, reason: "not-configured" });
  }
  return Response.json({ allowed: true, reason: null });
}

export async function POST(request: Request) {
  // Authenticate, then authorise, then look at the configuration. Checking the key first was the
  // obvious order and the wrong one: it answered "is the AI configured on this deployment?" to a
  // caller who had not proved they were anybody.
  const caller = await callerFrom(request);
  if (caller === "unavailable") return fail(503, VERIFICATION_UNAVAILABLE);
  if (caller === "invalid") return fail(401, "La sessione è scaduta. Esci e rientra.");
  if (!isAllowed(caller)) {
    return fail(403, "Questo account non è abilitato a usare l'AI.");
  }
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return fail(500, "La Claude API non è configurata su questo ambiente.");
  }
  if (!takeRateLimitSlot(caller.uid, Date.now())) {
    return fail(429, "Hai fatto molte richieste in un'ora. Riprova più tardi.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, "La richiesta non è leggibile.");
  }

  const parsed = readRequest(body);
  if (typeof parsed === "string") return fail(400, parsed);

  try {
    const client = new Anthropic({ apiKey });
    const result = await withDeadline(
      (signal) => askForPlan(client, parsed, signal),
      CLAUDE_TIMEOUT_MS,
    );
    if ("error" in result) return fail(result.status, result.error);
    if (result.kind === "questions") {
      return Response.json({ note: result.note, questions: result.questions });
    }
    // Returned raw on purpose: the ownership checks belong on the client, where the account's real
    // task and step ids are. See normalizeCapturePlan in src/lib/aiCapture.ts.
    return Response.json({ plan: result.plan });
  } catch (error) {
    const described = describeApiError(error);
    // Logged server-side because the client is told a sentence, not a stack: the detail has to
    // land somewhere or a failure in production is undiagnosable.
    console.error("[ai/capture]", error);
    return fail(described.status, described.message);
  }
}
