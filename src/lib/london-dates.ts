import "server-only";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });
const shift = (d: string, n: number) => {
  const x = new Date(`${d}T12:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
};
/** Midnight in London on the given day, as an instant, allowing for British Summer Time. */
const midnight = (d: string) => {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/London",
      hour: "2-digit",
      hour12: false,
    }).format(new Date(`${d}T00:00:00Z`)),
  );
  return new Date(Date.parse(`${d}T00:00:00Z`) - (hour % 24) * 3600e3).toISOString();
};
const valid = (d: string | null | undefined) =>
  d && DAY.test(d) && !Number.isNaN(Date.parse(d)) ? d : null;
/** Inclusive day range; defaults to the last 30 days. */
export function londonRange(from?: string | null, to?: string | null) {
  const t = valid(to) ?? today(),
    f = valid(from) ?? shift(t, -29);
  return { from: f, to: t, start: midnight(f), end: midnight(shift(t, 1)) };
}
export const nextMidnight = (d: string) => midnight(shift(d, 1));
export const startOf = midnight;
export const validDay = valid;
