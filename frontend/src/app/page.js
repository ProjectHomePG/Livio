import Link from 'next/link';
import { ShieldCheck, MapPin, Building2, ArrowRight } from 'lucide-react';
import HomePageClient from '../components/Home/HomePageClient';
import HomeSeoContent from '../components/Home/HomeSeoContent';
import { getInitialHomePgs } from '../lib/pgServer';
import {
  HOME_TITLE,
  HOME_DESCRIPTION,
  HOME_KEYWORDS,
  HOME_FAQS,
  SITE_NAME,
  SITE_URL,
  SUPPORT_EMAIL,
  buildPageMetadata,
  safeJsonLd,
} from '../lib/seo';

export const revalidate = 1800;

export const metadata = buildPageMetadata({
  title: HOME_TITLE,
  description: HOME_DESCRIPTION,
  path: '/',
  keywords: HOME_KEYWORDS,
});

const websiteJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      name: 'Livio PG Near Me',
      alternateName: 'Livio PG Near Me',
      url: `${SITE_URL}/`,
      inLanguage: 'en-IN',
      potentialAction: {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: `${SITE_URL}/search?query={search_term_string}`,
        },
        'query-input': 'required name=search_term_string',
      },
    },
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: SITE_NAME,
      alternateName: 'Livio PG Near Me',
      url: `${SITE_URL}/`,
      logo: {
        '@type': 'ImageObject',
        url: `${SITE_URL}/icon.svg`,
        width: 512,
        height: 512,
      },
      contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        email: SUPPORT_EMAIL,
        areaServed: 'IN',
        availableLanguage: ['English', 'Hindi'],
      },
    },
    {
      '@type': 'WebPage',
      '@id': `${SITE_URL}/#webpage`,
      url: `${SITE_URL}/`,
      name: HOME_TITLE,
      description: HOME_DESCRIPTION,
      inLanguage: 'en-IN',
      isPartOf: { '@id': `${SITE_URL}/#website` },
      about: { '@id': `${SITE_URL}/#organization` },
    },
  ],
};

const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: HOME_FAQS.map((faq) => ({
    '@type': 'Question',
    name: faq.question,
    acceptedAnswer: {
      '@type': 'Answer',
      text: faq.answer,
    },
  })),
};

export default async function HomePage() {
  const initialPgs = await getInitialHomePgs(48);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(websiteJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(faqJsonLd) }}
      />

      <header className="relative w-full overflow-hidden bg-gradient-to-br from-rose-50/75 via-white to-slate-50 dark:from-slate-950 dark:via-slate-900 dark:to-rose-950/20 border-b border-slate-200/70 dark:border-slate-800 transition-colors">
        <div className="pointer-events-none absolute -top-24 right-10 w-72 h-72 rounded-full bg-primary-500/10 blur-3xl" />
        <div className="max-w-[2520px] mx-auto px-3 sm:px-6 md:px-10 xl:px-20 py-5 sm:py-7">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* Left: Main Value Proposition & Quick Explore */}
            <div className="lg:col-span-7 space-y-3.5">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary-50 dark:bg-primary-950/40 text-primary-600 dark:text-primary-300 border border-primary-100 dark:border-primary-900/40">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Zero Brokerage
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/90 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                  <MapPin className="w-3.5 h-3.5 text-primary-500" />
                  14+ Indian Cities
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/90 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                  <Building2 className="w-3.5 h-3.5 text-emerald-500" />
                  Direct Owner Connect
                </span>
              </div>

              <h1 className="text-xl sm:text-2xl md:text-3xl font-black tracking-tight text-slate-900 dark:text-white leading-tight">
                Livio PG Near Me — Paying Guest, Hostel &amp; Co-Living Stays Across India
              </h1>

              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
                Compare verified boys PG, girls PG, student PG, and co-living spaces near colleges, tech parks, and metro stations with transparent monthly rents and direct owner enquiries.
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <Link
                  href="/boys-pg"
                  className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-primary-500 hover:text-primary-600 dark:hover:text-primary-400 transition-all"
                >
                  Boys PG
                </Link>
                <Link
                  href="/girls-pg"
                  className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-primary-500 hover:text-primary-600 dark:hover:text-primary-400 transition-all"
                >
                  Girls PG
                </Link>
                <Link
                  href="/coliving-pg"
                  className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-primary-500 hover:text-primary-600 dark:hover:text-primary-400 transition-all"
                >
                  Co-Living
                </Link>
                <Link
                  href="/student-pg"
                  className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-primary-500 hover:text-primary-600 dark:hover:text-primary-400 transition-all"
                >
                  Student PG
                </Link>
                <Link
                  href="/pg-under-8000"
                  className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-primary-500 hover:text-primary-600 dark:hover:text-primary-400 transition-all"
                >
                  Under ₹8,000
                </Link>
                <Link
                  href="/list-your-pg"
                  className="inline-flex items-center gap-1 px-4 py-1.5 rounded-full text-xs font-bold bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 active:scale-95 transition-all shadow-xs"
                >
                  <span>List PG Free</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>

            {/* Right: Popular City Hubs & Discovery Summary (balances wide desktop screens) */}
            <div className="lg:col-span-5 bg-white/85 dark:bg-slate-900/80 backdrop-blur-md rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Popular PG Hubs
                </span>
                <Link
                  href="/pg-in-india"
                  className="text-[11px] font-bold text-primary-600 dark:text-primary-400 hover:underline inline-flex items-center gap-1"
                >
                  All 14 cities
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { city: 'Bangalore', hubs: 'Whitefield · Koramangala', href: '/pg-in-bangalore' },
                  { city: 'Hyderabad', hubs: 'HITEC City · Madhapur', href: '/pg-in-hyderabad' },
                  { city: 'Pune', hubs: 'Hinjewadi · Kharadi', href: '/pg-in-pune' },
                  { city: 'Delhi NCR', hubs: 'Gurugram · Noida', href: '/pg-in-delhi' },
                ].map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="group p-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 hover:border-primary-400 dark:hover:border-primary-500 hover:bg-white dark:hover:bg-slate-800 transition-all"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-900 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">
                        {item.city}
                      </span>
                      <ArrowRight className="w-3 h-3 text-slate-400 group-hover:text-primary-500 group-hover:translate-x-0.5 transition-all" />
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {item.hubs}
                    </p>
                  </Link>
                ))}
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span>Single, Double &amp; Triple Sharing</span>
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  1,600+ Verified Listings
                </span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <HomePageClient initialPgs={initialPgs} />

      <HomeSeoContent />
    </>
  );
}
