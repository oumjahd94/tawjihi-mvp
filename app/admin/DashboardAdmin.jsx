"use client";
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { useConcours, useSettings, useSchoolsBase, useAds } from "../../components/ContentProvider";
import { daysLeft } from "../../lib/concours";
import { explain } from "./ui";

// Tableau de bord : les chiffres clés et ce qui demande ton attention.

const isPlaceholder = (v) => !v || /^\[.*\]$/.test(String(v).trim());

export default function DashboardAdmin({ go }) {
  const [stats, setStats] = useState(null);
  const [counts, setCounts] = useState({});
  const [error, setError] = useState("");
  const { active, verifiedAt } = useConcours();
  const { legal } = useSettings();
  const schools = useSchoolsBase();
  const ads = useAds();
  const name = (slug) => schools.find((s) => s.slug === slug)?.acronym || slug;

  useEffect(() => {
    supabase.rpc("admin_stats").then(({ data, error }) => (error ? setError(explain(error)) : setStats(data)));
    // Rubriques encore vides en base (le site affiche alors les données du code)
    Promise.all(["concours", "quizzes", "annales", "rooms"].map((t) => supabase.from(t).select("*", { count: "exact", head: true })))
      .then((res) => setCounts(Object.fromEntries(["concours", "quizzes", "annales", "rooms"].map((t, i) => [t, res[i].error ? null : res[i].count]))));
  }, []);

  const todo = [];
  const legalMissing = ["editor", "address", "email", "cndp"].filter((k) => isPlaceholder(legal[k]));
  if (legalMissing.length) todo.push({ text: `Compléter les informations légales (${legalMissing.length} champ${legalMissing.length > 1 ? "s" : ""}) avant d'ouvrir le site au public et de demander AdSense.`, tab: "reglages", level: "high" });
  if (stats?.messages_to_review > 0) todo.push({ text: `${stats.messages_to_review} message${stats.messages_to_review > 1 ? "s" : ""} signalé${stats.messages_to_review > 1 ? "s" : ""} à revoir dans les salons.`, tab: "communaute", level: "high" });
  const notImported = Object.entries(counts).filter(([, n]) => n === 0).map(([t]) => ({ concours: "Concours", quizzes: "Quiz", annales: "Annales", rooms: "Salons" }[t]));
  if (notImported.length) todo.push({ text: `Importer les données de départ : ${notImported.join(", ")} (bouton « Importer » dans chaque onglet).`, tab: notImported[0] === "Salons" ? "communaute" : notImported[0] === "Quiz" ? "quiz" : notImported[0].toLowerCase(), level: "mid" });
  const age = verifiedAt ? -daysLeft(verifiedAt) : null;
  if (age != null && age > 14) todo.push({ text: `Les dates des concours n'ont pas été revérifiées depuis ${age} jours. Relis la liste puis clique « Tout est vérifié aujourd'hui ».`, tab: "concours", level: "mid" });
  const soon = active.filter((c) => !c.confirmed && c.start && c.status === "upcoming" && daysLeft(c.start) <= 30);
  soon.forEach((c) => todo.push({ text: `« ${c.fr} » est prévu dans ${daysLeft(c.start)} jours mais reste « à confirmer » : vérifie si l'annonce officielle est sortie.`, tab: "concours", level: "mid" }));

  if (!ads.client) todo.push({ text: "Publicité : renseigne ton ID éditeur AdSense (ca-pub-…) une fois inscrit sur adsense.google.com, sur ton propre domaine.", tab: "reglages", level: "low" });
  else if (!Object.values(ads.slots).some(Boolean)) todo.push({ text: "Publicité : site en cours de validation par AdSense. Une fois accepté, colle les IDs de tes blocs d'annonces.", tab: "reglages", level: "low" });
  else if (!ads.enabled) todo.push({ text: "Publicité : les annonces sont coupées.", tab: "reglages", level: "low" });

  const cards = stats ? [
    { label: "Comptes élèves", value: stats.accounts, sub: `+${stats.accounts_7d} cette semaine` },
    { label: "Alertes WhatsApp activées", value: stats.whatsapp_optin, sub: `${stats.alerts_sent_30d} messages envoyés en 30 j` },
    { label: "Écoles suivies", value: stats.favorites, sub: "tous élèves confondus" },
    { label: "Messages dans les salons", value: stats.messages_7d, sub: "ces 7 derniers jours" }
  ] : [];

  return (
    <div>
      <h1 className="text-2xl font-semibold">Tableau de bord</h1>
      {error && <p className="mt-4 rounded-xl bg-coral-soft text-coral px-4 py-3 text-sm font-semibold">{error.includes("admin_stats") || error.includes("function") ? "Erreur : exécute supabase/migration_v5_ecoles_communaute.sql pour activer le tableau de bord." : error}</p>}

      <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-3">
        {(stats ? cards : [1, 2, 3, 4]).map((c, i) => (
          <div key={i} className="card p-5">
            {stats ? (
              <>
                <p className="text-sm text-ink-soft">{c.label}</p>
                <p className="mt-1 text-3xl font-semibold" dir="ltr" style={{ textAlign: "start" }}>{c.value}</p>
                <p className="mt-1 text-xs text-ink-faint">{c.sub}</p>
              </>
            ) : <div className="h-20 rounded-lg bg-paper animate-pulse" />}
          </div>
        ))}
      </div>

      <div className="mt-6 grid lg:grid-cols-[1fr_320px] gap-6 items-start">
        <section className="card p-6">
          <h2 className="font-semibold">À faire</h2>
          {todo.length === 0 ? <p className="mt-3 text-ink-soft">Tout est à jour. 👍</p> : (
            <ul className="mt-3 grid gap-2">
              {todo.map((x, i) => (
                <li key={i} className={`flex flex-wrap items-center gap-3 rounded-xl px-4 py-3 ${x.level === "high" ? "bg-coral-soft" : "bg-paper"}`}>
                  <span className="flex-1 min-w-[200px] text-sm">{x.text}</span>
                  <button onClick={() => go(x.tab)} className="text-sm font-semibold text-brand-700 hover:underline">Ouvrir →</button>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card p-6">
          <h2 className="font-semibold">Écoles les plus suivies</h2>
          {stats?.top_schools?.length ? (
            <ol className="mt-3 grid gap-1.5 text-sm">
              {stats.top_schools.map((x, i) => (
                <li key={x.school_slug} className="flex justify-between"><span>{i + 1}. {name(x.school_slug)}</span><b>{x.n}</b></li>
              ))}
            </ol>
          ) : <p className="mt-3 text-sm text-ink-soft">Pas encore de données.</p>}
          <p className="mt-4 text-xs text-ink-faint">Chiffres agrégés uniquement : aucune donnée personnelle d'élève n'est affichée ici.</p>
        </section>
      </div>
    </div>
  );
}
