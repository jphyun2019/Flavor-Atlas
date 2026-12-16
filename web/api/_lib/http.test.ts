import { describe, expect, it } from 'vitest';
import { lastSegment } from './http.js';

describe('lastSegment', () => {
  it('decodes the last part of the path', () => {
    expect(lastSegment(new Request('https://x.test/api/cooks/abc%2Dd'))).toBe('abc-d');
  });
  it('gives an empty string for broken percent escapes instead of throwing', () => {
    expect(lastSegment(new Request('https://x.test/api/cooks/%E0%A4%A'))).toBe('');
  });
});
