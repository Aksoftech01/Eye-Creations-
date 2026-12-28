export interface Tables {
  outbox: {
    id: number;
    sale: string | null;
    sent: Date | null;
    event: string | null;
    created: Date | null;
  };
  artwork: {
    original: string | null;
    owner: string | null;
    id: string;
    created: Date | null;
    height: number | null;
    path: string | null;
    width: number | null;
  };
  proofs: {
    id: string;
    version: number | null;
    file: string | null;
    sale: string | null;
  };
  quote_items: {
    qty: number | null;
    price: number | null;
    quote: string;
    variant: string;
  };
  variants: {
    id: string;
    price: number | null;
    reduction: number | null;
    label: string | null;
    purchase: number | null;
    threshold: number | null;
    stock: number | null;
    product: string | null;
  };
  payments: {
    id: string;
    gateway: string | null;
    failure: boolean | null;
    refund_status: string | null;
    amount: number | null;
    refund_id: string | null;
    status: string | null;
    receipt: string | null;
    sale: string | null;
  };
  suppliers: { contact: string | null; id: string; name: string | null };
  orders: {
    shipment: string | null;
    proof: string | null;
    seller: string | null;
    subtotal: number | null;
    refund_reason: string | null;
    refund_state: string | null;
    paid: number | null;
    closed: Date | null;
    payment: string | null;
    due: number | null;
    expires: Date | null;
    owner: string | null;
    created: Date | null;
    address: string | null;
    id: string;
    quote: string | null;
    production: string | null;
    total: number | null;
    shipping: number | null;
    discount: number | null;
    tax: number | null;
  };
  jobs: {
    units: number | null;
    supplier: string | null;
    sale: string;
    waste: number | null;
    cost: number | null;
  };
  cart: {
    file: string | null;
    variant: string | null;
    layout: unknown | null;
    qty: number | null;
    id: string;
    owner: string | null;
    design: string | null;
  };
  settings: {
    business: string | null;
    discount: number | null;
    contact: string | null;
    logo: string | null;
    whatsapp: string | null;
    pins: string | null;
    shipping: number | null;
    id: number;
    tax: number | null;
    expiry: number | null;
    brand: string | null;
    policy: string | null;
    cancel: boolean | null;
    deposit: number | null;
  };
  invoices: { issued: Date | null; number: number; sale: string | null };
  audit: {
    created: Date | null;
    actor: string | null;
    target: string | null;
    id: number;
    event: string | null;
  };
  order_items: {
    qty: number | null;
    purchase: number | null;
    sale: string | null;
    name: string | null;
    id: string;
    variant: string | null;
    layout: unknown | null;
    design: string | null;
    file: string | null;
    price: number | null;
  };
  shipments: { sale: string; tracking: string | null; carrier: string | null };
  products: {
    category: string | null;
    description: string | null;
    occasions: string | null;
    id: string;
    image: string | null;
    active: boolean | null;
    name: string | null;
  };
  approvals: {
    owner: string | null;
    created: Date | null;
    proof: string;
    note: string | null;
    decision: string | null;
  };
  customers: {
    email: string;
    role: string | null;
    id: string;
    password: string | null;
  };
  media: { created: Date | null; id: string };
  quotes: {
    id: string;
    status: string | null;
    brief: string | null;
    owner: string | null;
    deposit: number | null;
  };
  movements: {
    sale: string | null;
    id: number;
    delta: number | null;
    variant: string | null;
    created: Date | null;
  };
  refunds: {
    created: Date | null;
    payment: string;
    reference: string | null;
    amount: number | null;
  };
  wishlist: { product: string; owner: string };
  messages: {
    body: string | null;
    id: number;
    reply: string | null;
    owner: string | null;
  };
  addresses: {
    owner: string | null;
    address: string | null;
    pin: string | null;
    id: string;
  };
  rate_limits: { until_at: Date | null; bucket: string; hits: number | null };
  sessions: { expires: Date | null; token: string; customer: string | null };
  events: { id: string; created: Date | null };
  categories: { name: string | null; id: string };
}
