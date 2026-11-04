"use client";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { SITE } from "../../lib/site";
import { DEFAULT_PICKS, DEFAULT_POPULAR, useSchoolsBase } from "../../components/ContentProvider";
import { revalidateSite, Msg, Field, SchoolSelect, explain } from "./ui";

// Réglages du site : informations légales (obligatoires avant la mise en ligne
// et pour AdSense), écoles et recherches mises en avant sur l'accueil.

const LEGAL = [
  { key: "legal_editor", label: "Éditeur du site", hint: "Ton nom, ou le nom de ta société si tu en crées une.", placeholder: "ex. Mohammed Oumjahd" },
  { key: "legal_address", label: "Adresse postale", placeholder: "ex. Kénitra, Maroc" },
  { key: "legal_email", label: "Email de contact", hint: "Affiché sur les pages Contact, Mentions légales et Confidentialité.", placeholder: "contact@…" },
  { key: "legal_cndp", label: "N° de déclaration CNDP", hint: "Obtenu après la déclaration du traitement auprès de la CNDP (loi 09-08).", placeholder: "ex. D-W-123/2026" }
];
const isPlaceholder = (v) => !v || /^\[.*\]$/.test(v.trim());

export default function ReglagesAdmin({ session }) {
  const [values, setValues] = useState(null);
  const [picks, setPicks] = useState([]);
  const [popular, setPopular] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const schools = useSchoolsBase();
  const name = (slug) => schools.find((s) => s.slug === slug)?.acronym || slug;

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("site_settings").select("key, value");
    if (error) { setMsg(explain(error)); setValues({}); return; }
    const v = Object.fromEntries((data || []).map((x) => [x.key, x.value]));
    setValues(v);
    setPicks(v.home_picks ? v.home_picks.split(",").filter(Boolean) : DEFAULT_PICKS);
    setPopular(v.home_popular || DEFAULT_POPULAR.join(", "));
  }, []);
  useEffect(() => { load(); }, [load]);

  async function save() {
    setBusy(true); setMsg("");
    const rows = [
      ...LEGAL.map((l) => ({ key: l.key, value: (values[l.key] || "").trim() || null })),
      { key: "home_picks", value: picks.join(",") },
      { key: "home_popular", value: popular.split(",").map((x) => x.trim()).filter(Boolean).join(", ") }
    ];
    const { error } = await supabase.from("site_settings").upsert(rows);
    setBusy(false);
    if (error) return setMsg(explain(error));
    await revalidateSite(session);
    setMsg("Réglages enregistrés. Le site est à jour.");
    load();
  }

  if (!values) return <p className="text-ink-soft">Chargement…</p>;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Réglages</h1>
        <button onClick={save} disabled={busy} className="btn-primary">Enregistrer</button>
      </div>
      <Msg msg={msg} />

      <section className="mt-6 card p-6 grid gap-4">
        <div>
          <h2 className="font-semibold">Informations légales</h2>
          <p className="mt-1 text-sm text-ink-soft">Obligatoires avant d'ouvrir le site au public (loi 09-08) et pour être accepté par Google AdSense.</p>
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          {LEGAL.map((l) => {
            const v = values[l.key] ?? "";
            const missing = isPlaceholder(v) && isPlaceholder(SITE.legal[l.key.replace("legal_", "")]);
            return (
              <Field key={l.key} label={<>{l.label} {missing && <span className="ms-1 rounded-md bg-coral-soft text-coral px-1.5 py-0.5 text-[11px]">à compléter</span>}</>} hint={l.hint}>
                <input className="input" value={v} placeholder={l.placeholder} onChange={(e) => setValues((x) => ({ ...x, [l.key]: e.target.value }))} />
              </Field>
            );
          })}
        </div>
        <p className="text-xs text-ink-faint">Hébergeur affiché : {SITE.legal.host}</p>
      </section>

      <section className="mt-6 card p-6 grid gap-4">
        <div>
          <h2 className="font-semibold">Accueil — « Les plus recherchées »</h2>
          <p className="mt-1 text-sm text-ink-soft">6 écoles conseillées, dans l'ordre d'affichage.</p>
        </div>
        <ol className="grid gap-2">
          {picks.map((slug, i) => (
            <li key={slug + i} className="flex items-center gap-3 rounded-xl bg-paper px-3 py-2">
              <span className="w-6 text-sm font-bold text-ink-soft">{i + 1}</span>
              <span className="flex-1 font-semibold">{name(slug)}</span>
              <button onClick={() => setPicks((p) => { const x = [...p]; if (i > 0) [x[i - 1], x[i]] = [x[i], x[i - 1]]; return x; })} disabled={i === 0} className="text-ink-soft disabled:opacity-30">↑</button>
              <button onClick={() => setPicks((p) => p.filter((_, k) => k !== i))} className="text-sm font-semibold text-coral">Retirer</button>
            </li>
          ))}
        </ol>
        {picks.length < 6 && (
          <Field label="Ajouter une école">
            <SchoolSelect value="" onChange={(v) => v && !picks.includes(v) && setPicks((p) => [...p, v])} emptyLabel="— Choisir —" />
          </Field>
        )}
      </section>

      <section className="mt-6 card p-6 grid gap-4">
        <h2 className="font-semibold">Accueil — recherches populaires</h2>
        <Field label="Raccourcis sous la barre de recherche" hint="Séparés par des virgules. Chaque mot lance une recherche dans l'annuaire.">
          <input className="input" value={popular} onChange={(e) => setPopular(e.target.value)} />
        </Field>
      </section>
    </div>
  );
}
