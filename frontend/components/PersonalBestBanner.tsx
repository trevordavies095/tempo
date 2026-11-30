import { IconTrophy } from '@tabler/icons-react';
import type { PersonalBestDetail } from '@/lib/api';
import { formatEffortTime } from '@/components/BestEffortsTable';
import { Card } from '@/components/ui/Card';

/** Congratulates on the all-time bests a Workout holds; renders nothing when it holds none. */
export function PersonalBestBanner({ bests }: { bests: PersonalBestDetail[] }) {
  if (bests.length === 0) return null;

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
          {bests.map((best) => (
            <li key={best.distance} className="tabular-nums">
              <span className="font-semibold">{best.distance}</span> {formatEffortTime(best.timeS)}
              <span className="text-muted">
                {best.previousTimeS === null
                  ? ' (First recorded)'
                  : ` (${formatEffortTime(best.previousTimeS - best.timeS)} faster)`}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
