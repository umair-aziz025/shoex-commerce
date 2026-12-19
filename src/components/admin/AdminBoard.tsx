"use client";

import { useEffect, useMemo, useState } from "react";
import { useModal } from "@/components/ModalProvider";
import { api } from "@/lib/client";
import { LOW_STOCK_LIMIT, ORDER_STATUSES, isOpenOrder } from "@/lib/pricing";
import { couponDate, orderDate, reportFor, shortDate } from "@/lib/report";
import { Icon, money } from "@/lib/ui";
import { ProductEditor } from "@/components/admin/ProductEditor";
import { CouponEditor } from "@/components/admin/CouponEditor";
import { OrderDetails } from "@/components/admin/OrderDetails";
import type { AdminCouponView, OrderView, ProductView } from "@/lib/types";

type Tab = "overview" | "products" | "orders" | "coupons";

const TABS: Record<Tab, string> = {
  overview: "Overview",
  products: "Inventory",
  orders: "Orders",
  coupons: "Coupons",
};

const stock = (p: ProductView) => p.variants.reduce((n, v) => n + v.stock, 0);
const alerts = (p: ProductView) => p.variants.filter((v) => v.stock <= LOW_STOCK_LIMIT);

export function AdminBoard({
  products,
  orders,
  coupons,
}: {
  products: ProductView[];
  orders: OrderView[];
  coupons: AdminCouponView[];
}) {
  const { open } = useModal();
  // The admin theme is scoped to `.owner`, as in the original manage.js.
  useEffect(() => {
    document.body.classList.add("owner");
    return () => document.body.classList.remove("owner");
  }, []);
  const [tab, setTab] = useState<Tab>("overview");
  const [period, setPeriod] = useState(30);
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");

  const go = (next: Tab, nextFilter = "All") => {
    setTab(next);
    setFilter(nextFilter);
    setSearch("");
    window.scrollTo(0, 0);
  };

  const report = useMemo(() => reportFor(orders, period), [orders, period]);

  const editProduct = (p?: ProductView) => open(<ProductEditor product={p} />);
  const editCoupon = (c?: AdminCouponView) => open(<CouponEditor coupon={c} />, true);

  async function removeProduct(p: ProductView) {
    if (!confirm("Delete this product and its variants? Existing order history is retained.")) return;
    try {
      await api(`admin/product?id=${encodeURIComponent(p.id)}`, undefined, "DELETE");
      window.location.reload();
    } catch (e) {
      alert((e as Error).message);
    }
  }

  async function changeCoupon(c: AdminCouponView, remove: boolean) {
    if (
      remove &&
      !confirm(
        `Delete ${c.code}? Past orders keep their discounts. Creating the same code again starts a new usage count.`,
      )
    )
      return;
    try {
      await api(
        "admin/coupons",
        remove
          ? { id: c.id, revision: c.revision }
          : { ...c, featured: !!c.featured, active: !c.active, expiry: couponDate(c.expires_at) || null },
        remove ? "DELETE" : "POST",
      );
      window.location.reload();
    } catch (e) {
      alert((e as Error).message);
    }
  }

  return (
    <div className="desk">
      <header className="manager-bar">
        <a className="logo" href="/">
          shoe<b>X</b>
        </a>
        <nav aria-label="Dashboard">
          {(Object.keys(TABS) as Tab[]).map((key) => (
            <button key={key} aria-current={tab === key ? "page" : undefined} onClick={() => go(key)}>
              {TABS[key]}
            </button>
          ))}
        </nav>
        <a href="/">View store ↗</a>
      </header>
      <main className="workspace">
        <div className="workspace-title">
          <div>
            <div className="tracking-label">Jhelum · Demo store</div>
            <h1>
              {TABS[tab]}
              <span>.</span>
            </h1>
          </div>
          <div className="admin-actions">
            <button className="reload" aria-label="Refresh dashboard" title="Refresh dashboard" onClick={() => window.location.reload()}>
              ↻
            </button>
            <button className="btn" onClick={() => (tab === "coupons" ? editCoupon() : editProduct())}>
              + Add {tab === "coupons" ? "coupon" : "product"}
            </button>
          </div>
        </div>
        {tab === "overview" ? (
          <Overview report={report} orders={orders} products={products} period={period} onPeriod={setPeriod} go={go} />
        ) : tab === "coupons" ? (
          <CouponBoard coupons={coupons} onEdit={editCoupon} onChange={changeCoupon} />
        ) : (
          <Management
            inventory={tab === "products"}
            products={products}
            orders={orders}
            filter={filter}
            search={search}
            onSearch={setSearch}
            onFilter={setFilter}
            onEditProduct={editProduct}
            onDeleteProduct={removeProduct}
            onOrder={(o) => open(<OrderDetails order={o} />, false, "manage-order")}
          />
        )}
      </main>
    </div>
  );
}

function Overview({
  report,
  orders,
  products,
  period,
  onPeriod,
  go,
}: {
  report: ReturnType<typeof reportFor>;
  orders: OrderView[];
  products: ProductView[];
  period: number;
  onPeriod: (n: number) => void;
  go: (tab: Tab, filter?: string) => void;
}) {
  const [readout, setReadout] = useState(report.series.some((d) => d.count) ? "Select a day for details" : "No orders in this period");
  const [picked, setPicked] = useState<number | null>(null);
  const peak = Math.max(...report.series.map((d) => d.amount), 1);
  const allStock = products.reduce((n, p) => n + stock(p), 0);
  const low = products.reduce((n, p) => n + alerts(p).length, 0);
  const active = orders.filter((o) => isOpenOrder(o.status)).length;
  const numbers: [string, string | number][] = [
    ["Demo sales", money(report.sales)],
    ["Orders", report.count],
    ["Units ordered", report.units],
    ["Average order", money(report.average)],
  ];

  return (
    <>
      <div className="analytics-head">
        <h2>Sales analytics</h2>
        <div className="period" role="group" aria-label="Reporting period">
          {[7, 30, 90].map((n) => (
            <button key={n} aria-pressed={n === period} onClick={() => onPeriod(n)}>
              {n}D
            </button>
          ))}
        </div>
      </div>
      <p className="basis">
        Test orders placed in the last {period} days · Pakistan time · Excludes cancellations and delivery fees. No
        payments collected.
      </p>
      <section className="numbers">
        {numbers.map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </section>
      <div className="report-grid">
        <section className="board trend">
          <h3>Daily sales</h3>
          <div className="readout" id="readout">
            {readout}
          </div>
          <div className="plot-window" style={{ ["--days" as string]: report.series.length }}>
            <div className="plot" role="group" aria-label="Daily demo sales in PKR">
              {report.series.map((d, i) => {
                const label = `${shortDate(d.day)} · ${money(d.amount)} · ${d.count} ${d.count === 1 ? "order" : "orders"}`;
                return (
                  <button
                    key={d.day}
                    className={picked === i ? "picked" : ""}
                    aria-label={label}
                    onMouseEnter={() => setReadout(label)}
                    onFocus={() => setReadout(label)}
                    onClick={() => {
                      setReadout(label);
                      setPicked(i);
                    }}
                  >
                    <i style={{ height: `${(100 * d.amount) / peak}%`, ["--delay" as string]: `${(i / report.series.length) * 0.36}s` }} />
                  </button>
                );
              })}
            </div>
            <div className="axis">
              {[0, 0.33, 0.66, 1]
                .map((x) => report.series[Math.round(x * (report.series.length - 1))].day)
                .map((day) => (
                  <span key={day}>{shortDate(day)}</span>
                ))}
            </div>
          </div>
        </section>
        <section className="board best">
          <h3>Top products</h3>
          {report.top.slice(0, 4).map((x) => (
            <div className="rank" key={x.name}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img loading="lazy" src={x.image} alt="" />
              <div>
                <strong>{x.name}</strong>
                <small>
                  {x.qty} {x.qty === 1 ? "unit" : "units"}
                </small>
              </div>
              <b>{money(x.amount)}</b>
            </div>
          ))}
          {!report.top.length && (
            <div className="no-sellers">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/assets/drop0-sm.webp" alt="" />
              <p>Place a test order to see your top products.</p>
            </div>
          )}
        </section>
      </div>
      <div className="tasks">
        <button onClick={() => go("products")}>
          <Icon name="shop" />
          <span>
            In stock
            <strong>{allStock} units</strong>
          </span>
          ↗
        </button>
        <button onClick={() => go("products", "Low stock")}>
          <Icon name="bag" />
          <span>
            Low stock · ≤ {LOW_STOCK_LIMIT} left
            <strong>
              {low} {low === 1 ? "variant" : "variants"}
            </strong>
          </span>
          ↗
        </button>
        <button onClick={() => go("orders", "Open")}>
          <Icon name="track" />
          <span>
            Open orders
            <strong>{active} to fulfil</strong>
          </span>
          ↗
        </button>
      </div>
      <section className="board">
        <div className="analytics-head">
          <h3>Latest orders</h3>
          <button className="link-btn" onClick={() => go("orders")}>
            All orders ↗
          </button>
        </div>
        <OrderRows rows={orders.slice(0, 5)} onOrder={() => go("orders")} />
      </section>
    </>
  );
}

function Management({
  inventory,
  products,
  orders,
  filter,
  search,
  onSearch,
  onFilter,
  onEditProduct,
  onDeleteProduct,
  onOrder,
}: {
  inventory: boolean;
  products: ProductView[];
  orders: OrderView[];
  filter: string;
  search: string;
  onSearch: (v: string) => void;
  onFilter: (v: string) => void;
  onEditProduct: (p: ProductView) => void;
  onDeleteProduct: (p: ProductView) => void;
  onOrder: (o: OrderView) => void;
}) {
  const key = search.trim().toLowerCase();
  const options = inventory
    ? ["All", "Published", "Draft", "Low stock", "Out of stock"]
    : ["All", "Open", ...ORDER_STATUSES];

  const filteredProducts = products.filter((p) => {
    const matches = [p.name, p.category, ...p.variants.flatMap((v) => [v.size, v.color])].join(" ").toLowerCase().includes(key);
    const state: Record<string, boolean> = {
      All: true,
      Published: p.active,
      Draft: !p.active,
      "Low stock": alerts(p).length > 0,
      "Out of stock": p.variants.some((v) => !v.stock),
    };
    return matches && state[filter];
  });

  const filteredOrders = orders.filter(
    (o) =>
      [o.id, o.name, o.phone].join(" ").toLowerCase().includes(key) &&
      (filter === "All" || (filter === "Open" ? isOpenOrder(o.status) : o.status === filter)),
  );

  const rows = inventory ? filteredProducts : filteredOrders;

  return (
    <section className="board">
      <div className="tools">
        <input
          type="search"
          aria-label="Search records"
          placeholder={inventory ? "Search product, colour or size" : "Search reference, customer or phone"}
          value={search}
          onChange={(e) => onSearch(e.target.value)}
        />
        <select aria-label="Filter records" value={filter} onChange={(e) => onFilter(e.target.value)}>
          {options.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      <div id="list">
        <p className="basis" role="status">
          {rows.length} {inventory ? "product" : "order"}
          {rows.length === 1 ? "" : "s"} · {inventory ? "Low stock is 3 or fewer per variant" : "All dates"}
        </p>
        {inventory ? (
          <>
            {filteredProducts.map((p) => {
              const issues = alerts(p);
              return (
                <article className="sku-row" key={p.id}>
                  <div className="identity">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img loading="lazy" src={p.image} alt="" />
                    <div>
                      <strong>{p.name}</strong>
                      <small>
                        {p.category} · {p.active ? "Published" : "Draft"}
                      </small>
                    </div>
                  </div>
                  <b>
                    {money(p.price)} {p.discount ? <span className="sale-mark">{p.discount}% OFF</span> : null}
                  </b>
                  <div>
                    <strong>{stock(p)} in stock</strong>
                    <small>{p.variants.length} variants</small>
                  </div>
                  <div className="sku-actions">
                    <button className="chip" onClick={() => onEditProduct(p)}>
                      Edit
                    </button>
                    <button className="danger" onClick={() => onDeleteProduct(p)}>
                      Delete
                    </button>
                  </div>
                  {issues.length ? (
                    <p className="alert-line">
                      Low stock · {issues.map((v) => `${v.color} / ${v.size} (${v.stock} left)`).join(" · ")}
                    </p>
                  ) : null}
                </article>
              );
            })}
            {!filteredProducts.length && <p className="blank">No products match this filter.</p>}
          </>
        ) : (
          <OrderRows rows={filteredOrders} onOrder={onOrder} />
        )}
      </div>
    </section>
  );
}

function OrderRows({ rows, onOrder }: { rows: OrderView[]; onOrder: (o: OrderView) => void }) {
  if (!rows.length) return <p className="blank">No orders to show.</p>;
  return (
    <>
      {rows.map((o) => (
        <button className="sale-row" key={o.id} onClick={() => onOrder(o)}>
          <span>
            <strong>{o.id}</strong>
            <small>{orderDate(o.created)}</small>
          </span>
          <span>{o.name}</span>
          <b>{money(o.total)}</b>
          <span className="state" data-state={o.status}>
            {o.status}
          </span>
          <span className="state" data-pay={o.paymentStatus}>
            {o.paymentStatus}
          </span>
          <span aria-hidden="true">↗</span>
        </button>
      ))}
    </>
  );
}

function CouponBoard({
  coupons,
  onEdit,
  onChange,
}: {
  coupons: AdminCouponView[];
  onEdit: (c: AdminCouponView) => void;
  onChange: (c: AdminCouponView, remove: boolean) => void;
}) {
  const now = Date.now();
  return (
    <>
      <p className="basis">
        Minimum spend applies after product discounts and before delivery. Uses count orders per signed-in account,
        excluding cancellations.
      </p>
      <section className="offers-grid">
        {coupons.map((c) => {
          const expired = c.expires_at != null && c.expires_at * 1000 <= now;
          const status = expired ? "Expired" : c.active ? "Active" : "Disabled";
          return (
            <article className="board voucher" key={c.id}>
              <div className="offer-head">
                <strong>{c.percent}% OFF</strong>
                <span className="state" data-live={status === "Active"}>
                  {status}
                </span>
              </div>
              <h2>{c.code}</h2>
              <dl>
                <div>
                  <dt>Homepage</dt>
                  <dd>{c.featured ? (status === "Active" ? "Featured" : "Hidden until active") : "Hidden"}</dd>
                </div>
                <div>
                  <dt>Uses</dt>
                  <dd>{c.uses}</dd>
                </div>
                <div>
                  <dt>Per customer</dt>
                  <dd>{c.customer_limit || "Unlimited"}</dd>
                </div>
                <div>
                  <dt>Minimum spend</dt>
                  <dd>{c.minimum ? money(c.minimum) : "None"}</dd>
                </div>
                <div>
                  <dt>Valid through · PKT</dt>
                  <dd>{couponDate(c.expires_at) || "No expiry"}</dd>
                </div>
              </dl>
              <div className="sku-actions">
                <button className="chip" onClick={() => onEdit(c)}>
                  Edit
                </button>
                <button className="chip" disabled={expired && !c.active} onClick={() => onChange(c, false)}>
                  {c.active ? "Disable" : "Enable"}
                </button>
                <button className="danger" onClick={() => onChange(c, true)}>
                  Delete
                </button>
              </div>
            </article>
          );
        })}
        {!coupons.length && <div className="board">No coupons yet. Select Add coupon to create your first offer.</div>}
      </section>
    </>
  );
}
