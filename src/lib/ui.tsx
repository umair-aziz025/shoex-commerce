export const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export const money = (n: number | string) => "Rs. " + Number(n).toLocaleString("en-PK");

export const CATS = ["All", "Sneakers", "Boots", "Formal", "Slides", "Accessories"];

export const ICON_PATHS: Record<string, string> = {
  home: '<path d="M3 10 12 3l9 7v11H3z"/><path d="M9 21v-8h6v8"/>',
  shop: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z"/>',
  bag: '<rect x="4" y="7" width="16" height="14" rx="2"/><path d="M8 8V5a4 4 0 0 1 8 0v3"/>',
  track: '<rect x="2" y="5" width="13" height="12" rx="1"/><path d="M15 9h4l3 4v4h-7"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
};

export function Icon({ name }: { name: string }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICON_PATHS[name] }} />
  );
}

export function Logo({ tag = "b", className = "" }: { tag?: "b" | "plain"; className?: string }) {
  return (
    <span className={"logo " + className}>
      shoe{tag === "b" ? <b>X</b> : "X"}
    </span>
  );
}

export function readLocal<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}
