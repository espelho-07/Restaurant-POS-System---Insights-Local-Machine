import type { Order } from "@/lib/types";
import { X, Printer, ReceiptIndianRupee } from "lucide-react";

interface BillPreviewProps {
    orders: Order[];
    restaurantName: string;
    title?: string;
    onClose: () => void;
}

export function BillPreview({ orders, restaurantName, title = "Bill Preview", onClose }: BillPreviewProps) {
    const billNumber = orders.map((order) => order.orderNumber || order.id).join("-");
    const tableId = orders.find((order) => order.tableId)?.tableId || "-";
    const customerName = orders.find((order) => order.customerName)?.customerName || "Walk-in";
    const foodTotal = orders.reduce((sum, order) => sum + Number(order.foodTotal ?? order.total ?? 0), 0);
    const deliveryCharge = orders.reduce((sum, order) => sum + Number(order.deliveryCharge || 0), 0);
    const grandTotal = orders.reduce((sum, order) => sum + Number(order.total || 0), 0);
    const totalCost = orders.reduce((sum, order) => sum + Number(order.totalCost || 0), 0);
    const grossMargin = grandTotal > 0 ? ((grandTotal - totalCost) / grandTotal) * 100 : 0;
    const allItems = orders.flatMap((order) =>
        order.items.map((item) => ({
            ...item,
            orderNumber: order.orderNumber || order.id,
        })),
    );

    return (
        <div className="fixed inset-0 z-[80] bg-slate-950/55 px-4 py-6 backdrop-blur-sm">
            <div className="mx-auto flex max-h-[calc(100vh-48px)] max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                    <div>
                        <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                            <ReceiptIndianRupee className="h-3.5 w-3.5" />
                            {title}
                        </p>
                        <h2 className="mt-1 text-lg font-bold text-slate-950">Table {tableId} Bill</h2>
                    </div>
                    <button onClick={onClose} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Close bill">
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <div className="overflow-y-auto px-5 py-5">
                    <section className="rounded-lg border border-slate-200 p-5">
                        <div className="flex flex-col items-center justify-center border-b border-dashed border-slate-300 pb-4 text-center">
                            <h3 className="text-xl font-bold uppercase tracking-widest text-slate-950">{restaurantName || "Restaurant"}</h3>
                            <p className="mt-1 font-mono text-[11px] text-slate-500">TAX INVOICE / RECEIPT</p>
                            <div className="mt-3 flex w-full justify-between font-mono text-[11px] text-slate-600">
                                <div className="text-left">
                                    <p>Bill: {billNumber || "Draft"}</p>
                                    <p>{new Date().toLocaleString("en-IN")}</p>
                                </div>
                                <div className="text-right">
                                    <p>Table: {tableId}</p>
                                    <p>{customerName}</p>
                                </div>
                            </div>
                        </div>

                        <div className="mt-5 border-t border-dashed border-slate-300 pt-4">
                            <table className="w-full text-left font-mono text-[13px]">
                                <thead className="border-b border-dashed border-slate-300 text-slate-500">
                                    <tr>
                                        <th className="py-2">ITEM</th>
                                        <th className="py-2 text-right">QTY</th>
                                        <th className="py-2 text-right">RATE</th>
                                        <th className="py-2 text-right">AMT</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100/50">
                                    {allItems.map((item, index) => (
                                        <tr key={`${item.orderNumber}-${item.menuItemId}-${index}`}>
                                            <td className="py-2 pr-2">
                                                <p className="font-semibold text-slate-900">{item.name}</p>
                                                <p className="text-[10px] text-slate-400">#{item.orderNumber}</p>
                                            </td>
                                            <td className="py-2 text-right">{item.qty}</td>
                                            <td className="py-2 text-right">{Number(item.price || 0).toFixed(0)}</td>
                                            <td className="py-2 text-right font-semibold">{(Number(item.price || 0) * Number(item.qty || 0)).toFixed(0)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="mt-4 space-y-1.5 border-t border-dashed border-slate-300 pt-4 font-mono text-[13px] text-slate-600">
                            <div className="flex justify-between">
                                <span>Subtotal</span>
                                <span>{foodTotal.toFixed(0)}</span>
                            </div>
                            <div className="flex justify-between">
                                <span>Delivery/Extra</span>
                                <span>{deliveryCharge.toFixed(0)}</span>
                            </div>
                            <div className="mt-2 flex justify-between border-t border-dashed border-slate-300 pt-2 text-base font-bold text-slate-950">
                                <span>TOTAL (Rs)</span>
                                <span>{grandTotal.toFixed(0)}</span>
                            </div>
                        </div>

                        <div className="mt-6 text-center font-mono text-[11px] text-slate-500">
                            <p>Thank you for visiting {restaurantName}!</p>
                            <p>Please come again.</p>
                        </div>
                    </section>
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-4">
                    <button onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50">
                        Close
                    </button>
                    <button onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800">
                        <Printer className="h-4 w-4" />
                        Print Bill
                    </button>
                </div>
            </div>
        </div>
    );
}

