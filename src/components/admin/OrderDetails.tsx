"use client";

import { useState } from "react";
import { useModal } from "@/components/ModalProvider";
import { api } from "@/lib/client";
import { canTransitionPayment, ORDER_STATUSES, PAYMENT_STATUSES, isOpenOrder } from "@/lib/pricing";
import { money } from "@/lib/ui";
import type { OrderView } from "@/lib/types";

/** Order drawer: lines, bill, fulfilment status and payment state. */
export function OrderDetails({ order }: { order: OrderView }) {
  const { close } = useModal();
  const [status, setStatus] = useState(order.status);
  const [payment, setPayment] = useState(order.paymentStatus);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const open = isOpenOrder(order.status);
  const savings = order.items.reduce((n, x) => n + (x.listPrice - x.price) * x.qty, 0);
  const subtotal = order.total - order.delivery + order.couponSavings;
  const nextPayments = PAYMENT_STATUSES.filter((s) => canTransitionPayment(order.paymentStatus, s));
  const changed = status !== order.status || payment !== order.paymentStatus;

  async function save() {
    if (status === "Cancelled" && !confirm("Cancel this order and return its items to stock? This cannot be undone.")) return;
    setBusy(true);
    setError("");
    try {
      await api("admin/order", {
        id: order.id,
        ...(status !== order.status ? { status } : {}),
        ...(payment !== order.paymentStatus ? { paymentStatus: payment } : {}),
      });
      close();
      window.location.reload();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="order-view">
      <div className="tracking-label">Demo order</div>
      <h2 id="purchaseTitle">{order.id}</h2>
      <p>
        {order.name} · {order.phone}
        <br />
        {order.address}, {order.city}
      </p>
      {order.items.map((x, i) => (
        <article className="line-card" key={i}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={x.image} alt="" />
          <div>
            <div className="line-title">
              <strong>{x.name}</strong>
              <b>{money(x.price * x.qty)}</b>
            </div>
            <p>
              {x.color} · Size {x.size} · Qty {x.qty}
            </p>
          </div>
        </article>
      ))}
      <div className="bill">
        <div>
          Payment <span>{order.paymentMethod} · {order.paymentStatus}{order.paymentRef ? ` · ${order.paymentRef}` : ""}</span>
        </div>
        <div>
          Original subtotal <span>{money(subtotal + savings)}</span>
        </div>
        {savings ? (
          <>
            <div className="saving">
              Product discounts <span>−{money(savings)}</span>
            </div>
            <div>
              Sale subtotal <span>{money(subtotal)}</span>
            </div>
          </>
        ) : null}
        {order.coupon ? (
          <div className="saving">
            Coupon · {order.coupon} <span>−{money(order.couponSavings)}</span>
          </div>
        ) : null}
        <div>
          Demo delivery <span>{order.delivery ? money(order.delivery) : "Free"}</span>
        </div>
        <div className="pay-total">
          Total <strong>{money(order.total)}</strong>
        </div>
      </div>
      {open ? (
        <>
          <label htmlFor="nextStatus">Order status</label>
          <select id="nextStatus" value={status} onChange={(e) => setStatus(e.target.value)}>
            {ORDER_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <label htmlFor="nextPayment">Payment</label>
          <select id="nextPayment" value={payment} onChange={(e) => setPayment(e.target.value)}>
            <option value={order.paymentStatus}>
              {order.paymentStatus}
              {order.paymentStatus === "Paid" ? " · captured" : ""}
            </option>
            {nextPayments.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <p>Updates the demo tracker. No courier will be booked.</p>
          <p className="error" role="alert">
            {error}
          </p>
          <button className="order-action" disabled={busy || !changed} onClick={save}>
            {busy ? "Saving…" : "Save changes"}
          </button>
        </>
      ) : (
        <strong>
          {order.status} · {order.paymentMethod} · {order.paymentStatus}
          {order.paymentRef ? ` · ${order.paymentRef}` : ""}
        </strong>
      )}
    </div>
  );
}
