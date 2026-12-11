import { REVIEWER, reviewDateFor } from '@/data/reviewedBy';

const BASE_URL = 'https://www.milpaytools.com';

// Appends Central Time offset if the date string is bare (YYYY-MM-DD).
function toISODateTime(dateStr: string): string {
  if (dateStr.includes('T')) return dateStr;
  return `${dateStr}T00:00:00-05:00`;
}

/**
 * Midnight America/Chicago on an ISO date, with that day's real offset
 * (-06:00 CST, -05:00 CDT). Sampled at 06:00Z — local midnight or 1 a.m.,
 * before the 2 a.m. switch on DST change days — so the offset is the one in
 * effect at midnight.
 */
export function toChicagoMidnight(dateStr: string): string {
  if (dateStr.includes('T')) return dateStr;
  const zone = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', timeZoneName: 'longOffset' })
    .formatToParts(new Date(`${dateStr}T06:00:00Z`))
    .find((p) => p.type === 'timeZoneName')?.value; // e.g. "GMT-06:00"
  const offset = zone?.replace('GMT', '');
  if (!offset || !/^[+-]\d{2}:\d{2}$/.test(offset)) throw new Error(`No America/Chicago offset for ${dateStr}`);
  return `${dateStr}T00:00:00${offset}`;
}

const PUBLISHER = {
  '@type': 'Organization' as const,
  name: 'MilPayTools',
  url: BASE_URL,
};

const AUTHOR = {
  '@type': 'Person' as const,
  name: 'Dan Stevens',
  url: BASE_URL,
};

/**
 * The page's WebPage with who reviewed it (src/data/reviewedBy.ts).
 * schema.org defines `reviewedBy` and `lastReviewed` on WebPage only, so
 * Article and WebApplication carry them through `mainEntityOfPage`.
 * `lastReviewed` is a schema.org Date: a plain ISO date, no time.
 */
function reviewedWebPage(path: string) {
  return {
    '@type': 'WebPage' as const,
    '@id': `${BASE_URL}${path}`,
    reviewedBy: {
      '@type': 'Person' as const,
      name: REVIEWER.name,
      jobTitle: REVIEWER.jobTitle,
      url: `${BASE_URL}${REVIEWER.url}`,
    },
    lastReviewed: reviewDateFor(path),
  };
}

/**
 * A standalone WebPage block for pages with no Article or WebApplication
 * block (e.g. /bah/changes, whose other blocks are Breadcrumb and Dataset).
 */
export function reviewedWebPageSchema({ name, url }: { name: string; url: string }) {
  const { '@id': id, ...rest } = reviewedWebPage(url);
  return {
    '@context': 'https://schema.org',
    '@id': id,
    ...rest,
    name,
    url: `${BASE_URL}${url}`,
  };
}

export function articleSchema({
  title,
  description,
  datePublished,
  dateModified,
  url,
  reviewed = false,
}: {
  title: string;
  description: string;
  datePublished: string;
  /** Defaults to datePublished. */
  dateModified?: string;
  url: string;
  /** Adds mainEntityOfPage with reviewedBy/lastReviewed (src/data/reviewedBy.ts). */
  reviewed?: boolean;
}) {
  const isoDate = toISODateTime(datePublished);
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: title,
    description,
    // No `image`: it is optional on Article, and the only candidate the repo
    // has is the /api/og share card — a social preview, not a content image
    // representing the article. Pointing at it made every Article block emit a
    // crawlable /api/og URL, which is how those URLs entered the index.
    author: AUTHOR,
    publisher: PUBLISHER,
    datePublished: isoDate,
    dateModified: dateModified ? toISODateTime(dateModified) : isoDate,
    url: `${BASE_URL}${url}`,
    ...(reviewed ? { mainEntityOfPage: reviewedWebPage(url) } : {}),
  };
}

export function webApplicationSchema({
  name,
  description,
  url,
  dateModified,
  reviewed = false,
}: {
  name: string;
  description: string;
  url: string;
  /** ISO date; emitted as midnight America/Chicago. Omitted from the output when not given. */
  dateModified?: string;
  /** Adds mainEntityOfPage with reviewedBy/lastReviewed (src/data/reviewedBy.ts). */
  reviewed?: boolean;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name,
    description,
    url: `${BASE_URL}${url}`,
    ...(dateModified ? { dateModified: toChicagoMidnight(dateModified) } : {}),
    applicationCategory: 'FinanceApplication',
    operatingSystem: 'All',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
    ...(reviewed ? { mainEntityOfPage: reviewedWebPage(url) } : {}),
  };
}

/**
 * Reserved @milpaytools profiles. Each one was opened and confirmed to exist on
 * 2026-11-18 (S8). facebook.com/milpaytools is left out: Facebook showed
 * "This content isn't available right now". Add it back once the page is public.
 */
export const SOCIAL_PROFILES = [
  'https://www.instagram.com/milpaytools/',
  'https://www.tiktok.com/@milpaytools',
  'https://x.com/milpaytools',
  'https://www.youtube.com/@milpaytools',
] as const;

/** Homepage only. */
export function organizationSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'MilPayTools',
    url: BASE_URL,
    logo: `${BASE_URL}/images/logo-shield.svg`,
    sameAs: [...SOCIAL_PROFILES],
  };
}

/** Homepage only. */
export function webSiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'MilPayTools',
    url: BASE_URL,
  };
}

/** /calculators: the calculators listed on the hub, in page order. */
export function itemListSchema(items: { name: string; url: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: items.map(({ name, url }, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      url: url.startsWith('http') ? url : `${BASE_URL}${url}`,
    })),
  };
}

export function faqPageSchema(faqs: { question: string; answer: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map(({ question, answer }) => ({
      '@type': 'Question',
      name: question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: answer,
      },
    })),
  };
}

export function breadcrumbListSchema(items: { name: string; url: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map(({ name, url }, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      item: url.startsWith('http') ? url : `${BASE_URL}${url}`,
    })),
  };
}
