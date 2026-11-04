// Une fois le domaine branché et NEXT_PUBLIC_SITE_URL renseignée sur Vercel, l'adresse .vercel.app
// redirige vers le vrai domaine (évite le contenu en double, mal vu par Google et AdSense).
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
// Seulement en production : les aperçus (Preview) gardent leur adresse .vercel.app pour tes tests.
const hostRedirect = SITE_URL && process.env.VERCEL_ENV === "production"
  ? [{ source: "/:path*", has: [{ type: "host", value: "(?<host>.+)\\.vercel\\.app" }], destination: `${SITE_URL}/:path*`, permanent: true }]
  : [];

/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      ...hostRedirect,
      { source: "/calendrier", destination: "/concours", permanent: true },
      { source: "/filieres/:slug", destination: "/ecoles", permanent: false }
    ];
  },
  images: { remotePatterns: [{ protocol: "https", hostname: "**.supabase.co" }] }
};
export default nextConfig;
