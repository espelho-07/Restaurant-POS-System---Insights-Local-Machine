import { DashboardNav } from "@/components/DashboardNav";
import { useAuth } from "@/components/AuthProvider";
import { useRestaurantData } from "@/lib/restaurantData";
import { BillPreview } from "@/components/BillPreview";
import type { Order } from "@/lib/types";
import { motion } from "framer-motion";
import {
  BellRing,
  CheckCircle2,
  Clock3,
  Flame,
  MonitorCheck,
  ReceiptIndianRupee,
  RotateCcw,
  ShoppingCart,
  Utensils,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

const statusTone: Record<string, string> = {
  AVAILABLE: "bg-slate-100 text-slate-600",
  PLACED: "bg-orange-100 text-orange-700",
  PREPARING: "bg-blue-100 text-blue-700",
  READY: "bg-emerald-100 text-emerald-700",
  COMPLETED: "bg-slate-900 text-white",
};

function orderLabel(order: Order) {
  return `#${order.orderNumber || order.id}`;
}

export default function Operations() {
  const { user } = useAuth();
  const { tableSummary, orders, profile, updateOrder, clearTable, refreshTables, reloadOrders } = useRestaurantData();
  const [selectedTableId, setSelectedTableId] = useState<string>("");
  const [billOrders, setBillOrders] = useState<Order[] | null>(null);

  useEffect(() => {
    refreshTables().catch(() => {});
    reloadOrders().catch(() => {});
  }, [refreshTables, reloadOrders]);

  useEffect(() => {
    if (!selectedTableId && tableSummary.length > 0) {
      setSelectedTableId(tableSummary.find((table) => table.occupied)?.tableId || tableSummary[0].tableId);
    }
  }, [selectedTableId, tableSummary]);

  const selectedTable = useMemo(
    () => tableSummary.find((table) => table.tableId === selectedTableId) || null,
    [selectedTableId, tableSummary],
  );

  const activeOrders = useMemo(
    () => orders.filter((order) => order.status !== "COMPLETED"),
    [orders],
  );

  const activity = useMemo(
    () =>
      orders
        .flatMap((order) =>
          (order.events || []).map((event) => ({
            ...event,
            order,
          })),
        )
        .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
        .slice(0, 8),
    [orders],
  );

  const setStatus = async (order: Order, status: "PLACED" | "PREPARING" | "READY" | "COMPLETED") => {
    if (order.status === status) {
      toast.warning(`Already in ${status} mode`);
      return;
    }
    await updateOrder(order.id, { status });
    await reloadOrders();
    toast.success(`${orderLabel(order)} moved to ${status}`);
  };

  const markPaid = async (order: Order) => {
    await updateOrder(order.id, { markPaid: true });
    await reloadOrders();
    toast.success(`${orderLabel(order)} marked paid`);
  };

  const undoPaid = async (order: Order) => {
    await updateOrder(order.id, { markUnpaid: true });
    await reloadOrders();
    toast.success(`${orderLabel(order)} moved back to unpaid`);
  };

  const emptyTable = async () => {
    if (!selectedTable?.tableId) return;
    const result = await clearTable(selectedTable.tableId, { markPaid: true, force: ["admin", "manager"].includes(user?.role || "") });
    toast.success(`Table ${selectedTable.tableId} emptied`, {
      description: `${result.cleared} active order${result.cleared === 1 ? "" : "s"} closed`,
    });
  };

  const canEditKitchen = ["admin", "manager", "kitchen"].includes(user?.role || "");
  const canEditPayment = ["admin", "manager", "cashier"].includes(user?.role || "");
  const canClearTable = ["admin", "manager", "cashier"].includes(user?.role || "");
  const canGenerateBill = ["admin", "manager", "cashier"].includes(user?.role || "");

  return (
    <div className="min-h-screen bg-slate-50">
      <DashboardNav />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
          <p className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white">
            <MonitorCheck className="h-3.5 w-3.5" />
            Live Operations
          </p>
          <h1 className="mt-3 text-3xl font-bold text-slate-950">Tables, Kitchen & Payments</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            Track booked tables, current orders, kitchen response, payment state, and who changed what.
          </p>
        </motion.div>

        <section className="mb-6 grid gap-3 md:grid-cols-4">
          {[
            { label: "Booked Tables", value: tableSummary.filter((table) => table.occupied).length, icon: ShoppingCart },
            { label: "Active Orders", value: activeOrders.length, icon: BellRing },
            { label: "Preparing", value: activeOrders.filter((order) => order.status === "PREPARING").length, icon: Flame },
            { label: "Ready", value: activeOrders.filter((order) => order.status === "READY").length, icon: CheckCircle2 },
          ].map((metric) => (
            <div key={metric.label} className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{metric.label}</p>
                <metric.icon className="h-4 w-4 text-slate-400" />
              </div>
              <p className="mt-3 text-2xl font-bold text-slate-950">{metric.value}</p>
            </div>
          ))}
        </section>

        <section className="grid gap-6 lg:grid-cols-[320px_1fr_340px]">
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="font-semibold text-slate-950">Tables</h2>
            <div className="mt-4 grid gap-2">
              {tableSummary.map((table) => (
                <button
                  key={table.tableId}
                  onClick={() => setSelectedTableId(table.tableId)}
                  className={`rounded-lg border p-3 text-left transition ${
                    selectedTableId === table.tableId ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <p className="font-semibold">Table {table.tableId}</p>
                    <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${selectedTableId === table.tableId ? "bg-white/15 text-white" : statusTone[table.latestStatus] || statusTone.AVAILABLE}`}>
                      {table.occupied ? table.latestStatus : "AVAILABLE"}
                    </span>
                  </div>
                  <div className={`mt-2 flex items-center justify-between text-xs ${selectedTableId === table.tableId ? "text-white/75" : "text-slate-500"}`}>
                    <span>{table.activeOrders.length} active</span>
                    <span>Rs.{Number(table.total || 0).toFixed(0)}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-semibold text-slate-950">Table {selectedTable?.tableId || "-"} Details</h2>
                <p className="text-sm text-slate-500">Orders, kitchen status, and payment actions.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {canGenerateBill && selectedTable?.occupied ? (
                  <button
                    onClick={() => setBillOrders(selectedTable.activeOrders)}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Generate Bill
                  </button>
                ) : null}
                {canClearTable && selectedTable?.occupied ? (
                  <button
                    onClick={emptyTable}
                    className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    Table Empty
                  </button>
                ) : null}
                <button
                  onClick={() => {
                    refreshTables().catch(() => {});
                    reloadOrders().catch(() => {});
                  }}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Refresh
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-4">
              {!selectedTable || selectedTable.activeOrders.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
                  No active order for this table.
                </div>
              ) : (
                selectedTable.activeOrders.map((order) => (
                  <div key={order.id} className="rounded-lg border border-slate-200 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-slate-950">{orderLabel(order)}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          {order.customerName || "Walk-in"} - {new Date(order.timestamp).toLocaleString("en-IN")}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${statusTone[order.status || "PLACED"] || statusTone.PLACED}`}>
                          {order.status || "PLACED"}
                        </span>
                        <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${order.paymentStatus === "PAID" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}`}>
                          {order.paymentStatus || "UNPAID"}
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 rounded-lg bg-slate-50 p-3">
                      {order.items.map((item, index) => (
                        <div key={`${order.id}-${index}`} className="flex items-center justify-between py-1 text-sm">
                          <span className="inline-flex items-center gap-2 text-slate-700">
                            <Utensils className="h-3.5 w-3.5 text-slate-400" />
                            {item.qty}x {item.name}
                          </span>
                          <span className="font-semibold text-slate-900">Rs.{(item.qty * item.price).toFixed(0)}</span>
                        </div>
                      ))}
                      <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2 font-bold">
                        <span>Total</span>
                        <span>Rs.{Number(order.total || 0).toFixed(0)}</span>
                      </div>
                    </div>

                    {order.notes ? <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">Note: {order.notes}</p> : null}

                    <div className="mt-3 grid gap-2 md:grid-cols-2">
                      {order.statusUpdatedBy ? (
                        <p className="rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-700">Kitchen/status by {order.statusUpdatedBy}</p>
                      ) : (
                        <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">Kitchen response pending</p>
                      )}
                      {order.paymentUpdatedBy ? (
                        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700">Payment by {order.paymentUpdatedBy}</p>
                      ) : (
                        <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">Payment not updated yet</p>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      {canEditKitchen ? (
                        <>
                          <button onClick={() => setStatus(order, "PREPARING")} className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700">
                            <Flame className="mr-1 inline h-3.5 w-3.5" /> Preparing
                          </button>
                          <button onClick={() => setStatus(order, "READY")} className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="mr-1 inline h-3.5 w-3.5" /> Ready
                          </button>
                        </>
                      ) : null}
                      {canEditPayment ? (
                        order.paymentStatus === "PAID" ? (
                          <button onClick={() => undoPaid(order)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">
                            <RotateCcw className="mr-1 inline h-3.5 w-3.5" /> Undo Paid
                          </button>
                        ) : (
                          <button onClick={() => markPaid(order)} className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white">
                            <ReceiptIndianRupee className="mr-1 inline h-3.5 w-3.5" /> Mark Paid
                          </button>
                        )
                      ) : null}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="font-semibold text-slate-950">Live Activity</h2>
            <div className="mt-1 flex items-center justify-between gap-3">
              <p className="text-sm text-slate-500">Latest 8 kitchen, payment, QR, and table updates.</p>
              <Link to="/activity" className="shrink-0 text-xs font-semibold text-slate-900 underline-offset-4 hover:underline">
                View detailed
              </Link>
            </div>
            <div className="mt-4 max-h-[460px] space-y-3 overflow-y-auto pr-1">
              {activity.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-500">
                  Activity will appear when orders are created or updated.
                </div>
              ) : (
                activity.map((event) => (
                  <div key={event.id} className="rounded-lg bg-slate-50 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900">{event.action.replaceAll("_", " ")}</p>
                      <Clock3 className="h-3.5 w-3.5 text-slate-400" />
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{orderLabel(event.order)} - {event.byLabel}</p>
                    <p className="mt-1 text-[11px] text-slate-400">{new Date(event.at).toLocaleString("en-IN")}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </main>
      {billOrders ? (
        <BillPreview
          orders={billOrders}
          restaurantName={profile.name}
          title="Operations Bill"
          onClose={() => setBillOrders(null)}
        />
      ) : null}
    </div>
  );
}
