// Titre et description pour Google (la page elle-même est un composant client).
export const metadata = {
  title: "Test d'orientation gratuit",
  description: "Réponds à quelques questions et découvre les filières et écoles qui te correspondent après le bac.",
  alternates: { canonical: "/test" }
};

export default function Layout({ children }) {
  return children;
}
