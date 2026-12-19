import type { OrderView } from "@/lib/types";

/** Order timestamps are UTC; the dashboard groups them by Pakistan calendar date. */
export function businessDay(date: Date): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Karachi" }).format(date);
}

export type SalesPoint = { day: string; amount: number; count: number };
export type SalesReport = {
  series: SalesPoint[];
  sales: number;
  count: number;
  units: number;
  average: number;
  top: { name: string; image: string; qty: number; amount: number }[];
};

/**
 * Aggregates non-cancelled orders into a daily series, allocating each order's
 * coupon savings across its lines proportionally to line value.
 */
export function reportFor(records: OrderView[], days: number, now = new Date()): SalesReport {
  const end = Date.parse(businessDay(now) + "T00:00:00Z");
  const series = Array.from({ length: days }, (_, i) => ({
    day: new Date(end - (days - i - 1) * 86400000).toISOString().slice(0, 10),
    amount: 0,
    count: 0,
  }));
  const dates = new Map(series.map((d) => [d.day, d]));
  const rank = new Map<string, { name: string; image: string; qty: number; amount: number }>();
  let sales = 0;
  let count = 0;
  let units = 0;

  for (const o of records) {
    if (o.status === "Cancelled") continue;
    const day = dates.get(businessDay(new Date(o.created.replace(" ", "T") + "Z")));
    if (!day) continue;
    day.count++;
    count++;
    let running = 0;
    let allocated = 0;
    const gross = o.total - o.delivery + (o.couponSavings || 0);
    for (const item of o.items) {
      running += item.price * item.qty;
      const share = o.couponSavings ? Math.round((o.couponSavings * running) / gross) : 0;
      const value = item.price * item.qty - (share - allocated);
      allocated = share;
      day.amount += value;
      sales += value;
      units += item.qty;
      const entry = rank.get(item.name) ?? { name: item.name, image: item.image, qty: 0, amount: 0 };
      entry.qty += item.qty;
      entry.amount += value;
      rank.set(item.name, entry);
    }
  }

  return {
    series,
    sales,
    count,
    units,
    average: count ? Math.round(sales / count) : 0,
    top: [...rank.values()].sort((a, b) => b.amount - a.amount),
  };
}

export function shortDate(day: string): string {
  return new Date(day + "T00:00:00Z").toLocaleDateString("en-GB", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** Formats a stored order timestamp for the dashboard (Pakistan time). */
export function orderDate(created: string): string {
  return new Date(created.replace(" ", "T") + "Z").toLocaleString("en-GB", {
    timeZone: "Asia/Karachi",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

/** Coupon expiry (unix seconds, exclusive) as a Pakistan calendar day for date inputs. */
export function couponDate(expiresAt: number | null): string {
  if (expiresAt == null) return "";
  return businessDay(new Date(expiresAt * 1000 - 1));
}
