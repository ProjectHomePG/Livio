import { SITE_URL } from '../lib/seo';

export const dynamic = "force-static";

export default function robots() {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // /login, /register and /favorites rely on their `noindex, nofollow`
        // metadata instead. Blocking them here would hide that tag from
        // Google, which can still index a blocked URL if it finds links to it.
        disallow: [
          "/admin/",
          "/api/",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
