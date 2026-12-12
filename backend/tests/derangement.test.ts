import { describe, expect, it } from 'vitest';
import { generateDerangement } from '../src/services/derangement.js';

describe('generateDerangement', () => {
  it('throws when fewer than 2 participants are provided', () => {
    expect(() => generateDerangement([])).toThrow();
    expect(() => generateDerangement(['only-one'])).toThrow();
  });

  it('produces valid derangements (no self-draw, 1-to-1 bijection) across 1,000 runs', () => {
    for (const size of [2, 3, 5, 20]) {
      const uids = Array.from({ length: size }, (_, i) => `user-${i + 1}`);
      for (let run = 0; run < 250; run++) {
        const pairs = generateDerangement(uids);
        expect(pairs.size).toBe(size);

        const receivers = new Set<string>();
        for (const [giver, receiver] of pairs.entries()) {
          expect(giver).not.toBe(receiver);
          receivers.add(receiver);
        }
        expect(receivers.size).toBe(size);
      }
    }
  });
});
