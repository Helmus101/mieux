import { describe, it, expect } from 'vitest';
import { wallDue } from '../NewsSignup';

describe('soft e-mail wall', () => {
  it('waits for 50 scans', () => { expect(wallDue(49, 0)).toBe(false); expect(wallDue(50, 0)).toBe(true); });
  it('after "Plus tard" asks again 25 scans later', () => { expect(wallDue(60, 50)).toBe(false); expect(wallDue(75, 50)).toBe(true); });
});
