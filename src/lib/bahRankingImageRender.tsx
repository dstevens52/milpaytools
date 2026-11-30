/**
 * Renders the ranking share images (build W4) from RankingImageData. Kept out of
 * the route so tests can render every chart in-process, including under a
 * mocked 2027 year.
 *
 * Same design language as the station share images (src/lib/bahShareImageRender.tsx)
 * and /api/og: navy ground, red top bar, Inter from the committed font files.
 * Every figure is shown in one neutral color: a decrease or a ratio below 1 is
 * shown plainly, not styled as bad news.
 *
 * Satori rules: every element with children needs display:flex, and each text
 * chunk is ONE string.
 */

import { ImageResponse } from 'next/og';
import fs from 'node:fs';
import path from 'node:path';
import { BAH_RANKING_CHARTS, type RankingImageData, type RankingImageSection } from '@/lib/bahRankingImage';

const NAVY = '#0F1B2D';
const CARD_FILL = '#16263D';
const CARD_BORDER = '#2C405C';
const RED = '#B91C1C';
const SLATE_MUTED = '#8CA0B8';
const SLATE_LIGHT = '#C9D6E4';

const interRegular = fs.readFileSync(path.join(process.cwd(), 'src/app/api/og/fonts/Inter-Regular.ttf'));
const interBold = fs.readFileSync(path.join(process.cwd(), 'src/app/api/og/fonts/Inter-Bold.ttf'));

function BrandRow() {
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: '24px' }}>
      <div style={{ fontSize: '28px', fontWeight: 700, color: RED, letterSpacing: '0.06em' }}>MILPAYTOOLS</div>
      <div style={{ fontSize: '22px', fontWeight: 400, color: SLATE_MUTED }}>milpaytools.com</div>
    </div>
  );
}

const ellipsis = { overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' } as const;

/** compact = preview (side by side); dense = a portrait with two stacked lists. */
function Section({ s, compact, dense }: { s: RankingImageSection; compact: boolean; dense: boolean }) {
  const font = compact ? 24 : dense ? 25 : 28;
  const cellWidth = compact ? 90 : s.columns.length > 2 ? 135 : 150;
  const padY = compact ? 9 : dense ? 6 : 14;
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        // Side by side in the preview; stacked at natural height in the portrait.
        flex: compact ? 1 : 'none',
        minWidth: 0,
        background: CARD_FILL,
        border: `2px solid ${CARD_BORDER}`,
        borderRadius: '20px',
        padding: compact ? '16px 22px 10px' : dense ? '14px 34px 6px' : '20px 34px 12px',
      }}
    >
      <div
        style={{
          display: 'flex',
          fontSize: compact ? '19px' : '21px',
          fontWeight: 700,
          color: SLATE_MUTED,
          letterSpacing: '0.04em',
          paddingBottom: '10px',
          borderBottom: `2px solid ${CARD_BORDER}`,
        }}
      >
        <div style={{ display: 'flex', flex: 1 }}>{s.title}</div>
        {s.columns.map((c) => (
          <div key={c} style={{ display: 'flex', width: `${cellWidth}px`, justifyContent: 'flex-end' }}>
            {c.toUpperCase()}
          </div>
        ))}
      </div>
      {s.rows.map((r, i) => (
        <div
          key={`${r.name}-${i}`}
          style={{
            display: 'flex',
            alignItems: 'baseline',
            padding: `${padY}px 0`,
            borderBottom: i === s.rows.length - 1 ? 'none' : `1px solid ${CARD_BORDER}`,
            fontSize: `${font}px`,
          }}
        >
          <div style={{ display: 'flex', flex: 1, minWidth: 0, fontWeight: 700, color: '#FFFFFF' }}>
            <div style={{ display: 'flex', ...ellipsis }}>{`${i + 1}. ${r.name}`}</div>
          </div>
          {r.cells.map((c, j) => (
            <div
              key={j}
              style={{
                display: 'flex',
                width: `${cellWidth}px`,
                justifyContent: 'flex-end',
                fontWeight: j === r.cells.length - 1 || compact ? 700 : 400,
                color: j === 0 && compact ? '#FFFFFF' : SLATE_LIGHT,
              }}
            >
              {c}
            </div>
          ))}
        </div>
      ))}
      {s.rows.length === 0 ? (
        <div style={{ display: 'flex', fontSize: `${font}px`, color: SLATE_LIGHT, padding: '14px 0' }}>None this year</div>
      ) : null}
    </div>
  );
}

function Header({ data, preview, dense }: { data: RankingImageData; preview: boolean; dense: boolean }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <div style={{ fontSize: preview ? '58px' : dense ? '56px' : '68px', fontWeight: 700, color: '#FFFFFF', lineHeight: 1.1 }}>
        {data.headline}
      </div>
      <div style={{ fontSize: preview ? '24px' : dense ? '24px' : '28px', fontWeight: 400, color: SLATE_LIGHT, marginTop: dense ? '6px' : '12px' }}>
        {data.sub}
      </div>
    </div>
  );
}

/** The PNG for one chart. */
export function renderBahRankingImage(data: RankingImageData): ImageResponse {
  const { width, height, layout } = BAH_RANKING_CHARTS[data.chart];
  const preview = layout === 'preview';
  const dense = !preview && data.sections.length > 1;
  return new ImageResponse(
    (
      <div
        style={{
          width: `${width}px`,
          height: `${height}px`,
          background: NAVY,
          display: 'flex',
          flexDirection: 'column',
          fontFamily: 'Inter',
        }}
      >
        <div style={{ width: `${width}px`, height: '10px', background: RED, flexShrink: 0 }} />
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: preview ? '30px 56px 28px' : dense ? '30px 64px 28px' : '48px 64px 44px',
          }}
        >
          <BrandRow />
          <Header data={data} preview={preview} dense={dense} />
          <div style={{ display: 'flex', flexDirection: preview ? 'row' : 'column', gap: preview ? '20px' : dense ? '16px' : '22px' }}>
            {data.sections.map((s) => (
              <Section key={s.title} s={s} compact={preview} dense={dense} />
            ))}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {data.note ? (
              <div style={{ display: 'flex', fontSize: preview ? '18px' : '20px', fontWeight: 400, color: SLATE_MUTED }}>{data.note}</div>
            ) : null}
            <div style={{ display: 'flex', fontSize: preview ? '22px' : '26px', fontWeight: 700, color: SLATE_MUTED }}>
              {data.source}
            </div>
          </div>
        </div>
      </div>
    ),
    {
      width,
      height,
      fonts: [
        { name: 'Inter', data: interRegular, weight: 400, style: 'normal' },
        { name: 'Inter', data: interBold, weight: 700, style: 'normal' },
      ],
    },
  );
}
