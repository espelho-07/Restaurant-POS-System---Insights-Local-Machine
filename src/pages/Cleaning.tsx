import { DashboardNav } from "@/components/DashboardNav";
import { useAuth } from "@/components/AuthProvider";
import { localRequest } from "@/lib/localApi";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle2, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

interface CleaningTask {
    id: string;
    area: string;
    task: string;
    status: "PENDING" | "IN_PROGRESS" | "DONE";
    assignedTo: string;
    dueShift: string;
}

export default function Cleaning() {
    const { user } = useAuth();
    const [tasks, setTasks] = useState<CleaningTask[]>([]);

    const load = async () => setTasks(await localRequest<CleaningTask[]>(user, "/local-api/secure/cleaning-tasks"));

    useEffect(() => {
        load().catch((error) => toast.error(error.message));
        
        const intervalId = window.setInterval(() => {
            load().catch(() => {});
        }, 4000);
        
        return () => window.clearInterval(intervalId);
    }, [user?.token]);

    const setStatus = async (task: CleaningTask, status: CleaningTask["status"]) => {
        const updated = await localRequest<CleaningTask>(user, `/local-api/secure/cleaning-tasks/${task.id}`, {
            method: "PATCH",
            body: JSON.stringify({ status, assignedTo: user?.fullName || user?.username || "" }),
        });
        setTasks((prev) => prev.map((entry) => (entry.id === task.id ? updated : entry)));
        toast.success("Cleaning task updated");
    };

    return (
        <div className="min-h-screen bg-slate-50">
            <DashboardNav />
            <main className="mx-auto max-w-5xl px-4 py-6">
                <div className="mb-6">
                    <p className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white">
                        <Sparkles className="h-3.5 w-3.5" />
                        Cleaning
                    </p>
                    <h1 className="mt-3 text-3xl font-bold text-slate-900">Cleaning Checklist</h1>
                    <p className="mt-1 text-sm text-slate-500">Cleaning staff only sees assigned housekeeping responsibilities.</p>
                </div>
                <div className="grid gap-4">
                    {tasks.map((task) => (
                        <Card key={task.id}>
                            <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                    <p className="font-semibold text-slate-900">{task.area}</p>
                                    <p className="text-sm text-slate-500">{task.task}</p>
                                    <p className="mt-1 text-xs text-slate-400">{task.dueShift} shift {task.assignedTo ? `- ${task.assignedTo}` : ""}</p>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    <Button variant="outline" size="sm" onClick={() => setStatus(task, "IN_PROGRESS")}>Start</Button>
                                    <Button size="sm" onClick={() => setStatus(task, "DONE")}>
                                        <CheckCircle2 className="mr-2 h-4 w-4" />
                                        Done
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            </main>
        </div>
    );
}
