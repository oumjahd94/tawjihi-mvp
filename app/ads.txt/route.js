// Fichier ads.txt exigé par Google AdSense, servi à https://ton-domaine/ads.txt
// Généré depuis /admin > Réglages > Publicité (sinon NEXT_PUBLIC_ADSENSE_CLIENT).
import { getSiteContent } from "../../lib/content";
import { adsConfig, adsTxt } from "../../lib/ads";

export const revalidate = 300;

export async function GET() {
  const { settings } = await getSiteContent();
  return new Response(adsTxt(adsConfig(settings)), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300" }
  });
}
