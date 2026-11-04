import { SITE } from "../lib/site";
import { getSchools } from "../lib/content";
import { listNews } from "../lib/news";

// https://ton-domaine/sitemap.xml : toutes les pages publiques, à déclarer dans Google Search Console.
export const revalidate = 3600;

export default async function sitemap() {
  const now = new Date();
  const page = (path, priority, changeFrequency = "weekly", lastModified = now) => ({ url: `${SITE.url}${path}`, lastModified, changeFrequency, priority });
  const [schools, news] = await Promise.all([getSchools().catch(() => []), listNews(1000).catch(() => [])]);
  return [
    page("", 1, "daily"),
    page("/ecoles", 0.9),
    page("/concours", 0.9, "daily"),
    page("/actualites", 0.9, "daily"),
    page("/simulateur", 0.8, "monthly"),
    page("/test", 0.7, "monthly"),
    page("/preparation", 0.7),
    page("/communaute", 0.5, "daily"),
    page("/a-propos", 0.3, "yearly"),
    page("/contact", 0.3, "yearly"),
    page("/confidentialite", 0.2, "yearly"),
    page("/mentions-legales", 0.2, "yearly"),
    ...schools.filter((s) => !s.hidden).map((s) => page(`/ecoles/${s.slug}`, s.kind === "network" ? 0.8 : 0.6, "monthly")),
    ...news.map((n) => page(`/actualites/${n.slug}`, 0.7, "monthly", n.published_at ? new Date(n.published_at) : now))
  ];
}
