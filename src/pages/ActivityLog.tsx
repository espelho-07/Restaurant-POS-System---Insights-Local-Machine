import { DashboardNav } from "@/components/DashboardNav";
import { useAuth } from "@/components/AuthProvider";
import { useRestaurantData } from "@/lib/restaurantData";
import type { Order } from "@/lib/types";
import { format } from "date-fns";
import { CalendarDays, Filter, Search, TimerReset } from "lucide-react";
import { useMemo, useState } from "react";

type ActivityRow = NonNullable<Order["events"]>[number] & { order: Order };

function toMonthKey(date: Date) {
    return format(date, "yyyy-MM");
}

function toDayKey(date: Date) {
    return format(date, "yyyy-MM-dd");
}

export default function ActivityLog() {
    const { orders } = useRestaurantData();
    const [rangeMode, setRangeMode] = useState<"all" | "day" | "month" | "year">("all");
    const [dateValue, setDateValue] = useState(() => toDayKey(new Date()));
    const [tableFilter, setTableFilter] = useState("all");
    const [roleFilter, setRoleFilter] = useState("all");
    const [actionFilter, setActionFilter] = useState("all");
    const [search, setSearch] = useState("");

    const { user } = useAuth();

    const activities = useMemo<ActivityRow[]>(
        () =>
            orders
                .flatMap((order) =>
                    (order.events || []).map((event) => ({
                        ...event,
                        order,
                    })),
                )
                .filter((activity) => {
                    if (!user) return false;
                    if (user.role === "cashier") {
                        return activity.byRole === "cashier" || activity.order.createdByRole === "cashier";
                    }
                    if (user.role === "waiter") {
                        return activity.byRole === "waiter" || activity.order.createdByRole === "waiter";
                    }
                    // Admin, manager, kitchen, etc. see all
                    return true;
                })
                .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()),
        [orders, user],
    );

    const tables = useMemo(
        () => Array.from(new Set(orders.map((order) => order.tableId).filter(Boolean))).sort((a, b) => Number(a) - Number(b)),
        [orders],
    );

    const roles = useMemo(
        () => Array.from(new Set(activities.map((activity) => activity.byRole).filter(Boolean))).sort(),
        [activities],
    );

    const actions = useMemo(
        () => Array.from(new Set(activities.map((activity) => activity.action).filter(Boolean))).sort(),
        [activities],
    );

    const filtered = useMemo(() => {
        const query = search.trim().toLowerCase();
        return activities.filter((activity) => {
            const eventDate = new Date(activity.at);
            const matchesRange =
                rangeMode === "all" ||
                (rangeMode === "day" && toDayKey(eventDate) === dateValue) ||
                (rangeMode === "month" && toMonthKey(eventDate) === dateValue.slice(0, 7)) ||
                (rangeMode === "year" && String(eventDate.getFullYear()) === dateValue.slice(0, 4));
            const matchesTable = tableFilter === "all" || String(activity.order.tableId || "") === tableFilter;
            const matchesRole = roleFilter === "all" || activity.byRole === roleFilter;
            const matchesAction = actionFilter === "all" || activity.action === actionFilter;
            const haystack = [
                activity.action,
                activity.byLabel,
                activity.byRole,
                activity.order.id,
                activity.order.orderNumber,
                activity.order.tableId,
                activity.order.customerName,
                activity.order.items.map((item) => item.name).join(" "),
            ].join(" ").toLowerCase();
            return matchesRange && matchesTable && matchesRole && matchesAction && (!query || haystack.includes(query));
        });
    }, [actionFilter, activities, dateValue, rangeMode, roleFilter, search, tableFilter]);

    const grouped = useMemo(() => {
        const groups = new Map<string, ActivityRow[]>();
        for (const row of filtered) {
            const key = format(new Date(row.at), "EEEE, dd MMM yyyy");
            groups.set(key, [...(groups.get(key) || []), row]);
        }
        return Array.from(groups.entries());
    }, [filtered]);

    const resetFilters = () => {
        setRangeMode("all");
        setDateValue(toDayKey(new Date()));
        setTableFilter("all");
        setRoleFilter("all");
        setActionFilter("all");
        setSearch("");
    };

    return (
        <div className="min-h-screen bg-slate-50">
            <DashboardNav />
            <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
                <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <p className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white">
                            <CalendarDays className="h-3.5 w-3.5" />
                            Detailed Activity
                        </p>
                        <h1 className="mt-3 text-3xl font-bold text-slate-950">Activity History</h1>
                        <p className="mt-1 text-sm text-slate-500">Filter every order, kitchen, payment, QR, and table-clear action.</p>
                    </div>
                    <button onClick={resetFilters} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100">
                        <TimerReset className="h-3.5 w-3.5" />
                        Reset
                    </button>
                </div>

                <section className="mb-5 grid gap-3 rounded-lg border border-slate-200 bg-white p-4 md:grid-cols-3 xl:grid-cols-6">
                    <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Range
                        <select value={rangeMode} onChange={(event) => setRangeMode(event.target.value as typeof rangeMode)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm normal-case tracking-normal text-slate-800">
                            <option value="all">All time</option>
                            <option value="day">Day wise</option>
                            <option value="month">Month wise</option>
                            <option value="year">Year wise</option>
                        </select>
                    </label>
                    <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Date
                        <input
                            type={rangeMode === "year" ? "number" : rangeMode === "month" ? "month" : "date"}
                            value={rangeMode === "year" ? dateValue.slice(0, 4) : rangeMode === "month" ? dateValue.slice(0, 7) : dateValue}
                            onChange={(event) => setDateValue(event.target.value)}
                            disabled={rangeMode === "all"}
                            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm normal-case tracking-normal text-slate-800 disabled:bg-slate-50 disabled:text-slate-400"
                        />
                    </label>
                    <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Table
                        <select value={tableFilter} onChange={(event) => setTableFilter(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm normal-case tracking-normal text-slate-800">
                            <option value="all">All tables</option>
                            {tables.map((table) => <option key={table} value={table}>Table {table}</option>)}
                        </select>
                    </label>
                    <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Role
                        <select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm normal-case tracking-normal text-slate-800">
                            <option value="all">All roles</option>
                            {roles.map((role) => <option key={role} value={role}>{role}</option>)}
                        </select>
                    </label>
                    <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Action
                        <select value={actionFilter} onChange={(event) => setActionFilter(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm normal-case tracking-normal text-slate-800">
                            <option value="all">All actions</option>
                            {actions.map((action) => <option key={action} value={action}>{action.replaceAll("_", " ")}</option>)}
                        </select>
                    </label>
                    <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Search
                        <div className="relative mt-1">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cook, order, item..." className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm normal-case tracking-normal text-slate-800" />
                        </div>
                    </label>
                </section>

                <div className="mb-4 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white">
                    <Filter className="h-4 w-4" />
                    {filtered.length} activities
                </div>

                <section className="space-y-5">
                    {grouped.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                            No activity found for these filters.
                        </div>
                    ) : grouped.map(([day, rows]) => (
                        <div key={day} className="rounded-lg border border-slate-200 bg-white">
                            <div className="border-b border-slate-200 px-4 py-3">
                                <h2 className="font-semibold text-slate-950">{day}</h2>
                                <p className="text-xs text-slate-500">{rows.length} updates</p>
                            </div>
                            <div className="divide-y divide-slate-100">
                                {rows.map((activity) => (
                                    <div key={activity.id} className="grid gap-3 px-4 py-4 md:grid-cols-[150px_1fr_180px]">
                                        <div className="text-xs text-slate-500">{format(new Date(activity.at), "hh:mm:ss a")}</div>
                                        <div>
                                            <p className="font-semibold text-slate-950">{activity.action.replaceAll("_", " ")}</p>
                                            <p className="mt-1 text-sm text-slate-500">
                                                Order #{activity.order.orderNumber || activity.order.id} - Table {activity.order.tableId || "-"} - {activity.byLabel}
                                            </p>
                                            <p className="mt-1 text-xs text-slate-400">
                                                {activity.order.items.map((item) => `${item.qty}x ${item.name}`).join(", ") || "No items"}
                                            </p>
                                        </div>
                                        <div className="text-sm font-semibold text-slate-900">Rs.{Number(activity.order.total || 0).toFixed(0)}</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}
                </section>
            </main>
        </div>
    );
}

