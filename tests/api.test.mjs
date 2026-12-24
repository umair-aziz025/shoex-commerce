/**
 * End-to-end API checks ported from the original app's scripts/test.mjs.
 * Requires the app to be running with a fresh database and explicitly configured
 * ADMIN_EMAIL, ADMIN_PASSWORD, CUSTOMER_EMAIL, CUSTOMER_PASSWORD:
 *
 *   DATABASE_URL=... npx prisma db push --force-reset && npm run seed
 *   DATABASE_URL=... TEST_BASE_URL=http://localhost:3000 npm run test:api
 */
import assert from "node:assert/strict";
import "dotenv/config";

const BASE = process.env.TEST_BASE_URL ?? "http://localhost:3000";
function credentials(prefix) {
  const email = process.env[`${prefix}_EMAIL`]?.trim().toLowerCase();
  const password = process.env[`${prefix}_PASSWORD`];
  assert.ok(email && password, `Configure ${prefix}_EMAIL and ${prefix}_PASSWORD and seed the test database before running API tests.`);
  return { email, password };
}
const ADMIN = credentials("ADMIN");
const CUSTOMER = credentials("CUSTOMER");

/** Signs in through Auth.js credentials and returns a cookie header. */
async function signIn({ email, password }) {
  const jar = new Map();
  const keep = (res) => {
    for (const cookie of res.headers.getSetCookie()) {
      const [pair] = cookie.split(";");
      const [name, value] = pair.split("=");
      jar.set(name, value);
    }
  };
  const cookieHeader = () => [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
  keep(await fetch(`${BASE}/api/auth/csrf`, { headers: { cookie: cookieHeader() } }));
  const { csrfToken } = await (await fetch(`${BASE}/api/auth/csrf`, { headers: { cookie: cookieHeader() } })).json();
  keep(
    await fetch(`${BASE}/api/auth/callback/credentials`, {
      method: "POST",
      redirect: "manual",
      headers: { cookie: cookieHeader(), "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ csrfToken, email, password }),
    }),
  );
  assert.ok(jar.has("authjs.session-token"), `sign in failed for ${email}`);
  return cookieHeader();
}

async function signOut() {
  return "";
}

async function request(path, body, method, cookie = "") {
  const headers = {};
  if (cookie) headers.cookie = cookie;
  if (body) headers["content-type"] = "application/json";
  const res = await fetch(BASE + path, {
    method: method ?? (body ? "POST" : "GET"),
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return [res.status, data];
}

/** Mirrors the original suite's sqlite escape hatch, via the running Prisma client. */
async function bookingSql(sql) {
  const { PrismaClient } = await import("@prisma/client");
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  try {
    return await prisma.$queryRawUnsafe(sql);
  } finally {
    await prisma.$disconnect();
  }
}

const admin = await signIn(ADMIN);
const customer = await signIn(CUSTOMER);
const guest = "";

// --- catalogue and auth boundaries ---------------------------------------
let [status, products] = await request("/api/products");
assert.equal(status, 200);
assert.equal(products.length, 6);
assert.equal((await request("/api/admin/products", null, "GET", customer))[0], 403);
const court = products.find((p) => p.id === "court-ivory");
assert.equal(court.price, 2994);
assert.equal(court.discount, 40);
assert.equal(products.filter((p) => p.discount).length, 1);
for (const product of products) {
  assert.equal(new Set(product.images).size, 3);
  for (const path of product.images) assert.equal((await fetch(BASE + path)).status, 200);
}
console.log("PASS: catalogue seed, image assets and admin authorization");

// --- checkout, tracking and stock ----------------------------------------
let v = court.variants[0];
const stockOf = async (variantId) =>
  (await request("/api/products"))[1].find((p) => p.id === "court-ivory").variants.find((x) => x.id === variantId).stock;
const initialStock = await stockOf(v.id);
let [code, order] = await request(
  "/api/order",
  { name: "Demo", phone: "03001234567", city: "Jhelum", address: "Test", items: [{ variant: v.id, qty: 2 }] },
  "POST",
  customer,
);
assert.equal(code, 200);
assert.equal(
  (await request("/api/admin/order", { id: order.id, status: "Confirmed" }, "POST", customer))[0],
  403,
);
assert.equal((await request("/api/admin/order", { id: order.id, status: "Confirmed" }, "POST", admin))[0], 200);
assert.equal((await request("/api/track?id=" + order.id, null, "GET", customer))[1].status, "Confirmed");
assert.equal((await request("/api/track?id=" + order.id, null, "GET", admin))[0], 404);
assert.equal(await stockOf(v.id), initialStock - 2);
assert.equal((await request("/api/admin/order", { id: order.id, status: "Cancelled" }, "POST", admin))[0], 200);
assert.equal(await stockOf(v.id), initialStock);
console.log("PASS: checkout, order tracking ownership, stock and cancellation restore");

// --- payment method and payment state ------------------------------------
assert.equal(
  (await request("/api/order", { name: "Demo", phone: "03001234567", city: "Jhelum", address: "Test", paymentMethod: "Card", items: [{ variant: v.id, qty: 1 }] }, "POST", customer))[0],
  400,
);
const bankEnabled = [
  process.env.NEXT_PUBLIC_BANK_NAME,
  process.env.NEXT_PUBLIC_BANK_ACCOUNT_TITLE,
  process.env.NEXT_PUBLIC_BANK_ACCOUNT_NUMBER,
  process.env.NEXT_PUBLIC_BANK_IBAN,
  process.env.NEXT_PUBLIC_BANK_BRANCH,
].every((value) => Boolean(value?.trim()));
const transferInput = { name: "Demo", phone: "03001234567", city: "Jhelum", address: "Test", paymentMethod: "Bank transfer", paymentRef: "HBL-778812/TX 90", items: [{ variant: v.id, qty: 1 }] };
const [transferStatus, transferOrder] = await request("/api/order", transferInput, "POST", customer);
let paidOrder = transferOrder;
if (bankEnabled) {
  assert.equal(transferStatus, 200);
  assert.equal(paidOrder.paymentMethod, "Bank transfer");
  assert.equal(paidOrder.paymentRef, "HBL-778812/TX 90");
} else {
  assert.equal(transferStatus, 400);
  const [codStatus, codOrder] = await request("/api/order", { ...transferInput, paymentMethod: "COD", paymentRef: "" }, "POST", customer);
  assert.equal(codStatus, 200);
  paidOrder = codOrder;
  assert.equal(paidOrder.paymentMethod, "COD");
}
// A transfer needs a plausible reference; COD must not carry one.
assert.equal(
  (await request("/api/order", { name: "Demo", phone: "03001234567", city: "Jhelum", address: "Test", paymentMethod: "Bank transfer", items: [{ variant: v.id, qty: 1 }] }, "POST", customer))[0],
  400,
);
assert.equal(
  (await request("/api/order", { name: "Demo", phone: "03001234567", city: "Jhelum", address: "Test", paymentMethod: "Bank transfer", paymentRef: "<script>", items: [{ variant: v.id, qty: 1 }] }, "POST", customer))[0],
  400,
);
assert.equal(
  (await request("/api/order", { name: "Demo", phone: "03001234567", city: "Jhelum", address: "Test", paymentMethod: "COD", paymentRef: "123456", items: [{ variant: v.id, qty: 1 }] }, "POST", customer))[0],
  400,
);
const tracked = (await request("/api/track?id=" + paidOrder.id, null, "GET", customer))[1];
assert.equal(tracked.paymentMethod, bankEnabled ? "Bank transfer" : "COD");
assert.equal(tracked.paymentRef, bankEnabled ? "HBL-778812/TX 90" : "");
assert.equal(tracked.paymentStatus, "Unpaid");
// Invalid or skipping transitions are rejected.
assert.equal((await request("/api/admin/order", { id: paidOrder.id, paymentStatus: "Refunded" }, "POST", admin))[0], 400);
assert.equal((await request("/api/admin/order", { id: paidOrder.id, paymentStatus: "Bogus" }, "POST", admin))[0], 400);
assert.equal((await request("/api/admin/order", { id: paidOrder.id, paymentStatus: "Paid" }, "POST", customer))[0], 403);
assert.equal((await request("/api/admin/order", { id: paidOrder.id, paymentStatus: "Paid" }, "POST", admin))[0], 200);
assert.equal((await request("/api/admin/order", { id: paidOrder.id, paymentStatus: "Unpaid" }, "POST", admin))[0], 400);
assert.equal((await request("/api/track?id=" + paidOrder.id, null, "GET", customer))[1].paymentStatus, "Paid");
// Cancelling a paid order refunds it.
assert.equal((await request("/api/admin/order", { id: paidOrder.id, status: "Cancelled" }, "POST", admin))[0], 200);
assert.equal((await request("/api/track?id=" + paidOrder.id, null, "GET", customer))[1].paymentStatus, "Refunded");
console.log("PASS: payment method and reference validation, payment transitions, authorization and refund on cancel");

// --- product CRUD and validation -----------------------------------------
let [c, p] = await request(
  "/api/admin/product",
  {
    name: "Test Product",
    category: "Sneakers",
    description: "Test",
    price: 1234,
    image: "/assets/p0.webp",
    active: false,
    variants: [{ size: "40", color: "Black", stock: 4 }],
  },
  "POST",
  admin,
);
assert.equal(c, 200);
assert.equal((await request("/api/products"))[1].length, 6);
assert.equal((await request("/api/admin/products", null, "GET", admin))[1].length, 7);
assert.equal((await request("/api/admin/product?id=" + p.id, null, "DELETE", admin))[0], 200);
assert.equal((await request("/api/admin/products", null, "GET", admin))[1].length, 6);

const base = court;
const sale = { ...base, price: base.listPrice, image: base.image, images: [base.image, "/assets/p3.webp"], active: true, discount: 40 };
assert.equal((await request("/api/admin/product", { ...sale, discount: 101 }, "POST", admin))[0], 400);
assert.equal(
  (await request("/api/admin/product", { ...sale, images: Array(9).fill(base.image) }, "POST", admin))[0],
  400,
);
assert.equal((await request("/api/admin/product", sale, "POST", admin))[0], 200);
const updated = (await request("/api/products"))[1].find((x) => x.id === base.id);
assert.deepEqual(updated.images, sale.images);
assert.equal(updated.price, Math.round(base.listPrice * 0.6));

const [, receipt] = await request(
  "/api/order",
  { name: "Demo", phone: "03001234567", city: "Jhelum", address: "Test", items: [{ variant: v.id, qty: 1, price: 1 }] },
  "POST",
  customer,
);
assert.equal(receipt.total, updated.price + 250);
assert.equal((await request("/api/track?id=" + receipt.id, null, "GET", customer))[1].items[0].price, updated.price);
console.log("PASS: gallery, discount limits, server pricing and order snapshot");

// --- coupon pricing and tampering ----------------------------------------
assert.equal(
  (
    await request(
      "/api/order",
      { name: "Demo", phone: "03001234567", city: "Jhelum", address: "Test", expectedSubtotal: base.listPrice, items: [{ variant: v.id, qty: 1 }] },
      "POST",
      customer,
    )
  )[0],
  409,
);
const holiday = (await bookingSql(`SELECT * FROM "Coupon" WHERE code='SHOEX10'`))[0];
assert.equal(holiday.featured, true);
assert.equal(Number(holiday.expiresAt), Date.parse("2027-01-01T00:00:00+05:00") / 1000);
const publicCodes = async () => (await request("/api/session"))[1].offers.map((c) => c.code);
const futureExpiry = String(Number(holiday.expiresAt));
assert.deepEqual(await publicCodes(), ["SHOEX10"]);
await bookingSql(`UPDATE "Coupon" SET "expiresAt"=${Math.floor(Date.now() / 1000) - 1} WHERE code='SHOEX10'`);
assert.deepEqual(await publicCodes(), []);
await bookingSql(`UPDATE "Coupon" SET "expiresAt"=${futureExpiry} WHERE code='SHOEX10'`);
const holidayEdit = { id: holiday.id, revision: holiday.revision, code: "WINTER10", percent: 10, expiry: "2020-01-01", minimum: 0, customer_limit: 0, active: true, featured: true };
assert.equal((await request("/api/admin/coupons", holidayEdit, "POST", admin))[0], 200);
assert.deepEqual(await publicCodes(), []);
assert.equal(
  (await request("/api/admin/coupons", { ...holidayEdit, revision: holiday.revision + 1, code: "SHOEX10", featured: false, expiry: null }, "POST", admin))[0],
  200,
);
console.log("PASS: SHOEX10 promotion, Pakistan midnight, admin rename and expiry");

const deal = {
  name: "Demo",
  phone: "03001234567",
  city: "Jhelum",
  address: "Test",
  items: [{ variant: v.id, qty: 1 }],
  coupon: " shoex10 ",
  expectedSubtotal: 2994,
};
const [ok, quote] = await request("/api/quote", deal, "POST", customer);
assert.equal(ok, 200);
assert.deepEqual(quote, { subtotal: 2994, delivery: 250, total: 2945, coupon: "SHOEX10", coupon_savings: 299 });
assert.equal((await request("/api/quote", { ...deal, items: [{ variant: v.id, qty: 3 }], expectedSubtotal: 8982 }, "POST", customer))[1].total, 8084);
assert.equal((await request("/api/quote", deal))[0], 401);

const payable = { ...deal, expectedTotal: 2945 };
for (const coupon of ["BADCODE", " ", ["SHOEX10"], null, "SHOEX10 SHOEX10"]) {
  assert.equal((await request("/api/order", { ...payable, coupon }, "POST", customer))[0], 400);
}
assert.equal((await request("/api/order", { ...payable, expectedTotal: 1 }, "POST", customer))[0], 409);

const before = await stockOf(v.id);
const [placed, paid] = await request(
  "/api/order",
  { ...payable, coupon_savings: 2994, total: 0, delivery: 0 },
  "POST",
  customer,
);
assert.equal(placed, 200);
assert.equal(paid.total, 2945);
assert.equal(await stockOf(v.id), before - 1);
const snapshot = (await request("/api/track?id=" + paid.id, null, "GET", customer))[1];
assert.equal(snapshot.coupon, "SHOEX10");
assert.equal(snapshot.couponSavings, 299);
assert.equal(snapshot.total, 2945);
console.log("PASS: stacked coupon pricing, delivery, invalid codes, tampering, inventory and receipt");

// --- coupon management ---------------------------------------------------
const endpoint = "/api/admin/coupons";
const list = async () => (await request(endpoint, null, "GET", admin))[1];
const rule = { code: "extra15", percent: 15, minimum: 3000, customer_limit: 1, expiry: "2099-01-01", active: true, featured: false };
for (const method of ["GET", "POST", "DELETE"]) {
  assert.equal((await request(endpoint, method === "GET" ? null : rule, method, customer))[0], 403);
}
for (const bad of [{ minimum: -1 }, { percent: 100 }, { expiry: "2027-02-29" }, { customer_limit: 1.5 }, { code: "!" }]) {
  assert.equal((await request(endpoint, { ...rule, ...bad }, "POST", admin))[0], 400);
}
assert.equal((await request(endpoint, rule, "POST", admin))[0], 200);
assert.equal((await request(endpoint, rule, "POST", admin))[0], 409);
const findRule = async () => (await list()).find((x) => x.code === "EXTRA15");
let current = await findRule();
assert.equal(new Date(Number(current.expires_at) * 1000).toISOString(), "2099-01-01T19:00:00.000Z");

const attempt = { ...deal, coupon: "EXTRA15", expectedTotal: 2795 };
assert.equal((await request("/api/quote", attempt, "POST", customer))[0], 400);
const update = { ...rule, id: current.id, revision: 1, minimum: 2994 };
assert.equal((await request(endpoint, update, "POST", admin))[0], 200);
assert.equal((await request(endpoint, update, "POST", admin))[0], 409);
assert.equal((await request("/api/quote", attempt, "POST", customer))[0], 200);
assert.equal((await findRule()).uses, 0);

const stockBeforeRace = await stockOf(v.id);
const race = await Promise.all([
  request("/api/order", attempt, "POST", customer),
  request("/api/order", attempt, "POST", customer),
]);
// Exactly one concurrent checkout may win; the loser is rejected (409 conflict or 400 usage limit).
const raceCodes = race.map((x) => x[0]).sort();
assert.equal(raceCodes.filter((c) => c === 200).length, 1);
assert.ok(raceCodes.find((c) => c !== 200) === 409 || raceCodes.find((c) => c !== 200) === 400);
assert.equal(await stockOf(v.id), stockBeforeRace - 1);
assert.equal((await findRule()).uses, 1);
assert.equal((await request("/api/order", attempt, "POST", customer))[0], 400);

assert.equal((await request(endpoint, { ...update, revision: 2, active: false }, "POST", admin))[0], 200);
assert.equal((await request("/api/quote", attempt, "POST", customer))[0], 400);
assert.equal((await request(endpoint, { ...update, revision: 3, code: "renamed" }, "POST", admin))[0], 200);
attempt.coupon = "RENAMED";
assert.equal((await request("/api/order", attempt, "POST", customer))[0], 400);

const win = race.find((x) => x[0] === 200)[1];
assert.equal((await request("/api/admin/order", { id: win.id, status: "Cancelled" }, "POST", admin))[0], 200);
assert.equal((await request("/api/quote", attempt, "POST", customer))[0], 200);
assert.equal((await request(endpoint, { id: current.id, revision: 4 }, "DELETE", admin))[0], 200);
assert.equal((await request("/api/quote", attempt, "POST", customer))[0], 400);
assert.equal((await request("/api/track?id=" + win.id, null, "GET", customer))[1].coupon, "EXTRA15");
console.log("PASS: coupon management, authorization, PK expiry, minimum, limits, concurrent redemption, cancellation and history");

// --- public offer visibility --------------------------------------------
const publicOffers = async () => (await request("/api/session"))[1].offers;
assert.deepEqual(await publicOffers(), []);
const featured = { ...rule, featured: true };
assert.equal((await request(endpoint, featured, "POST", admin))[0], 200);
const visible = await publicOffers();
assert.deepEqual(visible.map((c) => c.code), ["EXTRA15"]);
assert.ok(!("id" in visible[0]));
const offerId = (await findRule()).id;
for (const [i, change] of [{ active: false }, { expiry: "2020-01-01" }, { featured: false }].entries()) {
  assert.equal((await request(endpoint, { ...featured, id: offerId, revision: i + 1, ...change }, "POST", admin))[0], 200);
  assert.deepEqual(await publicOffers(), []);
}
console.log("PASS: featured, hidden, expired and disabled coupon visibility");

void signOut;
void guest;
