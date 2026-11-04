// Lecture des contenus gérés depuis /admin (côté serveur uniquement).
// Si Supabase n'est pas configuré, ou si une table est vide / absente,
// le site utilise les données écrites dans le code (lib/concours.js, lib/data.js).
// Cache de 5 minutes ; l'admin vide le cache dès qu'il enregistre (étiquette "content").
import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { CONCOURS, UPDATED_AT } from "./concours";
import { ANNALES, QUIZZES } from "./data";
import { rowToConcours, rowsToQuizzes, rowToAnnale, rowToSeuil } from "./content-map";
import { SCHOOLS, withEcoles, withSeuils } from "./schools";
import { todayMorocco } from "./time";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const db = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;

const day = (iso) => (iso ? String(iso).slice(0, 10) : null);
const maxDay = (...days) => days.filter(Boolean).sort().pop() || null;

// verifiedAt : date de dernière vérification des concours (modification ou bouton « Tout est vérifié »)
// today      : date du jour au Maroc, au moment où la page est générée
async function loadSite() {
  const fallback = { concours: CONCOURS, verifiedAt: UPDATED_AT, seuils: [], ecoles: [], rooms: [], settings: {} };
  if (!db) return fallback;
  try {
    const [c, s, st, e, r] = await Promise.all([
      db.from("concours").select("*").eq("visible", true),
      db.from("seuils").select("*"),
      db.from("site_settings").select("key, value"),
      db.from("ecoles").select("slug, data, hidden"),
      db.from("rooms").select("*").eq("visible", true).order("sort").order("slug")
    ]);
    const settings = st.error ? {} : Object.fromEntries((st.data || []).map((x) => [x.key, x.value]));
    const fromDb = !c.error && c.data?.length > 0;
    return {
      concours: fromDb ? c.data.map(rowToConcours) : CONCOURS,
      verifiedAt: fromDb ? maxDay(...c.data.map((x) => day(x.updated_at)), day(settings.concours_checked_at)) : maxDay(UPDATED_AT, day(settings.concours_checked_at)),
      seuils: s.error ? [] : s.data || [],
      ecoles: e.error ? [] : e.data || [],
      rooms: r.error ? [] : r.data || [],
      settings
    };
  } catch {
    return fallback;
  }
}

async function loadPrep() {
  const fallback = { annales: ANNALES, quizzes: QUIZZES };
  if (!db) return fallback;
  try {
    const [a, q] = await Promise.all([
      db.from("annales").select("*").eq("visible", true).order("year", { ascending: false }),
      db.from("quizzes").select("*").eq("visible", true).order("sort").order("slug")
    ]);
    return {
      annales: !a.error && a.data?.length ? a.data.map(rowToAnnale) : ANNALES,
      quizzes: !q.error && q.data?.length ? rowsToQuizzes(q.data) : QUIZZES
    };
  } catch {
    return fallback;
  }
}

const cachedSite = unstable_cache(loadSite, ["site-content-v2"], { revalidate: 300, tags: ["content"] });
export async function getSiteContent() {
  return { ...(await cachedSite()), today: todayMorocco() };
}

// Fiches écoles complètes côté serveur (pages /ecoles/[slug], métadonnées, alertes)
export async function getSchools() {
  const { ecoles, seuils } = await cachedSite();
  return withSeuils(withEcoles(SCHOOLS, ecoles), seuils, rowToSeuil);
}
export const getPrepContent = unstable_cache(loadPrep, ["prep-content-v1"], { revalidate: 300, tags: ["content"] });
