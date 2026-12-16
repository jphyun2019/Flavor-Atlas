import { describe, expect, it } from 'vitest';
import { check, checkWrite } from './supabaseStore.js';

describe('result checks', () => {
  it('lets writes that return no rows through', () => {
    expect(() => checkWrite({ data: null, error: null })).not.toThrow();
    expect(() => checkWrite({ data: null, error: { message: 'boom' } })).toThrow('boom');
  });
  it('requires data for reads', () => {
    expect(check({ data: [1], error: null })).toEqual([1]);
    expect(() => check({ data: null, error: null })).toThrow();
  });
});
