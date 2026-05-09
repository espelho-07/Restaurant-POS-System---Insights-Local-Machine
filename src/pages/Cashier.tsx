import { DashboardNav } from "@/components/DashboardNav";
import { useRestaurantData } from "@/lib/restaurantData";
import { BillPreview } from "@/components/BillPreview";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { Order } from "@/lib/types";
import { Armchair, FileText, ReceiptIndianRupee, RotateCcw, WalletCards } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export default function Cashier() {
    const { orders, tableSummary, profile, updateOrder, clearTable } = useRestaurantData();
    const [billOrders, setBillOrders] = useState<Order[] | null>(null);
    const [paymentFlow, setPaymentFlow] = useState<{ type: "ORDER" | "TABLE"; id: string } | null>(null);
    const [paymentMethod, setPaymentMethod] = useState<"CASH" | "ONLINE">("CASH");
    const unpaid = orders.filter((order) => order.status !== "COMPLETED" || order.paymentStatus !== "PAID");
    const occupiedTables = tableSummary.filter((table) => table.occupied);

    const confirmPayment = async () => {
        if (!paymentFlow) return;

        let tableId = "";

        if (paymentFlow.type === "ORDER") {
            const order = orders.find(o => o.id === paymentFlow.id);
            tableId = order?.tableId || "";
            await updateOrder(paymentFlow.id, { markPaid: true, paymentMethod });
            toast.success("Order marked as paid");
        } else {
            tableId = paymentFlow.id;
            const tableOrders = tableSummary.find(t => t.tableId === tableId)?.activeOrders || [];
            await Promise.all(tableOrders.map(o => updateOrder(o.id, { markPaid: true, paymentMethod })));
            toast.success(`Table ${tableId} bill settled`);
        }

        const shouldEmpty = window.confirm("Payment successful.\nDo you want to mark the table as Empty now? (This will trigger cleaning)");

        if (shouldEmpty && tableId) {
            await clearTable(tableId, { markPaid: true });
            toast.success(`Table ${tableId} emptied`);
        } else if (tableId) {
            const token = localStorage.getItem("auth-token") || "";
            fetch("/local-api/secure/notifications", {
                method: "POST",
                headers: { "Content-Type": "application/json", "Authorization": `Basic ${token}` },
                body: JSON.stringify({ message: `Table ${tableId} bill paid. Please check if they want anything else.`, targetRole: "waiter" })
            }).catch(() => {});
            toast.info("Waiter notified to check on the table");
        }

        setPaymentFlow(null);
    };

    return (
        <div className="min-h-screen bg-slate-50">
            <DashboardNav />
            <main className="mx-auto max-w-6xl px-4 py-6">
                <div className="mb-6">
                    <p className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white">
                        <WalletCards className="h-3.5 w-3.5" />
                        Cashier
                    </p>
                    <h1 className="mt-3 text-3xl font-bold text-slate-900">Bills & Payments</h1>
                    <p className="mt-1 text-sm text-slate-500">Cashier can see order totals and mark payments, without admin setup access.</p>
                </div>
                <section className="mb-6 rounded-lg border border-slate-200 bg-white p-4">
                    <div className="mb-3 flex items-center gap-2">
                        <Armchair className="h-4 w-4 text-slate-500" />
                        <h2 className="font-semibold text-slate-900">Occupied Tables</h2>
                    </div>
                    {occupiedTables.length === 0 ? (
                        <p className="text-sm text-slate-500">No occupied tables right now.</p>
                    ) : (
                        <div className="grid gap-3 md:grid-cols-3">
                            {occupiedTables.map((table) => (
                                <div key={table.tableId} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                                    <div className="flex items-center justify-between">
                                        <p className="font-semibold text-slate-900">Table {table.tableId}</p>
                                        <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${table.paymentStatus === "PAID" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}`}>
                                            {table.paymentStatus}
                                        </span>
                                    </div>
                                    <p className="mt-2 text-sm text-slate-500">{table.activeOrders.length} active orders - Rs.{Number(table.total || 0).toFixed(0)}</p>
                                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                                        <Button size="sm" variant="outline" onClick={() => setBillOrders(table.activeOrders)}>
                                            <FileText className="mr-2 h-4 w-4" />
                                            Bill
                                        </Button>
                                        <Button size="sm" onClick={() => setPaymentFlow({ type: "TABLE", id: table.tableId })}>
                                            <ReceiptIndianRupee className="mr-2 h-4 w-4" />
                                            Settle Total
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
                <div className="grid gap-4 md:grid-cols-2">
                    {unpaid.map((order) => (
                        <Card key={order.id}>
                            <CardContent className="p-4">
                                <div className="flex items-start justify-between gap-3">
                                    <div>
                                        <p className="font-semibold text-slate-900">Table {order.tableId || "-"}</p>
                                        <p className="text-sm text-slate-500">Order #{order.orderNumber || order.id}</p>
                                    </div>
                                    <p className="text-xl font-bold text-slate-900">Rs.{Number(order.total || 0).toFixed(0)}</p>
                                </div>
                                <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
                                    {order.items.map((item) => `${item.qty}x ${item.name}`).join(", ")}
                                </div>
                                <div className="mt-4 flex items-center justify-between">
                                    <div>
                                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${order.paymentStatus === "PAID" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}`}>
                                            {order.paymentStatus || "UNPAID"}
                                        </span>
                                        {order.paymentUpdatedBy ? (
                                            <p className="mt-2 text-xs text-slate-500">By {order.paymentUpdatedBy}</p>
                                        ) : null}
                                    </div>
                                    {order.paymentStatus === "PAID" ? (
                                        <div className="flex flex-wrap gap-2">
                                            <Button size="sm" variant="outline" onClick={() => setBillOrders([order])}>
                                                <FileText className="mr-2 h-4 w-4" />
                                                Bill
                                            </Button>
                                            <Button size="sm" variant="outline" onClick={() => undoPaid(order.id)}>
                                                <RotateCcw className="mr-2 h-4 w-4" />
                                                Undo Paid
                                            </Button>
                                        </div>
                                    ) : (
                                        <div className="flex flex-wrap gap-2">
                                            <Button size="sm" variant="outline" onClick={() => setBillOrders([order])}>
                                                <FileText className="mr-2 h-4 w-4" />
                                                Bill
                                            </Button>
                                            <Button size="sm" onClick={() => setPaymentFlow({ type: "ORDER", id: order.id })}>
                                                <ReceiptIndianRupee className="mr-2 h-4 w-4" />
                                                Mark Paid
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            </main>
            {billOrders ? (
                <BillPreview
                    orders={billOrders}
                    restaurantName={profile.name}
                    title="Cashier Bill"
                    onClose={() => setBillOrders(null)}
                />
            ) : null}

            {paymentFlow && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
                    <div className="w-full max-w-sm rounded-[24px] bg-white p-6 shadow-2xl">
                        <h2 className="text-xl font-bold text-slate-900">Settle Payment</h2>
                        <p className="mt-1 text-sm text-slate-500">Select payment method received from customer.</p>

                        <div className="mt-5 grid grid-cols-2 gap-3">
                            <button
                                onClick={() => setPaymentMethod("CASH")}
                                className={`rounded-xl border-2 py-3 text-sm font-bold transition-all ${paymentMethod === "CASH" ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`}
                            >
                                Cash
                            </button>
                            <button
                                onClick={() => setPaymentMethod("ONLINE")}
                                className={`rounded-xl border-2 py-3 text-sm font-bold transition-all ${paymentMethod === "ONLINE" ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`}
                            >
                                Online QR
                            </button>
                        </div>

                        {paymentMethod === "ONLINE" && (
                            <div className="mt-5 flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-4">
                                <img src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=upi://pay?pa=restaurant@upi&pn=Restaurant`} alt="UPI QR" className="rounded-lg shadow-sm" />
                                <p className="mt-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Scan to pay with any UPI App</p>
                            </div>
                        )}

                        <div className="mt-6 flex gap-3">
                            <Button variant="outline" className="w-full" onClick={() => setPaymentFlow(null)}>Cancel</Button>
                            <Button className="w-full bg-emerald-600 hover:bg-emerald-500 text-white" onClick={confirmPayment}>
                                Confirm Payment
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
