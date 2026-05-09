import { useEffect, useMemo, useState, useCallback } from "react";
import { useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ChevronDown, ChevronUp, Clock, CookingPot, CheckCircle2, Minus, Plus, Receipt, ShoppingBag, Sparkles, Utensils, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import type { MenuItem, OrderItem } from "@/lib/types";

interface PublicMenuResponse {
  profile: { name?: string; cuisine?: string };
  menuItems: MenuItem[];
}

interface ActiveOrderItem {
  name: string;
  qty: number;
  price: number;
}

interface ActiveOrder {
  id: string;
  orderNumber?: number;
  status: string;
  paymentStatus: string;
  items: ActiveOrderItem[];
  total: number;
  timestamp: string;
  customerName: string;
  notes: string;
}

interface TableStatusResponse {
  tableId: string;
  hasActiveOrder: boolean;
  orders: ActiveOrder[];
}

interface CartLine {
  item: MenuItem;
  qty: number;
}

const STATUS_STEPS = ["PLACED", "PREPARING", "READY"];
const statusConfig: Record<string, { label: string; color: string; bg: string; icon: typeof Clock }> = {
  PLACED: { label: "Order Placed", color: "text-orange-600", bg: "bg-orange-100", icon: Clock },
  PREPARING: { label: "Preparing", color: "text-blue-600", bg: "bg-blue-100", icon: CookingPot },
  READY: { label: "Ready to Serve", color: "text-emerald-600", bg: "bg-emerald-100", icon: CheckCircle2 },
};

function OrderStatusStepper({ currentStatus }: { currentStatus: string }) {
  const currentIdx = STATUS_STEPS.indexOf(currentStatus);

  return (
    <div className="flex items-center justify-between gap-1 px-2">
      {STATUS_STEPS.map((step, i) => {
        const cfg = statusConfig[step];
        const done = i <= currentIdx;
        const active = i === currentIdx;
        const Icon = cfg.icon;
        return (
          <div key={step} className="flex flex-1 flex-col items-center gap-1.5">
            <div className={`flex h-10 w-10 items-center justify-center rounded-full transition-all duration-500 ${active ? `${cfg.bg} ring-2 ring-offset-2 ring-current ${cfg.color} scale-110` : done ? `${cfg.bg} ${cfg.color}` : "bg-slate-100 text-slate-400"}`}>
              <Icon className="h-5 w-5" />
            </div>
            <span className={`text-[11px] font-semibold ${active ? cfg.color : done ? "text-slate-700" : "text-slate-400"}`}>{cfg.label}</span>
            {i < STATUS_STEPS.length - 1 && (
              <div className={`absolute hidden`} /> 
            )}
          </div>
        );
      })}
    </div>
  );
}

function LiveOrderTracker({ orders, restaurantName, tableId, onAddMore }: { orders: ActiveOrder[]; restaurantName: string; tableId: string; onAddMore: () => void }) {
  const grandTotal = orders.reduce((s, o) => s + o.total, 0);

  return (
    <div className="mx-auto max-w-lg space-y-5">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="rounded-[28px] border border-slate-200 bg-white/90 p-6 shadow-[0_20px_70px_rgba(15,23,42,0.08)]">
        <p className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-white">
          <Sparkles className="h-3.5 w-3.5" /> Live Order Tracking
        </p>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">{restaurantName}</h1>
        <p className="mt-1 text-sm text-slate-500">Table {tableId} — your order is being tracked live</p>
      </motion.div>

      {orders.map((order) => (
        <motion.div key={order.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-semibold text-slate-900">Order #{order.orderNumber || order.id}</p>
              <p className="text-xs text-slate-500">{new Date(order.timestamp).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p>
            </div>
            <div className="flex gap-2">
              <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${statusConfig[order.status]?.bg || "bg-slate-100"} ${statusConfig[order.status]?.color || "text-slate-600"}`}>
                {statusConfig[order.status]?.label || order.status}
              </span>
              <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${order.paymentStatus === "PAID" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}`}>
                {order.paymentStatus}
              </span>
            </div>
          </div>

          <OrderStatusStepper currentStatus={order.status} />

          <div className="rounded-2xl bg-slate-50 p-4 space-y-2">
            {order.items.map((item, i) => (
              <div key={i} className="flex items-center justify-between text-sm">
                <span className="inline-flex items-center gap-2 text-slate-700">
                  <Utensils className="h-3.5 w-3.5 text-slate-400" />
                  {item.qty}x {item.name}
                </span>
                <span className="font-semibold text-slate-900">Rs.{(item.qty * item.price).toFixed(0)}</span>
              </div>
            ))}
            <div className="flex items-center justify-between border-t border-slate-200 pt-2 font-bold text-slate-900">
              <span>Total</span>
              <span>Rs.{order.total.toFixed(0)}</span>
            </div>
          </div>

          {order.notes && <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">Note: {order.notes}</p>}
          {order.customerName && <p className="text-xs text-slate-500">Customer: {order.customerName}</p>}
        </motion.div>
      ))}

      <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-sm text-slate-600"><Receipt className="h-4 w-4" /> Grand total</span>
          <span className="text-xl font-bold text-slate-900">Rs.{grandTotal.toFixed(0)}</span>
        </div>
      </div>

      <button onClick={onAddMore} className="w-full rounded-2xl border-2 border-dashed border-slate-300 px-4 py-3 text-sm font-semibold text-slate-600 transition hover:border-slate-400 hover:bg-slate-50">
        + Add more items to this table
      </button>

      <p className="text-center text-[10px] text-slate-400 animate-pulse">Auto-refreshing every 8 seconds</p>
    </div>
  );
}

export default function TableOrder() {
  const { tableId = "1" } = useParams();
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [restaurantName, setRestaurantName] = useState("Restaurant");
  const [loading, setLoading] = useState(true);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [notes, setNotes] = useState("");
  const [cart, setCart] = useState<Record<number, CartLine>>({});
  const [cartOpen, setCartOpen] = useState(false);

  const [activeOrders, setActiveOrders] = useState<ActiveOrder[]>([]);
  const [hasActiveOrder, setHasActiveOrder] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(true);

  const fetchTableStatus = useCallback(async () => {
    try {
      const res = await fetch(`/local-api/public/table-status/${tableId}`);
      const data: TableStatusResponse = await res.json();
      setActiveOrders(data.orders || []);
      setHasActiveOrder(data.hasActiveOrder);
    } catch { /* ignore */ }
  }, [tableId]);

  useEffect(() => {
    let active = true;
    setCheckingStatus(true);

    Promise.all([
      fetch("/local-api/public/menu").then((r) => r.json()).then((payload: PublicMenuResponse) => {
        if (!active) return;
        setMenuItems(Array.isArray(payload.menuItems) ? payload.menuItems : []);
        setRestaurantName(payload.profile?.name || "Restaurant");
      }),
      fetchTableStatus(),
    ])
      .catch(() => { if (active) toast.error("Unable to load data"); })
      .finally(() => { if (active) { setLoading(false); setCheckingStatus(false); } });

    return () => { active = false; };
  }, [fetchTableStatus]);

  // Auto-poll for live tracking
  useEffect(() => {
    if (!hasActiveOrder && !showMenu) return;
    const id = setInterval(fetchTableStatus, 8000);
    return () => clearInterval(id);
  }, [hasActiveOrder, showMenu, fetchTableStatus]);

  const groupedMenu = useMemo(() => {
    const groups = new Map<string, MenuItem[]>();
    for (const item of menuItems) {
      const key = item.category || "Menu";
      groups.set(key, [...(groups.get(key) || []), item]);
    }
    return Array.from(groups.entries());
  }, [menuItems]);

  const cartItems = useMemo(() => Object.values(cart).filter((e) => e.qty > 0), [cart]);
  const total = useMemo(() => cartItems.reduce((s, e) => s + e.item.price * e.qty, 0), [cartItems]);

  const updateQty = (item: MenuItem, delta: number) => {
    setCart((prev) => {
      const current = prev[item.id];
      const nextQty = Math.max(0, (current?.qty || 0) + delta);
      if (nextQty === 0) { const c = { ...prev }; delete c[item.id]; return c; }
      return { ...prev, [item.id]: { item, qty: nextQty } };
    });
    if (delta > 0) toast.success(`Added ${item.name}`);
  };

  const placeOrder = async () => {
    if (cartItems.length === 0) { toast.error("Please add at least one item"); return; }
    setPlacingOrder(true);
    const items: OrderItem[] = cartItems.map((e) => ({ menuItemId: e.item.id, name: e.item.name, qty: e.qty, price: e.item.price, cost: e.item.cost }));
    try {
      const response = await fetch("/local-api/public/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tableId, customerName, notes, items }) });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error || "Unable to place order");
      setCart({}); setCustomerName(""); setNotes(""); setCartOpen(false); setShowMenu(false);
      toast.success(`Order placed for Table ${tableId}`);
      await fetchTableStatus();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to place order");
    } finally { setPlacingOrder(false); }
  };

  if (loading || checkingStatus) {
    return (
      <div className="min-h-screen bg-[linear-gradient(180deg,#f8fafc_0%,#eef6ff_52%,#ffffff_100%)] flex items-center justify-center">
        <p className="text-sm text-slate-500 animate-pulse">Loading...</p>
      </div>
    );
  }

  // Show live tracker if active order exists and user hasn't clicked "Add more"
  if (hasActiveOrder && !showMenu) {
    return (
      <div className="min-h-screen bg-[linear-gradient(180deg,#f8fafc_0%,#eef6ff_52%,#ffffff_100%)]">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
          <LiveOrderTracker orders={activeOrders} restaurantName={restaurantName} tableId={tableId} onAddMore={() => setShowMenu(true)} />
        </div>
      </div>
    );
  }

  // Normal menu view (original + back button if came from tracker)
  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#f8fafc_0%,#eef6ff_52%,#ffffff_100%)]">
      <div className="mx-auto max-w-6xl px-4 py-6 pb-32 sm:px-6 lg:px-8 lg:pb-8">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mb-6 rounded-[28px] border border-slate-200 bg-white/90 p-6 shadow-[0_20px_70px_rgba(15,23,42,0.08)]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              {hasActiveOrder && (
                <button onClick={() => setShowMenu(false)} className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition">
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to order tracker
                </button>
              )}
              <p className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-white">
                <Sparkles className="h-3.5 w-3.5" /> Table QR Ordering
              </p>
              <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">{restaurantName}</h1>
              <p className="mt-1 text-sm text-slate-500">Table {tableId} {hasActiveOrder ? "— add more items" : "menu and self-ordering"}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-right">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Current bill</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">Rs.{total.toFixed(0)}</p>
            </div>
          </div>
        </motion.div>

        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="space-y-5">
            {groupedMenu.length === 0 ? (
              <div className="rounded-[24px] border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">No menu items available yet.</div>
            ) : (
              groupedMenu.map(([category, items]) => (
                <section key={category} className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-lg font-semibold text-slate-900">{category}</h2>
                    <span className="text-xs uppercase tracking-wide text-slate-400">{items.length} items</span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {items.map((item) => {
                      const qty = cart[item.id]?.qty || 0;
                      return (
                        <div key={item.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div><h3 className="font-semibold text-slate-900">{item.name}</h3><p className="mt-1 text-sm text-slate-500">Freshly prepared for your table</p></div>
                            <span className="text-sm font-bold text-slate-900">Rs.{item.price}</span>
                          </div>
                          <div className="mt-4 flex items-center justify-between">
                            <div className="inline-flex items-center rounded-full border border-slate-200 bg-white">
                              <button onClick={() => updateQty(item, -1)} className="px-3 py-2 text-slate-600 transition hover:text-slate-900"><Minus className="h-4 w-4" /></button>
                              <span className="min-w-8 text-center text-sm font-semibold text-slate-900">{qty}</span>
                              <button onClick={() => updateQty(item, 1)} className="px-3 py-2 text-slate-600 transition hover:text-slate-900"><Plus className="h-4 w-4" /></button>
                            </div>
                            <button onClick={() => updateQty(item, 1)} className="rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800">Add</button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))
            )}
          </div>

          <aside className="hidden lg:sticky lg:top-6 lg:block lg:self-start">
            <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-[0_16px_40px_rgba(15,23,42,0.08)]">
              <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-900 text-white"><ShoppingBag className="h-5 w-5" /></div>
                <div><h2 className="text-lg font-semibold text-slate-900">Your order</h2><p className="text-sm text-slate-500">Table {tableId}</p></div>
              </div>
              <div className="mt-4 space-y-3">
                {cartItems.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">Add dishes from the menu to place your order.</div>
                ) : (
                  cartItems.map((entry) => (
                    <div key={entry.item.id} className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3">
                      <div><p className="font-medium text-slate-900">{entry.item.name}</p><p className="text-xs text-slate-500">{entry.qty} x Rs.{entry.item.price}</p></div>
                      <p className="font-semibold text-slate-900">Rs.{entry.item.price * entry.qty}</p>
                    </div>
                  ))
                )}
              </div>
              <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                <div><label className="mb-1.5 block text-sm font-medium text-slate-700">Customer name</label><input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Optional" className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200" /></div>
                <div><label className="mb-1.5 block text-sm font-medium text-slate-700">Notes</label><textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Less spicy, no onion, extra sauce..." rows={3} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200" /></div>
              </div>
              <div className="mt-5 rounded-2xl bg-slate-900 p-4 text-white">
                <div className="flex items-center justify-between"><span className="inline-flex items-center gap-2 text-sm text-white/80"><Receipt className="h-4 w-4" /> Grand total</span><span className="text-xl font-bold">Rs.{total.toFixed(0)}</span></div>
              </div>
              <button onClick={placeOrder} disabled={placingOrder || cartItems.length === 0} className="mt-5 w-full rounded-2xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-60">
                {placingOrder ? "Placing order..." : `Place order for Table ${tableId}`}
              </button>
            </div>
          </aside>
        </div>
      </div>

      {/* Mobile bottom cart */}
      <div className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-200 bg-white shadow-[0_-12px_35px_rgba(15,23,42,0.12)] lg:hidden">
        <button onClick={() => setCartOpen((prev) => !prev)} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white"><ShoppingBag className="h-5 w-5" /></div>
            <div><p className="text-sm font-bold text-slate-950">{cartItems.length} selected items</p><p className="text-xs text-slate-500">Table {tableId} - tap to review</p></div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-lg font-bold text-slate-950">Rs.{total.toFixed(0)}</span>
            {cartOpen ? <ChevronDown className="h-5 w-5 text-slate-500" /> : <ChevronUp className="h-5 w-5 text-slate-500" />}
          </div>
        </button>
        {cartOpen && (
          <div className="max-h-[72vh] overflow-y-auto border-t border-slate-100 px-4 pb-4">
            <div className="mt-3 space-y-2">
              {cartItems.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">Add dishes from the menu to place your order.</div>
              ) : (
                cartItems.map((entry) => (
                  <div key={entry.item.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
                    <div><p className="text-sm font-semibold text-slate-900">{entry.item.name}</p><p className="text-xs text-slate-500">{entry.qty} x Rs.{entry.item.price}</p></div>
                    <div className="inline-flex items-center rounded-full border border-slate-200 bg-white">
                      <button onClick={() => updateQty(entry.item, -1)} className="px-3 py-2 text-slate-600"><Minus className="h-4 w-4" /></button>
                      <span className="min-w-7 text-center text-sm font-semibold">{entry.qty}</span>
                      <button onClick={() => updateQty(entry.item, 1)} className="px-3 py-2 text-slate-600"><Plus className="h-4 w-4" /></button>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="mt-3 grid gap-3">
              <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Customer name (optional)" className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200" />
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes: less spicy, no onion..." rows={2} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200" />
            </div>
          </div>
        )}
        <div className="px-4 pb-4">
          <button onClick={placeOrder} disabled={placingOrder || cartItems.length === 0} className="w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-60">
            {placingOrder ? "Placing order..." : `Place order - Rs.${total.toFixed(0)}`}
          </button>
        </div>
      </div>
    </div>
  );
}
