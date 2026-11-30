import { NextRequest } from 'next/server';
import { bahRankingFilename, changesImageData, isBahRankingChart, vsRentImageData } from '@/lib/bahRankingImage';
import { renderBahRankingImage } from '@/lib/bahRankingImageRender';
import { currentBahVsRent } from '@/lib/calculations/bahVsRentData';
import { currentBahChanges } from '@/lib/calculations/bahChangesData';

// Ranking share images (build W4):
//   /api/bah-ranking-image/vs-rent         1200×630 /bah/vs-rent link preview
//   /api/bah-ranking-image/vs-rent-top     1080×1350 top 10, BAH ÷ rent
//   /api/bah-ranking-image/vs-rent-bottom  1080×1350 bottom 10, BAH ÷ rent
//   /api/bah-ranking-image/changes         1080×1350 /bah/changes top 10 up and down
//   &download=1  Content-Disposition: attachment
// `y` (BAH year) and `v` (design version) are cache-busters only.
// Node.js runtime: reads the BAH dataset and the committed Inter fonts.
export const runtime = 'nodejs';

export async function GET(request: NextRequest, ctx: { params: Promise<{ chart: string }> }) {
  const { chart } = await ctx.params;
  if (!isBahRankingChart(chart)) return new Response('Not found', { status: 404 });
  const { searchParams } = new URL(request.url);

  const data = chart === 'changes' ? changesImageData(currentBahChanges()) : vsRentImageData(chart, currentBahVsRent());
  const image = renderBahRankingImage(data);
  image.headers.set('Content-Type', 'image/png');
  // Same caching as /api/bah-image: static per data year; the year flip and
  // design changes change the URL (y=, v=).
  image.headers.set('Cache-Control', 'public, immutable, no-transform, s-maxage=86400, max-age=86400');
  image.headers.set('X-Robots-Tag', 'noindex');
  if (searchParams.get('download') === '1') {
    image.headers.set('Content-Disposition', `attachment; filename="${bahRankingFilename(chart, data.year)}"`);
  }
  return image;
}
