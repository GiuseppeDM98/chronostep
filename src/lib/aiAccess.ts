/**
 * Telling "no" apart from "could not ask", on both sides of `/api/ai/capture`.
 *
 * Two questions are asked on the way to a proposal — the route asks Google whose token this is,
 * the browser asks the route whether this account may use the AI — and each has three answers, not
 * two: yes, no, and "the one I asked did not answer". Folding the third into the second is how an
 * outage of somebody else's service became «La sessione è scaduta» and «Questo account non può
 * usare l'AI»: sentences that are false, and that send the person to fix something that is not
 * broken. These two readers keep the three apart. Pure, so the suite can drive them.
 */

export type Caller = { uid: string; email: string };

/** Whose token it is; `invalid` when it is nobody's; `unavailable` when the check itself failed. */
export type Verification = Caller | "invalid" | "unavailable";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Read Google's answer to "whose ID token is this?".
 *
 * A 400 is Google saying the token is not a valid one for this project: expired, malformed, or
 * another project's — with one exception that was checked against the real endpoint on 2026-12-25:
 * a wrong API key is also a 400 («API key not valid»), and that says nothing about the token.
 * Anything else that is not a success — a 5xx, a quota 429, a 403 — is the check having failed, and
 * so is a success whose body is not an object: a reply cut off halfway is not Google saying no.
 *
 * @param body - The parsed body, or anything else when it could not be read.
 */
export const readIdentityReply = (status: number, body: unknown): Verification => {
  if (status === 400) {
    const error = isRecord(body) && isRecord(body.error) ? body.error : null;
    const message = typeof error?.message === "string" ? error.message : "";
    return /api key/i.test(message) ? "unavailable" : "invalid";
  }
  if (status < 200 || status >= 300) return "unavailable";
  if (!isRecord(body)) return "unavailable";
  const users = body.users as Array<{ localId?: unknown; email?: unknown }> | undefined;
  const user = Array.isArray(users) ? users[0] : undefined;
  if (typeof user?.localId !== "string" || !user.localId) return "invalid";
  return {
    uid: user.localId,
    email: typeof user.email === "string" ? user.email.toLowerCase() : "",
  };
};

export type AiAccessReason = "not-allowed" | "not-configured" | "unreachable" | null;

export type AccessAnswer = {
  allowed: boolean;
  reason: AiAccessReason;
  /**
   * Whether the answer may be remembered. An answer about the account or the deployment can be;
   * "could not ask" is a property of this minute and must not, or one bad moment locks the screen
   * until the page is reloaded.
   */
  settled: boolean;
};

/** "Could not ask": the screen offers the control and lets the real request produce the real error. */
const COULD_NOT_ASK: AccessAnswer = { allowed: true, reason: "unreachable", settled: false };

/**
 * Read the route's answer to "may this account use the AI?".
 *
 * Only two things are an answer: a 2xx whose body is an object, and a 403. A 401 is about the
 * token, not about the account — calling it «Questo account non può usare l'AI» would be the same
 * false sentence this module exists to avoid, so it is left to the real request, which says «La
 * sessione è scaduta». The route's own 503, a 500, a gateway error and a success that arrived
 * unreadable (a captive portal's page, a reply cut short) are all the check failing.
 */
export const readAccessAnswer = (status: number, body: unknown): AccessAnswer => {
  if (status === 403) return { allowed: false, reason: "not-allowed", settled: true };
  if (status < 200 || status >= 300 || !isRecord(body)) return COULD_NOT_ASK;
  const reason =
    body.reason === "not-allowed" || body.reason === "not-configured" ? body.reason : null;
  return { allowed: body.allowed === true, reason, settled: true };
};

export type AccessCache = {
  /** The answer for this account: the remembered one, the one in flight, or a new one. */
  ask: (uid: string, fetchAnswer: () => Promise<{ status: number; body: unknown }>) => Promise<AccessAnswer>;
  /** Drop everything remembered. Called whenever nobody is signed in, so «Esci e rientra» asks again. */
  forget: () => void;
};

/**
 * Remember real answers per account, and nothing else.
 *
 * Callers that ask while a request is in flight share it. A failed check — an unsettled answer, or
 * the request itself throwing — is forgotten as soon as it is known, so the next visit asks again.
 * Kept here, away from React, because "is not remembered" is a claim a test has to be able to hold.
 */
export const createAccessCache = (): AccessCache => {
  const answers = new Map<string, Promise<AccessAnswer>>();
  return {
    ask: (uid, fetchAnswer) => {
      const pending = answers.get(uid);
      if (pending) return pending;
      const request = (async (): Promise<AccessAnswer> => {
        try {
          const { status, body } = await fetchAnswer();
          return readAccessAnswer(status, body);
        } catch {
          // A network failure is not a refusal, and saying "you are not allowed" would be a lie.
          return COULD_NOT_ASK;
        }
      })();
      answers.set(uid, request);
      void request.then((answer) => {
        if (!answer.settled && answers.get(uid) === request) answers.delete(uid);
      });
      return request;
    },
    forget: () => answers.clear(),
  };
};

/**
 * The one memory of the tab. It lives here, not in the hook, so that the sign-out can empty it from
 * wherever it happens: the hook is mounted only on Oggi, on the capture page and in the Cattura box
 * while it is open, and an account that signed out anywhere else used to come back to the answer it
 * had left.
 */
export const accessCache = createAccessCache();

/**
 * Whether something held in memory was put there for the account signed in now.
 *
 * Nobody signed in owns nothing: what a previous account left is not shown on the way out either.
 *
 * @param holder - The account the thing was read or typed for, or null if for nobody.
 * @param uid - The account signed in now, or null while nobody is.
 */
export const belongsTo = (holder: string | null, uid: string | null): boolean =>
  uid !== null && holder === uid;

/**
 * The work an account has started and not yet seen the end of, kept above the pages.
 *
 * A write can outlive the page it was started on: the owner moves to another page, signs out, or
 * another account takes the tab. Its outcome names what did and did not reach the archive, and a
 * page mounted meanwhile for the same account knew nothing of it — it looked free to start the
 * same work again, and never said how the first had ended. The promise is kept here under the
 * account's uid from the moment the work starts; a screen of that account, the page or the box,
 * finds it, waits on it and shows the outcome, and only a screen that has shown it takes it away. One per account: a second
 * cannot start while the first is waited for. In memory only: after a reload the archive itself
 * is what there is to look at.
 */
export const createPending = <T,>() => {
  const waiting = new Map<string, { work: Promise<T>; since: number }>();
  return {
    begin: (uid: string, work: Promise<T>): void => {
      waiting.set(uid, { work, since: Date.now() });
    },
    of: (uid: string): Promise<T> | null => waiting.get(uid)?.work ?? null,
    /** When the work began: a page that finds it going counts its wait from here, not from itself. */
    since: (uid: string): number | null => waiting.get(uid)?.since ?? null,
    /** Shown, or failed: only the work named is removed, never one started after it. */
    settle: (uid: string, work: Promise<T>): void => {
      if (waiting.get(uid)?.work === work) waiting.delete(uid);
    },
  };
};

/**
 * Whether what is on a screen has to go, because somebody else is now looking at it.
 *
 * Asked for every page at once by `AccountBoundary`. Only a different account arriving empties
 * it. Signing out does not — the sign-in wall covers the
 * screen meanwhile — and neither does the same account coming back: «La sessione è scaduta. Esci e
 * rientra» is this app's own advice, and following it must not cost the notes just typed.
 *
 * @param owner - The last account that was signed in in this tab, if any.
 * @param uid - The account signed in now, or null while nobody is.
 */
export const screenChangesHands = (owner: string | null, uid: string | null): boolean =>
  owner !== null && uid !== null && owner !== uid;

/**
 * Which screen the tab is on: the last account that was signed in, and a number that goes up each
 * time a different one arrives. `AccountBoundary` keys every page on that number.
 *
 * @param screen - The owner and number so far.
 * @param uid - The account signed in now, or null while nobody is.
 * @returns The same object when nothing changed hands, so a second render with the same account
 *   advances nothing.
 */
export const nextScreenEpoch = (
  screen: { owner: string | null; epoch: number },
  uid: string | null,
): { owner: string | null; epoch: number } => {
  if (uid === null || uid === screen.owner) return screen;
  return { owner: uid, epoch: screenChangesHands(screen.owner, uid) ? screen.epoch + 1 : screen.epoch };
};
