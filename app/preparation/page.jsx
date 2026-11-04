import PreparationView from "./PreparationView";
import { getPrepContent } from "../../lib/content";

export const revalidate = 300;
export const metadata = {
  title: "Prépa concours : annales et quiz chronométrés",
  description: "Annales corrigées des concours post-bac (médecine, ENSA, ENSAM, ENCG…) et quiz chronométrés pour t'entraîner gratuitement.",
  alternates: { canonical: "/preparation" }
};

export default async function Page() {
  const { annales, quizzes } = await getPrepContent();
  return <PreparationView annales={annales} quizzes={quizzes} />;
}
