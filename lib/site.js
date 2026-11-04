// Identité de la marque : tout est centralisé ici.
export const SITE = {
  name: { ar: "مسلكي", fr: "Maslaki" },
  tagline: { ar: "مسارك بعد الباك، بوضوح", fr: "Ton parcours après le bac, en clair" },
  // Adresse officielle (sitemap, liens de partage, canonical). Sur Vercel : variable NEXT_PUBLIC_SITE_URL
  // (ex. https://www.maslaki.ma) à ajouter UNE FOIS le domaine branché. Sinon : adresse Vercel.
  url: (process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")).replace(/\/$/, ""),
  // ⚠️ À COMPLÉTER avant la mise en ligne (obligatoire pour AdSense et la loi 09-08)
  legal: {
    editor: "[Nom de l'éditeur ou de la société]",
    address: "[Adresse postale]",
    email: "[adresse email de contact]",
    host: "Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis",
    cndp: "[Numéro de déclaration CNDP]"
  }
};
