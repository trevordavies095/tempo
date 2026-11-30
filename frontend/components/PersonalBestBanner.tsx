'use client';

import { useQuery } from '@tanstack/react-query';
import { IconTrophy } from '@tabler/icons-react';
import type { WorkoutDetail } from '@/lib/api';
import { formatEffortTime } from '@/components/BestEffortsTable';
import { Card } from '@/components/ui/Card';
import { usePersonalBests } from '@/hooks/usePersonalBests';
import { localDateAtOffset } from '@/lib/localCalendar';
import { withImprovements, type PersonalBestImprovement } from '@/lib/personalBests';
import { statsQueries } from '@/lib/queries';

function improvementText(improvement: PersonalBestImprovement): string | null {
  switch (improvement.kind) {
    case 'first':
      return 'First recorded';
    case 'faster':
      return `${formatEffortTime(improvement.byS)} faster`;
    case 'unknown':
      return null;
  }
}

/** Congratulates on the all-time bests this Workout holds; renders nothing when it holds none. */
export function PersonalBestBanner({ workout }: { workout: WorkoutDetail }) {
  const held = usePersonalBests(workout.id);

  // Not the effort's workoutDate: the all-time request sends no offset, so that is a UTC day.
  const since = localDateAtOffset(workout.startedAt);
  // A failure here is silent; the bests show without what they improved on.
  const prs = useQuery({ ...statsQueries.bestEffortPrs({ since }), enabled: held.length > 0 });

  if (held.length === 0) return null;

  const bests = withImprovements(held, prs.data?.distances ?? null);
  const several = bests.length > 1;

  return (
    <Card padding={false} className="mb-4 flex items-start gap-3 p-4">
      <IconTrophy className="h-8 w-8 flex-shrink-0 text-ink dark:text-volt" aria-hidden="true" />
      <div className="min-w-0">
        <h3 className="text-lg font-semibold text-ink">
          {several ? 'New Personal Bests' : 'New Personal Best'}
        </h3>
        <p className="text-sm text-muted">
          {several
            ? 'Congratulations on achieving new personal bests!'
            : 'Congratulations on achieving a new personal best!'}
        </p>
        <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink">
          {bests.map((best) => {
            const detail = improvementText(best.improvement);
            return (
              <li key={best.distance} className="tabular-nums">
                <span className="font-semibold">{best.distance}</span> {formatEffortTime(best.timeS)}
                {detail ? <span className="text-muted"> ({detail})</span> : null}
              </li>
            );
          })}
        </ul>
      </div>
    </Card>
  );
}
