import { describe, expect, it } from 'vitest';
import type { BestEffortItem } from '@/lib/api';
import { personalBestsHeldBy, withImprovements } from '@/lib/personalBests';

const effort = (
  distance: string,
  distanceM: number,
  workoutId: string,
  timeS: number,
  previousTimeS: number | null = null
): BestEffortItem => ({ distance, distanceM, workoutId, timeS, workoutDate: '2026-11-01', previousTimeS });

describe('personalBestsHeldBy', () => {
  it('returns only that Workout’s bests, shortest first', () => {
    const bests = [effort('5K', 5000, 'a', 1300), effort('1K', 1000, 'b', 220), effort('400m', 400, 'a', 80)];
    expect(personalBestsHeldBy('a', bests).map((b) => b.distance)).toEqual(['400m', '5K']);
  });

  it('drops a best once another Workout beats it', () => {
    expect(personalBestsHeldBy('old', [effort('5K', 5000, 'old', 1300)])).toHaveLength(1);
    expect(personalBestsHeldBy('old', [effort('5K', 5000, 'new', 1290)])).toEqual([]);
  });
});

describe('withImprovements', () => {
  const held = [effort('5K', 5000, 'a', 1300)];
  const improvement = (prs: BestEffortItem[] | null) => withImprovements(held, prs)[0].improvement;

  it('gives the time gained on the previous best', () => {
    expect(improvement([effort('5K', 5000, 'a', 1300, 1325)])).toEqual({ kind: 'faster', byS: 25 });
  });

  it('counts a first effort at the distance', () => {
    expect(improvement([effort('5K', 5000, 'a', 1300)])).toEqual({ kind: 'first' });
  });

  it('keeps the best, without claiming a first, when its PR row is missing or not loaded', () => {
    expect(improvement(null)).toEqual({ kind: 'unknown' });
    expect(improvement([])).toEqual({ kind: 'unknown' });
    expect(improvement([effort('5K', 5000, 'b', 1290, 1300)])).toEqual({ kind: 'unknown' });
  });
});
