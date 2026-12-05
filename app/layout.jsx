import "./globals.css";
import { LangProvider } from "../components/LangProvider";
import Nav from "../components/Nav";
import AuthSync from "../components/AuthSync";
import Footer from "../components/Footer";
import { SITE } from "../lib/site";
import { ContentProvider } from "../components/ContentProvider";
import { getSiteContent } from "../lib/content";
import { adsConfig } from "../lib/ads";

export const metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: "Sabili — Orientation après le bac au Maroc | سبيلي", template: "%s | Sabili" },
  description: "Toutes les écoles du Maroc, les seuils 2026, les concours en cours, les actualités de l'orientation et un simulateur gratuit. سبيلي: التوجيه بعد الباك.",
  openGraph: { siteName: "Sabili", locale: "fr_MA", alternateLocale: ["ar_MA"], type: "website" }
};

export const viewport = { themeColor: "#06372A" };

export const revalidate = 300; // contenus admin (concours, seuils) rafraîchis toutes les 5 min

export default async function RootLayout({ children }) {
  const content = await getSiteContent();
  const ads = adsConfig(content.settings);
  return (
    <html lang="ar" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Readex+Pro:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
        {/* Google AdSense. Le meta sert à la validation du site, même avec les annonces coupées.
            Le script est une balise classique : next/script ajoute un attribut que le validateur AdSense refuse. */}
        {ads.client && <meta name="google-adsense-account" content={ads.client} />}
        {/^[\w-]{20,80}$/.test(content.settings.google_site_verification || "") && <meta name="google-site-verification" content={content.settings.google_site_verification} />}
        {ads.enabled && ads.npa && (
          <script dangerouslySetInnerHTML={{ __html: "(window.adsbygoogle=window.adsbygoogle||[]).requestNonPersonalizedAds=1;" }} />
        )}
        {ads.enabled && (
          <script async crossOrigin="anonymous"
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ads.client}`} />
        )}
      </head>
      <body className="font-sans min-h-screen flex flex-col">
        <LangProvider>
          <ContentProvider value={content}>
            <AuthSync />
            <Nav />
            <main className="flex-1">{children}</main>
            <Footer />
          </ContentProvider>
        </LangProvider>
      </body>
    </html>
  );
}
