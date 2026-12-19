"use client";

import { useEffect, useRef, useState } from "react";
import { money } from "@/lib/ui";
import type { SessionView } from "@/lib/types";

type Offer = SessionView["offers"][number];

const clock = (seconds: number) =>
  [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60].map((n) =>
    String(n).padStart(2, "0"),
  );

/** Homepage coupon strip. Timers are anchored to the server clock to avoid drift. */
export function FeaturedDeals({ offers, now }: { offers: Offer[]; now: number }) {
  const [remaining, setRemaining] = useState<Record<string, number>>({});
  const offset = useRef(now - Date.now());

  useEffect(() => {
    const live = offers.filter((o) => o.expiresAt);
    if (!live.length) return;
    const tick = () => {
      const time = Date.now() + offset.current;
      const next: Record<string, number> = {};
      for (const o of live) next[o.code] = Math.ceil(((o.expiresAt as number) * 1000 - time) / 1000);
      setRemaining(next);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [offers]);

  if (!offers.length) return null;

  return (
    <section id="featuredDeals" aria-label="Featured coupons">
      {offers.map((c) => (
        <DealCard key={c.code} coupon={c} seconds={c.expiresAt ? remaining[c.code] : undefined} />
      ))}
    </section>
  );
}

function DealCard({ coupon: c, seconds }: { coupon: Offer; seconds?: number }) {
  const [copied, setCopied] = useState<"" | "ok" | "manual">("");
  const code = useRef<HTMLElement>(null);

  if (c.expiresAt && seconds !== undefined && seconds <= 0) return null;

  const terms = [c.minimum ? `Minimum ${money(c.minimum)} after discounts` : "No minimum spend"];
  if (c.customerLimit) terms.push(`${c.customerLimit} per account`);

  async function copy() {
    try {
      await navigator.clipboard.writeText(c.code);
      setCopied("ok");
    } catch {
      const range = document.createRange();
      if (code.current) {
        range.selectNodeContents(code.current);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
      setCopied("manual");
    }
    setTimeout(() => setCopied(""), 3500);
  }

  const digits = seconds === undefined ? null : clock(seconds);

  return (
    <article className="glass-deal">
      <div className="deal-intro">
        <small>Checkout offer</small>
        <h2>
          Extra <em>{c.percent}% off</em>
        </h2>
        <p>{terms.join(" · ")}</p>
      </div>
      {c.expiresAt ? (
        <div className="deal-time" role="timer" aria-live="off">
          <small>Ends in</small>
          <div>
            {["Days", "Hrs", "Min", "Sec"].map((unit, i) => (
              <span key={unit}>
                <b>{digits ? digits[i] : "--"}</b>
                {unit}
              </span>
            ))}
          </div>
        </div>
      ) : (
        <small className="no-end">No expiry</small>
      )}
      <div className="deal-copy">
        <code ref={code}>{c.code}</code>
        <button type="button" aria-label={`Copy code ${c.code}`} onClick={copy}>
          {copied === "ok" ? "Copied ✓" : "Copy code"}
        </button>
        <span role="status" className={copied === "ok" ? "copy-success" : ""}>
          {copied === "ok" ? "Code copied" : copied === "manual" ? "Code selected. Use Copy on your device." : ""}
        </span>
      </div>
    </article>
  );
}
