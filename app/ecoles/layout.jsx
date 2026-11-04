// Titre et description pour Google (la page elle-même est un composant client).
export const metadata = {
  title: { default: "Écoles et filières après le bac au Maroc", template: "%s | Maslaki" },
  description: "Annuaire de toutes les écoles du Maroc après le bac : accès, seuils, durée, diplôme, débouchés. Publiques et privées.",
  alternates: { canonical: "/ecoles" }
};

export default function Layout({ children }) {
  return children;
}
