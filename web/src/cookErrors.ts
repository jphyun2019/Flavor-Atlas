// What the cook screen says when the kitchen (the API) says no. Pure, so it can be tested.
import type { Verdict } from './player';

const PENDING = 'You have five dishes waiting for approval. Wait until they are looked at.';
const OFFLINE = 'Could not reach the kitchen. Try again.';

const errorOf = (body: unknown): string | undefined =>
  typeof body === 'object' && body !== null && typeof (body as { error?: unknown }).error === 'string' ? (body as { error: string }).error : undefined;

/** Message for a failed dish check. Status 0 means the request never got an answer. */
export function checkFailure(status: number, body: unknown): string {
  const e = errorOf(body);
  if (status === 429) {
    return e === 'pending_limit' ? PENDING
      : e === 'sprite_limit' ? 'You have drawn five sprite sets today, so a new dish cannot be finished. Try again tomorrow.'
      : 'You have used your three checks today. Try again tomorrow.';
  }
  if (status === 503) return 'New dishes are closed for now. You can still log listed dishes.';
  return status === 0 ? OFFLINE : e ?? `HTTP ${status}`;
}

/** A failed new-dish submit: either a fresh verdict (someone got there first) or a message. */
export function submitFailure(status: number, body: unknown): { verdict: Verdict } | { message: string } {
  if (status === 409 && typeof body === 'object' && body !== null && 'verdict' in body) return { verdict: body as Verdict };
  const e = errorOf(body);
  if (status === 429) return { message: e === 'pending_limit' ? PENDING : 'That is a lot of cooking today. Try again tomorrow.' };
  return { message: status === 0 ? OFFLINE : e ?? `HTTP ${status}` };
}
