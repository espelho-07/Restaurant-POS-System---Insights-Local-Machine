import { DashboardNav } from "@/components/DashboardNav";
import { motion } from "framer-motion";
import { ChefHat, Clock3, Flame, CheckCircle2, BellRing } from "lucide-react";
import { useMemo } from "react";
import { useRestaurantData } from "@/lib/restaurantData";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";

const statusWeight: Record<string, number> = {
  PLACED: 0,
  PREPARING: 1,
  READY: 2,
  COMPLETED: 3,
};

export default function KitchenDashboard() {
  const { orders, updateOrder } = useRestaurantData();

  const queue = useMemo(
    () =>
      [...orders]
        .filter((order) => order.status !== "COMPLETED")
        .sort((a, b) => {
          const statusDiff = (statusWeight[a.status || "PLACED"] ?? 99) - (statusWeight[b.status || "PLACED"] ?? 99);
          if (statusDiff !== 0) return statusDiff;
          return new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
        }),
    [orders],
  );

  const stats = useMemo(() => ({
    newOrders: queue.filter((order) => order.status === "PLACED").length,
    cooking: queue.filter((order) => order.status === "PREPARING").length,
    ready: queue.filter((order) => order.status === "READY").length,
  }), [queue]);

  const setStatus = async (id: string, status: "PLACED" | "PREPARING" | "READY") => {
    const order = queue.find((o) => o.id === id);
    if (order && order.status === status) {
      toast.warning(`Already in ${status} mode`);
      return;
    }
    await updateOrder(id, { status });
    toast.success(`Kitchen status updated to ${status}`);

    if (status === "READY" && order) {
      try {
        const token = localStorage.getItem("auth-token") || "";
        await fetch("/local-api/secure/notifications", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Basic ${token}`
          },
          body: JSON.stringify({
            message: `Order #${order.orderNumber || order.id.slice(-4)} for Table ${order.tableId || "Walk-in"} is Ready!`,
            targetRole: "waiter"
          })
        });
      } catch (err) {
        console.error("Failed to notify waiter", err);
      }
    }
  };

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#fff7ed_0%,#fff 38%,#f8fafc_100%)]">
      <DashboardNav />
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 rounded-[28px] border border-orange-200 bg-white p-6 shadow-[0_20px_70px_rgba(15,23,42,0.08)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-orange-600 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-white">
                <ChefHat className="h-3.5 w-3.5" />
                Kitchen Screen
              </p>
              <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">Kitchen Order Queue</h1>
              <p className="mt-1 text-sm text-slate-500">Table-wise orders, sorted by prep priority. Kitchen only sees what needs to be cooked.</p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3 text-center">
                <p className="text-xs font-semibold uppercase tracking-wide text-orange-600">New</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{stats.newOrders}</p>
              </div>
              <div className="rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-center">
                <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">Preparing</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{stats.cooking}</p>
              </div>
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-center">
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-600">Ready</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{stats.ready}</p>
              </div>
            </div>
          </div>
        </motion.div>

        {queue.length === 0 ? (
          <div className="rounded-[24px] border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No active kitchen orders right now.
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {queue.map((order, index) => (
              <motion.div
                key={order.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.04 }}
                className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-lg font-semibold text-slate-900">Table {order.tableId || "-"}</p>
                      <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                        order.status === "READY"
                          ? "bg-emerald-100 text-emerald-700"
                          : order.status === "PREPARING"
                            ? "bg-blue-100 text-blue-700"
                            : "bg-orange-100 text-orange-700"
                      }`}>
                        {order.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {order.customerName || "Walk-in"} · {formatDistanceToNow(new Date(order.timestamp), { addSuffix: true })}
                    </p>
                    {order.statusUpdatedBy ? (
                      <p className="mt-1 text-xs text-slate-400">Last status by {order.statusUpdatedBy}</p>
                    ) : null}
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Order</p>
                    <p className="mt-1 text-sm font-bold text-slate-900">#{order.orderNumber || order.id}</p>
                  </div>
                </div>

                <div className="mt-4 space-y-2 rounded-2xl bg-slate-50 p-4">
                  {order.items.map((item, itemIndex) => (
                    <div key={`${order.id}-${itemIndex}`} className="flex items-center justify-between text-sm">
                      <span className="font-medium text-slate-900">{item.qty}x {item.name}</span>
                      <span className="text-slate-500">Prep now</span>
                    </div>
                  ))}
                </div>

                {order.notes ? (
                  <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    Note: {order.notes}
                  </div>
                ) : null}

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => setStatus(order.id, "PLACED")}
                    className={`rounded-full border border-orange-200 bg-orange-50 px-3 py-2 text-xs font-semibold text-orange-700 transition hover:bg-orange-100 ${order.status === "PLACED" ? "ring-2 ring-orange-400 ring-offset-1" : ""}`}
                  >
                    <BellRing className="mr-1 inline h-3.5 w-3.5" />
                    New
                  </button>
                  <button
                    onClick={() => setStatus(order.id, "PREPARING")}
                    className={`rounded-full border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100 ${order.status === "PREPARING" ? "ring-2 ring-blue-400 ring-offset-1" : ""}`}
                  >
                    <Flame className="mr-1 inline h-3.5 w-3.5" />
                    Preparing
                  </button>
                  <button
                    onClick={() => setStatus(order.id, "READY")}
                    className={`rounded-full border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 ${order.status === "READY" ? "ring-2 ring-emerald-400 ring-offset-1" : ""}`}
                  >
                    <CheckCircle2 className="mr-1 inline h-3.5 w-3.5" />
                    Ready
                  </button>
                  <span className="ml-auto inline-flex items-center gap-1 text-xs text-slate-500">
                    <Clock3 className="h-3.5 w-3.5" />
                    {formatDistanceToNow(new Date(order.timestamp), { addSuffix: true })}
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
