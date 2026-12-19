"use client";

import { useState } from "react";
import { useModal } from "@/components/ModalProvider";
import { api } from "@/lib/client";
import { couponDate } from "@/lib/report";
import type { AdminCouponView } from "@/lib/types";

/** Create/edit form for a store coupon. Revision guards concurrent dashboard edits. */
export function CouponEditor({ coupon }: { coupon?: AdminCouponView }) {
  const { close } = useModal();
  const c = coupon ?? {
    id: "",
    revision: undefined as unknown as number,
    code: "",
    percent: 10,
    minimum: 0,
    customer_limit: 0,
    active: true,
    featured: false,
    expires_at: null,
  };
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const data = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      await api("admin/coupons", {
        id: c.id || undefined,
        revision: c.id ? c.revision : undefined,
        code: String(data.get("code")).trim(),
        percent: Number(data.get("percent")),
        minimum: Number(data.get("minimum")),
        customer_limit: Number(data.get("limit") || 0),
        expiry: (data.get("expiry") as string) || null,
        active: data.has("active"),
        featured: data.has("featured"),
      });
      close();
      window.location.reload();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="editor">
      <div className="tracking-label">Store promotions</div>
      <h2>{c.id ? "Edit" : "New"} coupon.</h2>
      <form id="offerForm" onSubmit={submit}>
        <label>
          Coupon code
          <input name="code" required minLength={3} maxLength={32} placeholder="e.g. WEEKEND15" defaultValue={c.code} autoCapitalize="characters" />
        </label>
        <label>
          Discount (%)
          <input type="number" name="percent" required min={1} max={99} defaultValue={c.percent} />
        </label>
        <label>
          Minimum spend (Rs.)
          <input type="number" name="minimum" required min={0} max={1000000000} defaultValue={c.minimum} />
        </label>
        <small>After product discounts, before delivery. Enter 0 for no minimum.</small>
        <label>
          Uses per customer
          <input type="number" name="limit" min={1} max={1000000} placeholder="Unlimited" defaultValue={c.customer_limit || ""} />
        </label>
        <label>
          Expiry date
          <input name="expiry" type="date" defaultValue={couponDate(c.expires_at)} />
        </label>
        <small>Valid through the end of this day in Pakistan. Leave blank for no expiry.</small>
        <label className="offer-enabled">
          <input type="checkbox" name="active" defaultChecked={c.active} /> Enabled
        </label>
        <label className="offer-enabled">
          <input type="checkbox" name="featured" defaultChecked={c.featured} /> Feature on homepage
        </label>
        <small>Shows the code to store visitors while active. Set an expiry date for a countdown.</small>
        <div className="error" role="alert">
          {error}
        </div>
        <button className="btn" type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save coupon"}
        </button>
      </form>
    </div>
  );
}
