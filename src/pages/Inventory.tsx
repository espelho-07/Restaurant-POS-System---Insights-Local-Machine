import { DashboardNav } from "@/components/DashboardNav";
import { useAuth } from "@/components/AuthProvider";
import { localRequest } from "@/lib/localApi";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Boxes, Save } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

interface InventoryItem {
    id: string;
    name: string;
    category: string;
    unit: string;
    currentStock: number;
    reorderLevel: number;
}

export default function Inventory() {
    const { user } = useAuth();
    const [items, setItems] = useState<InventoryItem[]>([]);

    const load = async () => setItems(await localRequest<InventoryItem[]>(user, "/local-api/secure/inventory"));

    useEffect(() => {
        load().catch((error) => toast.error(error.message));
    }, [user?.token]);

    const save = async (item: InventoryItem) => {
        const updated = await localRequest<InventoryItem>(user, `/local-api/secure/inventory/${item.id}`, {
            method: "PATCH",
            body: JSON.stringify({ currentStock: item.currentStock, reorderLevel: item.reorderLevel }),
        });
        setItems((prev) => prev.map((entry) => (entry.id === item.id ? updated : entry)));
        toast.success("Inventory updated");
    };

    return (
        <div className="min-h-screen bg-slate-50">
            <DashboardNav />
            <main className="mx-auto max-w-6xl px-4 py-6">
                <div className="mb-6">
                    <p className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white">
                        <Boxes className="h-3.5 w-3.5" />
                        Inventory
                    </p>
                    <h1 className="mt-3 text-3xl font-bold text-slate-900">Stock Control</h1>
                    <p className="mt-1 text-sm text-slate-500">Inventory staff can update stock. Kitchen can view stock but cannot edit.</p>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                    {items.map((item) => {
                        const low = Number(item.currentStock) <= Number(item.reorderLevel);
                        const canEdit = ["admin", "manager", "inventory"].includes(user?.role || "");
                        return (
                            <Card key={item.id} className={low ? "border-amber-300" : ""}>
                                <CardContent className="p-4">
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <p className="font-semibold text-slate-900">{item.name}</p>
                                            <p className="text-sm text-slate-500">{item.category}</p>
                                        </div>
                                        <span className={`rounded-full px-2 py-1 text-xs font-semibold ${low ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-700"}`}>
                                            {low ? "Low stock" : "OK"}
                                        </span>
                                    </div>
                                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                                        <label className="text-sm">
                                            Current stock ({item.unit})
                                            <input
                                                disabled={!canEdit}
                                                type="number"
                                                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
                                                value={item.currentStock}
                                                onChange={(event) => setItems((prev) => prev.map((entry) => entry.id === item.id ? { ...entry, currentStock: Number(event.target.value) } : entry))}
                                            />
                                        </label>
                                        <label className="text-sm">
                                            Reorder level
                                            <input
                                                disabled={!canEdit}
                                                type="number"
                                                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
                                                value={item.reorderLevel}
                                                onChange={(event) => setItems((prev) => prev.map((entry) => entry.id === item.id ? { ...entry, reorderLevel: Number(event.target.value) } : entry))}
                                            />
                                        </label>
                                    </div>
                                    {canEdit ? (
                                        <Button className="mt-4" size="sm" onClick={() => save(item)}>
                                            <Save className="mr-2 h-4 w-4" />
                                            Save
                                        </Button>
                                    ) : null}
                                </CardContent>
                            </Card>
                        );
                    })}
                </div>
            </main>
        </div>
    );
}
