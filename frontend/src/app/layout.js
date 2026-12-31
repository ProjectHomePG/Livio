import "./globals.css";
import Navbar from "../components/Layout/Navbar";
import Footer from "../components/Layout/Footer";
import MobileBottomNav from "../components/Layout/MobileBottomNav";
import PageTransition from "../components/Layout/PageTransition";
import { ThemeProvider } from "../context/ThemeContext";
import { PreferencesProvider } from "../context/PreferencesContext";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.bestpgnearme.com";
const gaMeasurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || "";
let supabasePreconnectOrigin = "";
try {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    supabasePreconnectOrigin = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin;
  }
} catch {
  supabasePreconnectOrigin = "";
}

export const metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Livio PG Near Me | Verified Paying Guest and Co-Living",
    template: "%s | Livio PG Near Me",
  },
  description:
    "Livio PG Near Me. Find verified paying guest stays for boys and girls, student PG, coliving spaces, hostels, and rooms near tech parks, colleges, metro stations and corporate hubs across India.",
  keywords: [
    "PG Near Me",
    "PG accommodation in India",
    "PG for boys",
    "PG for girls",
    "coliving PG",
    "hostel near me",
    "paying guest",
    "student PG",
    "PG for working professionals",
    "Livio",
  ],
  authors: [{ name: "Livio" }],
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    shortcut: [{ url: "/icon.svg", type: "image/svg+xml" }],
  },
  openGraph: {
    title: "Livio PG Near Me | Verified PG, Rooms and Co-Living",
    description:
      "Find a PG near me with verified paying guest stays for boys and girls, student PG, coliving spaces, and hostel stays near colleges and tech parks across India.",
    url: siteUrl,
    siteName: "Livio PG Near Me",
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Livio PG Near Me | Verified PG, Rooms and Co-Living",
    description:
      "Find a PG near me with verified paying guest stays for boys and girls, student PG, coliving spaces, and hostel stays near colleges and tech parks across India.",
  },
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en-IN"
      data-scroll-behavior="smooth"
      className="h-full antialiased"
      suppressHydrationWarning
    >
      <head>
        {supabasePreconnectOrigin && (
          <link rel="preconnect" href={supabasePreconnectOrigin} />
        )}
        <script
          async
          src="https://www.googletagmanager.com/gtm.js?id=GTM-NN266WM4"
        ></script>
        {gaMeasurementId && (
          <script
            async
            src={`https://www.googletagmanager.com/gtag/js?id=${gaMeasurementId}`}
          ></script>
        )}
        <script
          dangerouslySetInnerHTML={{
            __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());${gaMeasurementId ? `gtag('config',${JSON.stringify(gaMeasurementId)},{send_page_view:true});` : ''}`,
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('livio-theme');var isDark=t==='dark'||((!t||t==='system')&&window.matchMedia('(prefers-color-scheme:dark)').matches);var root=document.documentElement;if(isDark){root.classList.add('dark');root.classList.remove('light');root.setAttribute('data-theme','dark');root.style.colorScheme='dark';}else{root.classList.remove('dark');root.classList.add('light');root.setAttribute('data-theme','light');root.style.colorScheme='light';}}catch(e){}})();`,
          }}
        />
      </head>
      <body
        className="min-h-full flex flex-col bg-background text-foreground selection:bg-primary-500 selection:text-white"
        suppressHydrationWarning
      >
        <ThemeProvider>
          <PreferencesProvider>
            <Navbar />
            <PageTransition>
              {children}
            </PageTransition>
            <Footer />
            <MobileBottomNav />
          </PreferencesProvider>
        </ThemeProvider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
