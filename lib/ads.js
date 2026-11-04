// Configuration Google AdSense, partagée serveur / navigateur.
// Source : réglages de l'admin (table site_settings), sinon variables d'environnement Vercel.
// Rien n'est secret ici : l'ID éditeur et les IDs d'emplacements sont publics.

export const AD_SLOT_NAMES = [
  { key: "home", label: "Accueil", hint: "Entre les sections de la page d'accueil." },
  { key: "list", label: "Listes", hint: "Annuaire des écoles, concours, liste des actualités." },
  { key: "article", label: "Articles", hint: "Fin de chaque actualité." },
  { key: "school", label: "Fiches écoles", hint: "Bas de chaque fiche école. Vide = même ID que « Articles »." }
];

const CLIENT_RE = /^ca-pub-\d{10,20}$/;
const SLOT_RE = /^\d{6,15}$/;

export const isValidClient = (v) => CLIENT_RE.test(String(v || "").trim());
export const isValidSlot = (v) => SLOT_RE.test(String(v || "").trim());

const clean = (v, re) => {
  const x = String(v || "").trim();
  return re.test(x) ? x : null;
};
const on = (v, dflt) => (v == null || v === "" ? dflt : v === "1" || v === "true");

// Accès littéral obligatoire : Next.js n'injecte NEXT_PUBLIC_* dans le navigateur que sous cette forme
const ENV = {
  NEXT_PUBLIC_ADSENSE_CLIENT: process.env.NEXT_PUBLIC_ADSENSE_CLIENT,
  NEXT_PUBLIC_ADSENSE_SLOT_HOME: process.env.NEXT_PUBLIC_ADSENSE_SLOT_HOME,
  NEXT_PUBLIC_ADSENSE_SLOT_LIST: process.env.NEXT_PUBLIC_ADSENSE_SLOT_LIST,
  NEXT_PUBLIC_ADSENSE_SLOT_ARTICLE: process.env.NEXT_PUBLIC_ADSENSE_SLOT_ARTICLE,
  NEXT_PUBLIC_ADSENSE_SLOT_SCHOOL: process.env.NEXT_PUBLIC_ADSENSE_SLOT_SCHOOL
};

export function adsConfig(settings = {}) {
  const env = ENV;
  const client = clean(settings.ads_client, CLIENT_RE) || clean(env.NEXT_PUBLIC_ADSENSE_CLIENT, CLIENT_RE);
  const slot = (k, envKey) => clean(settings[`ads_slot_${k}`], SLOT_RE) || clean(env[envKey], SLOT_RE);
  const article = slot("article", "NEXT_PUBLIC_ADSENSE_SLOT_ARTICLE");
  return {
    client,
    // Interrupteur général : coupé, aucune annonce et aucun script (le meta de validation reste)
    enabled: !!client && on(settings.ads_enabled, true),
    // Annonces non personnalisées (public jeune) : moins de suivi, revenus un peu plus bas
    npa: on(settings.ads_npa, false),
    slots: {
      home: slot("home", "NEXT_PUBLIC_ADSENSE_SLOT_HOME"),
      list: slot("list", "NEXT_PUBLIC_ADSENSE_SLOT_LIST"),
      article,
      school: slot("school", "NEXT_PUBLIC_ADSENSE_SLOT_SCHOOL") || article
    },
    // Lignes ads.txt supplémentaires (autres régies), une par ligne
    adsTxtExtra: String(settings.ads_txt_extra || "").split("\n").map((l) => l.trim()).filter((l) => l && !/[<>]/.test(l))
  };
}

// Ligne officielle ads.txt pour Google (f08c47fec0942fa0 = identifiant TAG de Google)
export function adsTxt(cfg) {
  const lines = [];
  if (cfg.client) lines.push(`google.com, ${cfg.client.replace(/^ca-/, "")}, DIRECT, f08c47fec0942fa0`);
  lines.push(...cfg.adsTxtExtra);
  return lines.length ? lines.join("\n") + "\n" : "# AdSense non configuré\n";
}
