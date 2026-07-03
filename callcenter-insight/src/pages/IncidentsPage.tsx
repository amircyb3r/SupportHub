import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, CheckCircle, Eye } from "lucide-react";
import { toast } from "sonner";
import { motion } from "framer-motion";

interface Incident {
    id: string;
    issue_type: string;
    city: string;
    center_name: string;
    feedback_count: number;
    status: string;
    created_at: string;
    resolved_at: string;
}

export default function IncidentsPage() {
    const [incidents, setIncidents] = useState<Incident[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedIncident, setSelectedIncident] = useState<any>(null);
    const [modalOpen, setModalOpen] = useState(false);

    const fetchIncidents = async () => {
        try {
            const res = await fetch("/api/incidents");
            const data = await res.json();
            setIncidents(data);
        } catch (err) {
            console.error(err);
            toast.error("خطا در دریافت رخدادها");
        } finally {
            setLoading(false);
        }
    };

    const fetchIncidentDetails = async (id: string) => {
        try {
            const res = await fetch(`/api/incidents/${id}`);
            const data = await res.json();
            setSelectedIncident(data);
            setModalOpen(true);
        } catch (err) {
            toast.error("خطا در دریافت جزئیات");
        }
    };

    const resolveIncident = async (id: string) => {
        try {
            const res = await fetch(`/api/incidents/${id}/resolve`, { method: "POST" });
            if (res.ok) {
                toast.success("رخداد با موفقیت بسته شد");
                fetchIncidents();
            } else {
                toast.error("خطا در بستن رخداد");
            }
        } catch (err) {
            toast.error("خطا در ارتباط با سرور");
        }
    };

    useEffect(() => {
        fetchIncidents();
    }, []);

    const getStatusBadge = (status: string) => {
        if (status === "OPEN") {
            return <Badge className="bg-red-500 text-white animate-pulse">⚠️ باز</Badge>;
        }
        return <Badge className="bg-green-500 text-white">✅ بسته شده</Badge>;
    };

    return (
        <div className="relative min-h-screen p-6">
            <div className="mb-6">
                <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                    <AlertCircle className="w-6 h-6 text-red-500" />
                    مدیریت رخدادهای خودکار (Auto-Incident)
                </h1>
                <p className="text-slate-500 mt-1">رخدادهایی که بر اساس ۵ فیدبک مشابه در یک ساعت ایجاد شده‌اند</p>
            </div>

            {loading ? (
                <div className="flex justify-center py-12">
                    <div className="w-8 h-8 border-4 border-[#0057B8] border-t-transparent rounded-full animate-spin" />
                </div>
            ) : incidents.length === 0 ? (
                <Card className="bg-white/80 backdrop-blur-sm">
                    <CardContent className="py-12 text-center">
                        <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-3" />
                        <p className="text-slate-500">هیچ رخدادی ثبت نشده است</p>
                        <p className="text-xs text-slate-400 mt-1">وقتی ۵ فیدبک مشابه در یک ساعت ثبت شود، اینجا نمایش داده می‌شود</p>
                    </CardContent>
                </Card>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {incidents.map((inc) => (
                        <motion.div
                            key={inc.id}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            className={`rounded-xl overflow-hidden border-2 ${inc.status === "OPEN" ? "border-red-200 bg-red-50/50" : "border-green-200 bg-green-50/50"}`}
                        >
                            <div className="p-4">
                                <div className="flex justify-between items-start mb-3">
                                    <div className="flex items-center gap-2">
                                        {inc.status === "OPEN" ? (
                                            <AlertCircle className="w-5 h-5 text-red-500 animate-pulse" />
                                        ) : (
                                            <CheckCircle className="w-5 h-5 text-green-500" />
                                        )}
                                        <span className="font-bold text-slate-800">{inc.issue_type}</span>
                                        {getStatusBadge(inc.status)}
                                    </div>
                                    <span className="text-xs text-slate-400">
                                        {new Date(inc.created_at).toLocaleString("fa-IR")}
                                    </span>
                                </div>

                                <div className="grid grid-cols-2 gap-3 mb-3">
                                    <div className="bg-white/50 rounded-lg p-2 text-center">
                                        <p className="text-xs text-slate-500">شهر</p>
                                        <p className="font-semibold text-slate-800">{inc.city}</p>
                                    </div>
                                    <div className="bg-white/50 rounded-lg p-2 text-center">
                                        <p className="text-xs text-slate-500">تعداد فیدبک‌ها</p>
                                        <p className="font-bold text-red-600 text-lg">{inc.feedback_count}</p>
                                    </div>
                                </div>

                                {inc.center_name && (
                                    <div className="bg-white/50 rounded-lg p-2 mb-3">
                                        <p className="text-xs text-slate-500">مرکز</p>
                                        <p className="text-sm text-slate-700">{inc.center_name}</p>
                                    </div>
                                )}

                                <div className="flex gap-2 mt-3">
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className="flex-1"
                                        onClick={() => fetchIncidentDetails(inc.id)}
                                    >
                                        <Eye className="w-4 h-4 ml-1" />
                                        مشاهده جزئیات
                                    </Button>
                                    {inc.status === "OPEN" && (
                                        <Button
                                            size="sm"
                                            className="flex-1 bg-green-600 hover:bg-green-700"
                                            onClick={() => resolveIncident(inc.id)}
                                        >
                                            <CheckCircle className="w-4 h-4 ml-1" />
                                            رفع شد
                                        </Button>
                                    )}
                                </div>
                            </div>
                        </motion.div>
                    ))}
                </div>
            )}

            {/* مودال جزئیات */}
            {modalOpen && selectedIncident && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[80vh] overflow-hidden shadow-2xl">
                        <div className="bg-gradient-to-r from-red-500 to-orange-500 p-4 text-white">
                            <div className="flex justify-between items-center">
                                <h3 className="font-bold">جزئیات رخداد</h3>
                                <button onClick={() => setModalOpen(false)} className="text-white/80 hover:text-white">✕</button>
                            </div>
                        </div>
                        <div className="p-4 overflow-y-auto max-h-[calc(80vh-60px)]">
                            <div className="mb-4">
                                <Badge className={selectedIncident.status === "OPEN" ? "bg-red-500" : "bg-green-500"}>
                                    {selectedIncident.status === "OPEN" ? "باز" : "بسته شده"}
                                </Badge>
                            </div>
                            <div className="space-y-3">
                                <div>
                                    <p className="text-xs text-slate-500">نوع مشکل</p>
                                    <p className="font-semibold">{selectedIncident.issue_type}</p>
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <p className="text-xs text-slate-500">شهر</p>
                                        <p>{selectedIncident.city}</p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-slate-500">تعداد فیدبک‌ها</p>
                                        <p className="text-xl font-bold text-red-600">{selectedIncident.feedback_count}</p>
                                    </div>
                                </div>
                                {selectedIncident.center_name && (
                                    <div>
                                        <p className="text-xs text-slate-500">مرکز</p>
                                        <p>{selectedIncident.center_name}</p>
                                    </div>
                                )}
                                <div>
                                    <p className="text-xs text-slate-500 mb-2">لیست فیدبک‌های مرتبط</p>
                                    <div className="space-y-2 max-h-64 overflow-y-auto">
                                        {selectedIncident.feedbacks?.map((fb: any, idx: number) => (
                                            <div key={fb.id} className="bg-slate-50 rounded-lg p-2 text-xs">
                                                <div className="flex justify-between">
                                                    <span className="font-mono">{fb.customer_ip || '-'}</span>
                                                    <span className="text-slate-400">{new Date(fb.created_at).toLocaleString("fa-IR")}</span>
                                                </div>
                                                <p className="text-slate-600 mt-1">{fb.description || '-'}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}