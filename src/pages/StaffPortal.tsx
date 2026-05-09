import { DashboardNav } from "@/components/DashboardNav";
import { useAuth } from "@/components/AuthProvider";
import { localRequest } from "@/lib/localApi";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BadgeCheck, IndianRupee, ShieldCheck, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

interface StaffMe {
    username: string;
    fullName: string;
    roleLabel: string;
    phone: string;
    salary: number;
    payCycle: string;
    joinedAt: string;
    restaurantName: string;
    stats: {
        activeOrders: number;
        handledOrders: number;
        pendingCleaning: number;
        lowStock: number;
    };
}

export default function StaffPortal() {
    const { user } = useAuth();
    const [me, setMe] = useState<StaffMe | null>(null);

    useEffect(() => {
        localRequest<StaffMe>(user, "/local-api/secure/me")
            .then(setMe)
            .catch((error) => toast.error(error.message));
    }, [user?.token]);

    return (
        <div className="min-h-screen bg-slate-50">
            <DashboardNav />
            <main className="mx-auto max-w-5xl px-4 py-6">
                <div className="mb-6">
                    <p className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white">
                        <UserRound className="h-3.5 w-3.5" />
                        Staff Profile
                    </p>
                    <h1 className="mt-3 text-3xl font-bold text-slate-900">{me?.fullName || user?.fullName || "Staff"}</h1>
                    <p className="mt-1 text-sm text-slate-500">{me?.restaurantName || user?.restaurantName} access is limited to your assigned responsibility.</p>
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                    <Card>
                        <CardHeader><CardTitle className="text-base">Role</CardTitle></CardHeader>
                        <CardContent className="flex items-center gap-3">
                            <ShieldCheck className="h-5 w-5 text-emerald-600" />
                            <div>
                                <p className="font-semibold">{me?.roleLabel || user?.roleLabel}</p>
                                <p className="text-sm text-slate-500">{me?.username || user?.username}</p>
                            </div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader><CardTitle className="text-base">Salary</CardTitle></CardHeader>
                        <CardContent className="flex items-center gap-3">
                            <IndianRupee className="h-5 w-5 text-slate-700" />
                            <div>
                                <p className="font-semibold">Rs.{Number(me?.salary || 0).toFixed(0)}</p>
                                <p className="text-sm text-slate-500">{me?.payCycle || "monthly"}</p>
                            </div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader><CardTitle className="text-base">Status</CardTitle></CardHeader>
                        <CardContent className="flex items-center gap-3">
                            <BadgeCheck className="h-5 w-5 text-blue-600" />
                            <div>
                                <p className="font-semibold">Active</p>
                                <p className="text-sm text-slate-500">Owner controlled login</p>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </main>
        </div>
    );
}
