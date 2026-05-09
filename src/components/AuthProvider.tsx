import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";

const AUTH_SESSION_KEY = "rc_local_auth_session";

export type AppRole = "admin" | "manager" | "waiter" | "kitchen" | "inventory" | "cleaning" | "cashier";

export interface LocalUser {
    username: string;
    token: string;
    role: AppRole;
    fullName?: string;
    roleLabel?: string;
    restaurantName?: string;
}

interface AuthContextType {
    user: LocalUser | null;
    isLoading: boolean;
    signIn: (username: string, password: string) => Promise<{ success: boolean; message?: string; role?: AppRole; needsPasswordReset?: boolean }>;
    signOut: () => Promise<void>;
}

function readSession(): LocalUser | null {
    if (typeof window === "undefined") return null;
    const raw = window.localStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) return null;

    try {
        const parsed = JSON.parse(raw) as Partial<LocalUser>;
        if (!parsed.username || !parsed.token || !parsed.role) return null;
        return {
            username: parsed.username,
            token: parsed.token,
            role: parsed.role,
            fullName: parsed.fullName,
            roleLabel: parsed.roleLabel,
            restaurantName: parsed.restaurantName,
        };
    } catch {
        return null;
    }
}

async function requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(path, {
        ...init,
        headers: {
            "Content-Type": "application/json",
            ...(init.headers || {}),
        },
    });

    const payload = await response.json().catch(() => null);

    if (!response.ok) {
        throw new Error(payload?.error || "Request failed");
    }

    return payload as T;
}

const AuthContext = createContext<AuthContextType>({
    user: null,
    isLoading: true,
    signIn: async () => ({ success: false, message: "Auth not ready" }),
    signOut: async () => { },
});

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
    const [user, setUser] = useState<LocalUser | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const session = readSession();
        if (!session) {
            setIsLoading(false);
            return;
        }

        fetch("/local-api/secure/bootstrap", {
            headers: {
                Authorization: `Basic ${session.token}`,
            },
        })
            .then(async (response) => {
                const payload = await response.json().catch(() => null);
                if (!response.ok) {
                    throw new Error(payload?.error || "Session expired");
                }
                const nextUser: LocalUser = {
                    username: payload.username || session.username,
                    token: session.token,
                    role: payload.role || session.role,
                    fullName: payload.fullName || session.fullName,
                    roleLabel: payload.roleLabel || session.roleLabel,
                    restaurantName: payload.restaurantName || session.restaurantName,
                };
                setUser(nextUser);
                if (typeof window !== "undefined") {
                    window.localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(nextUser));
                }
            })
            .catch(() => {
                if (typeof window !== "undefined") {
                    window.localStorage.removeItem(AUTH_SESSION_KEY);
                }
                setUser(null);
            })
            .finally(() => {
                setIsLoading(false);
            });
    }, []);

    const value = useMemo<AuthContextType>(() => ({
        user,
        isLoading,
        signIn: async (username, password) => {
            try {
                const result = await requestJson<{
                    username: string;
                    token: string;
                    role: AppRole;
                    fullName?: string;
                    roleLabel?: string;
                    restaurantName?: string;
                    needsPasswordReset?: boolean;
                }>("/local-api/auth/login", {
                    method: "POST",
                    body: JSON.stringify({
                        username: username.trim(),
                        password,
                    }),
                });

                if (result.needsPasswordReset) {
                    return { success: true, role: result.role, needsPasswordReset: true };
                }

                const nextUser: LocalUser = {
                    username: result.username,
                    token: result.token,
                    role: result.role,
                    fullName: result.fullName,
                    roleLabel: result.roleLabel,
                    restaurantName: result.restaurantName,
                };

                if (typeof window !== "undefined") {
                    window.localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(nextUser));
                }

                setUser(nextUser);
                return { success: true, role: result.role };
            } catch (error) {
                return {
                    success: false,
                    message: error instanceof Error ? error.message : "Login failed",
                };
            }
        },
        signOut: async () => {
            if (typeof window !== "undefined") {
                window.localStorage.removeItem(AUTH_SESSION_KEY);
            }
            setUser(null);
        },
    }), [isLoading, user]);

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);

export const ProtectedRoute = ({
    children,
    roles,
}: {
    children: React.ReactNode;
    roles?: AppRole[];
}) => {
    const { user, isLoading } = useAuth();

    if (isLoading) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
                Loading...
            </div>
        );
    }

    if (!user) return <Navigate to="/login" replace />;
    if (roles && !roles.includes(user.role)) {
        const fallback = getRoleHome(user.role);
        return <Navigate to={fallback} replace />;
    }
    return <>{children}</>;
};

export const PublicRoute = ({ children }: { children: React.ReactNode }) => {
    const { user, isLoading } = useAuth();

    if (isLoading) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
                Loading...
            </div>
        );
    }

    if (user) {
        const target = getRoleHome(user.role);
        return <Navigate to={target} replace />;
    }
    return <>{children}</>;
};

export function getRoleHome(role: AppRole): string {
    if (role === "waiter") return "/waiter";
    if (role === "kitchen") return "/kitchen";
    if (role === "inventory") return "/inventory";
    if (role === "cleaning") return "/cleaning";
    if (role === "cashier") return "/cashier";
    if (role === "manager") return "/dashboard";
    return "/dashboard";
}
