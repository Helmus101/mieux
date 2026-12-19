import { describe, it, expect } from 'vitest';
import { wallDue } from '../NewsSignup';

describe('soft e-mail wall', () => {
  it('waits for 40 scans', () => { expect(wallDue(39, 0)).toBe(false); expect(wallDue(40, 0)).toBe(true); });
  it('after "Plus tard" asks again 25 scans later', () => { expect(wallDue(50, 40)).toBe(false); expect(wallDue(65, 40)).toBe(true); });
});
