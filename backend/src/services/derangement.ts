import crypto from 'node:crypto';

/**
 * Generates a uniform random derangement of the given participant UIDs.
 * Guarantees:
 *  - Every participant gives to exactly 1 participant
 *  - Every participant receives from exactly 1 participant
 *  - No participant is ever assigned to themselves (giver !== receiver)
 *
 * Uses Sattolo's algorithm (single random cycle of length N), which is
 * guaranteed to produce a valid derangement in O(N) time for all N >= 2.
 */
export function generateDerangement(uids: string[]): Map<string, string> {
  if (uids.length < 2) {
    throw new Error('At least 2 participants are required for a Secret Santa draw.');
  }

  const unique = Array.from(new Set(uids));
  if (unique.length !== uids.length) {
    throw new Error('Duplicate participant UIDs are not allowed.');
  }

  // Sattolo's algorithm produces a uniformly random cyclic permutation (single cycle => zero fixed points)
  const shuffled = [...unique];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i); // strictly less than i
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const result = new Map<string, string>();
  for (let i = 0; i < shuffled.length; i++) {
    const giver = shuffled[i];
    const receiver = shuffled[(i + 1) % shuffled.length];
    if (giver === receiver) {
      throw new Error('Derangement invariant violated: self-assignment detected.');
    }
    result.set(giver, receiver);
  }

  return result;
}
