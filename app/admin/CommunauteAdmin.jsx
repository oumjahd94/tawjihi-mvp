"use client";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { ROOMS } from "../../lib/data";
import { useRooms } from "../../components/ContentProvider";
import { slugify, revalidateSite, Msg, Field, Check, Bilingual, SchoolSelect, explain } from "./ui";

// Communauté : modération des salons (public souvent mineur), listes d'attente, salons.
// Un message signalé par 3 élèves est masqué automatiquement en attendant ta décision.

const when = (iso) => new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function CommunauteAdmin({ session }) {
  const [view, setView] = useState("review");
  return (
    <div>
      <h1 className="text-2xl font-semibold">Communauté</h1>
      <div className="mt-4 flex flex-wrap gap-2">
        {[["review", "À revoir"], ["messages", "Tous les messages"], ["waitlist", "Listes d'attente"], ["rooms", "Salons"]].map(([k, l]) => (
          <button key={k} onClick={() => setView(k)} className={`chip ${view === k ? "chip-on" : ""}`}>{l}</button>
        ))}
      </div>
      {view === "review" && <Messages key="r" onlyReported />}
      {view === "messages" && <Messages key="m" />}
      {view === "waitlist" && <Waitlist />}
      {view === "rooms" && <Rooms session={session} />}
    </div>
  );
}

function Messages({ onlyReported = false }) {
  const [rows, setRows] = useState(null);
  const [room, setRoom] = useState("");
  const [msg, setMsg] = useState("");
  const rooms = useRooms();

  const load = useCallback(async () => {
    let req = supabase.from("messages").select("*").order("created_at", { ascending: false }).limit(150);
    if (onlyReported) req = req.gt("reports", 0).eq("reviewed", false);
    if (room) req = req.eq("room", room);
    const { data, error } = await req;
    if (error) { setMsg(explain(error)); setRows([]); return; }
    setRows(data);
  }, [onlyReported, room]);
  useEffect(() => { load(); }, [load]);

  async function update(m, patch, text) {
    const { error } = await supabase.from("messages").update({ reviewed: true, ...patch }).eq("id", m.id);
    setMsg(error ? explain(error) : text); load();
  }
  async function remove(m) {
    if (!confirm("Supprimer définitivement ce message ?")) return;
    const { error } = await supabase.from("messages").delete().eq("id", m.id);
    setMsg(error ? explain(error) : "Message supprimé."); load();
  }

  return (
    <div className="mt-6">
      <p className="text-sm text-ink-soft">
        {onlyReported ? "Messages signalés par des élèves et pas encore traités. À 3 signalements, un message est masqué automatiquement." : "Les 150 derniers messages, masqués compris."}
      </p>
      {!onlyReported && (
        <select className="input mt-3 max-w-xs" value={room} onChange={(e) => setRoom(e.target.value)}>
          <option value="">Tous les salons</option>
          {rooms.map((r) => <option key={r.slug} value={r.slug}>{r.fr}</option>)}
        </select>
      )}
      <Msg msg={msg} />
      <div className="mt-4 card divide-y divide-line overflow-hidden">
        {rows === null && <p className="p-6 text-ink-soft">Chargement…</p>}
        {rows?.length === 0 && <p className="p-6 text-ink-soft">{onlyReported ? "Rien à revoir. 👍" : "Aucun message."}</p>}
        {rows?.map((m) => (
          <div key={m.id} className={`p-4 grid gap-2 ${m.hidden ? "bg-paper" : ""}`}>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-ink">{m.author}</span>
              <span className="text-ink-faint"># {m.room} · {when(m.created_at)}</span>
              {m.reports > 0 && <span className="rounded-md bg-coral-soft text-coral px-2 py-0.5 font-semibold">{m.reports} signalement{m.reports > 1 ? "s" : ""}</span>}
              {m.hidden && <span className="rounded-md bg-ink text-white px-2 py-0.5 font-semibold">Masqué</span>}
            </div>
            <p className="leading-relaxed whitespace-pre-line break-words">{m.body}</p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold">
              {m.hidden
                ? <button onClick={() => update(m, { hidden: false }, "Message de nouveau visible.")} className="text-brand-700">Rétablir</button>
                : <button onClick={() => update(m, { hidden: true }, "Message masqué.")} className="text-ink">Masquer</button>}
              {m.reports > 0 && !m.reviewed && !m.hidden && <button onClick={() => update(m, {}, "Signalement classé : le message reste visible.")} className="text-ink-soft">Rien à signaler</button>}
              <button onClick={() => remove(m)} className="text-coral">Supprimer</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Waitlist() {
  const [rows, setRows] = useState(null);
  const [msg, setMsg] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await supabase.from("waitlist_reports").select("*").order("created_at", { ascending: false }).limit(150);
    if (error) { setMsg(explain(error)); setRows([]); return; }
    setRows(data);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function remove(r) {
    if (!confirm(`Supprimer la remontée « ${r.school} — rang ${r.rank_called} » ?`)) return;
    const { error } = await supabase.from("waitlist_reports").delete().eq("id", r.id);
    setMsg(error ? explain(error) : "Remontée supprimée."); load();
  }

  return (
    <div className="mt-6">
      <p className="text-sm text-ink-soft">Derniers rangs appelés signalés par les élèves. Supprime ceux qui sont faux ou fantaisistes.</p>
      <Msg msg={msg} />
      <div className="mt-4 card divide-y divide-line overflow-hidden">
        {rows === null && <p className="p-6 text-ink-soft">Chargement…</p>}
        {rows?.length === 0 && <p className="p-6 text-ink-soft">Aucune remontée pour l'instant.</p>}
        {rows?.map((r) => (
          <div key={r.id} className="p-4 flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-[200px]">
              <p className="font-semibold">{r.school} <span className="font-normal text-ink-soft">— liste {r.list_number}, rang <b dir="ltr">#{r.rank_called}</b></span></p>
              <p className="text-xs text-ink-faint"># {r.room} · {when(r.created_at)}</p>
            </div>
            <button onClick={() => remove(r)} className="text-sm font-semibold text-coral">Supprimer</button>
          </div>
        ))}
      </div>
    </div>
  );
}

const EMPTY_ROOM = { slug: "", title_fr: "", title_ar: "", school: null, sort: 0, visible: true };

function Rooms({ session }) {
  const [rows, setRows] = useState(null);
  const [editing, setEditing] = useState(null);
  const [msg, setMsg] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await supabase.from("rooms").select("*").order("sort").order("slug");
    if (error) { setMsg(explain(error)); setRows([]); return; }
    setRows(data);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function done(text) { setMsg(text); setEditing(null); await revalidateSite(session); load(); }

  async function importCode() {
    const data = ROOMS.map((r, i) => ({ slug: r.slug, title_fr: r.fr, title_ar: r.ar, school: r.school, sort: i, visible: true }));
    const { error } = await supabase.from("rooms").insert(data);
    done(error ? explain(error) : `${data.length} salons importés.`);
  }
  async function save() {
    const f = editing;
    const slug = f.slug || slugify(f.title_fr);
    if (!f.title_fr.trim() || !slug) return setMsg("Erreur : le nom du salon est obligatoire.");
    const row = { slug, title_fr: f.title_fr, title_ar: f.title_ar || null, school: f.school || null, sort: Number(f.sort) || 0, visible: !!f.visible };
    const { error } = f._new ? await supabase.from("rooms").insert(row) : await supabase.from("rooms").update(row).eq("slug", f.slug);
    done(error ? explain(error) : f._new ? "Salon créé." : "Salon mis à jour.");
  }
  async function remove(r) {
    if (!confirm(`Supprimer le salon « ${r.title_fr} » ? Ses messages restent en base mais ne seront plus affichés.`)) return;
    const { error } = await supabase.from("rooms").delete().eq("slug", r.slug);
    done(error ? explain(error) : "Salon supprimé.");
  }

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-soft">Salons affichés sur la page Communauté et sur les fiches écoles liées.</p>
        {rows?.length > 0 && !editing && <button onClick={() => setEditing({ ...EMPTY_ROOM, _new: true })} className="btn-primary">+ Nouveau salon</button>}
      </div>
      <Msg msg={msg} />
      {rows && rows.length === 0 && (
        <div className="mt-4 card p-6">
          <p className="font-semibold">Le site affiche pour l'instant les {ROOMS.length} salons écrits dans le code.</p>
          <button onClick={importCode} className="btn-primary mt-4">Importer les {ROOMS.length} salons actuels</button>
        </div>
      )}
      {editing && (
        <div className="mt-4 card p-6 grid gap-4">
          <Bilingual label="Nom du salon" required fr={editing.title_fr} ar={editing.title_ar} onFr={(v) => setEditing((x) => ({ ...x, title_fr: v, ...(x._new ? { slug: slugify(v) } : {}) }))} onAr={(v) => setEditing((x) => ({ ...x, title_ar: v }))} />
          <div className="grid sm:grid-cols-[1fr_160px] gap-4">
            <Field label="École liée" hint="Le salon apparaît sur la fiche de cette école."><SchoolSelect value={editing.school} onChange={(v) => setEditing((x) => ({ ...x, school: v }))} emptyLabel="— Aucune (salon général) —" /></Field>
            <Field label="Ordre"><input type="number" className="input" value={editing.sort} onChange={(e) => setEditing((x) => ({ ...x, sort: e.target.value }))} /></Field>
          </div>
          <Check label="Visible sur le site" checked={editing.visible} onChange={(v) => setEditing((x) => ({ ...x, visible: v }))} />
          <div className="flex gap-2">
            <button onClick={save} className="btn-primary">{editing._new ? "Créer" : "Enregistrer"}</button>
            <button onClick={() => setEditing(null)} className="btn-ghost">Annuler</button>
          </div>
        </div>
      )}
      {rows?.length > 0 && (
        <div className="mt-4 card divide-y divide-line overflow-hidden">
          {rows.map((r) => (
            <div key={r.slug} className={`p-4 flex flex-wrap items-center gap-3 ${r.visible ? "" : "opacity-60"}`}>
              <div className="flex-1 min-w-[200px]">
                <p className="font-semibold"># {r.title_fr}</p>
                <p className="text-xs text-ink-faint">{r.school ? `École : ${r.school}` : "Salon général"} · ordre {r.sort}{r.visible ? "" : " · masqué"}</p>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                <button onClick={() => setEditing({ ...r })} className="text-sm font-semibold hover:text-brand-700">Modifier</button>
                <button onClick={() => remove(r)} className="text-sm font-semibold text-coral">Supprimer</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
