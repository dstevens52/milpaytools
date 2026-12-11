import type { Metadata } from 'next';
import { JsonLdScript } from '@/components/JsonLdScript';
import { BahVsRentView } from '@/components/bah-stations/BahVsRentView';
import { articleSchema, breadcrumbListSchema } from '@/lib/schema';
import { PAGE_LAST_REVIEWED, formatReviewedDate } from '@/data/lastReviewed';
import { BAH_RANKING_CHARTS, bahRankingImageUrl } from '@/lib/bahRankingImage';
import { currentBahVsRent } from '@/lib/calculations/bahVsRentData';
import {
  BAH_VS_RENT_PATH,
  BAH_VS_RENT_PUBLISHED,
  bahVsRentDatasetSchema,
  bahVsRentDescription,
  bahVsRentTitle,
} from '@/lib/calculations/bahVsRent';

// Static route; /bah/[slug] has dynamicParams = false and no station slug is
// "vs-rent" (tests/e2e/bah-vs-rent-unit.spec.ts). Every figure comes from
// currentBahVsRent(): BAH_YEAR rates and the HUD FMR year paired with them.

const D = currentBahVsRent();
const TITLE = bahVsRentTitle(D.year);
const DESC = bahVsRentDescription(D);
const MODIFIED = PAGE_LAST_REVIEWED[BAH_VS_RENT_PATH];
const { width, height } = BAH_RANKING_CHARTS['vs-rent'];
const OG = [{ url: bahRankingImageUrl('vs-rent', D.year), width, height }];

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESC,
  alternates: { canonical: BAH_VS_RENT_PATH },
  openGraph: {
    title: `${TITLE} | MilPayTools`,
    description: DESC,
    type: 'article',
    url: BAH_VS_RENT_PATH,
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

export default function BahVsRentPage() {
  return (
    <>
      <JsonLdScript
        schema={breadcrumbListSchema([
          { name: 'Home', url: '/' },
          { name: 'BAH Calculator', url: '/bah' },
          { name: 'BAH vs Local Rent', url: BAH_VS_RENT_PATH },
        ])}
      />
      <JsonLdScript
        schema={articleSchema({
          title: TITLE,
          description: DESC,
          datePublished: BAH_VS_RENT_PUBLISHED,
          dateModified: MODIFIED,
          url: BAH_VS_RENT_PATH,
          reviewed: true,
        })}
      />
      <JsonLdScript schema={bahVsRentDatasetSchema(D)} />
      <BahVsRentView d={D} lastUpdatedLabel={formatReviewedDate(MODIFIED)} />
    </>
  );
}
