// Titre et description pour Google (la page elle-même est un composant client).
export const metadata = {
  title: "Mon espace",
  description: "Tes écoles suivies, tes notes et tes alertes.",
  alternates: { canonical: "/espace" },
  robots: { index: false, follow: true }
};

export default function Layout({ children }) {
  return children;
}
