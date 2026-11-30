import { IconTrophy } from '@tabler/icons-react';
import type { PersonalBest } from '@/lib/api';

/** Trophy for a Workout that holds an all-time best; renders nothing otherwise. */
export function PersonalBestTrophy({ bests, className = '' }: { bests: PersonalBest[]; className?: string }) {
  if (bests.length === 0) return null;

  const label = `Personal best: ${bests.map((best) => best.distance).join(', ')}`;
  return (
    <span role="img" aria-label={label} title={label} className={`inline-flex text-ink dark:text-volt ${className}`}>
      <IconTrophy className="h-full w-full" aria-hidden="true" />
    </span>
  );
}
