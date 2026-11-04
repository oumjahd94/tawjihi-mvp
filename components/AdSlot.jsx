"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useAds } from "./ContentProvider";
import { useT } from "./LangProvider";

// Emplacement Google AdSense.
// - name : "home" | "list" | "article" | "school" (IDs réglés dans /admin > Réglages > Publicité)
// - Rien ne s'affiche tant que l'ID éditeur et l'ID de l'emplacement ne sont pas renseignés.
// - En développement, un cadre pointillé montre où la pub apparaîtra.
// - Un emplacement que Google ne remplit pas est replié (voir .ad-box dans globals.css).
export default function AdSlot({ name, format = "auto", className = "" }) {
  const ads = useAds();
  const path = usePathname();
  const slot = ads.slots[name];

  if (!ads.enabled || !slot) {
    if (process.env.NODE_ENV !== "development") return null;
    return (
      <div className={`grid place-items-center rounded-xl border-2 border-dashed border-line text-xs font-semibold text-ink-faint h-24 ${className}`}>
        Emplacement publicitaire « {name} »
      </div>
    );
  }
  // key = page : nouvel emplacement (et nouvelle annonce) à chaque navigation
  return <Unit key={path} client={ads.client} slot={slot} format={format} className={className} />;
}

function Unit({ client, slot, format, className }) {
  const ref = useRef(null);
  const t = useT();
  useEffect(() => {
    const el = ref.current;
    if (!el || el.dataset.pushed) return; // évite le double appel (mode strict React)
    el.dataset.pushed = "1";
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch {}
  }, []);
  return (
    <div className={`ad-box ${className}`} aria-label={t({ ar: "إعلان", fr: "Publicité" })}>
      <p className="text-[10px] uppercase tracking-wider text-ink-faint mb-1">{t({ ar: "إعلان", fr: "Publicité" })}</p>
      <ins ref={ref} className="adsbygoogle" style={{ display: "block", minHeight: 100 }}
        data-ad-client={client} data-ad-slot={slot} data-ad-format={format} data-full-width-responsive="true" />
    </div>
  );
}
