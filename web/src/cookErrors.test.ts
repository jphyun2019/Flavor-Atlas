import { describe, expect, it } from 'vitest';
import { checkFailure, submitFailure } from './cookErrors.js';

describe('cook screen errors', () => {
  it('tells the pending limit apart from the daily check limit', () => {
    expect(checkFailure(429, { error: 'pending_limit' })).toMatch(/five dishes waiting/);
    expect(checkFailure(429, { error: 'player_limit' })).toMatch(/three checks/);
    expect(checkFailure(429, { error: 'sprite_limit' })).toMatch(/five sprite sets/);
    expect(checkFailure(503, { error: 'proposals_closed' })).toMatch(/closed/);
    expect(checkFailure(0, {})).toMatch(/reach the kitchen/);
  });
  it('sends a submit that lost a race back to the verdict', () => {
    const v = { verdict: 'join', dish: { id: 'x', name: 'X' }, checkId: 'c' };
    expect(submitFailure(409, v)).toEqual({ verdict: v });
    expect(submitFailure(409, { verdict: 'stop', reason: 'no' })).toEqual({ verdict: { verdict: 'stop', reason: 'no' } });
    expect(submitFailure(429, { error: 'pending_limit' })).toEqual({ message: expect.stringMatching(/five dishes waiting/) });
    expect(submitFailure(429, { error: 'rate' })).toEqual({ message: expect.stringMatching(/a lot of cooking/) });
    expect(submitFailure(404, { error: 'check expired' })).toEqual({ message: 'check expired' });
  });
});
