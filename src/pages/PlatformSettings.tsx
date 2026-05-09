import { DashboardNav } from "@/components/DashboardNav";
import { motion } from "framer-motion";
import { Globe, PlusCircle, Trash2, Save, ToggleLeft, ToggleRight, LockKeyhole, QrCode, Copy, Users, KeyRound } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useRestaurantData } from "@/lib/restaurantData";
import { useAuth, type AppRole } from "@/components/AuthProvider";
import { localRequest } from "@/lib/localApi";
import { QRCodeSVG } from "qrcode.react";

interface BootstrapInfo {
  username: string;
  role: AppRole;
  restaurantName?: string;
  lanUrls: string[];
  publicBaseUrl: string;
  currentPort: number;
}

interface RoleAccount {
  id: string;
  role: AppRole;
  roleLabel: string;
  username: string;
  enabled: boolean;
  lastLoginAt?: string;
}

const PlatformSettings = () => {
  const { commissions, updateCommission, addCommission, removeCommission, profile, updateProfile } = useRestaurantData();
  const { user } = useAuth();
  const [newPlatform, setNewPlatform] = useState({ label: "", commission: "" });
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editPct, setEditPct] = useState("");
  const [bootstrap, setBootstrap] = useState<BootstrapInfo | null>(null);
  const [roleAccounts, setRoleAccounts] = useState<RoleAccount[]>([]);
  const [revealedPassword, setRevealedPassword] = useState<{ id: string; username: string; password: string } | null>(null);
  const [qrSettings, setQrSettings] = useState({
    publicBaseUrl: profile.publicBaseUrl || "",
    tableCount: String(profile.tableCount || 10),
  });
  
  const [geminiKey, setGeminiKey] = useState("");
  const [isGeminiConfigured, setIsGeminiConfigured] = useState(false);

  const loadRoleAccounts = async () => {
    if (!user) return;
    const accounts = await localRequest<RoleAccount[]>(user, "/local-api/admin/access-users");
    setRoleAccounts(accounts);
  };

  useEffect(() => {
    setQrSettings({
      publicBaseUrl: profile.publicBaseUrl || bootstrap?.publicBaseUrl || bootstrap?.lanUrls?.[0] || "",
      tableCount: String(profile.tableCount || 10),
    });
  }, [bootstrap?.lanUrls, bootstrap?.publicBaseUrl, profile.publicBaseUrl, profile.tableCount]);

  useEffect(() => {
    if (!user?.token) return;

    fetch("/local-api/secure/bootstrap", {
      headers: {
        Authorization: `Basic ${user.token}`,
      },
    })
      .then((response) => response.json())
      .then((payload: BootstrapInfo) => {
        setBootstrap(payload);
      })
      .catch(() => {
        toast.error("Unable to load local server info");
      });

    loadRoleAccounts().catch(() => {
      toast.error("Unable to load role logins");
    });
    
    fetch("/local-api/admin/ai/status", { headers: { Authorization: `Basic ${user.token}` } })
      .then(res => res.json())
      .then(d => setIsGeminiConfigured(d.configured))
      .catch(() => {});
  }, [user?.token]);

  const builtIn = useMemo(() => ["Offline / Dine-in", "Table QR Orders", "Zomato", "Swiggy", "Other Online"], []);

  const tableUrls = useMemo(() => {
    const base = qrSettings.publicBaseUrl.trim().replace(/\/$/, "");
    const count = Math.max(1, Number(qrSettings.tableCount || 1));
    if (!base) return [];

    return Array.from({ length: count }, (_, index) => ({
      tableId: String(index + 1),
      url: `${base}/table/${index + 1}`,
    }));
  }, [qrSettings.publicBaseUrl, qrSettings.tableCount]);

  const handleAdd = async () => {
    const label = newPlatform.label.trim();
    const pct = Number(newPlatform.commission);
    if (!label) {
      toast.error("Enter a platform name");
      return;
    }
    if (pct < 0 || pct > 100 || !newPlatform.commission) {
      toast.error("Enter a valid commission (0-100%)");
      return;
    }
    if (commissions.find((commission) => commission.label.toLowerCase() === label.toLowerCase())) {
      toast.error("Platform already exists");
      return;
    }
    await addCommission(label, pct);
    setNewPlatform({ label: "", commission: "" });
    toast.success(`${label} added as online platform`);
  };

  const resetPassword = async (account: RoleAccount) => {
    if (!user) return;
    const result = await localRequest<{ username: string; password: string }>(user, `/local-api/admin/access-users/${account.id}/reset-password`, {
      method: "POST",
    });
    setRevealedPassword({ ...result, id: account.id });
    toast.success(`${account.roleLabel} password reset`);
  };

  const toggleRole = async (account: RoleAccount) => {
    if (!user) return;
    const updated = await localRequest<RoleAccount>(user, `/local-api/admin/access-users/${account.id}`, {
      method: "PATCH",
      body: JSON.stringify({ enabled: !account.enabled }),
    });
    setRoleAccounts((prev) => prev.map((entry) => (entry.id === updated.id ? updated : entry)));
    toast.success(updated.enabled ? "Role login enabled" : "Role login disabled");
  };

  const copyRevealedCredentials = async () => {
    if (!revealedPassword) return;
    await navigator.clipboard.writeText(`Username: ${revealedPassword.username}\nPassword: ${revealedPassword.password}`);
    toast.success("Copied role credentials");
  };

  const saveQrSettings = async () => {
    const tableCount = Math.max(1, Number(qrSettings.tableCount || 1));
    const publicBaseUrl = qrSettings.publicBaseUrl.trim();

    await updateProfile({
      tableCount,
      publicBaseUrl,
    });

    toast.success("QR ordering settings saved");
  };

  const saveGeminiKey = async () => {
    if (!user) return;
    if (!geminiKey.trim()) {
      toast.error("Enter a valid API key");
      return;
    }
    try {
      await localRequest(user, "/local-api/admin/ai/key", {
        method: "POST",
        body: JSON.stringify({ key: geminiKey.trim() })
      });
      setIsGeminiConfigured(true);
      setGeminiKey("");
      toast.success("Gemini API key saved!");
    } catch (e) {
      toast.error("Failed to save API key");
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <DashboardNav />
      <div className="mx-auto max-w-6xl px-6 py-8">
        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
          <div className="mb-6 flex items-center gap-3">
            <Globe className="h-6 w-6 text-primary" />
            <div>
              <h1 className="font-display text-2xl font-bold">Platform Settings</h1>
              <p className="mt-0.5 text-sm text-muted-foreground">Manage hotel-local role access, table QR ordering, direct screen links, and online platform commissions.</p>
            </div>
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
            <div className="space-y-6">
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass-card p-5">
                <div className="mb-4 flex items-center gap-2">
                  <LockKeyhole className="h-4 w-4 text-primary" />
                  <h3 className="text-sm font-semibold">Hotel Role Access</h3>
                </div>
                <p className="mb-4 text-xs leading-relaxed text-muted-foreground">
                  Passwords are securely hashed, so existing passwords are not shown. Reset a role to generate a new password and share it with that team.
                </p>

                <div className="space-y-4">
                  {roleAccounts.map((entry) => (
                    <div key={entry.id} className="rounded-2xl border border-border/40 bg-secondary/20 p-4">
                      <div className="mb-3 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Users className="h-4 w-4 text-primary" />
                          <div>
                            <p className="text-sm font-semibold">{entry.roleLabel}</p>
                            <p className="font-mono text-xs text-muted-foreground">{entry.username}</p>
                          </div>
                        </div>
                        {entry.role !== "admin" ? (
                          <button onClick={() => toggleRole(entry)} className="shrink-0">
                            {entry.enabled
                              ? <ToggleRight className="h-6 w-6 text-primary" />
                              : <ToggleLeft className="h-6 w-6 text-muted-foreground" />}
                          </button>
                        ) : null}
                      </div>

                      <div className="grid gap-3 md:grid-cols-[1fr_auto]">
                        <div className="rounded-xl border border-border/40 bg-card px-3 py-2.5">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Last Login</p>
                          <p className="mt-1 text-xs font-medium text-foreground">
                            {entry.lastLoginAt ? new Date(entry.lastLoginAt).toLocaleString("en-IN") : "Never"}
                          </p>
                        </div>
                        <button
                          onClick={() => resetPassword(entry)}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-4 py-2.5 text-xs font-semibold text-foreground transition hover:bg-secondary"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          Reset Password
                        </button>
                      </div>

                      {revealedPassword?.id === entry.id ? (
                        <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                          <p className="text-sm font-semibold text-emerald-900">New password generated</p>
                          <div className="mt-3 grid gap-3 md:grid-cols-2">
                            <div className="rounded-xl bg-white px-3 py-2.5">
                              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Username</p>
                              <p className="mt-1 font-mono text-sm font-semibold">{revealedPassword.username}</p>
                            </div>
                            <div className="rounded-xl bg-white px-3 py-2.5">
                              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Password</p>
                              <p className="mt-1 font-mono text-sm font-semibold">{revealedPassword.password}</p>
                            </div>
                          </div>
                          <button
                            onClick={copyRevealedCredentials}
                            className="mt-3 inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-50"
                          >
                            <Copy className="h-3.5 w-3.5" /> Copy Credentials
                          </button>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              </motion.div>

              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass-card p-5">
                <div className="mb-4 flex items-center gap-2">
                  <QrCode className="h-4 w-4 text-primary" />
                  <h3 className="text-sm font-semibold">Table QR Ordering</h3>
                </div>
                <p className="mb-4 text-xs leading-relaxed text-muted-foreground">
                  Set the public URL of this restaurant PC and generate one QR per table. Guests scan it, order from their phone, and the order appears in Live Operations.
                </p>

                <div className="grid gap-3 md:grid-cols-[1fr_140px]">
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Public Base URL</label>
                    <input
                      type="text"
                      value={qrSettings.publicBaseUrl}
                      onChange={(e) => setQrSettings({ ...qrSettings, publicBaseUrl: e.target.value })}
                      placeholder={bootstrap?.lanUrls?.[0] || "http://192.168.1.5:7070"}
                      className="mt-1 w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/20"
                    />
                    {bootstrap?.lanUrls?.length ? (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {bootstrap.lanUrls.map((url) => (
                          <button
                            key={url}
                            onClick={() => setQrSettings((prev) => ({ ...prev, publicBaseUrl: url }))}
                            className="rounded-full border border-border bg-secondary/40 px-3 py-1 text-[11px] font-medium text-muted-foreground transition hover:bg-secondary"
                          >
                            Use {url}
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Table Count</label>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={qrSettings.tableCount}
                      onChange={(e) => setQrSettings({ ...qrSettings, tableCount: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between rounded-xl border border-border/40 bg-secondary/20 p-3">
                  <p className="text-xs text-muted-foreground">
                    Saved URL: <span className="font-semibold text-foreground">{profile.publicBaseUrl || "Not saved yet"}</span>
                  </p>
                  <button
                    onClick={saveQrSettings}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-all hover:brightness-110"
                  >
                    <Save className="h-4 w-4" /> Save QR Setup
                  </button>
                </div>
              </motion.div>

              <div className="space-y-3">
                {commissions.map((commission, idx) => {
                  const isBuiltIn = builtIn.includes(commission.label);
                  const isEditing = editingIdx === idx;

                  return (
                    <motion.div
                      key={commission.label}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.05 }}
                      className="glass-card p-4"
                    >
                      <div className="flex items-center gap-3">
                        <button
                          onClick={async () => {
                            await updateCommission(commission.channel, { enabled: !commission.enabled, label: commission.label });
                            toast.success(`${commission.label} ${commission.enabled ? "disabled" : "enabled"}`);
                          }}
                          className="shrink-0"
                        >
                          {commission.enabled
                            ? <ToggleRight className="h-6 w-6 text-primary" />
                            : <ToggleLeft className="h-6 w-6 text-muted-foreground" />}
                        </button>

                        <div className="flex-1">
                          <p className={`text-sm font-semibold ${commission.enabled ? "text-foreground" : "text-muted-foreground"}`}>{commission.label}</p>
                          <p className="text-[10px] text-muted-foreground">
                            {commission.channel === "OFFLINE" ? "Walk-in / Dine-in" : `Channel: ${commission.channel}`}
                            {!isBuiltIn ? " · Custom Platform" : ""}
                          </p>
                        </div>

                        {commission.channel !== "OFFLINE" && (
                          <div className="flex items-center gap-2">
                            {isEditing ? (
                              <>
                                <input
                                  type="number"
                                  min="0"
                                  max="100"
                                  step="0.5"
                                  value={editPct}
                                  onChange={(e) => setEditPct(e.target.value)}
                                  className="w-16 rounded-lg border border-border bg-card px-2 py-1 text-center text-sm font-semibold outline-none focus:ring-1 focus:ring-primary/20"
                                  autoFocus
                                />
                                <span className="text-xs text-muted-foreground">%</span>
                                <button
                                  onClick={async () => {
                                    const pct = Number(editPct);
                                    if (pct < 0 || pct > 100) {
                                      toast.error("0-100% only");
                                      return;
                                    }
                                    await updateCommission(commission.channel, { commissionPct: pct, label: commission.label });
                                    setEditingIdx(null);
                                    toast.success(`${commission.label} commission updated`);
                                  }}
                                  className="rounded-md p-1 text-success transition-all hover:bg-success/10"
                                >
                                  <Save className="h-3.5 w-3.5" />
                                </button>
                              </>
                            ) : (
                              <button
                                onClick={() => {
                                  setEditingIdx(idx);
                                  setEditPct(String(commission.commissionPct));
                                }}
                                className="rounded-lg bg-secondary/50 px-3 py-1.5 text-xs font-bold text-foreground transition-all hover:bg-secondary"
                              >
                                {commission.commissionPct}% commission
                              </button>
                            )}
                          </div>
                        )}

                        {!isBuiltIn && (
                          <button
                            onClick={async () => {
                              await removeCommission(commission.label);
                              toast.success(`${commission.label} removed`);
                            }}
                            className="rounded-md p-1.5 text-muted-foreground/50 transition-all hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>

              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="glass-card mt-6 p-5">
                <div className="mb-4 flex items-center gap-2">
                  <PlusCircle className="h-4 w-4 text-primary" />
                  <h3 className="text-sm font-semibold">Add Online Platform</h3>
                </div>
                <p className="mb-3 text-xs text-muted-foreground">Add a custom delivery or ordering platform like your own website, EatSure, or Dunzo.</p>
                <div className="flex items-end gap-3">
                  <div className="flex-1">
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Platform Name</label>
                    <input
                      type="text"
                      value={newPlatform.label}
                      onChange={(e) => setNewPlatform({ ...newPlatform, label: e.target.value })}
                      placeholder="e.g. Website Orders"
                      className="mt-1 w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                  <div className="w-28">
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Commission %</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      value={newPlatform.commission}
                      onChange={(e) => setNewPlatform({ ...newPlatform, commission: e.target.value })}
                      placeholder="20"
                      className="mt-1 w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                  <button
                    onClick={handleAdd}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-all hover:brightness-110"
                  >
                    <PlusCircle className="h-4 w-4" /> Add
                  </button>
                </div>
              </motion.div>

              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className="glass-card mt-6 p-5 border border-primary/20">
                <div className="mb-4 flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-primary" />
                  <h3 className="text-sm font-semibold">AI Services (OpenRouter)</h3>
                  {isGeminiConfigured && <span className="ml-2 rounded-full bg-success/10 px-2 py-0.5 text-[10px] font-bold text-success uppercase">Active</span>}
                </div>
                <p className="mb-3 text-xs text-muted-foreground">Add your OpenRouter API key to unlock the Command Center AI insights and smart combo generation using NVIDIA Nemotron.</p>
                <div className="flex items-end gap-3">
                  <div className="flex-1">
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">API Key</label>
                    <input
                      type="password"
                      value={geminiKey}
                      onChange={(e) => setGeminiKey(e.target.value)}
                      placeholder={isGeminiConfigured ? "************************ (Configured)" : "sk-or-v1-..."}
                      className="mt-1 w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                  <button
                    onClick={saveGeminiKey}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-all hover:brightness-110"
                  >
                    <Save className="h-4 w-4" /> Save
                  </button>
                </div>
              </motion.div>
            </div>

            <div className="space-y-6">
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass-card p-5">
                <div className="mb-4 flex items-center gap-2">
                  <QrCode className="h-4 w-4 text-primary" />
                  <h3 className="text-sm font-semibold">Table QR Cards</h3>
                </div>
                <p className="mb-4 text-xs leading-relaxed text-muted-foreground">
                  Print or download these QR blocks for each table. Guests scan and order directly into this local system.
                </p>

                {tableUrls.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-border/50 bg-secondary/20 p-4 text-sm text-muted-foreground">
                    Save a valid public base URL first to generate QR links.
                  </div>
                ) : (
                  <>
                    <div className="mb-4 space-y-4 rounded-2xl border border-border/40 bg-secondary/20 p-4">
                      {["waiter", "kitchen", "cashier", "operations"].map((path) => {
                        const url = `${qrSettings.publicBaseUrl.replace(/\/$/, "")}/${path}`;
                        return (
                          <div key={path}>
                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{path} direct link</p>
                            <p className="mt-1 break-all text-sm font-medium text-foreground">{url}</p>
                            <button
                              onClick={async () => {
                                await navigator.clipboard.writeText(url);
                                toast.success(`Copied ${path} link`);
                              }}
                              className="mt-3 inline-flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-xs font-semibold text-muted-foreground transition hover:bg-secondary"
                            >
                              <Copy className="h-3.5 w-3.5" /> Copy Link
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      {tableUrls.map((entry) => (
                        <div key={entry.tableId} className="rounded-2xl border border-border/40 bg-card p-4 text-center shadow-sm">
                          <p className="text-sm font-semibold text-foreground">Table {entry.tableId}</p>
                          <div className="mt-3 flex justify-center">
                            <QRCodeSVG value={entry.url} size={132} bgColor="#ffffff" fgColor="#0f172a" />
                          </div>
                          <p className="mt-3 break-all text-[10px] text-muted-foreground">{entry.url}</p>
                          <button
                            onClick={async () => {
                              await navigator.clipboard.writeText(entry.url);
                              toast.success(`Copied Table ${entry.tableId} URL`);
                            }}
                            className="mt-3 inline-flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-xs font-semibold text-muted-foreground transition hover:bg-secondary"
                          >
                            <Copy className="h-3.5 w-3.5" /> Copy Link
                          </button>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </motion.div>

              <div className="rounded-xl border border-border/40 bg-secondary/20 p-4">
                <p className="text-xs leading-relaxed text-muted-foreground">
                  <strong className="text-foreground">How it works:</strong> table QR, waiter tablet, kitchen screen, cashier, and live operations all connect to the same hotel-local server. Each generated role login only opens its own work surface.
                </p>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default PlatformSettings;
