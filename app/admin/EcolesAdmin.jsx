"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabase";
import { SCHOOLS, CITIES, withEcoles } from "../../lib/schools";
import { BAC_TYPES, DOMAINS } from "../../lib/data";
import { TYPE_META, ACCESS_META } from "../../lib/format";
import { slugify, revalidateSite, Msg, Field, Check, Bilingual, explain } from "./ui";

// Annuaire des écoles : la liste de base est dans le code (lib/schools.js) ;
// ici on corrige une fiche, on ajoute une école ou on en masque une.
// Pour une école du code, seuls les champs modifiés sont enregistrés :
// « Annuler mes modifications » la remet exactement comme avant.

const W75 = { regional: 0.25, cc: 0, national: 0.75 };
const WBAC = { regional: 0.25, cc: 0.25, national: 0.5 };
const CODE = new Map(SCHOOLS.map((s) => [s.slug, s]));
const norm = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

// Champs modifiables (le seuil se gère dans l'onglet Seuils)
const FIELDS = ["acronym", "fr", "ar", "city", "domain", "type", "years", "diploma_fr", "diploma_ar", "paid", "fees_fr", "fees_ar", "access", "weights", "bacs", "apply", "website", "facts_fr", "facts_ar", "reality_fr", "reality_ar", "careers", "isNew"];
const BLANK = { acronym: "", fr: "", ar: "", city: "", domain: "ingenierie", type: "public", years: 3, diploma_fr: "", diploma_ar: "", paid: false, fees_fr: "", fees_ar: "", access: "dossier", weights: WBAC, bacs: BAC_TYPES.map((b) => b.code), apply: "", website: "", facts_fr: "", facts_ar: "", reality_fr: "", reality_ar: "", careers: [], isNew: false };

const toForm = (s) => Object.fromEntries(FIELDS.map((k) => [k, s?.[k] ?? BLANK[k]]));
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const empty = (v) => v === "" || v == null || (Array.isArray(v) && !v.length);
// Adresse proposée : sigle + ville, sans répéter la ville si elle est déjà dans le sigle
const autoSlug = (acronym, city) => { const a = slugify(acronym || ""), c = slugify(city || ""); return !c || a.includes(c) ? a : `${a}-${c}`; };

export default function EcolesAdmin({ session }) {
  const [rows, setRows] = useState(null);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [editing, setEditing] = useState(null);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("ecoles").select("*");
    if (error) { setMsg(explain(error)); setRows([]); return; }
    setRows(data);
  }, []);
  useEffect(() => { load(); }, [load]);

  const byRow = useMemo(() => new Map((rows || []).map((r) => [r.slug, r])), [rows]);
  // Liste complète, y compris les écoles masquées (pour pouvoir les réafficher)
  const all = useMemo(() => withEcoles(SCHOOLS, (rows || []).map((r) => ({ ...r, hidden: false }))), [rows]);

  const list = useMemo(() => {
    const nq = norm(q);
    return all
      .filter((s) => {
        const r = byRow.get(s.slug);
        if (filter === "edited") return r && CODE.has(s.slug) && Object.keys(r.data || {}).length;
        if (filter === "added") return r && !CODE.has(s.slug);
        if (filter === "hidden") return r?.hidden;
        return true;
      })
      .filter((s) => !nq || norm(`${s.acronym} ${s.fr} ${s.ar} ${s.city || ""}`).includes(nq))
      .slice(0, 60);
  }, [all, byRow, q, filter]);

  async function done(text) { setMsg(text); setEditing(null); await revalidateSite(session); load(); }

  async function toggleHidden(s) {
    const r = byRow.get(s.slug);
    const hidden = !r?.hidden;
    const { error } = await supabase.from("ecoles").upsert({ slug: s.slug, data: r?.data || {}, hidden });
    done(error ? explain(error) : hidden ? `${s.acronym} est masquée du site.` : `${s.acronym} est de nouveau visible.`);
  }

  async function reset(s) {
    const added = !CODE.has(s.slug);
    if (!confirm(added ? `Supprimer définitivement ${s.acronym} ?` : `Annuler toutes tes modifications sur ${s.acronym} ?`)) return;
    const { error } = await supabase.from("ecoles").delete().eq("slug", s.slug);
    done(error ? explain(error) : added ? `${s.acronym} supprimée.` : `${s.acronym} : fiche d'origine rétablie.`);
  }

  if (editing) return <EcoleEditor school={editing.school} isNew={editing.isNew} row={editing.school ? byRow.get(editing.school.slug) : null} all={all} onCancel={() => setEditing(null)} onDone={done} />;

  const counts = {
    edited: (rows || []).filter((r) => CODE.has(r.slug) && Object.keys(r.data || {}).length).length,
    added: (rows || []).filter((r) => !CODE.has(r.slug)).length,
    hidden: (rows || []).filter((r) => r.hidden).length
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Écoles <span className="text-ink-faint">({all.filter((s) => s.kind === "establishment").length} établissements)</span></h1>
          <p className="mt-1 text-sm text-ink-soft max-w-3xl">Corrige une fiche, ajoute une école qui vient d'ouvrir ou masque une école fermée. Les seuils se gèrent dans l'onglet Seuils.</p>
        </div>
        <button onClick={() => setEditing({ school: null, isNew: true })} className="btn-primary">+ Ajouter une école</button>
      </div>
      <Msg msg={msg} />

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <input className="input max-w-sm" placeholder="Chercher (nom, sigle, ville)…" value={q} onChange={(e) => setQ(e.target.value)} />
        {[["all", "Toutes"], ["edited", `Modifiées (${counts.edited})`], ["added", `Ajoutées (${counts.added})`], ["hidden", `Masquées (${counts.hidden})`]].map(([k, l]) => (
          <button key={k} onClick={() => setFilter(k)} className={`chip ${filter === k ? "chip-on" : ""}`}>{l}</button>
        ))}
      </div>

      <div className="mt-4 card divide-y divide-line overflow-hidden">
        {rows === null && <p className="p-6 text-ink-soft">Chargement…</p>}
        {rows && list.length === 0 && <p className="p-6 text-ink-soft">Aucune école trouvée.</p>}
        {rows && list.map((s) => {
          const r = byRow.get(s.slug);
          const added = !CODE.has(s.slug);
          const edited = r && !added && Object.keys(r.data || {}).length > 0;
          return (
            <div key={s.slug} className={`p-4 flex flex-wrap items-center gap-3 ${r?.hidden ? "opacity-60" : ""}`}>
              {added && <span className="rounded-md bg-gold-400 text-brand-950 px-2 py-0.5 text-xs font-bold">Ajoutée</span>}
              {edited && <span className="rounded-md bg-brand-600 text-white px-2 py-0.5 text-xs font-semibold">Modifiée</span>}
              {r?.hidden && <span className="rounded-md px-2 py-0.5 text-xs font-semibold bg-paper text-ink-soft ring-1 ring-line">Masquée</span>}
              <div className="flex-1 min-w-[220px]">
                <p className="font-semibold">{s.acronym} <span className="font-normal text-ink-soft">— {s.fr}</span></p>
                <p className="text-xs text-ink-faint">
                  {s.kind === "network" ? `Réseau · ${s.count} établissements` : [s.city, TYPE_META[s.type]?.fr, s.network && `réseau ${s.network.toUpperCase()}`].filter(Boolean).join(" · ")}
                </p>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 w-full sm:w-auto">
                <button onClick={() => setEditing({ school: s, isNew: false })} className="text-sm font-semibold hover:text-brand-700">Modifier</button>
                <button onClick={() => toggleHidden(s)} className="text-sm font-semibold text-ink-soft hover:text-ink">{r?.hidden ? "Afficher" : "Masquer"}</button>
                {(edited || added) && <button onClick={() => reset(s)} className="text-sm font-semibold text-coral">{added ? "Supprimer" : "Annuler mes modifications"}</button>}
              </div>
            </div>
          );
        })}
      </div>
      {list.length === 60 && <p className="mt-3 text-xs text-ink-faint">60 premiers résultats : affine ta recherche.</p>}
    </div>
  );
}

function EcoleEditor({ school, isNew, row, all, onCancel, onDone }) {
  const original = school ? CODE.get(school.slug) : null; // fiche du code (null pour une école ajoutée)
  const [f, setF] = useState(() => toForm(school));
  const [slug, setSlug] = useState(school?.slug || "");
  const [network, setNetwork] = useState(school?.network || "");
  const [careersText, setCareersText] = useState(() => (school?.careers || []).map((c) => `${c.fr} | ${c.ar || ""}`).join("\n"));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const networks = useMemo(() => all.filter((s) => s.kind === "network"), [all]);
  const cities = useMemo(() => [...new Set([...CITIES, ...all.map((s) => s.city).filter(Boolean)])].sort((a, b) => a.localeCompare(b, "fr")), [all]);

  // Nouvelle école rattachée à un réseau : on reprend les infos du réseau comme point de départ
  function pickNetwork(n) {
    setNetwork(n);
    const net = networks.find((x) => x.slug === n);
    if (!net) return;
    setF((x) => ({ ...x, ...Object.fromEntries(["domain", "type", "years", "diploma_fr", "diploma_ar", "paid", "access", "weights", "bacs", "apply", "facts_fr", "facts_ar", "reality_fr", "reality_ar", "careers"].filter((k) => net[k] !== undefined).map((k) => [k, net[k]])), acronym: x.acronym || `${net.acronym} ` }));
    setCareersText((net.careers || []).map((c) => `${c.fr} | ${c.ar || ""}`).join("\n"));
  }

  async function save() {
    setError("");
    const careers = careersText.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => { const [fr, ar] = l.split("|").map((x) => x.trim()); return { fr, ar: ar || fr }; });
    const form = { ...f, careers, years: Number(f.years) || 0 };
    if (!form.acronym.trim() || !form.fr.trim()) return setError("Le sigle et le nom en français sont obligatoires.");
    if (!form.bacs.length) return setError("Coche au moins un type de bac accepté.");
    for (const k of ["apply", "website"]) if (form[k] && !/^https?:\/\//.test(form[k])) return setError("Les liens doivent commencer par https://");

    let data;
    const finalSlug = isNew ? slug || autoSlug(form.acronym, form.city) : school.slug;
    if (isNew) {
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(finalSlug)) return setError("Adresse (slug) invalide : lettres minuscules, chiffres et tirets.");
      if (all.some((s) => s.slug === finalSlug)) return setError("Cette adresse existe déjà : choisis-en une autre.");
      data = Object.fromEntries(Object.entries(form).filter(([, v]) => !empty(v)));
      if (network) data.network = network;
    } else if (original) {
      // Seulement ce qui diffère du code
      data = Object.fromEntries(FIELDS.filter((k) => !same(form[k], original[k] ?? BLANK[k]) && !(empty(form[k]) && empty(original[k]))).map((k) => [k, form[k]]));
    } else {
      data = { ...Object.fromEntries(Object.entries(form).filter(([, v]) => !empty(v))), ...(row?.data?.network ? { network: row.data.network } : {}) };
    }

    setBusy(true);
    const { error } = !isNew && original && !Object.keys(data).length && !row?.hidden
      ? await supabase.from("ecoles").delete().eq("slug", finalSlug)
      : await supabase.from("ecoles").upsert({ slug: finalSlug, data, hidden: row?.hidden || false });
    setBusy(false);
    if (error) return setError(explain(error));
    onDone(isNew ? `${form.acronym} ajoutée : /ecoles/${finalSlug}` : `${form.acronym} mise à jour.`);
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button onClick={onCancel} className="text-sm font-semibold text-ink-soft hover:text-ink">← Retour à la liste</button>
        <button onClick={save} disabled={busy} className="btn-primary">{isNew ? "Ajouter l'école" : "Enregistrer"}</button>
      </div>
      {error && <p className="mt-4 rounded-xl bg-coral-soft text-coral px-4 py-3 text-sm font-semibold">{error}</p>}

      <div className="mt-6 grid gap-6">
        <section className="card p-6 grid gap-4">
          <h2 className="font-semibold">{isNew ? "Nouvelle école" : `${school.acronym} — identité`}</h2>
          {isNew && (
            <Field label="Rattacher à un réseau (facultatif)" hint="Ex. une nouvelle ENCG : elle reprend la durée, l'accès, le seuil… du réseau ENCG.">
              <select className="input" value={network} onChange={(e) => pickNetwork(e.target.value)}>
                <option value="">— École indépendante —</option>
                {networks.map((n) => <option key={n.slug} value={n.slug}>{n.acronym} — {n.fr}</option>)}
              </select>
            </Field>
          )}
          <div className="grid sm:grid-cols-[180px_1fr] gap-4">
            <Field label="Sigle *"><input className="input" value={f.acronym} onChange={(e) => set("acronym")(e.target.value)} placeholder="ex. ENCG Laâyoune" /></Field>
            <Field label="Ville">
              <input className="input" list="cities" value={f.city || ""} onChange={(e) => set("city")(e.target.value)} />
              <datalist id="cities">{cities.map((c) => <option key={c} value={c} />)}</datalist>
            </Field>
          </div>
          <Bilingual label="Nom complet" required fr={f.fr} ar={f.ar} onFr={set("fr")} onAr={set("ar")} />
          {isNew && (
            <Field label="Adresse de la fiche" hint={`maslaki.ma/ecoles/${slug || autoSlug(f.acronym, f.city) || "…"}`}>
              <input className="input font-mono text-sm" value={slug} onChange={(e) => setSlug(slugify(e.target.value))} placeholder="générée automatiquement" />
            </Field>
          )}
          <div className="grid sm:grid-cols-3 gap-4">
            <Field label="Domaine">
              <select className="input" value={f.domain} onChange={(e) => set("domain")(e.target.value)}>{DOMAINS.map((d) => <option key={d.slug} value={d.slug}>{d.fr}</option>)}</select>
            </Field>
            <Field label="Statut">
              <select className="input" value={f.type} onChange={(e) => set("type")(e.target.value)}>{Object.entries(TYPE_META).map(([k, v]) => <option key={k} value={k}>{v.fr}</option>)}</select>
            </Field>
            <Field label="Durée (années)"><input type="number" min="1" max="10" className="input" value={f.years} onChange={(e) => set("years")(e.target.value)} /></Field>
          </div>
          <Check label="Nouvelle école" hint="Affiche un badge « Nouveau » sur la fiche." checked={f.isNew} onChange={set("isNew")} />
        </section>

        <section className="card p-6 grid gap-4">
          <h2 className="font-semibold">Admission</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Mode d'accès">
              <select className="input" value={f.access} onChange={(e) => set("access")(e.target.value)}>{Object.entries(ACCESS_META).map(([k, v]) => <option key={k} value={k}>{v.fr}</option>)}</select>
            </Field>
            <Field label="Note de présélection" hint="Sert au simulateur quand l'école a un seuil.">
              <select className="input" value={same(f.weights, W75) ? "75" : "bac"} onChange={(e) => set("weights")(e.target.value === "75" ? W75 : WBAC)}>
                <option value="75">75 % national + 25 % régional</option>
                <option value="bac">Moyenne du bac (25 % CC + 25 % régional + 50 % national)</option>
              </select>
            </Field>
          </div>
          <div className="grid gap-2">
            <p className="text-sm font-semibold">Bacs acceptés</p>
            <div className="flex flex-wrap gap-2">
              {BAC_TYPES.map((b) => {
                const on = f.bacs.includes(b.code);
                return <button key={b.code} type="button" onClick={() => set("bacs")(on ? f.bacs.filter((x) => x !== b.code) : [...f.bacs, b.code])} className={`chip ${on ? "chip-on" : ""}`} title={b.fr}>{b.code}</button>;
              })}
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Plateforme de candidature"><input className="input" value={f.apply || ""} onChange={(e) => set("apply")(e.target.value)} placeholder="https://www.cursussup.gov.ma" /></Field>
            <Field label="Site officiel"><input className="input" value={f.website || ""} onChange={(e) => set("website")(e.target.value)} placeholder="https://…" /></Field>
          </div>
        </section>

        <section className="card p-6 grid gap-4">
          <h2 className="font-semibold">Diplôme et frais</h2>
          <Bilingual label="Diplôme" fr={f.diploma_fr} ar={f.diploma_ar} onFr={set("diploma_fr")} onAr={set("diploma_ar")} hint="Ex. « Ingénieur d'État »" />
          <Check label="École payante" checked={f.paid} onChange={set("paid")} />
          {f.paid && <Bilingual label="Frais (facultatif)" fr={f.fees_fr} ar={f.fees_ar} onFr={set("fees_fr")} onAr={set("fees_ar")} hint="Ex. « Environ 60 000 DH par an ». Vide : « Payant · voir le site officiel »." />}
        </section>

        <section className="card p-6 grid gap-4">
          <h2 className="font-semibold">Présentation</h2>
          <Bilingual label="En bref" rows={3} fr={f.facts_fr} ar={f.facts_ar} onFr={set("facts_fr")} onAr={set("facts_ar")} />
          <Bilingual label="La réalité du terrain (bloc « Sans filtre »)" rows={3} fr={f.reality_fr} ar={f.reality_ar} onFr={set("reality_fr")} onAr={set("reality_ar")} />
          <Field label="Débouchés" hint="Un métier par ligne, au format « Français | العربية ».">
            <textarea className="input" rows={4} value={careersText} onChange={(e) => setCareersText(e.target.value)} placeholder={"Ingénieur logiciel | مهندس برمجيات\nData scientist | عالم بيانات"} />
          </Field>
        </section>
      </div>
    </div>
  );
}
