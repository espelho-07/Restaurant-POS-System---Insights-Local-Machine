import express from "express";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { suggestCombos, generateInsights, isGeminiConfigured } from "./geminiService.mjs";

// Load .env file for GEMINI_API_KEY
try {
  const envPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", ".env");
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, "utf-8");
    for (const line of envContent.split("\n")) {
      const match = line.match(/^([^#=]+)=(.*)$/);
      if (match) process.env[match[1].trim()] = match[2].trim();
    }
  }
} catch { /* .env load is optional */ }

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");
const dataDir = path.join(projectRoot, "local-data");
const dataFile = path.join(dataDir, "restaurant-data.json");
const distDir = path.join(projectRoot, "dist");

const app = express();
const port = Number(process.env.PORT || 7070);

const staffRoles = ["admin", "manager", "waiter", "kitchen", "inventory", "cleaning", "cashier"];
const roleLabels = {
  admin: "Owner / Admin",
  manager: "Manager",
  waiter: "Waiter",
  kitchen: "Kitchen Staff",
  inventory: "Inventory Staff",
  cleaning: "Cleaning Staff",
  cashier: "Cashier",
};
const roleAccountRoles = staffRoles.filter((role) => role !== "admin");

const defaultUsers = [
  { role: "admin", username: "admin", password: "admin@123", fullName: "Owner Admin", enabled: true, needsPasswordReset: true },
];

const defaultData = {
  auth: {
    users: defaultUsers,
  },
  profile: {
    name: "My Restaurant",
    location: "",
    cuisine: "",
    city: "",
    area: "",
    totalOrders: 0,
    usesPOS: false,
    setupComplete: false,
    tableCount: 10,
    publicBaseUrl: "",
    posConfig: {
      posType: "none",
      apiBaseUrl: "",
      apiKey: "",
      restaurantId: "",
      secretKey: "",
      autoSync: false,
      syncIntervalMinutes: 5,
      connected: false,
    },
  },
  menuItems: [],
  commissions: [
    { channel: "OFFLINE", label: "Offline / Dine-in", commissionPct: 0, enabled: true },
    { channel: "QR", label: "Table QR Orders", commissionPct: 0, enabled: true },
    { channel: "ZOMATO", label: "Zomato", commissionPct: 25, enabled: true },
    { channel: "SWIGGY", label: "Swiggy", commissionPct: 25, enabled: true },
    { channel: "OTHER", label: "Other Online", commissionPct: 15, enabled: false },
  ],
  orders: [],
  inventory: [],
  cleaningTasks: [],
  notifications: [],
};

function sha256(input) {
  return crypto.createHash("sha256").update(input).digest("hex");
}

function hashPassword(password, salt) {
  return sha256(`${salt}:${password}`);
}

function deterministicSecret(...parts) {
  return sha256(["restaurant-local-auth", ...parts].join(":"));
}

function randomId(prefix) {
  return `${prefix}-${crypto.randomBytes(6).toString("hex")}`;
}

function randomPassword() {
  return crypto.randomBytes(5).toString("base64url");
}

function makeRoleUsername(restaurantName, role, users) {
  const baseName = String(restaurantName || "restaurant")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 18) || "restaurant";
  const base = `${baseName}.${role}`;
  const existing = new Set(users.map((user) => String(user.username || "").toLowerCase()));
  let candidate = base;
  let suffix = 1;
  while (existing.has(candidate.toLowerCase())) {
    suffix += 1;
    candidate = `${base}${suffix}`;
  }
  return candidate;
}

function publicUser(user) {
  return {
    id: user.id,
    role: user.role,
    roleLabel: user.roleLabel || roleLabels[user.role] || user.role,
    username: user.username,
    fullName: user.fullName,
    phone: user.phone,
    salary: user.salary,
    payCycle: user.payCycle,
    joinedAt: user.joinedAt,
    lastLoginAt: user.lastLoginAt,
    enabled: user.enabled,
  };
}

function actorLabel(user) {
  return `${user.roleLabel || roleLabels[user.role] || user.role} (${user.username})`;
}

function appendOrderEvent(order, user, action, details = {}) {
  const event = {
    id: randomId("EVT"),
    at: new Date().toISOString(),
    action,
    by: user.username,
    byRole: user.role,
    byLabel: actorLabel(user),
    details,
  };
  order.events = Array.isArray(order.events) ? [...order.events, event] : [event];
  order.lastUpdatedBy = event.byLabel;
  order.lastUpdatedAt = event.at;
  return event;
}

function ensureStore() {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  if (!fs.existsSync(dataFile)) {
    fs.writeFileSync(dataFile, JSON.stringify(defaultData, null, 2), "utf8");
  }
}

function normalizeUsers(rawAuth) {
  const sourceUsers = Array.isArray(rawAuth?.users) && rawAuth.users.length > 0
    ? rawAuth.users
    : rawAuth?.username && rawAuth?.password
      ? [{ role: "admin", username: rawAuth.username, password: rawAuth.password, fullName: "Owner Admin", enabled: true }]
      : defaultUsers;

  const byUsername = new Map();

  for (const entry of sourceUsers) {
    const role = staffRoles.includes(String(entry?.role)) ? String(entry.role) : "waiter";
    const username = String(entry?.username || "").trim();
    if (!username) continue;

    const id = String(entry.id || deterministicSecret(role, username)).slice(0, 18);
    const salt = String(entry.salt || deterministicSecret("salt", id, username)).slice(0, 24);
    const passwordHash = String(entry.passwordHash || hashPassword(String(entry.password || ""), salt));
    const sessionSecret = String(entry.sessionSecret || deterministicSecret("session", id, username)).slice(0, 32);

    byUsername.set(username.toLowerCase(), {
      id,
      role,
      roleLabel: roleLabels[role] || role,
      username,
      passwordHash,
      salt,
      sessionSecret,
      needsPasswordReset: entry.needsPasswordReset === true,
      enabled: typeof entry.enabled === "boolean" ? entry.enabled : true,
      fullName: String(entry.fullName || entry.name || username),
      phone: String(entry.phone || ""),
      salary: Number(entry.salary || 0),
      payCycle: String(entry.payCycle || "monthly"),
      joinedAt: entry.joinedAt || entry.createdAt || new Date().toISOString(),
      permissions: Array.isArray(entry.permissions) ? entry.permissions : [],
      lastLoginAt: entry.lastLoginAt || "",
    });
  }

  const admins = [...byUsername.values()].filter((user) => user.role === "admin");
  if (admins.length > 1 && byUsername.has("admin")) {
    byUsername.delete("admin");
  }

  if (![...byUsername.values()].some((user) => user.role === "admin")) {
    const fallback = defaultUsers[0];
    const salt = deterministicSecret("salt", fallback.role, fallback.username).slice(0, 24);
    byUsername.set(fallback.username, {
      id: deterministicSecret(fallback.role, fallback.username).slice(0, 18),
      role: fallback.role,
      roleLabel: roleLabels[fallback.role],
      username: fallback.username,
      passwordHash: hashPassword(fallback.password, salt),
      salt,
      sessionSecret: deterministicSecret("session", fallback.role, fallback.username).slice(0, 32),
      needsPasswordReset: true,
      enabled: true,
      fullName: fallback.fullName,
      phone: "",
      salary: 0,
      payCycle: "monthly",
      joinedAt: new Date().toISOString(),
      permissions: [],
      lastLoginAt: "",
    });
  }

  return Array.from(byUsername.values());
}

function readStore() {
  ensureStore();
  try {
    const raw = fs.readFileSync(dataFile, "utf8");
    const parsed = JSON.parse(raw);
    return {
      ...defaultData,
      ...parsed,
      auth: {
        users: normalizeUsers(parsed.auth),
      },
      profile: { ...defaultData.profile, ...(parsed.profile || {}) },
      commissions: Array.isArray(parsed.commissions) ? parsed.commissions : defaultData.commissions,
      menuItems: Array.isArray(parsed.menuItems) ? parsed.menuItems : [],
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      inventory: Array.isArray(parsed.inventory) ? parsed.inventory : defaultData.inventory,
      cleaningTasks: Array.isArray(parsed.cleaningTasks) ? parsed.cleaningTasks : defaultData.cleaningTasks,
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : defaultData.notifications,
    };
  } catch {
    return structuredClone(defaultData);
  }
}

function writeStore(next) {
  ensureStore();
  fs.writeFileSync(dataFile, JSON.stringify(next, null, 2), "utf8");
}

function getLanUrls() {
  const network = os.networkInterfaces();
  const urls = [];

  for (const entries of Object.values(network)) {
    for (const entry of entries || []) {
      if (entry.family === "IPv4" && !entry.internal) {
        urls.push(`http://${entry.address}:${port}`);
      }
    }
  }

  return Array.from(new Set(urls));
}

function encodeSession(user) {
  return Buffer.from(`${user.id}:${user.sessionSecret}`).toString("base64");
}

function getAuthUser(req, store) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Basic ")) return null;

  return store.auth.users.find((user) => {
    const expected = `Basic ${encodeSession(user)}`;
    return user.enabled && header === expected;
  }) || null;
}

function requireRoles(allowedRoles) {
  return (req, res, next) => {
    const store = readStore();
    const user = getAuthUser(req, store);

    if (!user) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    if (!allowedRoles.includes(user.role)) {
      return res.status(403).json({ error: "Access denied" });
    }

    req.store = store;
    req.authUser = user;
    next();
  };
}

function createOrderNumber(orders) {
  return orders.reduce((max, order) => Math.max(max, Number(order.orderNumber || 0)), 0) + 1;
}

function normalizeOrder(order) {
  return {
    paymentMethod: "CASH",
    paymentStatus: "UNPAID",
    status: "PLACED",
    ...order,
    timestamp: order.timestamp || new Date().toISOString(),
  };
}

function createOrderPayload(store, input) {
  const cleanItems = (input.items || []).map((item) => ({
    menuItemId: Number(item.menuItemId),
    name: String(item.name || "").trim(),
    qty: Math.max(1, Number(item.qty || 1)),
    price: Number(item.price || 0),
    cost: Number(item.cost || 0),
  }));

  const total = cleanItems.reduce((sum, item) => sum + item.price * item.qty, 0);
  const totalCost = cleanItems.reduce((sum, item) => sum + item.cost * item.qty, 0);
  const margin = total > 0 ? ((total - totalCost) / total) * 100 : 0;

  return normalizeOrder({
    id: input.id || `ORD-${Date.now()}`,
    orderNumber: input.orderNumber || createOrderNumber(store.orders),
    items: cleanItems,
    total,
    totalCost,
    margin,
    timestamp: input.timestamp || new Date().toISOString(),
    channel: input.channel || "OFFLINE",
    tableId: String(input.tableId || ""),
    customerName: String(input.customerName || "").trim(),
    notes: String(input.notes || "").trim(),
    status: input.status || "PLACED",
    createdBy: String(input.createdBy || ""),
    createdByRole: String(input.createdByRole || ""),
    createdByLabel: String(input.createdByLabel || ""),
    events: Array.isArray(input.events) ? input.events : [],
    paymentMethod: input.paymentMethod || "CASH",
    paymentStatus: input.paymentStatus || "UNPAID",
    deliveryAddress: "",
    city: store.profile.city || "",
    pincode: "",
    foodTotal: total,
    deliveryCharge: 0,
    posOrderRef: "",
  });
}

function getActiveOrderForTable(store, tableId) {
  return store.orders.find((order) =>
    String(order.tableId || "") === String(tableId) &&
    order.status !== "COMPLETED",
  );
}

function patchOrderWithItems(order, incomingItems = [], append = false) {
  const existingMap = new Map();

  if (append) {
    for (const item of order.items || []) {
      existingMap.set(item.menuItemId, { ...item });
    }
  }

  for (const item of incomingItems) {
    const normalized = {
      menuItemId: Number(item.menuItemId),
      name: String(item.name || "").trim(),
      qty: Math.max(1, Number(item.qty || 1)),
      price: Number(item.price || 0),
      cost: Number(item.cost || 0),
    };

    if (existingMap.has(normalized.menuItemId)) {
      const current = existingMap.get(normalized.menuItemId);
      existingMap.set(normalized.menuItemId, {
        ...current,
        qty: current.qty + normalized.qty,
      });
    } else {
      existingMap.set(normalized.menuItemId, normalized);
    }
  }

  return Array.from(existingMap.values());
}

function recalcOrder(order) {
  const total = order.items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.qty || 0), 0);
  const totalCost = order.items.reduce((sum, item) => sum + Number(item.cost || 0) * Number(item.qty || 0), 0);
  return {
    ...order,
    total,
    totalCost,
    margin: total > 0 ? ((total - totalCost) / total) * 100 : 0,
    foodTotal: total,
  };
}

app.disable("x-powered-by");
app.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "same-origin");
  res.setHeader("X-Frame-Options", "DENY");
  next();
});
app.use(express.json({ limit: "2mb" }));

app.get("/local-api/admin/ai/status", requireRoles(["admin", "manager"]), (_req, res) => {
  res.json({ configured: isGeminiConfigured() });
});

app.post("/local-api/admin/ai/key", requireRoles(["admin", "manager"]), async (req, res) => {
  try {
    const { key } = req.body;
    if (typeof key !== 'string') return res.status(400).json({ error: "Invalid key format" });
    
    process.env.GEMINI_API_KEY = key;
    
    // Attempt to write to .env
    const envPath = path.resolve(__dirname, "..", ".env");
    let envContent = "";
    if (fs.existsSync(envPath)) {
      envContent = fs.readFileSync(envPath, "utf-8");
    }
    
    // Replace or add GEMINI_API_KEY
    if (envContent.includes("GEMINI_API_KEY=")) {
      envContent = envContent.replace(/GEMINI_API_KEY=.*/g, `GEMINI_API_KEY="${key}"`);
    } else {
      envContent += `\nGEMINI_API_KEY="${key}"\n`;
    }
    
    fs.writeFileSync(envPath, envContent.trim() + "\n");
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/local-api/admin/ai/suggest-combos", requireRoles(["admin", "manager"]), async (req, res) => {
  try {
    const store = readStore();
    const result = await suggestCombos(store.menuItems);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message, combos: [], source: "error" });
  }
});

app.post("/local-api/admin/ai/insights", requireRoles(["admin", "manager"]), async (req, res) => {
  try {
    const store = readStore();
    const result = await generateInsights(store.menuItems, store.orders, store.profile);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message, insights: [], source: "error" });
  }
});

app.get("/local-api/public/system-info", (_req, res) => {
  const store = readStore();
  res.json({
    lanUrls: getLanUrls(),
    currentPort: port,
    publicBaseUrl: store.profile.publicBaseUrl || "",
    tableCount: Number(store.profile.tableCount || 10),
  });
});

app.get("/local-api/public/menu", (_req, res) => {
  const store = readStore();
  res.json({
    profile: store.profile,
    menuItems: store.menuItems,
  });
});

app.get("/local-api/public/table-status/:tableId", (req, res) => {
  const store = readStore();
  const tableId = String(req.params.tableId || "").trim();

  if (!tableId) {
    return res.status(400).json({ error: "Table ID is required" });
  }

  const activeOrders = store.orders
    .filter((order) =>
      String(order.tableId || "") === tableId &&
      order.status !== "COMPLETED"
    )
    .map((order) => ({
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status || "PLACED",
      paymentStatus: order.paymentStatus || "UNPAID",
      items: (order.items || []).map((item) => ({
        name: item.name,
        qty: item.qty,
        price: item.price,
      })),
      total: Number(order.total || 0),
      timestamp: order.timestamp,
      customerName: order.customerName || "",
      notes: order.notes || "",
    }));

  res.json({
    tableId,
    hasActiveOrder: activeOrders.length > 0,
    orders: activeOrders,
  });
});

app.post("/local-api/public/orders", (req, res) => {
  const store = readStore();
  const { tableId, customerName = "", notes = "", items = [] } = req.body || {};

  if (!tableId) {
    return res.status(400).json({ error: "Table ID is required" });
  }

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "At least one item is required" });
  }

  const order = createOrderPayload(store, {
    id: `QR-${Date.now()}`,
    channel: "QR",
    tableId,
    customerName,
    notes,
    items,
    paymentMethod: "ONLINE",
    paymentStatus: "PENDING",
    createdBy: "table-qr",
    createdByRole: "guest",
    createdByLabel: `Guest QR (Table ${tableId})`,
    events: [{
      id: randomId("EVT"),
      at: new Date().toISOString(),
      action: "QR_ORDER_CREATED",
      by: "table-qr",
      byRole: "guest",
      byLabel: `Guest QR (Table ${tableId})`,
      details: { tableId, itemCount: items.length },
    }],
  });

  store.orders.unshift(order);
  store.profile.totalOrders = store.orders.length;
  writeStore(store);
  res.json(order);
});

app.post("/local-api/auth/login", (req, res) => {
  const store = readStore();
  const username = String(req.body?.username || "").trim();
  const password = String(req.body?.password || "");
  const user = store.auth.users.find((entry) =>
    entry.enabled &&
    entry.username.toLowerCase() === username.toLowerCase() &&
    entry.passwordHash === hashPassword(password, entry.salt)
  );

  if (!user) {
    return res.status(401).json({ error: "Invalid username or password" });
  }

  user.lastLoginAt = new Date().toISOString();
  writeStore(store);

  res.json({
    username: user.username,
    fullName: user.fullName,
    role: user.role,
    roleLabel: user.roleLabel || roleLabels[user.role] || user.role,
    token: encodeSession(user),
    restaurantName: store.profile.name || "Restaurant",
    needsPasswordReset: user.needsPasswordReset === true,
  });
});

app.post("/local-api/auth/update-credentials", (req, res) => {
  const store = readStore();
  const { oldUsername, oldPassword, newUsername, newPassword } = req.body || {};
  
  const user = store.auth.users.find((entry) =>
    entry.enabled &&
    entry.username.toLowerCase() === (oldUsername || "").trim().toLowerCase() &&
    entry.passwordHash === hashPassword(oldPassword || "", entry.salt)
  );

  if (!user) {
    return res.status(401).json({ error: "Invalid old credentials" });
  }

  if ((newUsername || "").trim().toLowerCase() !== user.username.toLowerCase()) {
    const existing = store.auth.users.find((entry) => entry.username.toLowerCase() === (newUsername || "").trim().toLowerCase());
    if (existing) {
      return res.status(400).json({ error: "Username already taken" });
    }
  }

  if ((newPassword || "").length < 4) {
    return res.status(400).json({ error: "Password must be at least 4 characters" });
  }

  user.username = (newUsername || "").trim();
  user.passwordHash = hashPassword(newPassword, user.salt);
  user.needsPasswordReset = false;
  user.lastLoginAt = new Date().toISOString();

  writeStore(store);

  res.json({
    username: user.username,
    fullName: user.fullName,
    role: user.role,
    roleLabel: user.roleLabel || roleLabels[user.role] || user.role,
    token: encodeSession(user),
    restaurantName: store.profile.name || "Restaurant",
  });
});

app.get("/local-api/auth/identify", (req, res) => {
  const store = readStore();
  const username = String(req.query?.username || "").trim();
  const user = store.auth.users.find((entry) =>
    entry.enabled &&
    entry.username.toLowerCase() === username.toLowerCase()
  );

  if (!user) {
    return res.status(404).json({ error: "No staff found for this username" });
  }

  res.json({
    username: user.username,
    fullName: user.fullName,
    role: user.role,
    roleLabel: user.roleLabel || roleLabels[user.role] || user.role,
    restaurantName: store.profile.name || "Restaurant",
  });
});

app.get("/local-api/secure/bootstrap", requireRoles(staffRoles), (req, res) => {
  res.json({
    username: req.authUser.username,
    fullName: req.authUser.fullName,
    role: req.authUser.role,
    roleLabel: req.authUser.roleLabel || roleLabels[req.authUser.role] || req.authUser.role,
    restaurantName: req.store.profile.name || "Restaurant",
    lanUrls: getLanUrls(),
    currentPort: port,
    publicBaseUrl: req.store.profile.publicBaseUrl || "",
  });
});

app.get("/local-api/secure/profile", requireRoles(staffRoles), (req, res) => {
  res.json(req.store.profile);
});

app.get("/local-api/secure/menu", requireRoles(["admin", "manager", "waiter", "kitchen", "cashier"]), (req, res) => {
  res.json(req.store.menuItems);
});

app.get("/local-api/secure/orders", requireRoles(["admin", "manager", "waiter", "kitchen", "cashier"]), (req, res) => {
  res.json(req.store.orders);
});

app.get("/local-api/secure/tables", requireRoles(["admin", "manager", "waiter", "kitchen", "cashier"]), (req, res) => {
  const tableCount = Math.max(1, Number(req.store.profile.tableCount || 10));
  const tables = Array.from({ length: tableCount }, (_, index) => {
    const tableId = String(index + 1);
    const orders = req.store.orders.filter((order) => String(order.tableId || "") === tableId && order.status !== "COMPLETED");
    const total = orders.reduce((sum, order) => sum + Number(order.total || 0), 0);
    const paymentStatus = orders.some((order) => order.paymentStatus !== "PAID") ? "UNPAID" : "PAID";

    return {
      tableId,
      occupied: orders.length > 0,
      activeOrders: orders,
      total,
      paymentStatus,
      latestStatus: orders[0]?.status || "AVAILABLE",
    };
  });

  res.json(tables);
});

app.post("/local-api/secure/tables/:tableId/clear", requireRoles(["admin", "manager", "cashier"]), (req, res) => {
  const store = req.store;
  const tableId = String(req.params.tableId || "").trim();
  const markPaid = Boolean(req.body?.markPaid);
  const force = Boolean(req.body?.force);
  const activeOrders = store.orders.filter((order) =>
    String(order.tableId || "") === tableId &&
    order.status !== "COMPLETED"
  );

  if (!tableId) {
    return res.status(400).json({ error: "Table ID is required" });
  }

  if (activeOrders.length === 0) {
    return res.json({ success: true, cleared: 0 });
  }

  const hasUnpaid = activeOrders.some((order) => order.paymentStatus !== "PAID");
  const canForce = ["admin", "manager"].includes(req.authUser.role);

  if (hasUnpaid && !markPaid && !(force && canForce)) {
    return res.status(400).json({ error: "Mark bill paid before emptying this table" });
  }

  for (const order of activeOrders) {
    if (order.paymentStatus !== "PAID" && (markPaid || force)) {
      const previousPayment = order.paymentStatus;
      order.paymentStatus = "PAID";
      order.paymentUpdatedBy = actorLabel(req.authUser);
      order.paymentUpdatedAt = new Date().toISOString();
      appendOrderEvent(order, req.authUser, "PAYMENT_STATUS_UPDATED", { from: previousPayment, to: "PAID", tableClear: true });
    }

    const previousStatus = order.status;
    order.status = "COMPLETED";
    order.statusUpdatedBy = actorLabel(req.authUser);
    order.statusUpdatedAt = new Date().toISOString();
    appendOrderEvent(order, req.authUser, "TABLE_CLEARED", { tableId, from: previousStatus, to: "COMPLETED" });
  }

  // Create cleaning task
  const shift = new Date().getHours() < 16 ? "Morning" : "Evening";
  store.cleaningTasks.push({
    id: `CLN-${Date.now()}-${tableId}`,
    area: `Table ${tableId}`,
    task: "Clear and sanitize table",
    status: "PENDING",
    assignedTo: "",
    dueShift: shift,
    createdAt: new Date().toISOString()
  });

  writeStore(store);
  res.json({ success: true, cleared: activeOrders.length });
});

app.post("/local-api/secure/orders", requireRoles(["admin", "manager", "waiter"]), (req, res) => {
  const store = req.store;
  const {
    items = [],
    channel = "OFFLINE",
    tableId = "",
    customerName = "",
    notes = "",
    paymentMethod = "CASH",
    paymentStatus = "UNPAID",
    appendToTable = false,
  } = req.body || {};

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "At least one item is required" });
  }

  const activeOrder = appendToTable && tableId ? getActiveOrderForTable(store, tableId) : null;

  if (activeOrder) {
    activeOrder.items = patchOrderWithItems(activeOrder, items, true);
    activeOrder.notes = [activeOrder.notes, String(notes || "").trim()].filter(Boolean).join(" | ");
    activeOrder.customerName = String(customerName || activeOrder.customerName || "").trim();
    activeOrder.paymentMethod = paymentMethod || activeOrder.paymentMethod || "CASH";
    activeOrder.paymentStatus = paymentStatus || activeOrder.paymentStatus || "UNPAID";
    activeOrder.status = activeOrder.status === "READY" ? "PLACED" : activeOrder.status;
    appendOrderEvent(activeOrder, req.authUser, "ITEMS_ADDED", {
      tableId,
      itemCount: items.length,
      previousStatus: activeOrder.status,
    });
    const nextOrder = recalcOrder(activeOrder);
    Object.assign(activeOrder, nextOrder);
    writeStore(store);
    return res.json(activeOrder);
  }

  const order = createOrderPayload(store, {
    channel,
    tableId,
    customerName,
    notes,
    items,
    paymentMethod,
    paymentStatus,
    createdBy: req.authUser.username,
    createdByRole: req.authUser.role,
    createdByLabel: actorLabel(req.authUser),
    events: [{
      id: randomId("EVT"),
      at: new Date().toISOString(),
      action: "ORDER_CREATED",
      by: req.authUser.username,
      byRole: req.authUser.role,
      byLabel: actorLabel(req.authUser),
      details: { tableId, itemCount: items.length },
    }],
  });

  store.orders.unshift(order);
  store.profile.totalOrders = store.orders.length;
  writeStore(store);
  res.json(order);
});

app.patch("/local-api/secure/orders/:id", requireRoles(["admin", "manager", "waiter", "kitchen", "cashier"]), (req, res) => {
  const store = req.store;
  const order = store.orders.find((entry) => entry.id === req.params.id);

  if (!order) {
    return res.status(404).json({ error: "Order not found" });
  }

  const role = req.authUser.role;
  const updates = req.body || {};

  if (updates.items) {
    if (!["admin", "manager", "waiter"].includes(role)) {
      return res.status(403).json({ error: "Only admin or waiter can change items" });
    }
    order.items = patchOrderWithItems(order, updates.items, true);
    appendOrderEvent(order, req.authUser, "ITEMS_UPDATED", { itemCount: updates.items.length });
  }

  if (typeof updates.notes === "string" && ["admin", "manager", "waiter"].includes(role)) {
    const previous = order.notes || "";
    order.notes = updates.notes;
    appendOrderEvent(order, req.authUser, "NOTES_UPDATED", { from: previous, to: updates.notes });
  }

  if (typeof updates.customerName === "string" && ["admin", "manager", "waiter"].includes(role)) {
    order.customerName = updates.customerName;
  }

  if (updates.paymentMethod && ["admin", "manager", "cashier"].includes(role)) {
    const previous = order.paymentMethod;
    order.paymentMethod = updates.paymentMethod;
    appendOrderEvent(order, req.authUser, "PAYMENT_METHOD_UPDATED", { from: previous, to: updates.paymentMethod });
  }

  if (updates.paymentStatus && ["admin", "manager", "cashier"].includes(role)) {
    const previous = order.paymentStatus;
    order.paymentStatus = updates.paymentStatus;
    order.paymentUpdatedBy = actorLabel(req.authUser);
    order.paymentUpdatedAt = new Date().toISOString();
    appendOrderEvent(order, req.authUser, "PAYMENT_STATUS_UPDATED", { from: previous, to: updates.paymentStatus });
  }

  if (updates.status) {
    const allowedStatuses = role === "kitchen"
      ? ["PLACED", "PREPARING", "READY"]
      : ["admin", "manager", "cashier"].includes(role)
        ? ["PLACED", "PREPARING", "READY", "COMPLETED"]
        : ["PLACED", "PREPARING", "READY"];

    if (!allowedStatuses.includes(updates.status)) {
      return res.status(403).json({ error: "Status update not allowed for this role" });
    }

    const previous = order.status;
    order.status = updates.status;
    order.statusUpdatedBy = actorLabel(req.authUser);
    order.statusUpdatedAt = new Date().toISOString();
    appendOrderEvent(order, req.authUser, "ORDER_STATUS_UPDATED", { from: previous, to: updates.status });
  }

  if (["admin", "manager", "cashier"].includes(role) && updates.markPaid) {
    const previous = order.paymentStatus;
    order.paymentStatus = "PAID";
    order.paymentUpdatedBy = actorLabel(req.authUser);
    order.paymentUpdatedAt = new Date().toISOString();
    appendOrderEvent(order, req.authUser, "PAYMENT_STATUS_UPDATED", { from: previous, to: "PAID" });
  }

  if (["admin", "manager", "cashier"].includes(role) && updates.markUnpaid) {
    const previous = order.paymentStatus;
    order.paymentStatus = "UNPAID";
    order.paymentUpdatedBy = actorLabel(req.authUser);
    order.paymentUpdatedAt = new Date().toISOString();
    appendOrderEvent(order, req.authUser, "PAYMENT_STATUS_UPDATED", { from: previous, to: "UNPAID", undo: true });
  }

  const nextOrder = recalcOrder(order);
  Object.assign(order, nextOrder);
  writeStore(store);
  res.json(order);
});

app.get("/local-api/admin/profile", requireRoles(["admin"]), (req, res) => {
  res.json(req.store.profile);
});

app.put("/local-api/admin/profile", requireRoles(["admin"]), (req, res) => {
  const store = req.store;
  store.profile = {
    ...store.profile,
    ...(req.body || {}),
    totalOrders: store.orders.length,
  };
  writeStore(store);
  res.json(store.profile);
});

app.get("/local-api/admin/menu", requireRoles(["admin"]), (req, res) => {
  res.json(req.store.menuItems);
});

app.post("/local-api/admin/menu", requireRoles(["admin"]), (req, res) => {
  const store = req.store;
  const incoming = Array.isArray(req.body) ? req.body : [];
  const maxId = store.menuItems.reduce((max, item) => Math.max(max, Number(item.id || 0)), 0);

  const mapped = incoming.map((item, index) => ({
    id: maxId + index + 1,
    name: String(item.name || "").trim(),
    category: String(item.category || "General").trim() || "General",
    price: Number(item.price || 0),
    cost: Number(item.cost || 0),
    onlinePrice: item.onlinePrice ? Number(item.onlinePrice) : undefined,
    aliases: Array.isArray(item.aliases) ? item.aliases : undefined,
  }));

  store.menuItems.push(...mapped);
  writeStore(store);
  res.json(mapped);
});

app.put("/local-api/admin/menu", requireRoles(["admin"]), (req, res) => {
  const store = req.store;
  const id = Number(req.body?.id);
  const index = store.menuItems.findIndex((item) => Number(item.id) === id);

  if (index < 0) {
    return res.status(404).json({ error: "Menu item not found" });
  }

  store.menuItems[index] = {
    ...store.menuItems[index],
    ...req.body,
    id,
  };

  writeStore(store);
  res.json(store.menuItems[index]);
});

app.delete("/local-api/admin/menu", requireRoles(["admin"]), (req, res) => {
  const store = req.store;
  const id = Number(req.query.id);
  store.menuItems = store.menuItems.filter((item) => Number(item.id) !== id);
  writeStore(store);
  res.json({ success: true });
});

app.get("/local-api/admin/channels", requireRoles(["admin"]), (req, res) => {
  res.json(req.store.commissions);
});

app.post("/local-api/admin/channels", requireRoles(["admin"]), (req, res) => {
  const store = req.store;
  const payload = req.body || {};
  const name = String(payload.name || payload.label || "").trim();

  if (!name) {
    return res.status(400).json({ error: "Channel name is required" });
  }

  const normalizedLabel = payload.label || (name === "QR" ? "Table QR Orders" : name);
  const nextItem = {
    channel: payload.channel || name,
    label: normalizedLabel,
    commissionPct: Number(payload.commission_percentage ?? payload.commissionPct ?? 0),
    enabled: typeof payload.enabled === "boolean" ? payload.enabled : true,
  };

  const index = store.commissions.findIndex((item) => item.label === normalizedLabel || item.channel === nextItem.channel);
  if (index >= 0) {
    store.commissions[index] = nextItem;
  } else {
    store.commissions.push(nextItem);
  }

  writeStore(store);
  res.json(nextItem);
});

app.delete("/local-api/admin/channels", requireRoles(["admin"]), (req, res) => {
  const store = req.store;
  const name = String(req.body?.name || "").trim().toLowerCase();
  store.commissions = store.commissions.filter((item) => item.label.toLowerCase() !== name);
  writeStore(store);
  res.json({ success: true });
});

app.get("/local-api/admin/access-users", requireRoles(["admin"]), (req, res) => {
  res.json(req.store.auth.users.map(publicUser));
});

app.post("/local-api/admin/access-users", requireRoles(["admin"]), (req, res) => {
  const store = req.store;
  const role = staffRoles.includes(String(req.body?.role)) ? String(req.body.role) : "";

  if (!role || role === "admin") {
    return res.status(400).json({ error: "Select a role" });
  }

  const existingRole = store.auth.users.find((entry) => entry.role === role);
  if (existingRole) {
    return res.status(409).json({ error: `${roleLabels[role] || role} login is already generated` });
  }

  const username = makeRoleUsername(store.profile.name, role, store.auth.users);
  const password = randomPassword();
  const salt = crypto.randomBytes(12).toString("hex");
  const user = {
    id: randomId("USR"),
    role,
    roleLabel: roleLabels[role] || role,
    username,
    passwordHash: hashPassword(password, salt),
    salt,
    sessionSecret: crypto.randomBytes(18).toString("hex"),
    enabled: true,
    fullName: `${store.profile.name || "Restaurant"} ${roleLabels[role] || role}`,
    phone: "",
    salary: 0,
    payCycle: "monthly",
    joinedAt: new Date().toISOString(),
    permissions: [],
    lastLoginAt: "",
  };

  store.auth.users.push(user);
  writeStore(store);

  res.json({
    ...publicUser(user),
    password,
  });
});

app.patch("/local-api/admin/access-users/:id", requireRoles(["admin"]), (req, res) => {
  const store = req.store;
  const user = store.auth.users.find((entry) => entry.id === req.params.id);

  if (!user) {
    return res.status(404).json({ error: "Staff user not found" });
  }

  if (user.role === "admin" && req.body?.enabled === false) {
    return res.status(400).json({ error: "Owner admin cannot be disabled" });
  }

  if (typeof req.body?.enabled === "boolean") user.enabled = req.body.enabled;
  if (typeof req.body?.fullName === "string") user.fullName = req.body.fullName.trim() || user.fullName;
  if (typeof req.body?.phone === "string") user.phone = req.body.phone.trim();
  if (req.body?.salary !== undefined) user.salary = Number(req.body.salary || 0);
  if (typeof req.body?.payCycle === "string") user.payCycle = req.body.payCycle;

  writeStore(store);
  res.json(publicUser(user));
});

app.post("/local-api/admin/access-users/:id/reset-password", requireRoles(["admin"]), (req, res) => {
  const store = req.store;
  const user = store.auth.users.find((entry) => entry.id === req.params.id);

  if (!user) {
    return res.status(404).json({ error: "Staff user not found" });
  }

  const password = randomPassword();
  const salt = crypto.randomBytes(12).toString("hex");
  user.salt = salt;
  user.passwordHash = hashPassword(password, salt);
  user.sessionSecret = crypto.randomBytes(18).toString("hex");
  writeStore(store);
  res.json({ username: user.username, password });
});

app.patch("/local-api/admin/owner-account", requireRoles(["admin"]), (req, res) => {
  const store = req.store;
  const admin = store.auth.users.find((entry) => entry.id === req.authUser.id);

  if (!admin) {
    return res.status(404).json({ error: "Owner account not found" });
  }

  const restaurantName = String(req.body?.restaurantName || "").trim();
  const username = String(req.body?.username || "").trim();
  const password = String(req.body?.password || "");

  if (restaurantName) {
    store.profile.name = restaurantName;
  }

  if (username) {
    const taken = store.auth.users.some((entry) => entry.id !== admin.id && entry.username.toLowerCase() === username.toLowerCase());
    if (taken) {
      return res.status(409).json({ error: "Username already exists" });
    }
    admin.username = username;
    admin.fullName = `${store.profile.name || "Restaurant"} Owner`;
  }

  if (password) {
    if (password.length < 8) {
      return res.status(400).json({ error: "Owner password must be at least 8 characters" });
    }
    const salt = crypto.randomBytes(12).toString("hex");
    admin.salt = salt;
    admin.passwordHash = hashPassword(password, salt);
    admin.sessionSecret = crypto.randomBytes(18).toString("hex");
  }

  writeStore(store);
  res.json({
    user: publicUser(admin),
    profile: store.profile,
    passwordChanged: Boolean(password),
  });
});

app.get("/local-api/secure/me", requireRoles(staffRoles), (req, res) => {
  const userOrders = req.store.orders.filter((order) => {
    const username = String(req.authUser.username || "").toLowerCase();
    return String(order.createdBy || "").toLowerCase() === username || req.authUser.role !== "waiter";
  });

  res.json({
    id: req.authUser.id,
    username: req.authUser.username,
    fullName: req.authUser.fullName,
    role: req.authUser.role,
    roleLabel: req.authUser.roleLabel || roleLabels[req.authUser.role] || req.authUser.role,
    phone: req.authUser.phone,
    salary: req.authUser.salary,
    payCycle: req.authUser.payCycle,
    joinedAt: req.authUser.joinedAt,
    restaurantName: req.store.profile.name || "Restaurant",
    stats: {
      activeOrders: req.store.orders.filter((order) => order.status !== "COMPLETED").length,
      handledOrders: userOrders.length,
      pendingCleaning: req.store.cleaningTasks.filter((task) => task.status !== "DONE").length,
      lowStock: req.store.inventory.filter((item) => Number(item.currentStock || 0) <= Number(item.reorderLevel || 0)).length,
    },
  });
});

app.get("/local-api/secure/inventory", requireRoles(["admin", "manager", "inventory", "kitchen"]), (req, res) => {
  res.json(req.store.inventory);
});

app.patch("/local-api/secure/inventory/:id", requireRoles(["admin", "manager", "inventory"]), (req, res) => {
  const store = req.store;
  const item = store.inventory.find((entry) => entry.id === req.params.id);

  if (!item) {
    return res.status(404).json({ error: "Inventory item not found" });
  }

  if (req.body?.currentStock !== undefined) item.currentStock = Number(req.body.currentStock || 0);
  if (req.body?.reorderLevel !== undefined) item.reorderLevel = Number(req.body.reorderLevel || 0);
  if (typeof req.body?.name === "string") item.name = req.body.name.trim() || item.name;
  item.lastUpdated = new Date().toISOString();
  writeStore(store);
  res.json(item);
});

app.get("/local-api/secure/cleaning-tasks", requireRoles(["admin", "manager", "cleaning"]), (req, res) => {
  const cutoff = new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString();
  const activeTasks = (req.store.cleaningTasks || []).filter(task => {
      if (task.status !== "DONE") return true;
      return task.completedAt && task.completedAt > cutoff;
  });
  res.json(activeTasks);
});

app.patch("/local-api/secure/cleaning-tasks/:id", requireRoles(["admin", "manager", "cleaning"]), (req, res) => {
  const store = req.store;
  const task = store.cleaningTasks.find((entry) => entry.id === req.params.id);

  if (!task) {
    return res.status(404).json({ error: "Cleaning task not found" });
  }

  if (typeof req.body?.status === "string") task.status = req.body.status;
  if (typeof req.body?.assignedTo === "string") task.assignedTo = req.body.assignedTo.trim();
  task.completedAt = task.status === "DONE" ? new Date().toISOString() : "";
  writeStore(store);
  res.json(task);
});

app.get("/local-api/secure/notifications", requireRoles(["admin", "manager", "waiter", "kitchen", "cashier", "cleaning"]), (req, res) => {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const active = (req.store.notifications || []).filter(n => n.createdAt > cutoff);
  res.json(active);
});

app.post("/local-api/secure/notifications", requireRoles(["admin", "manager", "kitchen", "cashier", "waiter", "cleaning"]), (req, res) => {
  const store = req.store;
  if (!Array.isArray(store.notifications)) store.notifications = [];
  const notification = {
    id: randomId("NOT"),
    message: String(req.body.message || ""),
    targetRole: req.body.targetRole || "waiter",
    createdAt: new Date().toISOString(),
    readBy: [],
  };
  store.notifications.push(notification);
  writeStore(store);
  res.json(notification);
});

app.patch("/local-api/secure/notifications/:id/read", requireRoles(["admin", "manager", "waiter", "kitchen", "cashier", "cleaning"]), (req, res) => {
  const store = req.store;
  const notif = store.notifications.find(n => n.id === req.params.id);
  if (notif) {
    if (!Array.isArray(notif.readBy)) notif.readBy = [];
    if (!notif.readBy.includes(req.user.username)) {
      notif.readBy.push(req.user.username);
      writeStore(store);
    }
  }
  res.json({ success: true });
});

app.get("/local-api/public/tables/:tableId/active-order", (req, res) => {
  const store = loadStore();
  const activeOrders = store.orders.filter(
    (order) => order.tableId === req.params.tableId && !["COMPLETED", "CANCELLED"].includes(order.status)
  );
  res.json(activeOrders);
});

app.get("/local-api/public/table-status/:tableId", (req, res) => {
  const store = loadStore();
  const activeOrders = store.orders.filter(
    (order) => order.tableId === req.params.tableId && !["COMPLETED", "CANCELLED"].includes(order.status)
  );
  res.json({
    orders: activeOrders,
    hasActiveOrder: activeOrders.length > 0
  });
});

if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.use((req, res, next) => {
    if (req.path.startsWith("/local-api/")) {
      return next();
    }
    res.sendFile(path.join(distDir, "index.html"));
  });
}

app.listen(port, "0.0.0.0", () => {
  ensureStore();
  console.log(`Local restaurant server running on http://127.0.0.1:${port}`);
});
