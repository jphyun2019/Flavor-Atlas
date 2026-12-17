import { describe, expect, it } from 'vitest';
import { adminPath } from '../admin.js';

describe('admin routing', () => {
  it('reads the path from the rewrite or the URL', () => {
    expect(adminPath('https://x.test/api/admin?route=sprites/kimchi_jjigae')).toEqual(['sprites', 'kimchi_jjigae']);
    expect(adminPath('https://x.test/api/admin/dishes/a%20b')).toEqual(['dishes', 'a b']);
    expect(adminPath('https://x.test/api/admin/pending')).toEqual(['pending']);
    expect(adminPath('https://x.test/api/admin/dishes/%E0%A4%A')).toBeNull();
  });
});
