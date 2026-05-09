import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Eye, EyeOff, KeyRound, LockKeyhole, UserRound } from "lucide-react";
import { toast } from "sonner";
import { getRoleHome, useAuth } from "@/components/AuthProvider";

export default function Login() {
    const navigate = useNavigate();
    const { signIn } = useAuth();
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [rolePreview, setRolePreview] = useState<{ roleLabel: string; fullName?: string } | null>(null);
    const [checkingRole, setCheckingRole] = useState(false);
    const [needsUpdate, setNeedsUpdate] = useState(false);
    const [newUsername, setNewUsername] = useState("");
    const [newPassword, setNewPassword] = useState("");

    useEffect(() => {
        const trimmed = username.trim();
        setRolePreview(null);

        if (trimmed.length < 2) {
            setCheckingRole(false);
            return;
        }

        const controller = new AbortController();
        const timeoutId = window.setTimeout(async () => {
            setCheckingRole(true);
            try {
                const response = await fetch(`/local-api/auth/identify?username=${encodeURIComponent(trimmed)}`, {
                    signal: controller.signal,
                });
                const payload = await response.json().catch(() => null);
                if (response.ok) {
                    setRolePreview({
                        roleLabel: payload.roleLabel || payload.role,
                        fullName: payload.fullName,
                    });
                }
            } catch {
                // Keep login quiet while the user is still typing.
            } finally {
                setCheckingRole(false);
            }
        }, 300);

        return () => {
            controller.abort();
            window.clearTimeout(timeoutId);
        };
    }, [username]);

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
            const result = await signIn(username, password);
            if (!result.success) {
                toast.error(result.message || "Login failed");
                return;
            }

            if (result.needsPasswordReset) {
                setNeedsUpdate(true);
                return;
            }

            toast.success("Login successful");
            const target = getRoleHome(result.role || "admin");
            navigate(target, { replace: true });
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateCredentials = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            const response = await fetch("/local-api/auth/update-credentials", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    oldUsername: username,
                    oldPassword: password,
                    newUsername,
                    newPassword,
                }),
            });
            const payload = await response.json();
            if (!response.ok) {
                toast.error(payload.error || "Failed to update credentials");
                return;
            }
            
            const result = await signIn(newUsername, newPassword);
            if (!result.success) {
                toast.error(result.message || "Login failed after update");
                return;
            }
            toast.success("Credentials updated successfully");
            const target = getRoleHome(result.role || "admin");
            navigate(target, { replace: true });
        } catch (err) {
            toast.error("Failed to update credentials");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.12),transparent_32%),linear-gradient(135deg,#f8fafc_0%,#eef2ff_45%,#ecfeff_100%)] px-4">
            <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="w-full max-w-md rounded-[28px] border border-slate-200 bg-white/95 p-7 shadow-[0_25px_80px_rgba(15,23,42,0.12)] backdrop-blur"
            >
                <div className="mb-6 flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-white">
                        <LockKeyhole className="h-5 w-5" />
                    </div>
                    <div>
                        <h1 className="text-xl font-bold tracking-tight text-slate-900">Restaurant Software Login</h1>
                        <p className="text-sm text-slate-500">Simple local access for this installed system</p>
                    </div>
                </div>

                <div className="mb-6 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                    <p className="font-semibold text-slate-800">Hotel-local access only</p>
                    <p className="mt-1">Only usernames/passwords created on this hotel system can log in.</p>
                    <p className="mt-2 text-xs text-slate-500">Admin, waiter, and kitchen can each have separate credentials.</p>
                </div>

                {needsUpdate ? (
                    <form onSubmit={handleUpdateCredentials} className="space-y-4">
                        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                            <p className="font-semibold">Security Update Required</p>
                            <p className="mt-1">Please set a new username and password to continue.</p>
                        </div>
                        <div>
                            <label htmlFor="new-username" className="mb-1.5 block text-sm font-medium text-slate-700">
                                New Username
                            </label>
                            <div className="relative">
                                <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                <input
                                    id="new-username"
                                    value={newUsername}
                                    onChange={(e) => setNewUsername(e.target.value)}
                                    placeholder="Enter new username"
                                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                                    required
                                />
                            </div>
                        </div>

                        <div>
                            <label htmlFor="new-password" className="mb-1.5 block text-sm font-medium text-slate-700">
                                New Password
                            </label>
                            <div className="relative">
                                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                <input
                                    id="new-password"
                                    type={showPassword ? "text" : "password"}
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    placeholder="Enter new password"
                                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-12 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                                    required
                                    minLength={4}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword((prev) => !prev)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-slate-700"
                                    aria-label={showPassword ? "Hide password" : "Show password"}
                                >
                                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                </button>
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={loading || !newUsername || newPassword.length < 4}
                            className="w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {loading ? "Updating..." : "Update & Login"}
                        </button>
                    </form>
                ) : (
                    <form onSubmit={handleLogin} className="space-y-4">
                        <div>
                            <label htmlFor="local-username" className="mb-1.5 block text-sm font-medium text-slate-700">
                                Username
                            </label>
                            <div className="relative">
                                <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                <input
                                    id="local-username"
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                    placeholder="Enter username"
                                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                                />
                            </div>
                            {rolePreview ? (
                                <div className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                                    Detected: <span className="font-semibold">{rolePreview.roleLabel}</span>
                                    {rolePreview.fullName ? <span> for {rolePreview.fullName}</span> : null}
                                </div>
                            ) : checkingRole ? (
                                <p className="mt-2 text-xs text-slate-400">Checking staff role...</p>
                            ) : null}
                        </div>

                        <div>
                            <label htmlFor="local-password" className="mb-1.5 block text-sm font-medium text-slate-700">
                                Password
                            </label>
                            <div className="relative">
                                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                <input
                                    id="local-password"
                                    type={showPassword ? "text" : "password"}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="Enter password"
                                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-12 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword((prev) => !prev)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-slate-700"
                                    aria-label={showPassword ? "Hide password" : "Show password"}
                                >
                                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                </button>
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {loading ? "Signing in..." : "Login"}
                        </button>
                    </form>
                )}
            </motion.div>
        </div>
    );
}
