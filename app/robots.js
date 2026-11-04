import { SITE } from "../lib/site";

// https://ton-domaine/robots.txt
export default function robots() {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/espace"] }],
    sitemap: `${SITE.url}/sitemap.xml`,
    host: SITE.url
  };
}
