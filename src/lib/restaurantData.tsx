import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { MenuItem, Order, OrderItem, SalesChannel, ChannelCommission } from "./types";
import type { POSConfig } from "./posService";
import { defaultPOSConfig } from "./posService";
import { toast } from "sonner";
import { useAuth } from "@/components/AuthProvider";
import { playNotificationSound } from "./notifySound";

export interface RestaurantProfile {
    name: string;
    location: string;
    cuisine: string;
    city: string;
    area: string;
    totalOrders: number;
    usesPOS: boolean;
    setupComplete: boolean;
    tableCount: number;
    publicBaseUrl?: string;
    posConfig?: POSConfig;
}

export interface TableSummary {
    tableId: string;
    occupied: boolean;
    activeOrders: Order[];
    total: number;
    paymentStatus: "UNPAID" | "PAID";
    latestStatus: string;
}

const defaultProfile: RestaurantProfile = {
    name: "",
    location: "",
    cuisine: "",
    city: "",
    area: "",
    totalOrders: 0,
    usesPOS: false,
    setupComplete: false,
    tableCount: 10,
    publicBaseUrl: "",
    posConfig: defaultPOSConfig,
};

const defaultCommissions: ChannelCommission[] = [
    { channel: "OFFLINE", label: "Offline / Dine-in", commissionPct: 0, enabled: true },
    { channel: "QR", label: "Table QR Orders", commissionPct: 0, enabled: true },
    { channel: "ZOMATO", label: "Zomato", commissionPct: 25, enabled: true },
    { channel: "SWIGGY", label: "Swiggy", commissionPct: 25, enabled: true },
    { channel: "OTHER", label: "Other Online", commissionPct: 15, enabled: false },
];

const builtInLabelMap: Record<string, SalesChannel> = {
    "offline / dine-in": "OFFLINE",
    "table qr orders": "QR",
    zomato: "ZOMATO",
    swiggy: "SWIGGY",
    "other online": "OTHER",
};

interface RestaurantDataContextType {
    menuItems: MenuItem[];
    orders: Order[];
    tableSummary: TableSummary[];
    profile: RestaurantProfile;
    commissions: ChannelCommission[];
    isLoading: boolean;
    addMenuItem: (item: Omit<MenuItem, "id">) => Promise<void>;
    removeMenuItem: (id: number) => Promise<void>;
    updateMenuItem: (id: number, updates: Partial<Omit<MenuItem, "id">>) => Promise<void>;
    addOrder: (
        items: OrderItem[],
        channel?: SalesChannel,
        meta?: {
            tableId?: string;
            customerName?: string;
            notes?: string;
            paymentMethod?: "CASH" | "ONLINE";
            paymentStatus?: "UNPAID" | "PENDING" | "PAID";
            appendToTable?: boolean;
        },
    ) => Promise<Order | null>;
    updateOrder: (id: string, updates: Partial<Order> & { items?: OrderItem[]; markPaid?: boolean; markUnpaid?: boolean }) => Promise<Order>;
    clearTable: (tableId: string, options?: { markPaid?: boolean; force?: boolean }) => Promise<{ success: boolean; cleared: number }>;
    importMenuItems: (items: Omit<MenuItem, "id">[], onProgress?: (percent: number) => void) => Promise<{ added: number; duplicates: number }>;
    importOrders: (newOrders: Order[], onProgress?: (percent: number) => void) => Promise<number>;
    updateProfile: (updates: Partial<RestaurantProfile>) => Promise<void>;
    updatePOSConfig: (config: POSConfig) => Promise<void>;
    updateCommission: (channel: SalesChannel, updates: Partial<ChannelCommission>) => Promise<void>;
    addCommission: (label: string, commissionPct: number) => Promise<void>;
    removeCommission: (label: string) => Promise<void>;
    refreshTables: () => Promise<void>;
    getCommission: (channel: SalesChannel) => number;
    reloadOrders: () => Promise<void>;
    totalRevenue: number;
    totalOrders: number;
    avgOrderValue: number;
}

const RestaurantDataContext = createContext<RestaurantDataContextType | null>(null);

function normalizeProfile(raw: Partial<RestaurantProfile> | null | undefined): RestaurantProfile {
    return {
        ...defaultProfile,
        ...raw,
        tableCount: Number(raw?.tableCount || 10),
        posConfig: {
            ...defaultPOSConfig,
            ...(raw?.posConfig || {}),
        },
    };
}

function normalizeOrder(order: any): Order {
    return {
        ...order,
        timestamp: new Date(order.timestamp),
        items: Array.isArray(order.items) ? order.items : [],
        paymentMethod: order.paymentMethod || "CASH",
        paymentStatus: order.paymentStatus || "UNPAID",
        status: order.status || "PLACED",
    };
}

function normalizeCommission(entry: any): ChannelCommission {
    const label = String(entry?.label || entry?.name || entry?.channel || "").trim();
    return {
        channel: (entry?.channel || builtInLabelMap[label.toLowerCase()] || "OTHER") as SalesChannel,
        label,
        commissionPct: Number(entry?.commissionPct ?? entry?.commission_percentage ?? 0),
        enabled: typeof entry?.enabled === "boolean" ? entry.enabled : true,
    };
}

function normalizeTableSummary(entry: any): TableSummary {
    return {
        tableId: String(entry.tableId || ""),
        occupied: Boolean(entry.occupied),
        activeOrders: Array.isArray(entry.activeOrders) ? entry.activeOrders.map(normalizeOrder) : [],
        total: Number(entry.total || 0),
        paymentStatus: entry.paymentStatus === "PAID" ? "PAID" : "UNPAID",
        latestStatus: String(entry.latestStatus || "AVAILABLE"),
    };
}

export function RestaurantDataProvider({ children }: { children: React.ReactNode }) {
    const { user } = useAuth();
    const [isLoading, setIsLoading] = useState(true);
    const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
    const [orders, setOrders] = useState<Order[]>([]);
    const [tableSummary, setTableSummary] = useState<TableSummary[]>([]);
    const [profile, setProfile] = useState<RestaurantProfile>(defaultProfile);
    const [commissions, setCommissions] = useState<ChannelCommission[]>(defaultCommissions);
    const orderSnapshotRef = useRef<Map<string, { status?: string; paymentStatus?: string }>>(new Map());
    const hasLoadedOrdersRef = useRef(false);
    const paidAtRef = useRef<Map<string, number>>(new Map());
    const tableReminderFiredRef = useRef<Set<string>>(new Set());

    const requestJson = useCallback(async <T,>(path: string, init: RequestInit = {}): Promise<T> => {
        if (!user?.token) {
            throw new Error("Authentication required");
        }

        const headers = new Headers(init.headers || {});
        headers.set("Authorization", `Basic ${user.token}`);

        if (init.body && !headers.has("Content-Type")) {
            headers.set("Content-Type", "application/json");
        }

        const response = await fetch(path, { ...init, headers });
        const payload = await response.json().catch(() => null);

        if (!response.ok) {
            throw new Error(payload?.error || `Request failed (${response.status})`);
        }

        return payload as T;
    }, [user?.token]);

    const refreshMenu = useCallback(async () => {
        if (!user || !["admin", "manager", "waiter", "kitchen", "cashier"].includes(user.role)) {
            setMenuItems([]);
            return;
        }
        const path = user?.role === "admin" ? "/local-api/admin/menu" : "/local-api/secure/menu";
        const data = await requestJson<MenuItem[]>(path);
        setMenuItems(Array.isArray(data) ? data : []);
    }, [requestJson, user?.role]);

    const refreshOrders = useCallback(async () => {
        if (!user || !["admin", "manager", "waiter", "kitchen", "cashier"].includes(user.role)) {
            setOrders([]);
            return;
        }
        const data = await requestJson<Order[]>("/local-api/secure/orders");
        const mapped = (Array.isArray(data) ? data : []).map(normalizeOrder);
        const nextSnapshot = new Map<string, { status?: string; paymentStatus?: string }>();

        for (const order of mapped) {
            const previous = orderSnapshotRef.current.get(order.id);
            const label = `Order #${order.orderNumber || order.id}`;

            if (hasLoadedOrdersRef.current && !previous && ["admin", "manager", "kitchen"].includes(user.role)) {
                playNotificationSound("info");
                toast.info("New order received", {
                    description: `${label}${order.tableId ? ` for Table ${order.tableId}` : ""}`,
                });
            }

            if (hasLoadedOrdersRef.current && previous && previous.status !== order.status && order.status === "READY" && ["admin", "manager", "waiter"].includes(user.role)) {
                playNotificationSound("success");
                toast.success("Kitchen marked order ready", {
                    description: `${label}${order.tableId ? ` for Table ${order.tableId}` : ""}`,
                });
            }

            if (hasLoadedOrdersRef.current && previous && previous.status !== order.status && order.status === "PREPARING" && ["admin", "manager", "waiter"].includes(user.role)) {
                playNotificationSound("info");
                toast.info("Kitchen started preparing", {
                    description: `${label}${order.tableId ? ` for Table ${order.tableId}` : ""}`,
                });
            }

            if (hasLoadedOrdersRef.current && previous && previous.paymentStatus !== order.paymentStatus && ["admin", "manager", "cashier"].includes(user.role)) {
                playNotificationSound(order.paymentStatus === "PAID" ? "success" : "info");
                toast.info("Payment status updated", {
                    description: `${label}: ${order.paymentStatus || "UNPAID"}`,
                });
            }

            nextSnapshot.set(order.id, {
                status: order.status,
                paymentStatus: order.paymentStatus,
            });
        }

        orderSnapshotRef.current = nextSnapshot;
        hasLoadedOrdersRef.current = true;

        // ── Table Empty Reminder (5-min paid-but-not-cleared) ──
        if (["admin", "manager", "waiter"].includes(user.role)) {
            const TABLE_EMPTY_DELAY_MS = 5 * 60 * 1000; // 5 minutes
            const now = Date.now();

            for (const order of mapped) {
                // Track when an order transitions to PAID
                if (order.paymentStatus === "PAID" && order.status !== "COMPLETED" && order.tableId) {
                    if (!paidAtRef.current.has(order.id)) {
                        paidAtRef.current.set(order.id, now);
                    }
                } else {
                    // Order completed or no longer PAID — clean up
                    paidAtRef.current.delete(order.id);
                    tableReminderFiredRef.current.delete(order.id);
                }

                // Fire reminder if PAID for 5+ min and not yet reminded
                const paidAt = paidAtRef.current.get(order.id);
                if (paidAt && (now - paidAt) >= TABLE_EMPTY_DELAY_MS && !tableReminderFiredRef.current.has(order.id)) {
                    tableReminderFiredRef.current.add(order.id);
                    playNotificationSound("warning");
                    toast.warning(`Table ${order.tableId} paid 5+ min ago`, {
                        description: `Order #${order.orderNumber || order.id} — please mark table empty.`,
                        duration: 10000,
                    });
                }
            }
        }

        setOrders(mapped);
    }, [requestJson, user]);

    const refreshProfile = useCallback(async () => {
        const path = user?.role === "admin" ? "/local-api/admin/profile" : "/local-api/secure/profile";
        const data = await requestJson<RestaurantProfile>(path);
        setProfile(normalizeProfile(data));
    }, [requestJson, user?.role]);

    const refreshChannels = useCallback(async () => {
        if (user?.role !== "admin") {
            setCommissions(defaultCommissions);
            return;
        }

        const data = await requestJson<ChannelCommission[]>("/local-api/admin/channels");
        setCommissions((Array.isArray(data) ? data : defaultCommissions).map(normalizeCommission));
    }, [requestJson, user?.role]);

    const refreshTables = useCallback(async () => {
        if (!user || !["admin", "manager", "waiter", "kitchen", "cashier"].includes(user.role)) {
            setTableSummary([]);
            return;
        }

        const data = await requestJson<TableSummary[]>("/local-api/secure/tables");
        setTableSummary((Array.isArray(data) ? data : []).map(normalizeTableSummary));
    }, [requestJson, user]);

    const loadAll = useCallback(async () => {
        if (!user?.token) {
            setMenuItems([]);
            setOrders([]);
            setTableSummary([]);
            setProfile(defaultProfile);
            setCommissions(defaultCommissions);
            setIsLoading(false);
            return;
        }

        setIsLoading(true);
        try {
            await Promise.all([
                refreshProfile(),
                refreshMenu(),
                refreshOrders(),
                refreshChannels(),
                refreshTables(),
            ]);
        } catch (error) {
            toast.error("Failed to load local restaurant data", {
                description: error instanceof Error ? error.message : "Unexpected error",
            });
        } finally {
            setIsLoading(false);
        }
    }, [refreshChannels, refreshMenu, refreshOrders, refreshProfile, refreshTables, user?.token]);

    useEffect(() => {
        loadAll();
    }, [loadAll]);

    useEffect(() => {
        if (!user?.token) return;

        const intervalId = window.setInterval(() => {
            refreshOrders().catch(() => { });
            refreshTables().catch(() => { });
        }, 4000);

        return () => window.clearInterval(intervalId);
    }, [refreshOrders, refreshTables, user?.token]);

    const addMenuItem = async (item: Omit<MenuItem, "id">) => {
        await requestJson<MenuItem[]>("/local-api/admin/menu", {
            method: "POST",
            body: JSON.stringify([item]),
        });
        await refreshMenu();
    };

    const removeMenuItem = async (id: number) => {
        await requestJson<{ success: boolean }>(`/local-api/admin/menu?id=${id}`, {
            method: "DELETE",
        });
        setMenuItems((prev) => prev.filter((item) => item.id !== id));
    };

    const updateMenuItem = async (id: number, updates: Partial<Omit<MenuItem, "id">>) => {
        const updated = await requestJson<MenuItem>("/local-api/admin/menu", {
            method: "PUT",
            body: JSON.stringify({ id, ...updates }),
        });

        setMenuItems((prev) => prev.map((item) => (item.id === id ? updated : item)));
    };

    const addOrder = async (
        items: OrderItem[],
        channel: SalesChannel = "OFFLINE",
        meta?: {
            tableId?: string;
            customerName?: string;
            notes?: string;
            paymentMethod?: "CASH" | "ONLINE";
            paymentStatus?: "UNPAID" | "PENDING" | "PAID";
            appendToTable?: boolean;
        },
    ) => {
        if (!Array.isArray(items) || items.length === 0) return null;

        const created = await requestJson<Order>("/local-api/secure/orders", {
            method: "POST",
            body: JSON.stringify({
                items,
                channel,
                tableId: meta?.tableId || "",
                customerName: meta?.customerName || "",
                notes: meta?.notes || "",
                paymentMethod: meta?.paymentMethod || "CASH",
                paymentStatus: meta?.paymentStatus || "UNPAID",
                appendToTable: Boolean(meta?.appendToTable),
            }),
        });

        const mapped = normalizeOrder(created);
        await refreshOrders();
        await refreshTables();
        setProfile((prev) => ({ ...prev, totalOrders: Math.max(prev.totalOrders, orders.length + 1) }));
        return mapped;
    };

    const updateOrder = async (id: string, updates: Partial<Order> & { items?: OrderItem[]; markPaid?: boolean; markUnpaid?: boolean }) => {
        const updated = await requestJson<Order>(`/local-api/secure/orders/${id}`, {
            method: "PATCH",
            body: JSON.stringify(updates),
        });

        const mapped = normalizeOrder(updated);
        setOrders((prev) => prev.map((order) => (order.id === id ? mapped : order)));
        await refreshTables();
        return mapped;
    };

    const clearTable = async (tableId: string, options: { markPaid?: boolean; force?: boolean } = {}) => {
        const result = await requestJson<{ success: boolean; cleared: number }>(`/local-api/secure/tables/${tableId}/clear`, {
            method: "POST",
            body: JSON.stringify(options),
        });

        await refreshOrders();
        await refreshTables();
        return result;
    };

    const importMenuItems = async (
        items: Omit<MenuItem, "id">[],
        onProgress?: (percent: number) => void,
    ) => {
        if (!Array.isArray(items) || items.length === 0) {
            onProgress?.(100);
            return { added: 0, duplicates: 0 };
        }

        const existingNames = new Set(menuItems.map((item) => `${item.name.toLowerCase()}::${item.category.toLowerCase()}`));
        const uniqueItems = items.filter((item) => {
            const key = `${item.name.toLowerCase()}::${item.category.toLowerCase()}`;
            if (existingNames.has(key)) return false;
            existingNames.add(key);
            return true;
        });

        if (uniqueItems.length > 0) {
            await requestJson<MenuItem[]>("/local-api/admin/menu", {
                method: "POST",
                body: JSON.stringify(uniqueItems),
            });
            await refreshMenu();
        }

        onProgress?.(100);
        return { added: uniqueItems.length, duplicates: items.length - uniqueItems.length };
    };

    const importOrders = async (
        newOrders: Order[],
        onProgress?: (percent: number) => void,
    ) => {
        let inserted = 0;

        for (let index = 0; index < newOrders.length; index += 1) {
            const order = newOrders[index];
            await requestJson<Order>("/local-api/secure/orders", {
                method: "POST",
                body: JSON.stringify({
                    items: order.items,
                    channel: order.channel,
                    tableId: order.tableId || "",
                    customerName: order.customerName || "",
                    notes: order.notes || "",
                    paymentMethod: order.paymentMethod || "CASH",
                    paymentStatus: order.paymentStatus || "UNPAID",
                }),
            });
            inserted += 1;
            onProgress?.(Math.round(((index + 1) / newOrders.length) * 100));
        }

        await refreshOrders();
        await refreshTables();
        return inserted;
    };

    const updateProfile = async (updates: Partial<RestaurantProfile>) => {
        const updated = await requestJson<RestaurantProfile>("/local-api/admin/profile", {
            method: "PUT",
            body: JSON.stringify({
                ...profile,
                ...updates,
                totalOrders: orders.length,
            }),
        });

        setProfile(normalizeProfile(updated));
    };

    const updatePOSConfig = async (config: POSConfig) => {
        await updateProfile({ posConfig: config, usesPOS: config.posType !== "none" });
    };

    const updateCommission = async (channel: SalesChannel, updates: Partial<ChannelCommission>) => {
        const existing = commissions.find((entry) => entry.channel === channel || entry.label === updates.label);
        const label = updates.label || existing?.label || channel;
        const nextChannel = channel === "OTHER"
            ? builtInLabelMap[label.toLowerCase()] || "OTHER"
            : channel;

        await requestJson<ChannelCommission>("/local-api/admin/channels", {
            method: "POST",
            body: JSON.stringify({
                name: nextChannel,
                channel: nextChannel,
                label,
                commission_percentage: updates.commissionPct ?? existing?.commissionPct ?? 0,
                enabled: updates.enabled ?? existing?.enabled ?? true,
            }),
        });

        await refreshChannels();
    };

    const addCommission = async (label: string, commissionPct: number) => {
        await requestJson<ChannelCommission>("/local-api/admin/channels", {
            method: "POST",
            body: JSON.stringify({
                name: label,
                channel: "OTHER",
                label,
                commission_percentage: commissionPct,
                enabled: true,
            }),
        });

        await refreshChannels();
    };

    const removeCommission = async (label: string) => {
        await requestJson<{ success: boolean }>("/local-api/admin/channels", {
            method: "DELETE",
            body: JSON.stringify({ name: label }),
        });

        await refreshChannels();
    };

    const getCommission = useCallback((channel: SalesChannel) => {
        const commission = commissions.find((entry) => entry.channel === channel);
        return commission?.enabled ? commission.commissionPct : 0;
    }, [commissions]);

    const totals = useMemo(() => {
        const totalRevenue = orders.reduce((sum, order) => sum + Number(order.total || 0), 0);
        const totalOrders = orders.length;
        const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;
        return { totalRevenue, totalOrders, avgOrderValue };
    }, [orders]);

    return (
        <RestaurantDataContext.Provider
            value={{
                menuItems,
                orders,
                tableSummary,
                profile,
                commissions,
                isLoading,
                addMenuItem,
                removeMenuItem,
                updateMenuItem,
                addOrder,
                updateOrder,
                clearTable,
                importMenuItems,
                importOrders,
                updateProfile,
                updatePOSConfig,
                updateCommission,
                addCommission,
                removeCommission,
                refreshTables,
                getCommission,
                reloadOrders: refreshOrders,
                totalRevenue: totals.totalRevenue,
                totalOrders: totals.totalOrders,
                avgOrderValue: totals.avgOrderValue,
            }}
        >
            {children}
        </RestaurantDataContext.Provider>
    );
}

export function useRestaurantData() {
    const ctx = useContext(RestaurantDataContext);
    if (!ctx) throw new Error("useRestaurantData must be used inside RestaurantDataProvider");
    return ctx;
}
