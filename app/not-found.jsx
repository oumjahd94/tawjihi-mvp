"use client";
import Link from "next/link";
import { useT } from "../components/LangProvider";

// Page 404 (lien cassé, école retirée…) : renvoie vers les rubriques principales.
export default function NotFound() {
  const t = useT();
  return (
    <section className="max-w-xl mx-auto px-4 py-24 text-center">
      <p className="text-6xl font-semibold text-brand-700" dir="ltr">404</p>
      <h1 className="mt-4 text-2xl font-semibold">{t({ ar: "الصفحة غير موجودة", fr: "Page introuvable" })}</h1>
      <p className="mt-2 text-ink-soft">{t({ ar: "ربما تم نقل هذه الصفحة أو حذفها.", fr: "Cette page a peut-être été déplacée ou supprimée." })}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn-primary">{t({ ar: "الصفحة الرئيسية", fr: "Accueil" })}</Link>
        <Link href="/ecoles" className="btn-ghost">{t({ ar: "المدارس", fr: "Écoles" })}</Link>
        <Link href="/concours" className="btn-ghost">{t({ ar: "المباريات", fr: "Concours" })}</Link>
      </div>
    </section>
  );
}
