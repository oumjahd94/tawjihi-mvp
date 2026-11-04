import { notFound } from "next/navigation";
import { SCHOOLS } from "../../../lib/schools";
import { getSchools } from "../../../lib/content";
import SchoolView from "./SchoolView";

export const revalidate = 300;
// Les écoles ajoutées depuis /admin n'existent pas au moment du build :
// leur page est générée à la première visite.
export const dynamicParams = true;

export function generateStaticParams() {
  return SCHOOLS.map((s) => ({ slug: s.slug }));
}

async function find(slug) {
  return (await getSchools()).find((s) => s.slug === slug) || null;
}

export async function generateMetadata({ params }) {
  const s = await find(params.slug);
  if (!s) return {};
  const seuil = s.seuil ? ` Seuil ${s.seuil.year}.` : "";
  return {
    title: `${s.acronym} : seuils, concours, inscription`,
    description: `${s.fr}${s.city ? ` (${s.city})` : ""} — accès, durée, diplôme, débouchés.${seuil} ${s.ar || ""}`,
    alternates: { canonical: `/ecoles/${s.slug}` }
  };
}

export default async function Page({ params }) {
  if (!(await find(params.slug))) notFound();
  return <SchoolView slug={params.slug} />;
}
