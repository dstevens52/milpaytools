import { DATA_AS_OF } from '@/data/constants';

interface Props {
  source: string;
  /** Replaces "Data current as of {DATA_AS_OF}" (e.g. the VA calculator once the 2027 VA table is live). */
  lead?: string | null;
}

export function DataCurrencyBadge({ source, lead }: Props) {
  return (
    <p className="mt-3 text-sm text-zinc-500">
      {lead ?? `Data current as of ${DATA_AS_OF}`} &bull; {source}
    </p>
  );
}
