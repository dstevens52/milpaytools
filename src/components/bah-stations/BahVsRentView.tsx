import Link from 'next/link';
import { Fragment } from 'react';
import { FaqSection, renderAnswer } from '@/components/FaqSection';
import { BahVsRentTable } from '@/components/bah-stations/BahVsRentTable';
import { CopyCredit } from '@/components/bah-stations/CopyCredit';
import { ReviewedBy } from '@/components/ReviewedBy';
import { RATE_PROTECTION_PROMOTION, RATE_PROTECTION_RULE } from '@/data/bah/rateProtection';
import { bahRankingImageUrl, bahRankingFilename } from '@/lib/bahRankingImage';
import {
  DTMO_BAH_URL,
  HUD_SAFMR_URL,
  bahVsRentCredit,
  bahVsRentExclusionNote,
  bahVsRentFaqs,
  bahVsRentH1,
  bahVsRentListNote,
  bahVsRentMethodology,
  bahVsRentRankedScope,
  bahVsRentScopeLine,
  bahVsRentSummary,
  formatGap,
  formatRatio,
  formatVsRentDollars,
  limitedDefinition,
  toVsRentTableRows,
  type BahVsRent,
  type BahVsRentRow,
} from '@/lib/calculations/bahVsRent';

/**
 * /bah/vs-rent page body (build W4). Every figure and sentence comes from the
 * BahVsRent object, so tests can render it under a mocked 2027 year
 * (tests/e2e/helpers/bahVsRentMock.ts).
 */

function breakable(name: string) {
  return name.split('/').map((part, i) => (
    <Fragment key={i}>
      {i > 0 && <>/<wbr /></>}
      {part}
    </Fragment>
  ));
}

function AreaName({ row }: { row: BahVsRentRow }) {
  return row.station ? (
    <Link href={`/bah/${row.station.slug}`} className="text-blue-700 underline hover:text-blue-800">
      {breakable(row.name)}
    </Link>
  ) : (
    <>{breakable(row.name)}</>
  );
}

function TopTable({ rows, caption, testId }: { rows: BahVsRentRow[]; caption: string; testId: string }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-zinc-200">
      <table className="w-full text-[13px] sm:text-sm" data-testid={testId}>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="bg-zinc-50 border-b border-zinc-200 text-left">
            <th scope="col" className="px-2 sm:px-3 py-2.5 font-semibold text-zinc-700">Area</th>
            <th scope="col" className="px-2 sm:px-3 py-2.5 font-semibold text-zinc-700 text-right">BAH</th>
            <th scope="col" className="px-2 sm:px-3 py-2.5 font-semibold text-zinc-700 text-right sm:whitespace-nowrap">2BR rent</th>
            <th scope="col" className="px-2 sm:px-3 py-2.5 font-semibold text-zinc-700 text-right sm:whitespace-nowrap">$ gap</th>
            <th scope="col" className="px-2 sm:px-3 py-2.5 font-semibold text-zinc-700 text-right sm:whitespace-nowrap">BAH ÷ rent</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.mha} className="border-b border-zinc-100 last:border-0" data-mha={r.mha}>
              <th scope="row" className="px-2 sm:px-3 py-2 text-left font-normal text-zinc-800">
                <AreaName row={r} />
              </th>
              <td className="px-2 sm:px-3 py-2 text-right tabular-nums text-zinc-900 whitespace-nowrap">{formatVsRentDollars(r.bah)}</td>
              <td className="px-2 sm:px-3 py-2 text-right tabular-nums text-zinc-600 whitespace-nowrap">{formatVsRentDollars(r.rent.median)}</td>
              <td className="px-2 sm:px-3 py-2 text-right tabular-nums text-zinc-700 whitespace-nowrap">{formatGap(r.gap)}</td>
              <td className="px-2 sm:px-3 py-2 text-right tabular-nums font-semibold text-zinc-900 whitespace-nowrap">{formatRatio(r.ratio)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ImageLink({ chart, year, label }: { chart: 'vs-rent-top' | 'vs-rent-bottom' | 'vs-rent'; year: string; label: string }) {
  return (
    <a
      href={bahRankingImageUrl(chart, year, true)}
      download={bahRankingFilename(chart, year)}
      className="font-medium text-red-700 underline hover:text-red-800"
      data-testid={`vs-rent-image-${chart}`}
    >
      {label}
    </a>
  );
}

export function BahVsRentView({ d, lastUpdatedLabel }: { d: BahVsRent; lastUpdatedLabel: string }) {
  const summary = bahVsRentSummary(d);
  const methodology = bahVsRentMethodology(d, `${RATE_PROTECTION_RULE} ${RATE_PROTECTION_PROMOTION}`);
  const credit = bahVsRentCredit();
  const exclusion = bahVsRentExclusionNote(d);

  return (
    <>
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="border-b border-zinc-200" style={{ background: 'linear-gradient(to bottom, #f2e8d8 0%, #faf8f5 100%)' }}>
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-7 pb-6">
          <div className="inline-flex items-center gap-2.5 mb-3 rounded-full bg-zinc-900 px-4 py-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 flex-none" aria-hidden="true" />
            <span className="text-[11px] font-semibold text-white uppercase tracking-wide">Official DTMO Rates · HUD Fair Market Rents</span>
          </div>
          <h1 className="text-[26px] sm:text-[34px] font-extrabold text-zinc-900 leading-tight tracking-tight mb-2">{bahVsRentH1(d.year)}</h1>
          <p className="text-sm text-zinc-700 mb-3" data-testid="vs-rent-scope">
            {bahVsRentScopeLine(d)}
          </p>
          <div className="space-y-2 max-w-3xl" data-testid="vs-rent-summary">
            {summary.map((s) => (
              <p key={s} className="text-[15px] text-zinc-800 leading-relaxed">
                {s}
              </p>
            ))}
          </div>
          <p className="text-xs text-zinc-600 mt-3" data-testid="vs-rent-source">
            {'Sources: '}
            <a href={DTMO_BAH_URL} target="_blank" rel="noopener noreferrer" className="underline text-blue-700 hover:text-blue-800">
              {`DTMO ${d.year} BAH rates`}
            </a>
            {', '}
            <a href={HUD_SAFMR_URL} target="_blank" rel="noopener noreferrer" className="underline text-blue-700 hover:text-blue-800">
              {`HUD FY${d.fmrYear} Small Area Fair Market Rents`}
            </a>
            {`. Last updated ${lastUpdatedLabel}.`}
          </p>
          <ReviewedBy path="/bah/vs-rent" className="text-zinc-600 mt-1" />
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
        {/* ── Top and bottom 10 ────────────────────────────────────────────── */}
        <div>
          <div className="grid gap-8 lg:grid-cols-2">
            <section aria-labelledby="top-h" className="min-w-0">
              <h2 id="top-h" className="text-xl font-semibold text-zinc-900 mb-1">
                {`Top ${d.top.length}: where BAH is highest relative to rent`}
              </h2>
              <p className="text-sm text-zinc-600 mb-3">{`E-5 with dependents, ${d.year} BAH ÷ HUD FY${d.fmrYear} 2-bedroom median. Monthly.`}</p>
              <TopTable rows={d.top} caption={`Highest ${d.year} BAH relative to HUD 2-bedroom median rent among ${bahVsRentRankedScope(d)}, E-5 with dependents`} testId="vs-rent-top" />
              <p className="text-xs mt-2">
                <ImageLink chart="vs-rent-top" year={d.year} label="Download this list as an image (PNG) →" />
              </p>
            </section>
            <section aria-labelledby="bottom-h" className="min-w-0">
              <h2 id="bottom-h" className="text-xl font-semibold text-zinc-900 mb-1">
                Where BAH stretches least
              </h2>
              <p className="text-sm text-zinc-600 mb-3">{`E-5 with dependents, ${d.year} BAH ÷ HUD FY${d.fmrYear} 2-bedroom median, lowest first. Monthly.`}</p>
              <TopTable rows={d.bottom} caption={`Lowest ${d.year} BAH relative to HUD 2-bedroom median rent among ${bahVsRentRankedScope(d)}, E-5 with dependents`} testId="vs-rent-bottom" />
              <p className="text-xs mt-2">
                <ImageLink chart="vs-rent-bottom" year={d.year} label="Download this list as an image (PNG) →" />
              </p>
            </section>
          </div>
          <p className="text-xs text-zinc-600 mt-4" data-testid="vs-rent-list-note">
            {bahVsRentListNote(d)}
          </p>
        </div>

        {/* ── Full table ───────────────────────────────────────────────────── */}
        <section aria-labelledby="all-h">
          <h2 id="all-h" className="text-xl font-semibold text-zinc-900 mb-1">
            {`All ${d.count} housing areas: ${d.year} BAH vs HUD 2-bedroom rent`}
          </h2>
          <p className="text-sm text-zinc-600 mb-3">
            {`Monthly BAH for an E-5 with dependents and the area's HUD FY${d.fmrYear} 2-bedroom median, sorted by BAH ÷ rent. Sort by $ gap or area name with the column buttons. Areas with a MilPayTools station page link to it.`}
          </p>
          <BahVsRentTable rows={toVsRentTableRows(d.rows)} year={d.year} fmrYear={d.fmrYear} />
          <p className="text-xs text-zinc-600 mt-2" data-testid="vs-rent-limited-key">
            {limitedDefinition()}
          </p>
          {exclusion && (
            <p className="text-xs text-zinc-600 mt-2" data-testid="vs-rent-exclusions">
              {exclusion}
            </p>
          )}
        </section>

        {/* ── Methodology ──────────────────────────────────────────────────── */}
        <section aria-labelledby="method-h" className="rounded-lg border border-zinc-200 bg-white p-5" data-testid="vs-rent-methodology">
          <h2 id="method-h" className="text-xl font-semibold text-zinc-900 mb-3">
            Methodology and limits
          </h2>
          <div className="space-y-3">
            {methodology.map((m) => (
              <div key={m.id} data-method={m.id}>
                <h3 className="text-sm font-semibold text-zinc-900">{m.heading}</h3>
                <p className="text-sm text-zinc-700 leading-relaxed">{renderAnswer(m.text)}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── FAQ (one array: visible list + FAQPage schema) ───────────────── */}
        <FaqSection faqs={bahVsRentFaqs(d)} />

        {/* ── Use this data ────────────────────────────────────────────────── */}
        <section aria-labelledby="use-h" className="rounded-lg bg-zinc-50 border border-zinc-200 p-5" data-testid="vs-rent-use">
          <h2 id="use-h" className="text-lg font-semibold text-zinc-900 mb-2">
            Use this data
          </h2>
          <p className="text-sm text-zinc-700 mb-3">
            {"You're welcome to quote or republish these figures with a credit and a link to this page. "}
            <ImageLink chart="vs-rent" year={d.year} label="Download the summary image" />
            {'. For how BAH itself changed this year, see '}
            <Link href="/bah/changes" className="text-blue-700 underline hover:text-blue-800">
              {`${d.year} BAH changes by housing area`}
            </Link>
            .
          </p>
          <CopyCredit text={credit.text} html={credit.html} />
        </section>

        <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 text-xs text-slate-500 leading-relaxed">
          <p className="font-semibold text-slate-600 mb-1">Disclaimer</p>
          <p>
            {`These are DTMO's published BAH rates and HUD's published Fair Market Rents, compared for education. HUD Fair Market Rent is a rent standard, not a measure of what any home costs. Your BAH depends on your duty station, pay grade and dependency status; verify it with your finance office or `}
            <a href={DTMO_BAH_URL} target="_blank" rel="noopener noreferrer" className="underline text-blue-700 hover:text-blue-800">
              DTMO
            </a>
            . MilPayTools is not affiliated with the Department of Defense or HUD.
          </p>
        </div>
      </div>
    </>
  );
}
