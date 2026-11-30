import type { BestEffortItem } from '@/lib/api';
import { joinPersonalRecords } from '@/lib/bestEffortsRange';

/**
 * A personal best is an all-time best effort, first efforts at a distance included. Only the Workout that
 * holds it now counts: once a faster effort exists, the old Workout no longer has it.
 */

/** The all-time bests `workoutId` holds, shortest distance first. */
export function personalBestsHeldBy(workoutId: string, allTimeBests: BestEffortItem[]): BestEffortItem[] {
  return allTimeBests
    .filter((effort) => effort.workoutId === workoutId)
    .sort((a, b) => a.distanceM - b.distanceM);
}

/** What a personal best improved on. */
export type PersonalBestImprovement =
  | { kind: 'first' }
  | { kind: 'faster'; byS: number }
  /** The `since` request is loading, failed, or doesn't have this effort. */
  | { kind: 'unknown' };

export interface PersonalBest extends BestEffortItem {
  improvement: PersonalBestImprovement;
}

/** Adds what each held best improved on, from the `since=<Workout's day>` request (null until it loads). */
export function withImprovements(held: BestEffortItem[], prs: BestEffortItem[] | null): PersonalBest[] {
  return joinPersonalRecords(held, prs).map(({ isNew, ...effort }) => {
    let improvement: PersonalBestImprovement = { kind: 'unknown' };
    if (isNew) {
      improvement =
        effort.previousTimeS == null
          ? { kind: 'first' }
          : { kind: 'faster', byS: effort.previousTimeS - effort.timeS };
    }
    return { ...effort, improvement };
  });
}
