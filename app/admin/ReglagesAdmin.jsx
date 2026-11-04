"use client";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { SITE } from "../../lib/site";
import { DEFAULT_PICKS, DEFAULT_POPULAR, useSchoolsBase } from "../../components/ContentProvider";
import { revalidateSite, Msg, Field, Check, SchoolSelect, explain } from "./ui";
import { AD_SLOT_NAMES, isValidClient, isValidSlot } from "../../lib/ads";

// Réglages du site : informations légales (obligatoires avant la mise en ligne
// et pour AdSense), écoles et recherches mises en avant sur l'accueil.

const LEGAL = [
  { key: "legal_editor", label: "Éditeur du site", hint: "Ton nom, ou le nom de ta société si tu en crées une.", placeholder: "ex. Mohammed Oumjahd" },
  { key: "legal_address", label: "Adresse postale", placeholder: "ex. Kénitra, Maroc" },
  { key: "legal_email", label: "Email de contact", hint: "Affiché sur les pages Contact, Mentions légales et Confidentialité.", placeholder: "contact@…" },
  { key: "legal_cndp", label: "N° de déclaration CNDP", hint: "Obtenu après la déclaration du traitement auprès de la CNDP (loi 09-08).", placeholder: "ex. D-W-123/2026" }
];
const isPlaceholder = (v) => !v || /^\[.*\]$/.test(v.trim());
const AD_KEYS = ["google_site_verification", "ads_client", "ads_enabled", "ads_npa", "ads_txt_extra", ...AD_SLOT_NAMES.map((x) => `ads_slot_${x.key}`)];
const flag = (v, dflt) => (v == null || v === "" ? dflt : v === "1");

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
    setMsg("");
    const client = (values.ads_client || "").trim();
    if (client && !isValidClient(client)) return setMsg("Erreur : l'ID éditeur doit ressembler à ca-pub-1234567890123456 (dans AdSense : Compte > Informations sur le compte).");
    const bad = AD_SLOT_NAMES.find((x) => (values[`ads_slot_${x.key}`] || "").trim() && !isValidSlot(values[`ads_slot_${x.key}`]));
    if (bad) return setMsg(`Erreur : l'ID de l'emplacement « ${bad.label} » doit être un nombre (ex. 1234567890), copié depuis AdSense > Annonces > Par bloc d'annonces.`);
    setBusy(true);
    const rows = [
      ...LEGAL.map((l) => ({ key: l.key, value: (values[l.key] || "").trim() || null })),
      ...AD_KEYS.map((k) => ({ key: k, value: (values[k] ?? "").toString().trim() || null })),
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

      <AdsSection values={values} set={(k, v) => setValues((x) => ({ ...x, [k]: v }))} legalOk={LEGAL.every((l) => !isPlaceholder(values[l.key] ?? "") || !isPlaceholder(SITE.legal[l.key.replace("legal_", "")]))} />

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

function AdsSection({ values, set, legalOk }) {
  const client = (values.ads_client || "").trim();
  const [host, setHost] = useState("");
  useEffect(() => { setHost(window.location.hostname); }, []);
  const ownDomain = host && !/vercel\.app$|localhost|127\.0\.0\.1/.test(host);
  const steps = [
    { ok: ownDomain, text: ownDomain ? `Domaine : ${host}` : "Site sur ton propre domaine (ex. maslaki.ma). AdSense refuse les adresses en .vercel.app." },
    { ok: legalOk, text: "Informations légales complétées (section ci-dessus)." },
    { ok: !!(values.google_site_verification || "").trim(), text: "Site validé dans Google Search Console et sitemap envoyé (/sitemap.xml) : Google indexe tes pages, ce qui aide l'examen AdSense." },
    { ok: isValidClient(client), text: "ID éditeur renseigné : il ajoute le code de validation sur toutes les pages et remplit /ads.txt." },
    { ok: null, text: "Dans AdSense > Confidentialité et messages : crée le message de consentement RGPD (Europe). Le lien « Gérer les cookies » du pied de page le rouvre." },
    { ok: AD_SLOT_NAMES.some((x) => isValidSlot(values[`ads_slot_${x.key}`])), text: "Après l'acceptation du site : crée les blocs d'annonces « display » dans AdSense et colle leurs IDs ci-dessous." }
  ];
  return (
    <section className="mt-6 card p-6 grid gap-4">
      <div>
        <h2 className="font-semibold">Publicité — Google AdSense</h2>
        <p className="mt-1 text-sm text-ink-soft">Les annonces n'apparaissent que sur les pages de contenu (accueil, écoles, concours, actualités). Jamais sur l'admin, l'espace élève, les salons ni les pages légales.</p>
      </div>
      <ol className="grid gap-1.5 text-sm">
        {steps.map((x, i) => (
          <li key={i} className="flex gap-2">
            <span className={x.ok === null ? "text-ink-faint" : x.ok ? "text-brand-700" : "text-coral"}>{x.ok === null ? "○" : x.ok ? "✓" : "✗"}</span>
            <span>{x.text}</span>
          </li>
        ))}
      </ol>
      <div className="grid md:grid-cols-2 gap-4">
        <Field label="ID éditeur (ca-pub-…)" hint="AdSense > Compte > Informations sur le compte. Renseigne-le dès l'inscription, avant la validation du site.">
          <input className="input" dir="ltr" value={values.ads_client || ""} placeholder="ca-pub-1234567890123456" onChange={(e) => set("ads_client", e.target.value)} />
        </Field>
        <div className="grid content-start gap-3 pt-6">
          <Check label="Afficher les annonces" checked={flag(values.ads_enabled, true)} onChange={(v) => set("ads_enabled", v ? "1" : "0")} />
          <Check label="Annonces non personnalisées uniquement" checked={flag(values.ads_npa, false)} onChange={(v) => set("ads_npa", v ? "1" : "0")} />
          <p className="text-xs text-ink-faint -mt-1">Conseillé pour un public de lycéens : Google ne cible pas les annonces selon l'historique de navigation. Revenus un peu plus bas.</p>
        </div>
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        {AD_SLOT_NAMES.map((x) => (
          <Field key={x.key} label={`Emplacement « ${x.label} »`} hint={x.hint}>
            <input className="input" dir="ltr" inputMode="numeric" value={values[`ads_slot_${x.key}`] || ""} placeholder="ex. 1234567890" onChange={(e) => set(`ads_slot_${x.key}`, e.target.value)} />
          </Field>
        ))}
      </div>
      <Field label="Code de validation Google Search Console (facultatif)" hint="Search Console > Ajouter une propriété > Préfixe d'URL > Balise HTML : colle seulement la valeur de content=&quot;…&quot;. Inutile si tu valides par DNS.">
        <input className="input" dir="ltr" value={values.google_site_verification || ""} placeholder="ex. AbCdEf123…" onChange={(e) => set("google_site_verification", e.target.value.replace(/.*content=["']?([^"'\s>]+).*/, "$1"))} />
      </Field>
      <Field label="Lignes ads.txt supplémentaires (facultatif)" hint="Seulement si une autre régie te le demande. Une ligne par régie. La ligne Google est ajoutée automatiquement.">
        <textarea className="input min-h-[70px] font-mono text-xs" dir="ltr" value={values.ads_txt_extra || ""} onChange={(e) => set("ads_txt_extra", e.target.value)} />
      </Field>
      <p className="text-xs text-ink-faint">Vérifier : <a href="/ads.txt" target="_blank" rel="noreferrer" className="underline">/ads.txt</a> (mis à jour dans les 5 min après l'enregistrement).</p>
    </section>
  );
}
