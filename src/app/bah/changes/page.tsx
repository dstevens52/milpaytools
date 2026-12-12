import type { Metadata } from 'next';
import Link from 'next/link';
import { JsonLdScript } from '@/components/JsonLdScript';
import { ReviewedBy } from '@/components/ReviewedBy';
import { FaqSection } from '@/components/FaqSection';
import { BaseNames, breakable } from '@/components/bah-stations/BahAreaLabel';
import { BahChangesTable } from '@/components/bah-stations/BahChangesTable';
import { breadcrumbListSchema, reviewedWebPageSchema } from '@/lib/schema';
import { ogImage } from '@/lib/og';
import { formatBahDate } from '@/data/bah/midYear';
import { currentBahChanges } from '@/lib/calculations/bahChangesData';
import { currentBahRegions } from '@/lib/calculations/bahRegionsData';
import { bahRegionsLead, bahRegionsNote, bahRegionsQuarters, bahRegionsStates } from '@/lib/calculations/bahRegions';
import { HUD_SAFMR_URL } from '@/lib/calculations/bahVsRent';
import { bahRankingFilename, bahRankingImageUrl } from '@/lib/bahRankingImage';
import { BahYearLookup, type BahYearLookupInitial } from '@/components/bah-stations/BahYearLookup';
import {
  CURRENT_BAH_YEAR,
  PRIOR_BAH_YEAR,
  getLocationDisplayName,
  getMHACode,
  getMHARates,
  getMHARatesForYear,
  mhaForZipInYear,
} from '@/lib/calculations/bah';
import { getStationPagesForZip } from '@/data/bah/mhaToStationPage';
import { BAH_MID_YEAR_CHANGES_BY_YEAR } from '@/data/bah/registry';
import { DUTY_STATIONS } from '@/data/duty-stations/stations';
import { KEY_DATES_2027, weekdayDate } from '@/data/calendar-2027';
import { formatIsoDate } from '@/lib/calculations/payRaise';
import {
  BAH_CHANGES_PATH,
  DTMO_BAH_LOOKUP_URL,
  bahChangesDatasetSchema,
  bahChangesDescription,
  bahChangesAllHeading,
  bahChangesAllIntro,
  bahChangesDecreasesHeading,
  bahChangesFaqs,
  bahChangesH1,
  bahChangesIncreasesHeading,
  bahChangesLead,
  bahChangesLookupHeading,
  bahChangesLookupHelp,
  bahLookupSignupYear,
  bahChangesShortName,
  bahChangesProtectionText,
  bahChangesTitle,
  bahChangesCcgNote,
  bahCcgIntro,
  bahCcgSummary,
  bahChangesCountsNote,
  bahChangesRegionsHeading,
  BAH_CCG_HEADING,
  ccgTierName,
  isCountyCostGroup,
  bahChangesUnrankedNote,
  DTMO_CCG_FAQ,
  formatChangeDollars,
  formatChangePct,
  formatRate,
  shownStations,
  toTableRows,
  type BahChangeRow,
  type BahChangesPaydays,
} from '@/lib/calculations/bahChanges';

// Static route; /bah/[slug] has dynamicParams = false and no station slug is
// "changes" (tests/e2e/bah-changes-unit.spec.ts). Every figure comes from the
// BAH registry through currentBahChanges(): BAH_YEAR vs BAH_PRIOR_YEAR.

const C = currentBahChanges();
const REGIONS = currentBahRegions();
/** Named housing areas (the full table) and county cost groups (their own table, by tier). */
const NAMED_ROWS = C.rows.filter((r) => !isCountyCostGroup(r.mha));
const CCG_ROWS = C.rows.filter((r) => isCountyCostGroup(r.mha)).sort((a, b) => a.mha.localeCompare(b.mha));
const TITLE = bahChangesTitle(C);
const H1 = bahChangesH1(C.year);
const DESC = bahChangesDescription(C);
const SHORT_NAME = bahChangesShortName(C.year);
const OG = ogImage({ type: 'guide', title: SHORT_NAME, sub: `Every military housing area, ${C.priorYear} → ${C.year}` });

/**
 * The lookup's server-rendered default: Fort Hood, E-5 with dependents (Dan,
 * 2026-12-10: closest big station to the national average; never picked by
 * direction of change). Same bah.ts functions and fields as /api/bah/lookup, so
 * the client's own lookups for other ZIPs return the same shape.
 */
const LOOKUP_DEFAULT_SLUG = 'fort-hood';

function lookupInitial(): BahYearLookupInitial {
  const station = DUTY_STATIONS.find((s) => s.slug === LOOKUP_DEFAULT_SLUG);
  if (!station) throw new Error(`/bah/changes lookup: no station ${LOOKUP_DEFAULT_SLUG}`);
  const zip = station.zip;
  const mha = getMHACode(zip);
  const priorMha = mhaForZipInYear(zip, PRIOR_BAH_YEAR);
  if (!mha || !priorMha) throw new Error(`/bah/changes lookup: ${zip} has no ${CURRENT_BAH_YEAR}/${PRIOR_BAH_YEAR} MHA`);
  const base = {
    valid: true,
    territory: false,
    mha,
    locationName: getLocationDisplayName(zip),
    stationPages: getStationPagesForZip(zip),
  };
  return {
    zip,
    stationName: station.name,
    current: { ...base, ratesW: getMHARates(mha, true), ratesWO: getMHARates(mha, false) },
    prior: {
      ...base,
      ratesW: getMHARatesForYear(priorMha, true, PRIOR_BAH_YEAR),
      ratesWO: getMHARatesForYear(priorMha, false, PRIOR_BAH_YEAR),
      ratesYear: PRIOR_BAH_YEAR,
    },
  };
}

/** MHAs whose prior-year rate was a DTMO temporary increase. */
const TEMPORARY_PRIOR_MHAS = Object.values(BAH_MID_YEAR_CHANGES_BY_YEAR[PRIOR_BAH_YEAR] ?? {})
  .filter((c) => c.temporary)
  .map((c) => c.mhaCode);

/** Payday facts for the "take effect" FAQ: the site's 2027 pay-dates data, only for 2027 rates. */
const PAYDAYS: BahChangesPaydays | null =
  C.year === '2027'
    ? {
        firstPayday: weekdayDate(KEY_DATES_2027.firstPayday2027),
        firstPaydayCovers: KEY_DATES_2027.firstPayday2027Covers,
        lastPriorPayday: formatIsoDate(KEY_DATES_2027.lastPayday2026),
        lastPriorPaydayCovers: KEY_DATES_2027.lastPayday2026Covers,
      }
    : null;

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESC,
  alternates: { canonical: BAH_CHANGES_PATH },
  openGraph: {
    title: `${TITLE} | MilPayTools`,
    description: DESC,
    type: 'website',
    url: BAH_CHANGES_PATH,
    siteName: 'MilPayTools',
    images: OG,
  },
  twitter: {
    card: 'summary_large_image',
    title: `${TITLE} | MilPayTools`,
    description: DESC,
    images: OG,
  },
};

/** Jump links under the lead (plain anchors, as on /pay/raise). */
const JUMP_LINKS = [
  { href: '#lookup', label: 'Look up' },
  { href: '#increases-h', label: 'Biggest changes' },
  { href: '#regions', label: 'By region' },
  { href: '#all-h', label: 'All areas' },
  { href: '#faq', label: 'FAQ' },
];

/** The housing-area name, linked to its first station page ("Largest changes" tile). */
function AreaName({ row }: { row: BahChangeRow }) {
  return (
    <>
      {row.station ? (
        <Link href={`/bah/${row.station.slug}`} className="text-link underline hover:text-link-hover">
          {breakable(row.name)}
        </Link>
      ) : (
        breakable(row.name)
      )}
      {row.note && <sup className="text-amber-700 ml-0.5">†</sup>}
    </>
  );
}

/** A top-10 row: base names first when the area has station pages, else the area name (no link). */
function TopRowName({ row }: { row: BahChangeRow }) {
  const stations = shownStations(row);
  return stations ? <BaseNames stations={stations} area={row.name} /> : <>{breakable(row.name)}</>;
}

function TopTable({ rows, caption, testId }: { rows: BahChangeRow[]; caption: string; testId: string }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-zinc-200">
      <table className="w-full text-[13px] sm:text-sm" data-testid={testId}>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="bg-zinc-50 border-b border-zinc-200 text-left">
            <th scope="col" className="px-2 sm:px-3 py-2.5 font-semibold text-zinc-700">Area</th>
            <th scope="col" className="px-2 sm:px-3 py-2.5 font-semibold text-zinc-700 text-right">{C.priorYear}</th>
            <th scope="col" className="px-2 sm:px-3 py-2.5 font-semibold text-zinc-700 text-right">{C.year}</th>
            <th scope="col" className="px-2 sm:px-3 py-2.5 font-semibold text-zinc-700 text-right sm:whitespace-nowrap">$ change</th>
            <th scope="col" className="px-2 sm:px-3 py-2.5 font-semibold text-zinc-700 text-right sm:whitespace-nowrap">% change</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.mha} className="border-b border-zinc-100 last:border-0" data-mha={r.mha}>
              <th scope="row" className="px-2 sm:px-3 py-2 text-left font-normal text-zinc-800">
                <TopRowName row={r} />
              </th>
              <td className="px-2 sm:px-3 py-2 text-right tabular-nums text-zinc-600 whitespace-nowrap">{formatRate(r.prior!)}</td>
              <td className="px-2 sm:px-3 py-2 text-right tabular-nums text-zinc-900 whitespace-nowrap">{formatRate(r.current)}</td>
              <td className={`px-2 sm:px-3 py-2 text-right tabular-nums whitespace-nowrap ${r.abs! > 0 ? 'text-green-700' : 'text-down'}`}>
                {formatChangeDollars(r.abs!)}
              </td>
              <td className={`px-2 sm:px-3 py-2 text-right tabular-nums whitespace-nowrap ${r.pct! > 0 ? 'text-green-700' : 'text-down'}`}>
                {formatChangePct(r.pct!)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** % change, green up / red down (as the other tables). */
function pctColor(pct: number): string {
  const shown = formatChangePct(pct);
  return shown.startsWith('+') ? 'text-green-700' : shown.startsWith('−') ? 'text-down' : 'text-zinc-700';
}

function RegionsSection() {
  const rent = REGIONS.rentYears;
  const states = bahRegionsStates(REGIONS);
  const th = 'px-1.5 sm:px-3 py-2.5 font-semibold text-zinc-700';
  const td = 'px-1.5 sm:px-3 py-2 text-right tabular-nums whitespace-nowrap';
  return (
    <section aria-labelledby="regions" data-testid="bah-regions">
      <h2 id="regions" className="text-xl font-semibold text-zinc-900 mb-1 scroll-mt-20">
        {bahChangesRegionsHeading(C.year)}
      </h2>
      <p className="text-sm text-zinc-800 leading-relaxed mb-3 max-w-3xl" data-testid="bah-regions-lead">
        {bahRegionsLead(REGIONS)}
      </p>
      <div className="overflow-x-auto rounded-lg border border-zinc-200">
        <table className="w-full text-xs sm:text-sm" data-testid="bah-regions-table">
          <caption className="sr-only">{`Median BAH change by region, ${C.priorYear} to ${C.year}, E-5 with dependents`}</caption>
          <thead>
            <tr className="bg-zinc-50 border-b border-zinc-200 text-left align-bottom">
              <th scope="col" className={th}>Region</th>
              <th scope="col" className={`${th} text-right`}>Housing areas</th>
              <th scope="col" className={`${th} text-right`}>Median change</th>
              <th scope="col" className={`${th} text-right`}>Up</th>
              <th scope="col" className={`${th} text-right`}>Down</th>
              {rent && (
                <th scope="col" className={`${th} text-right`}>{`HUD 2-bedroom rent, FY${rent.prior} → FY${rent.current}`}</th>
              )}
            </tr>
          </thead>
          <tbody>
            {REGIONS.regions.map((r) => (
              <tr key={r.region} className="border-b border-zinc-100 last:border-0" data-region={r.region}>
                <th scope="row" className="px-1.5 sm:px-3 py-2 text-left font-normal text-zinc-800">{r.region}</th>
                <td className={`${td} text-zinc-900`}>{r.count}</td>
                <td className={`${td} font-semibold ${pctColor(r.medianPct)}`}>{formatChangePct(r.medianPct)}</td>
                <td className={`${td} text-zinc-900`}>{r.up}</td>
                <td className={`${td} text-zinc-900`}>{r.down}</td>
                {rent && <td className={`${td} text-zinc-900`}>{formatChangePct(r.rentMedianPct!)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-zinc-800 mt-3" data-testid="bah-regions-quarters">{bahRegionsQuarters(REGIONS)}</p>
      {states && <p className="text-sm text-zinc-800 mt-2" data-testid="bah-regions-states">{states}</p>}
      <p className="text-xs text-zinc-600 mt-2 leading-relaxed" data-testid="bah-regions-note">
        {`${bahRegionsNote(REGIONS)} Source: `}
        <a href={DTMO_BAH_LOOKUP_URL} target="_blank" rel="noopener noreferrer" className="underline text-link hover:text-link-hover">
          {`DTMO ${C.priorYear} and ${C.year} BAH rates`}
        </a>
        {rent && (
          <>
            {'; '}
            <a href={HUD_SAFMR_URL} target="_blank" rel="noopener noreferrer" className="underline text-link hover:text-link-hover">
              {`HUD FY${rent.prior} and FY${rent.current} Small Area Fair Market Rents`}
            </a>
          </>
        )}
        .
      </p>
    </section>
  );
}

/** County cost groups in tier order. Neutral colors: a tier's change compares different counties. */
function CountyCostGroups() {
  const intro = bahCcgIntro(C);
  const note = bahChangesCcgNote(C);
  const th = 'px-2 sm:px-3 py-2.5 font-semibold text-zinc-700';
  const td = 'px-2 sm:px-3 py-2 text-right tabular-nums whitespace-nowrap';
  return (
    <section aria-labelledby="ccg-h" data-testid="bah-ccg">
      <h2 id="ccg-h" className="text-xl font-semibold text-zinc-900 mb-1">{BAH_CCG_HEADING}</h2>
      <p className="text-sm text-zinc-800 leading-relaxed mb-2 max-w-3xl" data-testid="bah-ccg-intro">
        {intro.before}
        <a href={DTMO_CCG_FAQ.url} target="_blank" rel="noopener noreferrer" title={DTMO_CCG_FAQ.label} className="underline text-link hover:text-link-hover">
          {intro.linkText}
        </a>
        {intro.after}
      </p>
      <p className="text-sm mb-3">
        <Link href="/bah" className="font-semibold text-link underline hover:text-link-hover" data-testid="bah-ccg-calculator-link">
          {"Find your ZIP's tier: BAH calculator →"}
        </Link>
      </p>
      {note && <p className="text-sm text-zinc-700 mb-2" data-testid="bah-changes-ccg-note">{note}</p>}
      {/* Collapsed, but every row stays in the server HTML. */}
      <details className="max-w-2xl" data-testid="bah-ccg-details">
        <summary className="cursor-pointer rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm font-semibold text-zinc-800 hover:bg-zinc-100">
          {bahCcgSummary(C)}
        </summary>
        <div className="mt-2 overflow-x-auto rounded-lg border border-zinc-200">
          <table className="w-full text-[13px] sm:text-sm" data-testid="bah-ccg-table">
            <caption className="sr-only">{`County cost group BAH by tier, ${C.priorYear} and ${C.year}, E-5 with dependents. Monthly rates.`}</caption>
            <thead>
              <tr className="bg-zinc-50 border-b border-zinc-200 text-left">
                <th scope="col" className={th}>Tier</th>
                <th scope="col" className={`${th} text-right`}>{C.priorYear}</th>
                <th scope="col" className={`${th} text-right`}>{C.year}</th>
                <th scope="col" className={`${th} text-right`}>Change</th>
              </tr>
            </thead>
            <tbody>
              {CCG_ROWS.map((r) => (
                <tr key={r.mha} id={`mha-${r.mha}`} className="border-b border-zinc-100 last:border-0 target:bg-amber-50" data-mha={r.mha}>
                  <th scope="row" className="px-2 sm:px-3 py-2 text-left font-normal text-zinc-800">
                    {ccgTierName(r.mha)} <span className="text-xs text-zinc-500">{r.mha}</span>
                  </th>
                  <td className={`${td} text-zinc-600`}>{r.prior === null ? '—' : formatRate(r.prior)}</td>
                  <td className={`${td} text-zinc-900`}>{formatRate(r.current)}</td>
                  <td className={`${td} text-zinc-700`}>
                    {r.abs === null ? 'new' : `${formatChangeDollars(r.abs)} (${formatChangePct(r.pct!)})`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-zinc-500 mt-2">Monthly BAH for an E-5 with dependents.</p>
      </details>
    </section>
  );
}

function Notes({ rows }: { rows: BahChangeRow[] }) {
  const noted = rows.filter((r) => r.note);
  if (noted.length === 0) return null;
  return (
    <ul className="text-xs text-zinc-600 mt-2 space-y-1" data-testid="bah-changes-notes">
      {noted.map((r) => (
        <li key={r.mha}>
          <sup className="text-amber-700">†</sup> {`${r.name}: ${r.note!.text}`}
        </li>
      ))}
    </ul>
  );
}

export default function BahChangesPage() {
  const faqs = bahChangesFaqs(C, undefined, PAYDAYS);
  const lead = bahChangesLead(C);
  const protection = bahChangesProtectionText(C);
  const inc = C.largestIncrease;
  const dec = C.largestDecrease;
  const unrankedNote = bahChangesUnrankedNote(C);

  return (
    <>
      <JsonLdScript
        schema={breadcrumbListSchema([
          { name: 'Home', url: '/' },
          { name: 'BAH Calculator', url: '/bah' },
          { name: SHORT_NAME, url: BAH_CHANGES_PATH },
        ])}
      />
      <JsonLdScript schema={bahChangesDatasetSchema(C)} />
      <JsonLdScript schema={reviewedWebPageSchema({ name: TITLE, url: BAH_CHANGES_PATH })} />

      {/* ── Hero ────────────────────────────────────────────────────────── */}
      <section
        className="border-b border-zinc-200"
        style={{ background: 'linear-gradient(to bottom, #f2e8d8 0%, #faf8f5 100%)' }}
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-7 pb-6">
          <div className="inline-flex items-center gap-2.5 mb-3 rounded-full bg-zinc-900 px-4 py-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 flex-none" aria-hidden="true" />
            <span className="text-[11px] font-semibold text-white uppercase tracking-wide">
              Free · No Account · Official DTMO Rates
            </span>
          </div>
          <h1 className="text-[26px] sm:text-[34px] font-extrabold text-zinc-900 leading-tight tracking-tight mb-2">
            {H1}
          </h1>
          <p className="text-sm sm:text-[15px] text-zinc-800 leading-relaxed mb-3 max-w-3xl" data-testid="bah-changes-lead">
            {lead.before}
            {lead.linkText && lead.sourceUrl && (
              <a href={lead.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline text-link hover:text-link-hover">
                {lead.linkText}
              </a>
            )}
            {lead.after}
          </p>
          <ReviewedBy path={BAH_CHANGES_PATH} className="mb-3" />
          <nav aria-label="On this page" className="text-sm" data-testid="bah-changes-jump-links">
            {JUMP_LINKS.map((l, i) => (
              <span key={l.href}>
                {i > 0 && <span className="text-zinc-400" aria-hidden="true">{' · '}</span>}
                <a href={l.href} className="whitespace-nowrap font-medium text-link underline-offset-2 underline hover:text-link-hover">
                  {l.label}
                </a>
              </span>
            ))}
          </nav>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
        {/* ── Look up your rate (server-rendered default, client lookups) ─── */}
        <section id="lookup" aria-labelledby="lookup-h" className="scroll-mt-20">
          <h2 id="lookup-h" className="text-xl font-semibold text-zinc-900 mb-1">
            {bahChangesLookupHeading(C.year)}
          </h2>
          <p className="text-sm text-zinc-600 mb-3" data-testid="bah-changes-lookup-help">{bahChangesLookupHelp(C)}</p>
          <BahYearLookup
            year={C.year}
            priorYear={C.priorYear}
            initial={lookupInitial()}
            temporaryPriorMhas={TEMPORARY_PRIOR_MHAS}
            signupYear={bahLookupSignupYear(C.year)}
          />
        </section>

        {/* ── Stats ───────────────────────────────────────────────────────── */}
        <div>
          <div className="grid gap-3 sm:grid-cols-3" data-testid="bah-changes-tiles">
            <div className="rounded-lg border border-zinc-200 bg-white p-4" data-testid="bah-changes-tile-national">
              <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500 mb-1">DoD national average</p>
              {C.release ? (
                <>
                  <p className="text-2xl font-extrabold text-zinc-900">{`${C.release.avgIncreasePct < 0 ? '−' : '+'}${Math.abs(C.release.avgIncreasePct)}%`}</p>
                  <p className="text-xs text-zinc-600 mt-1">
                    {`DoD's average increase for ${C.year}, all pay grades. `}
                    <a href={C.release.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline text-link hover:text-link-hover">
                      {C.release.sourceLabel}
                    </a>
                  </p>
                </>
              ) : (
                <p className="text-sm text-zinc-700">{`DoD's ${C.year} release isn't in our record yet.`}</p>
              )}
            </div>
            <div className="rounded-lg border border-zinc-200 bg-white p-4" data-testid="bah-changes-tile-counts">
              <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500 mb-1">{`Areas, E-5 with dependents`}</p>
              <p className="text-base font-bold text-zinc-900 leading-snug">
                <span className="text-green-700 whitespace-nowrap">{`${C.named.up} up`}</span>
                {' · '}
                <span className="text-zinc-700 whitespace-nowrap">{`${C.named.same} unchanged`}</span>
                {' · '}
                <span className="text-down whitespace-nowrap">{`${C.named.down} down`}</span>
              </p>
              <p className="text-xs text-zinc-600 mt-1">
                {bahChangesCountsNote(C)}
                {C.noPrior > 0 && ` ${C.noPrior} new this year.`}
              </p>
            </div>
            <div className="rounded-lg border border-zinc-200 bg-white p-4" data-testid="bah-changes-tile-largest">
              <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500 mb-1">Largest changes</p>
              {inc && (
                <p className="text-sm text-zinc-800">
                  <span className="font-semibold text-green-700">{`${formatChangeDollars(inc.abs!)} (${formatChangePct(inc.pct!)})`}</span>{' '}
                  <AreaName row={inc} />
                </p>
              )}
              {dec && (
                <p className="text-sm text-zinc-800 mt-1">
                  <span className="font-semibold text-down">{`${formatChangeDollars(dec.abs!)} (${formatChangePct(dec.pct!)})`}</span>{' '}
                  <AreaName row={dec} />
                </p>
              )}
              <p className="text-xs text-zinc-600 mt-1">{`Monthly, by % change.${unrankedNote ? " Areas DTMO changed mid-year aren't ranked." : ''}`}</p>
            </div>
          </div>
          {unrankedNote && (
            <p className="text-xs text-zinc-600 mt-2" data-testid="bah-changes-unranked">
              <sup className="text-amber-700">†</sup> {unrankedNote}
            </p>
          )}
        </div>

        {/* ── Top 10s ─────────────────────────────────────────────────────── */}
        <div>
          <div className="grid gap-8 lg:grid-cols-2">
            <section aria-labelledby="increases-h" className="min-w-0">
              <h2 id="increases-h" className="text-xl font-semibold text-zinc-900 mb-1 scroll-mt-20">
                {bahChangesIncreasesHeading(C.year)}
              </h2>
              <p className="text-sm text-zinc-600 mb-3">{`Top ${C.topIncreases.length} areas, E-5 with dependents, by % change from ${C.priorYear}. Monthly rates.`}</p>
              <TopTable rows={C.topIncreases} caption={`Largest BAH increases, ${C.priorYear} to ${C.year}, E-5 with dependents`} testId="bah-changes-top-increases" />
            </section>

            <section aria-labelledby="decreases-h" className="min-w-0">
              <h2 id="decreases-h" className="text-xl font-semibold text-zinc-900 mb-1">
                {bahChangesDecreasesHeading(C.year)}
              </h2>
              <p className="text-sm text-zinc-600 mb-3">{`Top ${C.topDecreases.length} areas, E-5 with dependents, by % change from ${C.priorYear}. Monthly rates.`}</p>
              <TopTable rows={C.topDecreases} caption={`Largest BAH decreases, ${C.priorYear} to ${C.year}, E-5 with dependents`} testId="bah-changes-top-decreases" />
            </section>
          </div>
          {/* Full width under both tables, so neither column is left blank. */}
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 mt-6" role="note" data-testid="bah-changes-protection">
            <p className="text-sm font-semibold text-zinc-900 mb-1">Already stationed in an area that went down?</p>
            <p className="text-sm text-zinc-800 leading-relaxed">{protection.join(' ')}</p>
            <p className="text-sm mt-2">
              <Link href="/bah" className="font-semibold text-link underline hover:text-link-hover">
                Look up your BAH by ZIP code and pay grade →
              </Link>
            </p>
          </div>
          <p className="text-xs mt-3" data-testid="bah-changes-image-link">
            <a
              href={bahRankingImageUrl('changes', C.year, true)}
              download={bahRankingFilename('changes', C.year)}
              className="font-medium text-link underline hover:text-link-hover"
            >
              Download the top 10 increases and decreases as an image (PNG) →
            </a>
          </p>
        </div>

        {/* ── By region ───────────────────────────────────────────────────── */}
        <RegionsSection />

        {/* ── Every named housing area (server-rendered in full) ──────────── */}
        <section aria-labelledby="all-h">
          <h2 id="all-h" className="text-xl font-semibold text-zinc-900 mb-1 scroll-mt-20">
            {bahChangesAllHeading(C)}
          </h2>
          <p className="text-sm text-zinc-600 mb-3" data-testid="bah-changes-all-intro">{bahChangesAllIntro(C)}</p>
          <BahChangesTable rows={toTableRows(NAMED_ROWS)} year={C.year} priorYear={C.priorYear} />
          <Notes rows={NAMED_ROWS} />
          <p className="text-xs text-zinc-500 mt-2">
            Source:{' '}
            <a href={DTMO_BAH_LOOKUP_URL} target="_blank" rel="noopener noreferrer" className="text-link underline hover:text-link-hover">
              DTMO BAH rates
            </a>
            {`, ${C.priorYear} and ${C.year} rate files. Rates take effect January 1.`}
          </p>
        </section>

        {CCG_ROWS.length > 0 && <CountyCostGroups />}

        {/* ── FAQ (one array: visible list + FAQPage schema) ──────────────── */}
        <div id="faq" className="scroll-mt-20">
          <FaqSection faqs={faqs} />
        </div>

        <section className="rounded-lg bg-zinc-50 border border-zinc-200 p-5">
          <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wide mb-3">Related</p>
          <ul className="space-y-2 text-sm">
            <li>
              <Link href="/bah" className="text-link underline hover:text-link-hover">BAH Calculator</Link>{' '}
              <span className="text-zinc-500">{`— your ${C.year} rate by ZIP code, pay grade and dependency status`}</span>
            </li>
            <li>
              <Link href="/bah#stations" className="text-link underline hover:text-link-hover">BAH by duty station</Link>{' '}
              <span className="text-zinc-500">— every grade, with and without dependents, for major installations</span>
            </li>
            <li>
              <Link href="/bah/vs-rent" className="text-link underline hover:text-link-hover" data-testid="bah-changes-vs-rent-link">BAH vs local rent</Link>{' '}
              <span className="text-zinc-500">{`— ${C.year} BAH compared with HUD 2-bedroom rent in every housing area`}</span>
            </li>
            <li>
              <Link href="/pay/raise" className="text-link underline hover:text-link-hover">2027 Military Pay Raise</Link>{' '}
              <span className="text-zinc-500">— 2027 basic pay and the key dates calendar</span>
            </li>
          </ul>
        </section>

        <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 text-xs text-slate-500 leading-relaxed">
          <p className="font-semibold text-slate-600 mb-1">Disclaimer</p>
          <p>
            {`These are DTMO's published BAH rates, shown for education. Your BAH depends on your duty station, pay grade and dependency status; verify it with your finance office or the `}
            <a href={DTMO_BAH_LOOKUP_URL} target="_blank" rel="noopener noreferrer" className="underline text-link hover:text-link-hover">
              DTMO BAH Rate Lookup
            </a>
            . MilPayTools is not affiliated with the Department of Defense.
          </p>
          {C.release && (
            <p className="mt-2">{`DoD's ${C.year} release: ${formatBahDate(C.release.releasedDate)}.`}</p>
          )}
        </div>
      </div>
    </>
  );
}
