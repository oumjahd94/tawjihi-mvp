"use client";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { CONCOURS, UPDATED_AT, activeConcours } from "../lib/concours";
import { SCHOOLS, withEcoles, withSeuils, simulatorSchools } from "../lib/schools";
import { ROOMS } from "../lib/data";
import { SITE } from "../lib/site";
import { rowToSeuil } from "../lib/content-map";
import { todayMorocco } from "../lib/time";
import { adsConfig } from "../lib/ads";

// Contenus modifiables depuis /admin, chargés par le layout (serveur) et partagés
// avec toutes les pages : concours, écoles, seuils, salons, réglages.
const ContentContext = createContext({ concours: CONCOURS, verifiedAt: UPDATED_AT, today: null, seuils: [], ecoles: [], rooms: [], settings: {} });

export function ContentProvider({ value, children }) {
  return <ContentContext.Provider value={value}>{children}</ContentContext.Provider>;
}

// Concours encore utiles (ouverts, en cours, à venir) + date de dernière vérification
export function useConcours() {
  const { concours, verifiedAt } = useContext(ContentContext);
  const active = useMemo(() => activeConcours(concours), [concours]);
  return { active, verifiedAt };
}

// Date du jour à l'heure du Maroc. Rendue par le serveur, puis recalculée dans le
// navigateur : elle reste juste même si la page en cache date de la veille.
export function useToday() {
  const { today } = useContext(ContentContext);
  const [d, setD] = useState(today || todayMorocco());
  useEffect(() => { setD(todayMorocco()); }, []);
  return d;
}

// Fiches écoles avec les modifications de l'admin, sans les seuils corrigés (sert à l'admin)
export function useSchoolsBase() {
  const { ecoles } = useContext(ContentContext);
  return useMemo(() => withEcoles(SCHOOLS, ecoles), [ecoles]);
}

// Toutes les fiches écoles telles qu'affichées sur le site
export function useSchools() {
  const { seuils } = useContext(ContentContext);
  const base = useSchoolsBase();
  return useMemo(() => withSeuils(base, seuils, rowToSeuil), [base, seuils]);
}

export function useSchool(slug) {
  const list = useSchools();
  return useMemo(() => list.find((s) => s.slug === slug), [list, slug]);
}

export function useSimulatorSchools() {
  const list = useSchools();
  return useMemo(() => simulatorSchools(list), [list]);
}

// Année des seuils affichée dans les textes : celle de la majorité des écoles du simulateur
export function useSeuilYear() {
  const sims = useSimulatorSchools();
  return useMemo(() => {
    const n = {};
    sims.forEach((s) => { n[s.seuil.year] = (n[s.seuil.year] || 0) + 1; });
    return Number(Object.keys(n).sort((a, b) => n[b] - n[a] || b - a)[0]) || 2026;
  }, [sims]);
}

// Salons de la communauté (base, sinon ceux du code)
export function useRooms() {
  const { rooms } = useContext(ContentContext);
  return useMemo(() => (rooms?.length ? rooms.map((r) => ({ slug: r.slug, fr: r.title_fr, ar: r.title_ar || r.title_fr, school: r.school || null })) : ROOMS), [rooms]);
}

// Réglages : infos légales, mises en avant de l'accueil
export const DEFAULT_PICKS = ["medecine", "ensa", "encg", "um6p", "eniad-berkane", "iscae"];
export const DEFAULT_POPULAR = ["ENSA", "Médecine", "ENCG", "UM6P", "CPGE", "ISCAE", "EST"];
const list = (v) => (v || "").split(",").map((x) => x.trim()).filter(Boolean);

export function useSettings() {
  const { settings = {} } = useContext(ContentContext);
  return useMemo(() => ({
    legal: {
      ...SITE.legal,
      ...(settings.legal_editor && { editor: settings.legal_editor }),
      ...(settings.legal_address && { address: settings.legal_address }),
      ...(settings.legal_email && { email: settings.legal_email }),
      ...(settings.legal_cndp && { cndp: settings.legal_cndp })
    },
    picks: list(settings.home_picks).length ? list(settings.home_picks) : DEFAULT_PICKS,
    popular: list(settings.home_popular).length ? list(settings.home_popular) : DEFAULT_POPULAR
  }), [settings]);
}

// Publicité Google AdSense (réglages admin, sinon variables Vercel)
export function useAds() {
  const { settings = {} } = useContext(ContentContext);
  return useMemo(() => adsConfig(settings), [settings]);
}
