// Signatures can be collected by other people, and the signed PDF is generated in
// the background after a request completes, so an open document has to re-check.

const FAST_MS = 3_000;
const SLOW_MS = 30_000;
// How long a signed PDF is expected to take.
const GENERATING_WINDOW_MS = 60_000;
// After this we stop looking; reopening the document checks again.
const GIVE_UP_MS = 10 * 60_000;

interface PollableRequest {
  id: string;
  status: string;
  completedAt: string | null;
}

export type SignedFileState = "generating" | "delayed" | null;

const msSinceCompletion = (request: PollableRequest, now: number) =>
  request.completedAt ? now - Date.parse(request.completedAt) : Infinity;

export function signedFileState(request: PollableRequest, hasFile: boolean, now: number): SignedFileState {
  if (request.status !== "completed" || hasFile) return null;
  return msSinceCompletion(request, now) < GENERATING_WINDOW_MS ? "generating" : "delayed";
}

export function signatureRefetchInterval(
  requests: PollableRequest[],
  requestIdsWithFile: { has(id: string): boolean },
  now: number
): number | false {
  let interval: number | false = false;

  for (const request of requests) {
    const state = signedFileState(request, requestIdsWithFile.has(request.id), now);
    if (state === "generating") return FAST_MS;

    const isOpen = request.status === "pending" || request.status === "in_progress";
    if (isOpen || (state === "delayed" && msSinceCompletion(request, now) < GIVE_UP_MS)) {
      interval = SLOW_MS;
    }
  }

  return interval;
}
