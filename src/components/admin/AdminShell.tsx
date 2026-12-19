"use client";

import { useEffect, useState } from "react";
import { ModalProvider } from "@/components/ModalProvider";
import { AdminBoard } from "@/components/admin/AdminBoard";
import { api } from "@/lib/client";
import type { AdminCouponView, OrderView, ProductView } from "@/lib/types";

type Data = { products: ProductView[]; orders: OrderView[]; coupons: AdminCouponView[] };

/** Loads the dashboard data after the server-side role gate has approved the request. */
export function AdminShell() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setError("");
    Promise.all([
      api<ProductView[]>("admin/products"),
      api<OrderView[]>("admin/orders"),
      api<AdminCouponView[]>("admin/coupons"),
    ])
      .then(([products, orders, coupons]) => live && setData({ products, orders, coupons }))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [attempt]);

  if (error) {
    return (
      <div className="gate">
        <h2>Dashboard unavailable</h2>
        <p>{error}</p>
        <button className="btn" onClick={() => setAttempt((n) => n + 1)}>
          Retry
        </button>
      </div>
    );
  }

  if (!data) return <div className="gate">Loading dashboard…</div>;

  return (
    <ModalProvider>
      <AdminBoard products={data.products} orders={data.orders} coupons={data.coupons} />
    </ModalProvider>
  );
}
