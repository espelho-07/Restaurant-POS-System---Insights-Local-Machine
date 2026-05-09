import { DashboardNav } from "@/components/DashboardNav";
import { useAuth } from "@/components/AuthProvider";
import { localRequest } from "@/lib/localApi";
import { useRestaurantData } from "@/lib/restaurantData";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  ChefHat,
  ClipboardList,
  IndianRupee,
  LayoutDashboard,
  PackageOpen,
  Settings,
  ShieldCheck,
  ShoppingCart,
  TrendingUp,
  UserCog,
  UsersRound,
  Utensils,
  WalletCards,
  Boxes,
  Sparkles,
  MonitorCheck,
  Brain,
  RefreshCw,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useEffect, useMemo, useState, useCallback } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const formatMoney = (value: number) => `Rs.${Math.round(value).toLocaleString("en-IN")}`;

export default function Dashboard() {
  const { user } = useAuth();
  const { profile, menuItems, orders, totalRevenue, totalOrders, avgOrderValue } = useRestaurantData();
  const [generatedRoles, setGeneratedRoles] = useState<Set<string>>(new Set());

  // AI Insights state
  interface AIInsight {
    title: string;
    description: string;
    impact: string;
    category: string;
  }
  const [aiSummary, setAiSummary] = useState("");
  const [aiInsights, setAiInsights] = useState<AIInsight[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiConfigured, setAiConfigured] = useState(false);

  const fetchAIInsights = useCallback(async () => {
    if (!user?.token) return;
    setAiLoading(true);
    setAiError("");
    try {
      const headers = { Authorization: `Basic ${user.token}`, "Content-Type": "application/json" };
      const res = await fetch("/local-api/admin/ai/insights", { method: "POST", headers });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setAiSummary(data.summary || "");
      setAiInsights(Array.isArray(data.insights) ? data.insights : []);
    } catch (err: any) {
      setAiError(err.message || "Failed to load insights");
    } finally {
      setAiLoading(false);
    }
  }, [user?.token]);

  useEffect(() => {
    if (!user?.token || user.role !== "admin") return;
    fetch("/local-api/admin/ai/status", { headers: { Authorization: `Basic ${user.token}` } })
      .then((r) => r.json())
      .then((d) => { setAiConfigured(d.configured); if (d.configured) fetchAIInsights(); })
      .catch(() => {});
  }, [user?.token, user?.role, fetchAIInsights]);

  useEffect(() => {
    if (user?.role !== "admin") return;

    localRequest<{ role: string; enabled: boolean }[]>(user, "/local-api/admin/access-users")
      .then((accounts) => {
        setGeneratedRoles(new Set(accounts.filter((account) => account.enabled).map((account) => account.role)));
      })
      .catch(() => {
        setGeneratedRoles(new Set(["admin"]));
      });
  }, [user]);

  const activeOrders = orders.filter((order) => order.status !== "COMPLETED").length;
  const pendingPayments = orders.filter((order) => order.paymentStatus !== "PAID").length;
  const latestOrders = [...orders]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 5);

  const revenueByDay = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day, index) => {
    const total = orders.reduce((sum, order) => {
      const orderDay = new Date(order.timestamp).getDay();
      const normalized = orderDay === 0 ? 6 : orderDay - 1;
      return normalized === index ? sum + Number(order.total || 0) : sum;
    }, 0);
    return { day, revenue: total };
  });

  const primaryActions = [
    {
      title: "Add Staff Access",
      description: "Create waiter, manager, kitchen, cashier, inventory, and cleaning logins.",
      href: "/staff",
      icon: UserCog,
      tone: "bg-slate-900 text-white",
    },
    {
      title: "Restaurant Setup",
      description: "Update restaurant profile, tables, local network, and QR order settings.",
      href: "/setup",
      icon: Settings,
      tone: "bg-white text-slate-900",
    },
    {
      title: "Menu Management",
      description: "Add dishes, prices, costs, categories, and AI-ready menu data.",
      href: "/menu",
      icon: Utensils,
      tone: "bg-white text-slate-900",
    },
    {
      title: "Order Logs",
      description: "Review all orders, payments, channels, and table history.",
      href: "/orders",
      icon: PackageOpen,
      tone: "bg-white text-slate-900",
    },
    {
      title: "Live Operations",
      description: "See booked tables, kitchen status, payment state, and role activity.",
      href: "/operations",
      icon: MonitorCheck,
      tone: "bg-white text-slate-900",
    },
  ];

  const ownerReports = [
    { label: "Insights", href: "/insights", icon: BarChart3 },
    { label: "Price Optimization", href: "/price-optimization", icon: TrendingUp },
    { label: "Combo Engine", href: "/combos", icon: ClipboardList },
    { label: "Platform Settings", href: "/platform-settings", icon: ShieldCheck },
  ];

  const adminMonitorScreens = useMemo(() => {
    const screens = [
      { role: "waiter", label: "Waiter Tablet", href: "/waiter", icon: ShoppingCart, detail: "Create and edit table orders" },
      { role: "kitchen", label: "Kitchen Queue", href: "/kitchen", icon: ChefHat, detail: "Move orders between new, preparing, ready" },
      { role: "cashier", label: "Cashier", href: "/cashier", icon: WalletCards, detail: "Mark paid and undo paid status" },
      { role: "inventory", label: "Inventory", href: "/inventory", icon: Boxes, detail: "Review stock and reorder levels" },
      { role: "cleaning", label: "Cleaning", href: "/cleaning", icon: Sparkles, detail: "Check cleaning task progress" },
    ];

    if (generatedRoles.has("manager")) return screens;
    return screens.filter((screen) => generatedRoles.has(screen.role));
  }, [generatedRoles]);

  const roleBoundaries = [
    { role: "Manager", scope: "Handles daily operations, waiter pad, kitchen, cashier, inventory, cleaning.", icon: LayoutDashboard },
    { role: "Waiter", scope: "Only table order taking and payment marking from tablet mode.", icon: ShoppingCart },
    { role: "Kitchen", scope: "Only kitchen queue and food preparation status.", icon: ChefHat },
    { role: "Cashier", scope: "Only bills, totals, and payment collection.", icon: WalletCards },
    { role: "Inventory", scope: "Only stock levels and reorder updates.", icon: Boxes },
    { role: "Cleaning", scope: "Only cleaning checklist and task completion.", icon: Sparkles },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <DashboardNav />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 border-b border-slate-200 pb-6"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white">
                <ShieldCheck className="h-3.5 w-3.5" />
                Owner Admin
              </p>
              <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-950">
                {profile.name || user?.restaurantName || "Restaurant"} Control Center
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-slate-500">
                Admin controls setup, staff access, menu data, and business reports. Daily work screens stay with manager and staff logins.
              </p>
            </div>
            <Link
              to="/staff"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              <UsersRound className="h-4 w-4" />
              Manage Staff
            </Link>
          </div>
        </motion.section>

        <section className="mb-6 grid gap-3 md:grid-cols-4">
          {[
            { label: "Total Revenue", value: formatMoney(totalRevenue), icon: IndianRupee },
            { label: "Orders", value: totalOrders.toString(), icon: PackageOpen },
            { label: "Avg Order", value: formatMoney(avgOrderValue), icon: TrendingUp },
            { label: "Active Tables", value: activeOrders.toString(), icon: ShoppingCart },
          ].map((metric, index) => (
            <motion.div
              key={metric.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.04 }}
              className="rounded-lg border border-slate-200 bg-white p-4"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{metric.label}</p>
                <metric.icon className="h-4 w-4 text-slate-400" />
              </div>
              <p className="mt-3 text-2xl font-bold tracking-tight text-slate-950">{metric.value}</p>
            </motion.div>
          ))}
        </section>

        {/* AI Executive Summary */}
        {user?.role === "admin" && (
          <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="mb-6">
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-purple-600 shadow-sm">
                    <Brain className="h-4 w-4 text-white" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-slate-950">AI Executive Summary</h2>
                    <p className="text-xs text-slate-500">{aiConfigured ? "Powered by Google Gemini" : "Add GEMINI_API_KEY to .env to enable"}</p>
                  </div>
                </div>
                {aiConfigured && (
                  <button onClick={fetchAIInsights} disabled={aiLoading} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50">
                    <RefreshCw className={`h-3.5 w-3.5 ${aiLoading ? "animate-spin" : ""}`} />
                    {aiLoading ? "Analyzing..." : "Refresh"}
                  </button>
                )}
              </div>

              {!aiConfigured ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
                  <Brain className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                  <p className="text-sm text-slate-500">Add <code className="bg-slate-200 px-1.5 py-0.5 rounded text-xs">GEMINI_API_KEY=your-key</code> to <code className="bg-slate-200 px-1.5 py-0.5 rounded text-xs">.env</code> file and restart server.</p>
                  <p className="text-xs text-slate-400 mt-1">Free key: aistudio.google.com</p>
                </div>
              ) : aiLoading ? (
                <div className="flex items-center gap-3 p-6">
                  <div className="animate-spin h-5 w-5 border-2 border-violet-500 border-t-transparent rounded-full" />
                  <p className="text-sm text-slate-500">Gemini is analyzing your restaurant data...</p>
                </div>
              ) : aiError ? (
                <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-700">{aiError}</div>
              ) : (
                <div>
                  {aiSummary && (
                    <div className="rounded-xl bg-gradient-to-r from-violet-50 to-purple-50 border border-violet-100 p-4 mb-4">
                      <p className="text-sm font-medium text-violet-900">{aiSummary}</p>
                    </div>
                  )}
                  <div className="grid gap-3 sm:grid-cols-2">
                    {aiInsights.map((insight, i) => (
                      <div key={i} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <h3 className="text-sm font-semibold text-slate-900">{insight.title}</h3>
                          <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${insight.impact === "HIGH" ? "bg-red-100 text-red-700" : insight.impact === "MEDIUM" ? "bg-amber-100 text-amber-700" : "bg-slate-200 text-slate-600"}`}>{insight.impact}</span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">{insight.description}</p>
                        <span className="mt-2 inline-block rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-semibold text-violet-700">{insight.category}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.section>
        )}

        <section className="mb-6 grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-950">Revenue This Week</h2>
                <p className="text-sm text-slate-500">Owner-level view for business monitoring.</p>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                {pendingPayments} unpaid
              </span>
            </div>
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={revenueByDay} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="adminRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0f172a" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#0f172a" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: "#64748b" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: "#64748b" }} axisLine={false} tickLine={false} tickFormatter={(value) => `Rs.${value}`} />
                <Tooltip
                  contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }}
                  formatter={(value) => [formatMoney(Number(value)), "Revenue"]}
                />
                <Area type="monotone" dataKey="revenue" stroke="#0f172a" strokeWidth={2.5} fill="url(#adminRevenue)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="text-base font-semibold text-slate-950">Latest Orders</h2>
            <p className="mt-1 text-sm text-slate-500">Recent activity across the restaurant.</p>
            <div className="mt-4 divide-y divide-slate-100">
              {latestOrders.length === 0 ? (
                <p className="py-6 text-sm text-slate-500">No orders yet.</p>
              ) : (
                latestOrders.map((order) => (
                  <div key={order.id} className="py-3">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-semibold text-slate-900">#{order.orderNumber || order.id}</p>
                      <p className="text-sm font-bold text-slate-950">{formatMoney(Number(order.total || 0))}</p>
                    </div>
                    <p className="mt-1 truncate text-xs text-slate-500">
                      Table {order.tableId || "-"} · {order.items.map((item) => `${item.qty}x ${item.name}`).join(", ")}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        <section className="mb-6">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-950">Admin Actions</h2>
              <p className="text-sm text-slate-500">Only owner/admin control surfaces are shown here.</p>
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {primaryActions.map((action, index) => (
              <motion.div
                key={action.title}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.08 + index * 0.04 }}
              >
                <Link
                  to={action.href}
                  className={`group block h-full rounded-lg border border-slate-200 p-4 transition hover:-translate-y-0.5 hover:shadow-md ${action.tone}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <action.icon className="h-5 w-5" />
                    <ArrowRight className="h-4 w-4 opacity-50 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
                  </div>
                  <p className="mt-5 font-semibold">{action.title}</p>
                  <p className={`mt-2 text-sm ${action.tone.includes("slate-900") ? "text-white/70" : "text-slate-500"}`}>
                    {action.description}
                  </p>
                </Link>
              </motion.div>
            ))}
          </div>
        </section>

        <section className="mb-6 grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="text-base font-semibold text-slate-950">Role Boundaries</h2>
            <p className="mt-1 text-sm text-slate-500">Each login opens only the screen needed for that responsibility.</p>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {roleBoundaries.map((item) => (
                <div key={item.role} className="flex gap-3 rounded-lg bg-slate-50 p-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-slate-700">
                    <item.icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{item.role}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{item.scope}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="text-base font-semibold text-slate-950">Admin Monitoring Screens</h2>
            <p className="mt-1 text-sm text-slate-500">Admin can open every operational screen for supervision, corrections, and undo actions.</p>
            {adminMonitorScreens.length === 0 ? (
              <div className="mt-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-500">
                No operational role login has been generated yet. Generate waiter, kitchen, cashier, inventory, or cleaning access from Staff Access.
              </div>
            ) : (
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {adminMonitorScreens.map((screen) => (
                  <Link
                    key={screen.href}
                    to={screen.href}
                    className="flex gap-3 rounded-lg border border-slate-200 p-3 transition hover:border-slate-300 hover:bg-slate-50"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                      <screen.icon className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{screen.label}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{screen.detail}</p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="text-base font-semibold text-slate-950">Owner Reports</h2>
            <p className="mt-1 text-sm text-slate-500">{menuItems.length} menu items are available for AI analysis.</p>
            <div className="mt-4 grid gap-2">
              {ownerReports.map((report) => (
                <Link
                  key={report.href}
                  to={report.href}
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-3 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                >
                  <span className="inline-flex items-center gap-2">
                    <report.icon className="h-4 w-4 text-slate-400" />
                    {report.label}
                  </span>
                  <ArrowRight className="h-4 w-4 text-slate-400" />
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
