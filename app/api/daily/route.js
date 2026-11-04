// Rafraîchissement quotidien du site — exécuté chaque nuit par Vercel Cron (voir vercel.json).
// Regénère toutes les pages : date « Mis à jour le », statuts des concours (ouvert, clôturé),
// comptes à rebours J-x. Nécessite la variable CRON_SECRET sur Vercel.
import { revalidatePath, revalidateTag } from "next/cache";
import { todayMorocco } from "../../../lib/time";

export const dynamic = "force-dynamic";

export async function GET(request) {
  if (!process.env.CRON_SECRET || request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  revalidateTag("content");
  revalidatePath("/", "layout");
  return Response.json({ ok: true, date: todayMorocco() });
}
