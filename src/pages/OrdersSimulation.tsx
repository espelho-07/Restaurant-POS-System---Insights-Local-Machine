import { DashboardNav } from "@/components/DashboardNav";
import { motion } from "framer-motion";
import {
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  TabletSmartphone,
  UtensilsCrossed,
  Receipt,
  Users,
  ChefHat,
  Armchair,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useRestaurantData } from "@/lib/restaurantData";
import type { MenuItem, OrderItem } from "@/lib/types";
import { toast } from "sonner";

type CartLine = OrderItem & { category?: string };

const OrdersSimulation = () => {
  const { menuItems, addOrder, profile, totalOrders, tableSummary, refreshTables } = useRestaurantData();
  const [cart, setCart] = useState<CartLine[]>([]);
  const [activeCategory, setActiveCategory] = useState("All");
  const [tableId, setTableId] = useState("1");
  const [customerName, setCustomerName] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    refreshTables().catch(() => {});
  }, [refreshTables]);

  const categories = useMemo(() => {
    const cats = Array.from(new Set(menuItems.map((item) => item.category)));
    return ["All", ...cats];
  }, [menuItems]);

  const filteredItems = useMemo(() => {
    if (activeCategory === "All") return menuItems;
    return menuItems.filter((item) => item.category === activeCategory);
  }, [activeCategory, menuItems]);

  const tableOptions = useMemo(() => {
    const count = Math.max(1, Number(profile.tableCount || 10));
    return Array.from({ length: count }, (_, index) => String(index + 1));
  }, [profile.tableCount]);

  const selectedTable = useMemo(
    () => tableSummary.find((table) => table.tableId === tableId) || null,
    [tableId, tableSummary],
  );

  const itemCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.qty, 0),
    [cart],
  );

  const total = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.qty, 0),
    [cart],
  );

  const addToCart = (item: MenuItem) => {
    setCart((prev) => {
      const existing = prev.find((entry) => entry.menuItemId === item.id);
      if (existing) {
        return prev.map((entry) =>
          entry.menuItemId === item.id ? { ...entry, qty: entry.qty + 1 } : entry,
        );
      }

      return [
        ...prev,
        {
          menuItemId: item.id,
          name: item.name,
          qty: 1,
          price: item.price,
          cost: item.cost,
          category: item.category,
        },
      ];
    });
    toast.success(`Added ${item.name}`);
  };

  const updateQty = (itemId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((entry) =>
          entry.menuItemId === itemId ? { ...entry, qty: Math.max(0, entry.qty + delta) } : entry,
        )
        .filter((entry) => entry.qty > 0),
    );
  };

  const removeItem = (itemId: number) => {
    setCart((prev) => prev.filter((entry) => entry.menuItemId !== itemId));
  };

  const loadTableContext = (nextTableId: string) => {
    setTableId(nextTableId);
    const current = tableSummary.find((table) => table.tableId === nextTableId);
    const lastOrder = current?.activeOrders?.[0];
    setCustomerName(lastOrder?.customerName || "");
    setNotes("");
  };

  const submitOrder = async () => {
    if (cart.length === 0) {
      toast.error("Add at least one item");
      return;
    }

    if (!tableId) {
      toast.error("Select a table");
      return;
    }

    setSubmitting(true);

    try {
      const order = await addOrder(cart, "OFFLINE", {
        tableId,
        customerName,
        notes,
        paymentMethod: "CASH",
        paymentStatus: "UNPAID",
        appendToTable: Boolean(selectedTable?.occupied),
      });

      if (!order) {
        toast.error("Unable to create order");
        return;
      }

      setCart([]);
      setNotes("");
      await refreshTables();
      toast.success(
        selectedTable?.occupied
          ? `More items added to Table ${tableId}`
          : `Table ${tableId} order created`,
        {
          description: "Order sent to kitchen. Cashier will handle bill payment.",
        },
      );
    } finally {
      setSubmitting(false);
    }
  };

  const occupiedTables = tableSummary.filter((table) => table.occupied);

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#f8fafc_0%,#eef6ff_52%,#ffffff_100%)]">
      <DashboardNav />

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 rounded-[28px] border border-slate-200 bg-white/90 p-6 shadow-[0_20px_70px_rgba(15,23,42,0.08)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-white">
                <TabletSmartphone className="h-3.5 w-3.5" />
                Waiter Tablet Mode
              </p>
              <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">Waiter Order Pad</h1>
              <p className="mt-1 text-sm text-slate-500">
                Tab ko hotel Wi-Fi se connect karo, is hotel ke waiter login se sign in karo, then table orders live handle karo.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-center">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total orders</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{totalOrders}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-center">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Occupied tables</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{occupiedTables.length}</p>
              </div>
            </div>
          </div>
        </motion.div>

        <div className="mb-6 rounded-[24px] border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <Armchair className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold text-slate-900">Currently Occupied Tables</h2>
          </div>

          {occupiedTables.length === 0 ? (
            <p className="text-sm text-slate-500">No active dine-in tables right now.</p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {occupiedTables.map((table) => (
                <button
                  key={table.tableId}
                  onClick={() => loadTableContext(table.tableId)}
                  className={`rounded-2xl border px-4 py-4 text-left transition ${
                    tableId === table.tableId
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-slate-50 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <p className="font-semibold">Table {table.tableId}</p>
                    <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${tableId === table.tableId ? "bg-white/15 text-white" : "bg-emerald-100 text-emerald-700"}`}>
                      {table.latestStatus}
                    </span>
                  </div>
                  <p className={`mt-2 text-xs ${tableId === table.tableId ? "text-white/80" : "text-slate-500"}`}>
                    {table.activeOrders[0]?.items.map((item) => `${item.qty}x ${item.name}`).join(", ") || "No items"}
                  </p>
                  <div className={`mt-3 flex items-center justify-between text-xs ${tableId === table.tableId ? "text-white/80" : "text-slate-500"}`}>
                    <span>{table.paymentStatus}</span>
                    <span>Rs.{table.total.toFixed(0)}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
            <div className="rounded-[24px] border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center gap-2">
                <ChefHat className="h-4 w-4 text-primary" />
                <h2 className="text-sm font-semibold text-slate-900">Browse Menu</h2>
              </div>

              <div className="flex flex-wrap gap-2">
                {categories.map((category) => (
                  <button
                    key={category}
                    onClick={() => setActiveCategory(category)}
                    className={`rounded-full px-4 py-2 text-xs font-semibold transition-all ${
                      activeCategory === category
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {category}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  className="rounded-[24px] border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-base font-semibold text-slate-900">{item.name}</p>
                      <p className="mt-1 text-xs text-slate-500">{item.category}</p>
                    </div>
                    <div className="rounded-full bg-slate-100 px-3 py-1 text-sm font-bold text-slate-900">
                      Rs.{item.price}
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between">
                    <div className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-1">
                      <UtensilsCrossed className="h-3.5 w-3.5 text-slate-400" />
                      <span className="text-xs font-medium text-slate-500">Tap to add</span>
                    </div>

                    <button
                      onClick={() => addToCart(item)}
                      className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>

          <motion.aside initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} className="lg:sticky lg:top-6 lg:self-start">
            <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_16px_40px_rgba(15,23,42,0.08)]">
              <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-white">
                  <ShoppingCart className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">{selectedTable?.occupied ? "Add More to Table" : "Create Table Order"}</h2>
                  <p className="text-sm text-slate-500">Waiter-only ordering access</p>
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">Table No.</label>
                  <select
                    value={tableId}
                    onChange={(e) => loadTableContext(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                  >
                    {tableOptions.map((table) => (
                      <option key={table} value={table}>
                        Table {table}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">Guest Name</label>
                  <div className="relative">
                    <Users className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Optional"
                      className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                    />
                  </div>
                </div>
              </div>

              <div className="mt-3">
                <label className="mb-1.5 block text-sm font-medium text-slate-700">Special Notes</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Less spicy, no onion, extra sauce..."
                  rows={3}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                />
              </div>

              <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-xs text-slate-600">
                Waiter can create and update food orders only. Bill collection and paid/undo paid controls are handled in Cashier.
              </div>

              {selectedTable?.occupied ? (
                <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                  <p className="font-semibold">Current table items</p>
                  <p className="mt-1 text-xs">
                    {selectedTable.activeOrders[0]?.items.map((item) => `${item.qty}x ${item.name}`).join(", ") || "No active items"}
                  </p>
                </div>
              ) : null}

              <div className="mt-5 space-y-3">
                {cart.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
                    Add items from the menu to create or extend a table order.
                  </div>
                ) : (
                  cart.map((item) => (
                    <div key={item.menuItemId} className="rounded-2xl bg-slate-50 px-4 py-3">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="font-medium text-slate-900">{item.name}</p>
                          <p className="text-xs text-slate-500">Rs.{item.price} each</p>
                        </div>
                        <p className="font-semibold text-slate-900">Rs.{item.qty * item.price}</p>
                      </div>

                      <div className="mt-3 flex items-center justify-between">
                        <div className="inline-flex items-center rounded-full border border-slate-200 bg-white">
                          <button onClick={() => updateQty(item.menuItemId, -1)} className="px-3 py-2 text-slate-600 transition hover:text-slate-900">
                            <Minus className="h-4 w-4" />
                          </button>
                          <span className="min-w-8 text-center text-sm font-semibold text-slate-900">{item.qty}</span>
                          <button onClick={() => updateQty(item.menuItemId, 1)} className="px-3 py-2 text-slate-600 transition hover:text-slate-900">
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>

                        <button onClick={() => removeItem(item.menuItemId)} className="rounded-full p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="mt-5 rounded-2xl bg-slate-900 p-4 text-white">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-sm text-white/80">
                    <Receipt className="h-4 w-4" />
                    Total
                  </span>
                  <span className="text-2xl font-bold">Rs.{total.toFixed(0)}</span>
                </div>
              </div>

              <button
                onClick={submitOrder}
                disabled={submitting || cart.length === 0}
                className="mt-5 w-full rounded-2xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? "Sending order..." : selectedTable?.occupied ? `Add Items to Table ${tableId}` : `Send Order for Table ${tableId}`}
                {!submitting && <CheckCircle2 className="ml-2 inline h-4 w-4" />}
              </button>
            </div>
          </motion.aside>
        </div>
      </div>
    </div>
  );
};

export default OrdersSimulation;
