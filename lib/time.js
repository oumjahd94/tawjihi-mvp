// Dates à l'heure du Maroc (Africa/Casablanca), quel que soit le fuseau du serveur.
const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Casablanca", year: "numeric", month: "2-digit", day: "2-digit" });

// "2026-11-04"
export const todayMorocco = (d = new Date()) => fmt.format(d);

export function addDaysMorocco(n) {
  const [y, m, d] = todayMorocco().split("-").map(Number);
  const x = new Date(Date.UTC(y, m - 1, d + n));
  return x.toISOString().slice(0, 10);
}
