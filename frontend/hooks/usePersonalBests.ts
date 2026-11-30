import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { personalBestsHeldBy } from '@/lib/personalBests';
import { statsQueries } from '@/lib/queries';

/**
 * The all-time bests a Workout holds now; empty while loading or on error. Every caller shares the
 * dashboard Best Efforts card's request.
 */
export function usePersonalBests(workoutId: string) {
  const { data } = useQuery(statsQueries.bestEfforts());
  return useMemo(() => personalBestsHeldBy(workoutId, data?.distances ?? []), [workoutId, data]);
}
