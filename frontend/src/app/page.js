import Link from 'next/link';
import { ShieldCheck, MapPin, Building2, UserCircle2, LayoutDashboard, BookOpen, PlusCircle } from 'lucide-react';
import HomePageClient from '../components/Home/HomePageClient';
import HomeSeoContent from '../components/Home/HomeSeoContent';
import AirbnbSearchBar from '../components/Home/AirbnbSearchBar';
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

      <header className="relative w-full overflow-hidden bg-gradient-to-br from-[#FFF8F6] via-[#FAFAF9] to-[#F0FDFA] dark:from-[#0B1120] dark:via-[#0F172A] dark:to-[#042F2E]/50 border-b border-stone-200/80 dark:border-slate-800 transition-colors">
        <div className="pointer-events-none absolute -top-24 right-10 w-80 h-80 rounded-full bg-primary-500/12 dark:bg-primary-500/15 blur-3xl animate-pulse-slow" />
        <div className="pointer-events-none absolute -bottom-24 left-12 w-72 h-72 rounded-full bg-teal-400/15 dark:bg-teal-500/12 blur-3xl animate-pulse-slow" style={{ animationDelay: '1.8s' }} />
        <div className="relative max-w-[2520px] mx-auto px-3 sm:px-6 md:px-10 xl:px-20 py-5 sm:py-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* Left: Main Value Proposition & Quick Explore */}
            <div className="lg:col-span-7 space-y-4 animate-page-enter">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border border-teal-200/80 dark:border-teal-800/60 shadow-2xs">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Zero Brokerage · Direct Owner
                </span>
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/90 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 border border-stone-200 dark:border-slate-700">
                  <MapPin className="w-3.5 h-3.5 text-primary-500" />
                  14+ Indian Cities
                </span>
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/90 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 border border-stone-200 dark:border-slate-700">
                  <Building2 className="w-3.5 h-3.5 text-amber-500" />
                  1,600+ Verified Stays
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl md:text-[2.15rem] font-black tracking-tight text-slate-900 dark:text-white leading-[1.15]">
                Find Your Next{' '}
                <span className="bg-gradient-to-r from-primary-600 via-rose-500 to-teal-600 dark:from-primary-400 dark:via-rose-400 dark:to-teal-400 bg-clip-text text-transparent">
                  PG, Hostel &amp; Co-Living
                </span>{' '}
                Stay Across India
              </h1>

              <p className="text-xs sm:text-sm text-stone-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                Compare verified boys PG, girls PG, student hostels, and co-living spaces near colleges, tech parks, and metro stations with flexible stay durations, transparent rents, and instant owner enquiries.
              </p>

              <div className="pt-1 max-w-xl">
                <AirbnbSearchBar />
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {[
                  { label: 'Boys PG', href: '/boys-pg' },
                  { label: 'Girls PG', href: '/girls-pg' },
                  { label: 'Co-Living', href: '/coliving-pg' },
                  { label: 'Student PG', href: '/student-pg' },
                  { label: 'Under ₹8,000', href: '/pg-under-8000' },
                ].map((chip) => (
                  <Link
                    key={chip.href}
                    href={chip.href}
                    className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white/95 dark:bg-slate-800/90 border border-stone-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-primary-400 hover:text-primary-600 dark:hover:text-primary-400 hover:-translate-y-0.5 active:scale-95 transition-all shadow-2xs"
                  >
                    {chip.label}
                  </Link>
                ))}
                <Link
                  href="/list-your-pg"
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold bg-gradient-to-r from-slate-900 to-slate-800 dark:from-white dark:to-stone-100 text-white dark:text-slate-900 hover:opacity-95 hover:-translate-y-0.5 active:scale-95 transition-all shadow-sm"
                >
                  <span>List PG Free</span>
                </Link>
              </div>
            </div>

            {/* Right: Popular City Hubs Card */}
            <div className="lg:col-span-5 bg-white/88 dark:bg-slate-900/80 backdrop-blur-xl rounded-3xl border border-stone-200/90 dark:border-slate-800 p-4 sm:p-5 shadow-lg shadow-stone-200/50 dark:shadow-black/30 space-y-3 animate-card-enter" style={{ animationDelay: '100ms' }}>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                  Popular PG Hubs
                </span>
                <Link
                  href="/pg-in-india"
                  className="text-[11px] font-bold text-primary-600 dark:text-primary-400 hover:underline"
                >
                  All 14 cities
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { city: 'Bangalore', hubs: 'Whitefield · Koramangala', href: '/pg-in-bangalore', dot: 'bg-primary-500' },
                  { city: 'Hyderabad', hubs: 'HITEC City · Madhapur', href: '/pg-in-hyderabad', dot: 'bg-teal-500' },
                  { city: 'Pune', hubs: 'Hinjewadi · Kharadi', href: '/pg-in-pune', dot: 'bg-amber-500' },
                  { city: 'Delhi NCR', hubs: 'Gurugram · Noida', href: '/pg-in-delhi', dot: 'bg-sky-500' },
                ].map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="group p-3 rounded-2xl border border-stone-200/80 dark:border-slate-800 bg-stone-50/70 dark:bg-slate-800/50 hover:border-primary-400/70 dark:hover:border-primary-500/70 hover:bg-white dark:hover:bg-slate-800 hover:-translate-y-0.5 active:scale-[0.98] transition-all shadow-2xs hover:shadow-sm"
                  >
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-900 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">
                      <span className={`w-1.5 h-1.5 rounded-full ${item.dot}`} />
                      {item.city}
                    </span>
                    <p className="text-[11px] text-stone-500 dark:text-slate-400 truncate mt-0.5 pl-3">
                      {item.hubs}
                    </p>
                  </Link>
                ))}
              </div>

              <div className="pt-2 border-t border-stone-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500 dark:text-slate-400">
                <span>Single, Double &amp; Triple Sharing</span>
                <span className="font-bold text-teal-700 dark:text-teal-400">
                  1,600+ Verified Listings
                </span>
              </div>
            </div>
          </div>

          {/* Dashboards & Portals Quick Access Strip */}
          <div className="mt-5 pt-4 border-t border-stone-200/70 dark:border-slate-800/80 grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            {[
              {
                title: 'Seeker Account',
                desc: 'Wishlists, reviews & profile',
                href: '/account',
                icon: UserCircle2,
                tone: 'bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300 border-sky-200/70 dark:border-sky-900/50',
              },
              {
                title: 'List Your PG',
                desc: 'Post property free',
                href: '/list-your-pg',
                icon: PlusCircle,
                tone: 'bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300 border-teal-200/70 dark:border-teal-900/50',
              },
              {
                title: 'Host & Admin Studio',
                desc: 'Manage PGs, leads & reviews',
                href: '/admin',
                icon: LayoutDashboard,
                tone: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 border-indigo-200/70 dark:border-indigo-900/50',
              },
              {
                title: 'City Guides & Blog',
                desc: 'Rent tips & PG checklists',
                href: '/blog',
                icon: BookOpen,
                tone: 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 border-amber-200/70 dark:border-amber-900/50',
              },
            ].map((portal) => {
              const Icon = portal.icon;
              return (
                <Link
                  key={portal.href}
                  href={portal.href}
                  className="group flex items-center gap-3 p-3 rounded-2xl bg-white/90 dark:bg-slate-900/80 border border-stone-200/80 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600 hover:-translate-y-0.5 active:scale-[0.98] transition-all shadow-2xs hover:shadow-md"
                >
                  <span className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${portal.tone}`}>
                    <Icon className="w-4.5 h-4.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                      {portal.title}
                    </div>
                    <div className="text-[10px] sm:text-[11px] text-stone-500 dark:text-slate-400 truncate">
                      {portal.desc}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </header>

      <HomePageClient initialPgs={initialPgs} />

      <HomeSeoContent />
    </>
  );
}
