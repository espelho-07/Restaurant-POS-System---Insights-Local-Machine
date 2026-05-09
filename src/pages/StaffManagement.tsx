import { DashboardNav } from "@/components/DashboardNav";
import { useAuth } from "@/components/AuthProvider";
import { localRequest } from "@/lib/localApi";
import { useRestaurantData } from "@/lib/restaurantData";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
    Boxes,
    ChefHat,
    Copy,
    KeyRound,
    ShieldCheck,
    ShoppingCart,
    Sparkles,
    UserCog,
    UsersRound,
    WalletCards,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

type StaffRole = "manager" | "waiter" | "kitchen" | "inventory" | "cleaning" | "cashier";

interface StaffUser {
    id: string;
    role: StaffRole | "admin";
    roleLabel: string;
    username: string;
    fullName: string;
    lastLoginAt: string;
    enabled: boolean;
}

interface CreatedStaff extends StaffUser {
    password: string;
}

const roleOptions: { value: StaffRole; label: string; hint: string; icon: typeof UserCog }[] = [
    { value: "manager", label: "Manager", hint: "Can supervise waiter, kitchen, cashier, inventory, and cleaning screens.", icon: UserCog },
    { value: "waiter", label: "Waiter", hint: "One shared tablet login for table orders and payment marking.", icon: ShoppingCart },
    { value: "kitchen", label: "Kitchen", hint: "One kitchen display login for cooking status only.", icon: ChefHat },
    { value: "inventory", label: "Inventory", hint: "One stock-control login for inventory updates.", icon: Boxes },
    { value: "cleaning", label: "Cleaning", hint: "One housekeeping login for cleaning task completion.", icon: Sparkles },
    { value: "cashier", label: "Cashier", hint: "One billing login for payment collection and undo.", icon: WalletCards },
];

export default function StaffManagement() {
    const { user } = useAuth();
    const { profile } = useRestaurantData();
    const [staff, setStaff] = useState<StaffUser[]>([]);
    const [created, setCreated] = useState<CreatedStaff | null>(null);
    const [workingRole, setWorkingRole] = useState<string | null>(null);
    const [ownerRestaurantName, setOwnerRestaurantName] = useState(profile.name || "");
    const [ownerUsername, setOwnerUsername] = useState(user?.username || "");
    const [ownerPassword, setOwnerPassword] = useState("");

    const loadStaff = async () => {
        const data = await localRequest<StaffUser[]>(user, "/local-api/admin/access-users");
        setStaff(data);
    };

    useEffect(() => {
        loadStaff().catch((error) => toast.error(error.message));
    }, [user?.token]);

    useEffect(() => {
        setOwnerRestaurantName(profile.name || "");
    }, [profile.name]);

    const roleAccountByRole = useMemo(() => {
        const map = new Map<string, StaffUser>();
        for (const entry of staff) {
            if (entry.role !== "admin") map.set(entry.role, entry);
        }
        return map;
    }, [staff]);

    const createRoleLogin = async (role: StaffRole) => {
        setWorkingRole(role);
        try {
            const next = await localRequest<CreatedStaff>(user, "/local-api/admin/access-users", {
                method: "POST",
                body: JSON.stringify({ role }),
            });
            setCreated(next);
            await loadStaff();
            toast.success(`${next.roleLabel} login generated`);
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Unable to generate role login");
        } finally {
            setWorkingRole(null);
        }
    };

    const toggleRole = async (entry: StaffUser, enabled: boolean) => {
        const updated = await localRequest<StaffUser>(user, `/local-api/admin/access-users/${entry.id}`, {
            method: "PATCH",
            body: JSON.stringify({ enabled }),
        });
        setStaff((prev) => prev.map((item) => (item.id === entry.id ? updated : item)));
        toast.success(enabled ? "Role login enabled" : "Role login disabled");
    };

    const resetPassword = async (entry: StaffUser) => {
        const result = await localRequest<{ username: string; password: string }>(user, `/local-api/admin/access-users/${entry.id}/reset-password`, {
            method: "POST",
        });
        setCreated({ ...entry, password: result.password, username: result.username });
        toast.success("New role password generated");
    };

    const updateOwner = async (event: React.FormEvent) => {
        event.preventDefault();
        try {
            await localRequest(user, "/local-api/admin/owner-account", {
                method: "PATCH",
                body: JSON.stringify({
                    restaurantName: ownerRestaurantName,
                    username: ownerUsername,
                    password: ownerPassword,
                }),
            });
            setOwnerPassword("");
            toast.success("Owner account updated. Login again if password was changed.");
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Unable to update owner account");
        }
    };

    const copyCredentials = async () => {
        if (!created) return;
        await navigator.clipboard.writeText(`Username: ${created.username}\nPassword: ${created.password}`);
        toast.success("Credentials copied");
    };

    return (
        <div className="min-h-screen bg-slate-50">
            <DashboardNav />
            <main className="mx-auto max-w-7xl px-4 py-6">
                <div className="mb-6">
                    <p className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white">
                        <UsersRound className="h-3.5 w-3.5" />
                        Restaurant Role Access
                    </p>
                    <h1 className="mt-3 text-3xl font-bold text-slate-900">Generate Only The Roles This Restaurant Uses</h1>
                    <p className="mt-1 max-w-3xl text-sm text-slate-500">
                        Each role gets one restaurant-specific login. No individual staff accounts are required. If a role is not generated, nobody can log in as that role.
                    </p>
                </div>

                <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
                    <section className="space-y-6">
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-lg">
                                    <ShieldCheck className="h-5 w-5" />
                                    Owner Setup
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <form onSubmit={updateOwner} className="space-y-3">
                                    <Input value={ownerRestaurantName} onChange={(event) => setOwnerRestaurantName(event.target.value)} placeholder="Restaurant name" />
                                    <Input value={ownerUsername} onChange={(event) => setOwnerUsername(event.target.value)} placeholder="Owner username" />
                                    <Input value={ownerPassword} onChange={(event) => setOwnerPassword(event.target.value)} placeholder="New owner password optional" type="password" />
                                    <Button className="w-full" type="submit">Save Owner Setup</Button>
                                </form>
                            </CardContent>
                        </Card>

                        {created ? (
                            <Card className="border-emerald-200 bg-emerald-50">
                                <CardHeader>
                                    <CardTitle className="flex items-center gap-2 text-lg text-emerald-900">
                                        <KeyRound className="h-5 w-5" />
                                        Share This Role Login
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-3 text-sm">
                                    <div className="rounded-lg bg-white p-3">
                                        <p className="text-slate-500">Role</p>
                                        <p className="font-semibold">{created.roleLabel}</p>
                                    </div>
                                    <div className="rounded-lg bg-white p-3">
                                        <p className="text-slate-500">Username</p>
                                        <p className="font-mono text-base font-semibold">{created.username}</p>
                                    </div>
                                    <div className="rounded-lg bg-white p-3">
                                        <p className="text-slate-500">Password</p>
                                        <p className="font-mono text-base font-semibold">{created.password}</p>
                                    </div>
                                    <Button variant="outline" className="w-full bg-white" onClick={copyCredentials}>
                                        <Copy className="mr-2 h-4 w-4" />
                                        Copy
                                    </Button>
                                </CardContent>
                            </Card>
                        ) : null}
                    </section>

                    <section className="grid gap-3 md:grid-cols-2">
                        {roleOptions.map((option) => {
                            const account = roleAccountByRole.get(option.value);
                            const Icon = option.icon;
                            return (
                                <Card key={option.value} className={account?.enabled ? "border-slate-300" : ""}>
                                    <CardContent className="p-4">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex gap-3">
                                                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                                                    <Icon className="h-5 w-5" />
                                                </div>
                                                <div>
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <p className="font-semibold text-slate-900">{option.label}</p>
                                                        <Badge variant={account?.enabled ? "default" : "secondary"}>
                                                            {account ? (account.enabled ? "Generated" : "Disabled") : "Not generated"}
                                                        </Badge>
                                                    </div>
                                                    <p className="mt-1 text-sm text-slate-500">{option.hint}</p>
                                                </div>
                                            </div>
                                            {account ? <Switch checked={account.enabled} onCheckedChange={(checked) => toggleRole(account, checked)} /> : null}
                                        </div>

                                        {account ? (
                                            <div className="mt-4 rounded-lg bg-slate-50 p-3">
                                                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Role username</p>
                                                <p className="mt-1 font-mono text-sm font-semibold text-slate-900">{account.username}</p>
                                                <p className="mt-1 text-xs text-slate-500">
                                                    Last login: {account.lastLoginAt ? new Date(account.lastLoginAt).toLocaleString("en-IN") : "Never"}
                                                </p>
                                                <Button className="mt-3" variant="outline" size="sm" onClick={() => resetPassword(account)}>
                                                    <KeyRound className="mr-2 h-4 w-4" />
                                                    Reset Password
                                                </Button>
                                            </div>
                                        ) : (
                                            <Button
                                                className="mt-4 w-full"
                                                onClick={() => createRoleLogin(option.value)}
                                                disabled={workingRole === option.value}
                                            >
                                                <KeyRound className="mr-2 h-4 w-4" />
                                                {workingRole === option.value ? "Generating..." : `Generate ${option.label} Login`}
                                            </Button>
                                        )}
                                    </CardContent>
                                </Card>
                            );
                        })}
                    </section>
                </div>
            </main>
        </div>
    );
}
