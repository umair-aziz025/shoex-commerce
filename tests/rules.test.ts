import { describe, expect, it } from "vitest";
import {
  couponSavings,
  deliveryFor,
  isOpenOrder,
  sellingPrice,
  canTransitionPayment,
  isPaymentMethod,
  FREE_DELIVERY_AT,
  DELIVERY_FEE,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
} from "../src/lib/pricing";
import { reportFor, businessDay } from "../src/lib/report";
import type { OrderView } from "../src/lib/types";

describe("sellingPrice", () => {
  it("applies the discount and rounds", () => {
    expect(sellingPrice(4990, 40)).toBe(2994);
    expect(sellingPrice(890, 0)).toBe(890);
  });

  it("never drops below one rupee", () => {
    expect(sellingPrice(5, 100)).toBe(1);
    expect(sellingPrice(0, 50)).toBe(1);
  });
});

describe("couponSavings", () => {
  it("takes the percentage of the subtotal", () => {
    expect(couponSavings(890, 10)).toBe(89);
  });

  it("leaves at least one rupee to pay", () => {
    expect(couponSavings(100, 100)).toBe(99);
  });
});

describe("deliveryFor", () => {
  it("charges below the free-delivery threshold", () => {
    expect(deliveryFor(FREE_DELIVERY_AT - 1)).toBe(DELIVERY_FEE);
  });

  it("is free at the threshold", () => {
    expect(deliveryFor(FREE_DELIVERY_AT)).toBe(0);
  });
});

describe("isOpenOrder", () => {
  it("treats delivered and cancelled as closed", () => {
    expect(isOpenOrder("Delivered")).toBe(false);
    expect(isOpenOrder("Cancelled")).toBe(false);
    expect(isOpenOrder("Placed")).toBe(true);
    expect(isOpenOrder("Shipped")).toBe(true);
  });
});

describe("payment rules", () => {
  it("only accepts the supported methods", () => {
    for (const m of PAYMENT_METHODS) expect(isPaymentMethod(m)).toBe(true);
    expect(isPaymentMethod("cod")).toBe(false);
    expect(isPaymentMethod("Card")).toBe(false);
    expect(isPaymentMethod(undefined)).toBe(false);
  });

  it("allows only Unpaid → Paid → Refunded", () => {
    expect(canTransitionPayment("Unpaid", "Paid")).toBe(true);
    expect(canTransitionPayment("Paid", "Refunded")).toBe(true);
    expect(canTransitionPayment("Unpaid", "Refunded")).toBe(false);
    expect(canTransitionPayment("Paid", "Unpaid")).toBe(false);
    expect(canTransitionPayment("Refunded", "Paid")).toBe(false);
  });

  it("rejects no-ops and unknown targets", () => {
    for (const s of PAYMENT_STATUSES) expect(canTransitionPayment(s, s)).toBe(false);
    expect(canTransitionPayment("Unpaid", "Cancelled")).toBe(false);
    expect(canTransitionPayment("Unpaid", "")).toBe(false);
  });
});

describe("businessDay", () => {
  it("groups by Pakistan calendar date", () => {
    expect(businessDay(new Date("2026-12-19T20:00:00Z"))).toBe("2026-12-20");
    expect(businessDay(new Date("2026-12-19T10:00:00Z"))).toBe("2026-12-19");
  });
});

const order = (overrides: Partial<OrderView> = {}): OrderView =>
  ({
    id: "SX-TEST",
    userId: "u1",
    name: "Test Buyer",
    phone: "03001234567",
    city: "Lahore",
    address: "12 Mall Road",
    total: 1051,
    delivery: 250,
    status: "Placed",
    paymentMethod: "COD",
    paymentStatus: "Unpaid",
    items: [
      {
        variant: "v1",
        name: "Street Essentials",
        size: "One size",
        color: "White / Black",
        qty: 1,
        price: 890,
        listPrice: 890,
        discount: 0,
        image: "/assets/p5.webp",
      },
    ],
    created: "2026-12-19 15:25:53",
    coupon: "SHOEX10",
    couponSavings: 89,
    ...overrides,
  }) as OrderView;

describe("reportFor", () => {
  const now = new Date("2026-12-19T18:00:00Z");

  it("nets coupon savings out of sales", () => {
    const report = reportFor([order()], 30, now);
    expect(report.sales).toBe(801);
    expect(report.count).toBe(1);
    expect(report.units).toBe(1);
    expect(report.average).toBe(801);
    expect(report.series.at(-1)).toMatchObject({ day: "2026-12-19", amount: 801, count: 1 });
  });

  it("excludes cancelled orders", () => {
    const report = reportFor([order({ status: "Cancelled" })], 30, now);
    expect(report.sales).toBe(0);
    expect(report.count).toBe(0);
  });

  it("ignores orders outside the window", () => {
    const report = reportFor([order({ created: "2025-01-01 00:00:00" })], 30, now);
    expect(report.count).toBe(0);
  });

  it("ranks top products by net value", () => {
    const report = reportFor([order()], 30, now);
    expect(report.top[0]).toMatchObject({ name: "Street Essentials", qty: 1, amount: 801 });
  });
});
