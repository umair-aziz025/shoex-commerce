export type VariantView = {
  id: string;
  productId: string;
  size: string;
  color: string;
  stock: number;
};

export type ProductView = {
  id: string;
  name: string;
  category: string;
  description: string;
  price: number;
  listPrice: number;
  discount: number;
  image: string;
  images: string[];
  active: boolean;
  created: string;
  variants: VariantView[];
};

export type CartItem = { variant: string; qty: number };

export type OrderLine = {
  variant: string;
  name: string;
  size: string;
  color: string;
  qty: number;
  price: number;
  listPrice: number;
  discount: number;
  image: string;
};

export type OrderView = {
  id: string;
  userId: string;
  name: string;
  phone: string;
  city: string;
  address: string;
  total: number;
  delivery: number;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  paymentRef: string;
  items: OrderLine[];
  created: string;
  coupon: string;
  couponSavings: number;
  couponId: string | null;
};

export type CouponView = {
  id: string;
  code: string;
  percent: number;
  active: boolean;
  expiresAt: number | null;
  minimum: number;
  customerLimit: number;
  revision: number;
  featured: boolean;
};

/** Coupon row as returned by the admin API. */
export type AdminCouponView = {
  id: string;
  code: string;
  percent: number;
  active: boolean;
  expires_at: number | null;
  minimum: number;
  customer_limit: number;
  revision: number;
  featured: boolean;
  uses: number;
};

export type SessionView = {
  admin: boolean;
  signedIn: boolean;
  preview: boolean;
  offers: Pick<
    CouponView,
    "code" | "percent" | "minimum" | "customerLimit" | "expiresAt"
  >[];
  now: number;
  email?: string | null;
  name?: string | null;
};

export type QuoteView = {
  subtotal: number;
  delivery: number;
  total: number;
  coupon: string;
  coupon_savings: number;
};
