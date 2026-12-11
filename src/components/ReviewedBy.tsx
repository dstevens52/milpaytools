import Link from 'next/link';
import { REVIEWER, reviewDateFor } from '@/data/reviewedBy';
import { formatReviewedDate } from '@/data/lastReviewed';

/**
 * "Reviewed by Lt. Col. Ryan Durand, USAF/USSF (Ret.) · December 11, 2026"
 * under a content page's H1. The date comes from src/data/reviewedBy.ts, never
 * from the page. No hooks: it renders the same on the server and inside the
 * client station templates.
 *
 * tone: 'light' on white/zinc heroes, 'dark' on the photo heroes.
 */
export function ReviewedBy({
  path,
  tone = 'light',
  className = '',
}: {
  path: string;
  tone?: 'light' | 'dark';
  className?: string;
}) {
  const color = tone === 'dark' ? 'text-white/70' : 'text-zinc-500';
  const link =
    tone === 'dark'
      ? 'font-medium text-white/85 underline underline-offset-2 hover:text-white'
      : 'font-medium text-zinc-700 underline underline-offset-2 hover:text-red-700';
  return (
    <p className={`text-xs leading-4 ${color} ${className}`.trim()} data-testid="reviewed-by">
      {'Reviewed by '}
      <Link href={REVIEWER.url} className={link}>
        {`${REVIEWER.rank} ${REVIEWER.name}`}
      </Link>
      {`, ${REVIEWER.service} `}
      <span className="whitespace-nowrap">{`· ${formatReviewedDate(reviewDateFor(path))}`}</span>
    </p>
  );
}
