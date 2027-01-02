/**
 * The capture writes in progress, above every screen that can start or show one.
 *
 * The page and the box are two flows over one archive, and each goes away on its own. The write one
 * of them started is found here by the other, so that neither reads or writes again meanwhile and
 * the outcome is shown by whichever is on screen when it ends.
 */
import { createPending } from "./aiAccess";
import type { CaptureWriteResult } from "./aiCapture";

/** The capture write each account has going, whichever screen started it. */
export const captureWrites = createPending<CaptureWriteResult>();
