import type { LocalUser } from "@/components/AuthProvider";

export async function localRequest<T>(user: LocalUser | null, path: string, init: RequestInit = {}): Promise<T> {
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
}
