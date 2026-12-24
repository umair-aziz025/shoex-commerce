"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon, money } from "@/lib/ui";
import { useModal } from "@/components/ModalProvider";
import { useStore } from "@/components/StoreProvider";
import { FREE_DELIVERY_AT, PAYMENT_METHODS } from "@/lib/pricing";
import { BANK_TRANSFER, BANK_TRANSFER_ENABLED } from "@/lib/bank";
import type { CartItem, OrderLine, OrderView, ProductView, QuoteView } from "@/lib/types";

type Line = { variant: string; qty: number; p?: ProductView; v?: ProductView["variants"][number] };

export function BagPanel({ catalog, onBrowse }: { catalog: ProductView[]; onBrowse: () => void }) {
  const { open, close, setVariant } = useModal();
  const { cart, setCart } = useStore();
  const [step, setStep] = useState<"bag" | "checkout" | "receipt">("bag");
  const [receipt, setReceipt] = useState<OrderView | null>(null);

  useEffect(() => {
    setVariant(step === "bag" ? "drawer" : step === "checkout" ? "checkout-view" : "receipt");
  }, [step, setVariant]);

  const lines: Line[] = cart.map((x) => {
    const p = catalog.find((p) => p.variants.some((v) => v.id === x.variant));
    return { ...x, p, v: p?.variants.find((v) => v.id === x.variant) };
  });
  const subtotal = lines.reduce((s, x) => s + (x.p?.price ?? 0) * x.qty, 0);
  const delivery = subtotal >= FREE_DELIVERY_AT || !lines.length ? 0 : 250;
  const count = lines.reduce((s, x) => s + x.qty, 0);
  const invalid = lines.some((x) => !x.v || x.qty > Math.min(20, x.v.stock));

  if (step === "receipt" && receipt) {
    return (
      <div className="receipt">
        <div className="success-mark">✓</div>
        <h2>
          Test order placed<span>.</span>
        </h2>
        <p>No payment was taken. Nothing will be shipped.</p>
        <div className="bill">
          <div>
            Reference <span>{receipt.id}</span>
          </div>
          <div>
            Payment <span>{receipt.paymentMethod} · {receipt.paymentStatus}</span>
          </div>
          {receipt.paymentRef ? (
            <div>
              Reference <span>{receipt.paymentRef}</span>
            </div>
          ) : null}
        </div>
        {receipt.paymentMethod === "Bank transfer" ? <BankDetails amount={receipt.total} /> : null}
        <Bill
          subtotal={receipt.total - receipt.delivery + receipt.couponSavings}
          delivery={receipt.delivery}
          lines={receipt.items.map((x) => ({ ...x, p: undefined as unknown as ProductView }))}
          coupon={receipt.coupon}
          coupon_savings={receipt.couponSavings}
        />
        <button className="order-action" onClick={() => open(<TrackPanel initialId={receipt.id} />)}>
          Track test order →
        </button>
      </div>
    );
  }

  if (step === "checkout") {
    return (
      <Checkout
        lines={lines}
        subtotal={subtotal}
        delivery={delivery}
        cart={cart}
        onBack={() => setStep("bag")}
        onPlaced={(order) => {
          setReceipt(order);
          setCart(() => []);
          setStep("receipt");
        }}
      />
    );
  }

  return (
    <div className="drawer">
      <header className="bag-head">
        <h2 id="purchaseTitle">
          Your bag<span>.</span>
        </h2>
        <span id="bag-count">
          {count} item{count === 1 ? "" : "s"}
        </span>
      </header>
      <div id="bag-lines">
        {count ? (
          lines.map((x, i) => (
            <LineCard
              key={x.variant}
              line={x}
              editable
              onQty={(delta) => {
                setCart((c) => {
                  const next = [...c];
                  if (delta === 0) next.splice(i, 1);
                  else next[i] = { ...next[i], qty: Math.max(1, next[i].qty + delta) };
                  return next;
                });
              }}
            />
          ))
        ) : (
          <div className="bag-empty">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/drop0-sm.webp" alt="" />
            <h3>Your bag is empty</h3>
            <button
              className="order-action"
              onClick={() => {
                close();
                onBrowse();
              }}
            >
              Explore footwear ↗
            </button>
          </div>
        )}
      </div>
      {count ? (
        <div id="bag-bill">
          <div className="delivery-progress">
            <Icon name="track" />
            <span>
              {subtotal < FREE_DELIVERY_AT
                ? money(FREE_DELIVERY_AT - subtotal) + " to free demo delivery"
                : "Free demo delivery unlocked"}
            </span>
          </div>
          <div className="delivery-bar">
            <i style={{ transform: `scaleX(${Math.min(subtotal / FREE_DELIVERY_AT, 1)})` }} />
          </div>
          <Bill subtotal={subtotal} delivery={delivery} lines={lines} />
          {invalid ? <p className="order-error">Update unavailable items to continue.</p> : null}
          <button className="order-action" disabled={invalid} onClick={() => setStep("checkout")}>
            Checkout <span aria-hidden="true">→</span>
          </button>
          <button className="order-back" onClick={close}>
            Continue shopping
          </button>
        </div>
      ) : null}
    </div>
  );
}

function LineCard({
  line,
  editable,
  onQty,
}: {
  line: Line;
  editable?: boolean;
  onQty?: (delta: number) => void;
}) {
  const { p, v, qty } = line;
  const limit = Math.min(20, v?.stock ?? 0);
  return (
    <article className="line-card">
      {p ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={p.image} alt="" />
      ) : (
        <Icon name="bag" />
      )}
      <div>
        <div className="line-title">
          <strong>{p?.name ?? "Unavailable product"}</strong>
          <b>{p ? money(p.price * qty) : "—"}</b>
        </div>
        <p>
          {v ? `${v.color} · Size ${v.size}` : "Remove to continue"}
          {editable ? "" : ` · Qty ${qty}`}
        </p>
        {v && qty > limit ? <small>{limit ? `Limit of ${limit} for this size` : "Out of stock"}</small> : null}
        {editable && (
          <div className="line-edit">
            <div className="counter">
              <button aria-label="Decrease quantity" disabled={qty <= 1} onClick={() => onQty?.(-1)}>
                −
              </button>
              <span>{qty}</span>
              <button aria-label="Increase quantity" disabled={qty >= limit} onClick={() => onQty?.(1)}>
                +
              </button>
            </div>
            <button onClick={() => onQty?.(0)}>Remove</button>
          </div>
        )}
      </div>
    </article>
  );
}

export function Bill({
  subtotal,
  delivery,
  lines,
  coupon = "",
  coupon_savings = 0,
}: {
  subtotal: number;
  delivery: number;
  lines: { qty: number; p?: ProductView; price?: number; listPrice?: number }[];
  coupon?: string;
  coupon_savings?: number;
}) {
  const savings = lines.reduce((sum, x) => {
    const list = x.p?.listPrice ?? x.listPrice ?? 0;
    const price = x.p?.price ?? x.price ?? 0;
    return sum + (list ? list - price : 0) * x.qty;
  }, 0);
  return (
    <div className="bill">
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
      {coupon ? (
        <div className="saving">
          Coupon · {coupon} <span>−{money(coupon_savings)}</span>
        </div>
      ) : null}
      <div>
        Demo delivery <span>{delivery ? money(delivery) : "Free"}</span>
      </div>
      <div className="pay-total" aria-live="polite">
        Total <strong>{money(subtotal - coupon_savings + delivery)}</strong>
      </div>
    </div>
  );
}

function Checkout({
  lines,
  subtotal,
  delivery,
  cart,
  onBack,
  onPlaced,
}: {
  lines: Line[];
  subtotal: number;
  delivery: number;
  cart: CartItem[];
  onBack: () => void;
  onPlaced: (order: OrderView) => void;
}) {
  const { open } = useModal();
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [quote, setQuote] = useState<QuoteView | null>(null);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const [busy, setBusy] = useState(false);

  const active = useMemo(
    () => (quote ? { subtotal, delivery, coupon: quote.coupon, coupon_savings: quote.coupon_savings } : { subtotal, delivery, coupon: "", coupon_savings: 0 }),
    [quote, subtotal, delivery],
  );

  async function applyCoupon() {
    if (checking) return;
    setError("");
    if (quote) {
      setQuote(null);
      setCode("");
      setMessage("Coupon removed");
      return;
    }
    if (!code.trim()) {
      setMessage("Enter a coupon code.");
      return;
    }
    setChecking(true);
    try {
      const res = await fetch("/api/quote", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ items: cart, coupon: code, expectedSubtotal: subtotal }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");
      setQuote(data);
      setCode(data.coupon);
      setMessage(`Applied · Extra ${money(data.coupon_savings)} off`);
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setChecking(false);
    }
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || checking) return;
    if (code.trim() && !quote) {
      setError("Apply your coupon or clear the code before ordering.");
      return;
    }
    setBusy(true);
    setError("");
    const form = new FormData(e.currentTarget);
    const expectedTotal = quote ? quote.total : subtotal + delivery;
    try {
      const res = await fetch("/api/order", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...Object.fromEntries(form),
          items: cart,
          expectedSubtotal: subtotal,
          coupon: quote?.coupon ?? "",
          expectedTotal,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");
      onPlaced({
        id: data.id,
        total: data.total,
        delivery: data.delivery,
        coupon: data.coupon,
        couponSavings: data.coupon_savings,
        paymentMethod: data.paymentMethod,
        paymentStatus: "Unpaid",
        paymentRef: data.paymentRef ?? "",
        items: lines.map((x) => ({
          variant: x.variant,
          name: x.p?.name ?? "",
          size: x.v?.size ?? "",
          color: x.v?.color ?? "",
          qty: x.qty,
          price: x.p?.price ?? 0,
          listPrice: x.p?.listPrice ?? 0,
          discount: x.p?.discount ?? 0,
          image: x.p?.image ?? "",
        })),
      } as OrderView);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="checkout-view">
      <button className="order-back" onClick={onBack}>
        ← Back to bag
      </button>
      <h2 id="purchaseTitle">
        Checkout<span>.</span>
      </h2>
      <form id="checkoutForm" autoComplete="off" onSubmit={submit}>
        <div className="delivery-form">
          <h3>Delivery details</h3>
          <p>Use fictional details. This demo won't charge you or book a courier.</p>
          <label>
            Full name
            <input name="name" required placeholder="Demo Customer" value={draft.name ?? ""} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </label>
          <label>
            Phone number
            <input name="phone" type="tel" maxLength={35} required placeholder="0300 0000000" value={draft.phone ?? ""} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} />
          </label>
          <label>
            City
            <input name="city" maxLength={80} required value={draft.city ?? "Jhelum"} onChange={(e) => setDraft({ ...draft, city: e.target.value })} />
          </label>
          <label>
            Delivery address
            <textarea name="address" required maxLength={400} rows={2} placeholder="House number, street and area" value={draft.address ?? ""} onChange={(e) => setDraft({ ...draft, address: e.target.value })} />
          </label>
          <fieldset className="pay-methods">
            <legend>Payment method</legend>
            {PAYMENT_METHODS.map((m) => (
              <label key={m} className="pay-option">
                <input
                  type="radio"
                  name="paymentMethod"
                  value={m}
                  required
                  disabled={m === "Bank transfer" && !BANK_TRANSFER_ENABLED}
                  checked={(draft.paymentMethod ?? "COD") === m}
                  onChange={() => setDraft({ ...draft, paymentMethod: m, ...(m === "COD" ? { paymentRef: "" } : {}) })}
                />
                <span>
                  {m}
                  {m === "COD" ? " · pay the rider on delivery" : BANK_TRANSFER_ENABLED ? " · transfer first, admin confirms" : " · temporarily unavailable"}
                </span>
              </label>
            ))}
          </fieldset>
          {draft.paymentMethod === "Bank transfer" ? (
            <>
              <BankDetails amount={quote ? quote.total : subtotal + delivery} />
              <label>
                Transfer reference / transaction ID
                <input
                  name="paymentRef"
                  required
                  maxLength={60}
                  placeholder="e.g. 1234567890 or slip number"
                  value={draft.paymentRef ?? ""}
                  onChange={(e) => setDraft({ ...draft, paymentRef: e.target.value })}
                />
              </label>
            </>
          ) : null}
        </div>
        <aside className="review">
          <h3>Order summary</h3>
          {lines.map((x) => (
            <LineCard key={x.variant} line={x} />
          ))}
          <div className="coupon-box">
            <label htmlFor="couponCode">Coupon code</label>
            <div>
              <input
                id="couponCode"
                maxLength={32}
                placeholder="Enter code"
                autoCapitalize="characters"
                spellCheck={false}
                value={code}
                readOnly={!!quote}
                onChange={(e) => {
                  setCode(e.target.value);
                  setMessage("");
                  setError("");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    applyCoupon();
                  }
                }}
              />
              <button type="button" id="applyCode" disabled={checking || busy} onClick={applyCoupon}>
                {checking ? "Checking…" : quote ? "Remove" : "Apply"}
              </button>
            </div>
            <small id="couponMsg" role="status">
              {message}
            </small>
          </div>
          <div id="checkoutBill">
            <Bill subtotal={active.subtotal} delivery={active.delivery} lines={lines} coupon={active.coupon} coupon_savings={active.coupon_savings} />
          </div>
          <p className="demo-pay">
            <Icon name="track" /> {draft.paymentMethod === "Bank transfer" ? "Bank transfer · confirmed by admin" : "Cash on delivery · Demo only"}
          </p>
          <p id="formError" className="order-error" role="alert">
            {error}
          </p>
          <button type="submit" className="order-action" disabled={busy}>
            {busy ? "Placing test order…" : "Place test order"} <span aria-hidden="true">→</span>
          </button>
        </aside>
      </form>
    </div>
  );
}

function BankDetails({ amount }: { amount: number }) {
  if (!BANK_TRANSFER_ENABLED) return <div className="bank-box">Bank transfer is currently unavailable. Contact the store for assistance.</div>;
  return (
    <div className="bank-box">
      <strong>Transfer to</strong>
      <dl>
        <dt>Bank</dt>
        <dd>{BANK_TRANSFER.bank}</dd>
        <dt>Account title</dt>
        <dd>{BANK_TRANSFER.title}</dd>
        <dt>Account number</dt>
        <dd>{BANK_TRANSFER.account}</dd>
        <dt>IBAN</dt>
        <dd>{BANK_TRANSFER.iban}</dd>
        <dt>Branch</dt>
        <dd>{BANK_TRANSFER.branch}</dd>
      </dl>
      <small>
        Amount: {money(amount)}. Do not send money for test orders. For real orders, keep the slip; the admin must confirm payment.
      </small>
    </div>
  );
}

const STATUSES = ["Placed", "Confirmed", "Packed", "Shipped", "Out for delivery", "Delivered", "Cancelled"];

export function TrackPanel({ initialId = "" }: { initialId?: string }) {
  const { setVariant } = useModal();
  useEffect(() => setVariant("tracker"), [setVariant]);
  const [reference, setReference] = useState(initialId);
  const [order, setOrder] = useState<OrderView | null>(null);
  const [feedback, setFeedback] = useState(
    "Use the reference from your test order confirmation.",
  );
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  async function lookup(e: React.FormEvent) {
    e.preventDefault();
    const ref = reference.trim().toUpperCase();
    setReference(ref);
    if (!ref) return;
    setBusy(true);
    setFailed(false);
    setFeedback("Looking up your order…");
    try {
      const res = await fetch(`/api/track?id=${encodeURIComponent(ref)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");
      setOrder(data);
      setFeedback(`Order status: ${data.status}`);
    } catch (err) {
      setOrder(null);
      setFailed(true);
      const msg = (err as Error).message;
      setFeedback(
        msg === "No matching order found."
          ? "Order not found. Check the reference and use the account that placed the order."
          : msg,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="tracker">
      <div className="tracking-label">
        <Icon name="track" /> Demo tracking
      </div>
      <h2 id="purchaseTitle">
        Track order<span>.</span>
      </h2>
      <p className="tracking-note">Status updates come from shoeX. No courier is connected.</p>
      <form className="lookup" onSubmit={lookup}>
        <label htmlFor="orderRef">Order reference</label>
        <div>
          <input
            id="orderRef"
            name="reference"
            required
            maxLength={64}
            spellCheck={false}
            autoCapitalize="characters"
            autoComplete="off"
            placeholder="SX-…"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
          />
          <button className="order-action" type="submit" disabled={busy}>
            {busy ? "Checking…" : order ? "Refresh ↻" : "Track →"}
          </button>
        </div>
      </form>
      <div className={"lookup-feedback" + (failed ? " failed" : "")} role="status">
        {feedback}
      </div>
      <div id="trackResult">{order ? <OrderJourney order={order} /> : null}</div>
    </div>
  );
}

const STAGE_ART = [
  '<path d="M3 10 12 3l9 7v11H3z"/><path d="M9 21v-8h6v8"/>',
  '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  '<path d="M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5"/>',
  '<rect x="2" y="5" width="13" height="12" rx="1"/><path d="M15 9h4l3 4v4h-7"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
  '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  '<rect x="4" y="7" width="16" height="14" rx="2"/><path d="M8 8V5a4 4 0 0 1 8 0v3"/>',
];

function OrderJourney({ order }: { order: OrderView }) {
  const current = STATUSES.indexOf(order.status);
  const cancelled = order.status === "Cancelled";
  const created = new Date(order.created.replace(" ", "T") + "Z").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Karachi",
  });
  return (
    <>
      <section className="journey">
        <div className="route-head">
          <h3>{order.status}</h3>
          <span>{cancelled ? "Order closed" : current === 5 ? "Complete" : `Step ${current + 1} of 6`}</span>
        </div>
        {cancelled ? (
          <p>This test order was cancelled. No delivery is pending.</p>
        ) : (
          <ol className="order-route" aria-label="Order progress">
            {STAGE_ART.map((art, i) => {
              const state = i === current ? "current" : i < current ? "complete" : "upcoming";
              return (
                <li key={i} className={state} style={{ ["--step" as string]: i }} aria-current={i === current ? "step" : undefined}>
                  <span className="stop">
                    <svg
                      className="icon"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                      dangerouslySetInnerHTML={{ __html: i < current ? '<path d="m5 12 5 5L20 7"/>' : art }}
                    />
                  </span>
                  <span>{STATUSES[i]}</span>
                </li>
              );
            })}
          </ol>
        )}
      </section>
      <div className="parcel-info">
        <strong>{order.id}</strong>
        <span>Placed {created}</span>
        <span>
          {order.paymentMethod} · {order.paymentStatus}
          {order.paymentRef ? ` · ${order.paymentRef}` : ""}
        </span>
      </div>
      <div className="parcel-items">
        {order.items.map((item, i) => (
          <article key={i}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.image} alt="" />
            <div>
              <strong>{item.name}</strong>
              <p>
                {item.color} · Size {item.size} · Qty {item.qty}
              </p>
            </div>
          </article>
        ))}
      </div>
      {order.coupon ? (
        <Bill
          subtotal={order.total - order.delivery + order.couponSavings}
          delivery={order.delivery}
          lines={order.items.map((x) => ({ qty: x.qty, price: x.price, listPrice: x.listPrice }))}
          coupon={order.coupon}
          coupon_savings={order.couponSavings}
        />
      ) : (
        <div className="parcel-total">
          <span>Order total</span>
          <strong>{money(order.total)}</strong>
        </div>
      )}
    </>
  );
}
