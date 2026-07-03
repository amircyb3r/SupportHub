import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Plus,
  Edit,
  Trash2,
  Link as LinkIcon,
  ExternalLink,
  Megaphone,
  RefreshCw,
  Sparkles,
  Star,
  Clock,
  AlertCircle,
  CheckCircle2,
  Info,
  Zap,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

// ========== پس‌زمینه فضایی (همانند سایر صفحات) ==========
const BackgroundWithRockets = () => (
  <div
    style={{
      position: "fixed",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      zIndex: 0,
      background:
        "linear-gradient(135deg, #FFFFFF 0%, #80B5E0 30%, #0057B8 60%, #FF7A00 85%, #FFB347 100%)",
      overflow: "hidden",
    }}
  >
    {[...Array(40)].map((_, i) => (
      <div
        key={i}
        style={{
          position: "absolute",
          width: `${Math.random() * 2 + 1}px`,
          height: `${Math.random() * 2 + 1}px`,
          backgroundColor: `rgba(255, 255, 255, ${0.3 + Math.random() * 0.5})`,
          borderRadius: "50%",
          left: `${Math.random() * 100}%`,
          top: `${Math.random() * 100}%`,
          animation: `twinkle ${2 + Math.random() * 3}s ease-in-out infinite`,
        }}
      />
    ))}
    <div style={{ position: "absolute", fontSize: "24px", left: "5%", top: "15%", animation: "flyRight 8s linear infinite", opacity: 0.5 }}>🚀</div>
    <div style={{ position: "absolute", fontSize: "20px", left: "88%", top: "55%", animation: "flyLeft 10s linear infinite", opacity: 0.5 }}>🛸</div>
    <div style={{ position: "absolute", fontSize: "22px", left: "15%", top: "75%", animation: "flyUp 9s linear infinite", opacity: 0.5 }}>📡</div>
    <div style={{ position: "absolute", fontSize: "18px", left: "75%", top: "25%", animation: "flyDown 11s linear infinite", opacity: 0.5 }}>🚀</div>
    <div style={{ position: "absolute", fontSize: "26px", left: "45%", top: "85%", animation: "flyRight 12s linear infinite", opacity: 0.5 }}>🌐</div>
    <style>{`
      @keyframes flyRight { 0% { transform: translateX(0); opacity: 0.5; } 100% { transform: translateX(200px); opacity: 0; } }
      @keyframes flyLeft { 0% { transform: translateX(0); opacity: 0.5; } 100% { transform: translateX(-200px); opacity: 0; } }
      @keyframes flyUp { 0% { transform: translateY(0); opacity: 0.5; } 100% { transform: translateY(-160px); opacity: 0; } }
      @keyframes flyDown { 0% { transform: translateY(0); opacity: 0.5; } 100% { transform: translateY(160px); opacity: 0; } }
      @keyframes twinkle { 0%, 100% { opacity: 0.1; } 50% { opacity: 0.5; } }
    `}</style>
  </div>
);

// ========== انواع داده ==========
interface Announcement {
  id: string;
  title: string;
  content: string;
  type: "info" | "warning" | "error" | "success";
  createdAt: string;
}

interface QuickLink {
  id: string;
  title: string;
  url: string;
}

const STORAGE_KEYS = {
  ANNOUNCEMENTS: "supportHub_announcements",
  QUICK_LINKS: "supportHub_quickLinks",
};

const defaultAnnouncements: Announcement[] = [
  {
    id: "1",
    title: "⚠️ اختلال در سرویس ADSL منطقه تهران",
    content: "از ساعت ۱۰ صبح امروز، اختلال در برخی نقاط تهران گزارش شده است. تیم NOC در حال بررسی است.",
    type: "warning",
    createdAt: new Date().toISOString(),
  },
  {
    id: "2",
    title: "✨ بروزرسانی پنل کاربری",
    content: "نسخه جدید پنل کاربری با قابلیت‌های بیشتر فردا فعال می‌شود.",
    type: "info",
    createdAt: new Date().toISOString(),
  },
  {
    id: "3",
    title: "🔴 پایان کار سامانه قدیمی",
    content: "از تاریخ ۱۴۰۵/۰۴/۰۱ سامانه قبلی غیرفعال خواهد شد. لطفاً اطلاعات خود را منتقل کنید.",
    type: "error",
    createdAt: new Date().toISOString(),
  },
];

const defaultQuickLinks: QuickLink[] = [
  { id: "1", title: "🌐 پنل NOC", url: "https://noc.shatel.ir" },
  { id: "2", title: "🎫 سیستم تیکتینگ", url: "https://ticket.shatel.ir" },
  { id: "3", title: "📄 دانلود فرم‌های پشتیبانی", url: "/forms" },
  { id: "4", title: "🛠️ راهنمای عیب‌یابی مودم", url: "https://help.shatel.ir/modem" },
];

// ========== توابع کمکی ==========
const isNew = (dateStr: string): boolean => {
  const diffHours = (new Date().getTime() - new Date(dateStr).getTime()) / (1000 * 60 * 60);
  return diffHours < 24;
};

const getTypeConfig = (type: string) => {
  switch (type) {
    case "warning":
      return {
        icon: <AlertCircle className="w-5 h-5" />,
        bgGradient: "from-amber-50 to-amber-100/50",
        borderColor: "border-amber-400",
        textColor: "text-amber-800",
        badgeColor: "bg-amber-100 text-amber-700",
        pulseEffect: "animate-pulse",
      };
    case "error":
      return {
        icon: <AlertCircle className="w-5 h-5" />,
        bgGradient: "from-red-50 to-red-100/50",
        borderColor: "border-red-400",
        textColor: "text-red-800",
        badgeColor: "bg-red-100 text-red-700",
        pulseEffect: "animate-pulse",
      };
    case "success":
      return {
        icon: <CheckCircle2 className="w-5 h-5" />,
        bgGradient: "from-green-50 to-green-100/50",
        borderColor: "border-green-400",
        textColor: "text-green-800",
        badgeColor: "bg-green-100 text-green-700",
        pulseEffect: "",
      };
    default:
      return {
        icon: <Info className="w-5 h-5" />,
        bgGradient: "from-blue-50 to-blue-100/50",
        borderColor: "border-blue-400",
        textColor: "text-blue-800",
        badgeColor: "bg-blue-100 text-blue-700",
        pulseEffect: "",
      };
  }
};

export default function AnnouncementsPage() {
  const { role } = useAuth();
  const isSupervisor = role === "shiftlead";

  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [quickLinks, setQuickLinks] = useState<QuickLink[]>([]);
  const [editingAnnouncement, setEditingAnnouncement] = useState<Announcement | null>(null);
  const [editingLink, setEditingLink] = useState<QuickLink | null>(null);
  const [openDialog, setOpenDialog] = useState<"announcement" | "link" | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadData = () => {
    const storedAnn = localStorage.getItem(STORAGE_KEYS.ANNOUNCEMENTS);
    const storedLinks = localStorage.getItem(STORAGE_KEYS.QUICK_LINKS);
    setAnnouncements(storedAnn ? JSON.parse(storedAnn) : defaultAnnouncements);
    setQuickLinks(storedLinks ? JSON.parse(storedLinks) : defaultQuickLinks);
  };

  useEffect(() => {
    loadData();
  }, []);

  const saveAnnouncements = (newAnn: Announcement[]) => {
    localStorage.setItem(STORAGE_KEYS.ANNOUNCEMENTS, JSON.stringify(newAnn));
    setAnnouncements(newAnn);
  };
  const saveQuickLinks = (newLinks: QuickLink[]) => {
    localStorage.setItem(STORAGE_KEYS.QUICK_LINKS, JSON.stringify(newLinks));
    setQuickLinks(newLinks);
  };

  // مدیریت اطلاعیه‌ها
  const handleAddAnnouncement = (data: Omit<Announcement, "id" | "createdAt">) => {
    const newAnn: Announcement = {
      ...data,
      id: Date.now().toString(),
      createdAt: new Date().toISOString(),
    };
    saveAnnouncements([newAnn, ...announcements]);
    toast.success("اطلاعیه با موفقیت اضافه شد");
    setOpenDialog(null);
  };
  const handleUpdateAnnouncement = (data: Partial<Announcement>) => {
    if (!editingAnnouncement) return;
    const updated = announcements.map((a) =>
      a.id === editingAnnouncement.id ? { ...a, ...data } : a
    );
    saveAnnouncements(updated);
    toast.success("اطلاعیه ویرایش شد");
    setEditingAnnouncement(null);
    setOpenDialog(null);
  };
  const handleDeleteAnnouncement = (id: string) => {
    if (confirm("آیا از حذف این اطلاعیه اطمینان دارید؟")) {
      saveAnnouncements(announcements.filter((a) => a.id !== id));
      toast.success("اطلاعیه حذف شد");
    }
  };

  // مدیریت لینک‌ها
  const handleAddLink = (data: Omit<QuickLink, "id">) => {
    const newLink: QuickLink = { ...data, id: Date.now().toString() };
    saveQuickLinks([...quickLinks, newLink]);
    toast.success("لینک با موفقیت اضافه شد");
    setOpenDialog(null);
  };
  const handleUpdateLink = (data: Partial<QuickLink>) => {
    if (!editingLink) return;
    const updated = quickLinks.map((l) =>
      l.id === editingLink.id ? { ...l, ...data } : l
    );
    saveQuickLinks(updated);
    toast.success("لینک ویرایش شد");
    setEditingLink(null);
    setOpenDialog(null);
  };
  const handleDeleteLink = (id: string) => {
    if (confirm("آیا از حذف این لینک اطمینان دارید؟")) {
      saveQuickLinks(quickLinks.filter((l) => l.id !== id));
      toast.success("لینک حذف شد");
    }
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    loadData();
    setTimeout(() => setIsRefreshing(false), 600);
    toast.info("داده‌ها به‌روزرسانی شدند");
  };

  // ========== فرم‌ها ==========
  const AnnouncementForm = ({ onSave, initial }: { onSave: (data: any) => void; initial?: Announcement }) => {
    const [title, setTitle] = useState(initial?.title || "");
    const [content, setContent] = useState(initial?.content || "");
    const [type, setType] = useState<Announcement["type"]>(initial?.type || "info");
    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if (!title.trim() || !content.trim()) return toast.error("عنوان و متن اجباری است");
      onSave({ title, content, type });
    };
    return (
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input placeholder="عنوان اطلاعیه" value={title} onChange={e => setTitle(e.target.value)} />
        <Textarea placeholder="متن اطلاعیه" rows={4} value={content} onChange={e => setContent(e.target.value)} />
        <select className="w-full p-2 border rounded" value={type} onChange={e => setType(e.target.value as any)}>
          <option value="info">ℹ️ اطلاعیه (آبی)</option>
          <option value="warning">⚠️ هشدار (نارنجی)</option>
          <option value="error">🔴 اخطار (قرمز)</option>
          <option value="success">✅ موفقیت (سبز)</option>
        </select>
        <Button type="submit" className="w-full">ذخیره</Button>
      </form>
    );
  };

  const QuickLinkForm = ({ onSave, initial }: { onSave: (data: any) => void; initial?: QuickLink }) => {
    const [title, setTitle] = useState(initial?.title || "");
    const [url, setUrl] = useState(initial?.url || "");
    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if (!title.trim() || !url.trim()) return toast.error("عنوان و آدرس اجباری است");
      onSave({ title, url });
    };
    return (
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input placeholder="عنوان لینک" value={title} onChange={e => setTitle(e.target.value)} />
        <Input placeholder="آدرس (مثال: https://...)" value={url} onChange={e => setUrl(e.target.value)} />
        <Button type="submit" className="w-full">ذخیره</Button>
      </form>
    );
  };

  return (
    <TooltipProvider>
      <>
        <BackgroundWithRockets />
        <div className="relative z-10 container mx-auto p-4 md:p-6 space-y-6">
          {/* Header with gradient */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 p-5 text-white shadow-xl"
          >
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.15),transparent_70%)]" />
            <div className="relative flex justify-between items-center flex-wrap gap-3">
              <div className="flex items-center gap-3">
                <div className="bg-white/20 p-2.5 rounded-xl backdrop-blur">
                  <Megaphone className="w-6 h-6" />
                </div>
                <div>
                  <h1 className="text-xl md:text-2xl font-bold">📢 اطلاعیه‌ها و موارد پرکاربرد</h1>
                  <p className="text-white/70 text-sm mt-0.5">آخرین اخبار، اختلالات و لینک‌های مفید</p>
                </div>
              </div>
              <div className="flex gap-2">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="outline" size="sm" onClick={handleRefresh} disabled={isRefreshing} className="bg-white/10 text-white border-white/20 hover:bg-white/20">
                      <RefreshCw className={`w-4 h-4 ml-1 ${isRefreshing ? "animate-spin" : ""}`} />
                      به‌روزرسانی
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>بارگذاری مجدد اطلاعیه‌ها</TooltipContent>
                </Tooltip>
                {isSupervisor && (
                  <>
                    <Dialog open={openDialog === "announcement"} onOpenChange={(open) => setOpenDialog(open ? "announcement" : null)}>
                      <DialogTrigger asChild>
                        <Button className="bg-[#0057B8] hover:bg-[#0057B8]/90 text-white">
                          <Plus className="w-4 h-4 ml-1" />
                          اطلاعیه جدید
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader><DialogTitle>افزودن اطلاعیه جدید</DialogTitle></DialogHeader>
                        <AnnouncementForm onSave={handleAddAnnouncement} />
                      </DialogContent>
                    </Dialog>
                    <Dialog open={openDialog === "link"} onOpenChange={(open) => setOpenDialog(open ? "link" : null)}>
                      <DialogTrigger asChild>
                        <Button variant="outline" className="border-[#FF7A00] text-[#FF7A00] hover:bg-[#FF7A00]/10">
                          <Plus className="w-4 h-4 ml-1" />
                          لینک جدید
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader><DialogTitle>افزودن لینک پرکاربرد</DialogTitle></DialogHeader>
                        <QuickLinkForm onSave={handleAddLink} />
                      </DialogContent>
                    </Dialog>
                  </>
                )}
              </div>
            </div>
          </motion.div>

          {/* Tabs with modern design */}
          <Tabs defaultValue="announcements" className="w-full">
            <TabsList className="grid w-full max-w-md grid-cols-2 bg-white/50 backdrop-blur-sm p-1 rounded-xl">
              <TabsTrigger value="announcements" className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
                📢 اطلاعیه‌ها
              </TabsTrigger>
              <TabsTrigger value="quicklinks" className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
                🔗 لینک‌های پرکاربرد
              </TabsTrigger>
            </TabsList>

            {/* Announcements Tab */}
            <TabsContent value="announcements" className="space-y-4 mt-6">
              <AnimatePresence mode="wait">
                {announcements.length === 0 ? (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <Card className="bg-white/60 backdrop-blur-sm border border-dashed border-slate-300">
                      <CardContent className="p-12 text-center">
                        <Megaphone className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                        <p className="text-slate-500">هیچ اطلاعیه‌ای وجود ندارد</p>
                        {isSupervisor && (
                          <Button variant="link" onClick={() => setOpenDialog("announcement")} className="mt-2 text-[#0057B8]">
                            اولین اطلاعیه را اضافه کنید
                          </Button>
                        )}
                      </CardContent>
                    </Card>
                  </motion.div>
                ) : (
                  <div className="space-y-4">
                    {announcements.map((ann, idx) => {
                      const typeConfig = getTypeConfig(ann.type);
                      const isNewAnnouncement = isNew(ann.createdAt);
                      return (
                        <motion.div
                          key={ann.id}
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: idx * 0.05, duration: 0.3 }}
                          whileHover={{ scale: 1.01, transition: { duration: 0.2 } }}
                        >
                          <Card className={`overflow-hidden border-r-4 ${typeConfig.borderColor} bg-gradient-to-r ${typeConfig.bgGradient} backdrop-blur-sm shadow-sm hover:shadow-md transition-all duration-300`}>
                            <CardHeader className="pb-2">
                              <div className="flex justify-between items-start flex-wrap gap-2">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <div className={`p-1.5 rounded-full ${typeConfig.badgeColor}`}>
                                    {typeConfig.icon}
                                  </div>
                                  <CardTitle className="text-base font-bold">{ann.title}</CardTitle>
                                  {isNewAnnouncement && (
                                    <Badge className="bg-emerald-500 text-white text-[10px] animate-pulse">
                                      <Sparkles className="w-3 h-3 ml-0.5" />
                                      جدید
                                    </Badge>
                                  )}
                                  <Badge variant="outline" className="text-[10px] bg-white/50">
                                    <Clock className="w-3 h-3 ml-1" />
                                    {new Date(ann.createdAt).toLocaleDateString("fa-IR")}
                                  </Badge>
                                </div>
                                {isSupervisor && (
                                  <div className="flex gap-1">
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => { setEditingAnnouncement(ann); setOpenDialog("announcement"); }}>
                                          <Edit className="w-3 h-3" />
                                        </Button>
                                      </TooltipTrigger>
                                      <TooltipContent>ویرایش</TooltipContent>
                                    </Tooltip>
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <Button size="icon" variant="ghost" className="h-7 w-7 text-red-500 hover:text-red-700" onClick={() => handleDeleteAnnouncement(ann.id)}>
                                          <Trash2 className="w-3 h-3" />
                                        </Button>
                                      </TooltipTrigger>
                                      <TooltipContent>حذف</TooltipContent>
                                    </Tooltip>
                                  </div>
                                )}
                              </div>
                            </CardHeader>
                            <CardContent>
                              <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">{ann.content}</p>
                            </CardContent>
                          </Card>
                        </motion.div>
                      );
                    })}
                  </div>
                )}
              </AnimatePresence>
            </TabsContent>

            {/* Quick Links Tab */}
            <TabsContent value="quicklinks" className="mt-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {quickLinks.map((link, idx) => (
                  <motion.div
                    key={link.id}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: idx * 0.05, duration: 0.2 }}
                    whileHover={{ y: -4, transition: { duration: 0.2 } }}
                  >
                    <Card className="group overflow-hidden hover:shadow-xl transition-all duration-300 bg-white/80 backdrop-blur-sm border border-slate-200">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0057B8]/10 to-[#FF7A00]/10 flex items-center justify-center group-hover:scale-110 transition-transform">
                              <LinkIcon className="w-5 h-5 text-[#0057B8]" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h3 className="font-semibold text-slate-800 text-sm truncate">{link.title}</h3>
                              <a
                                href={link.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs text-blue-600 hover:underline flex items-center gap-1 truncate"
                              >
                                {link.url.length > 40 ? link.url.slice(0, 40) + "..." : link.url}
                                <ExternalLink className="w-3 h-3 shrink-0" />
                              </a>
                            </div>
                          </div>
                          {isSupervisor && (
                            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => { setEditingLink(link); setOpenDialog("link"); }}>
                                    <Edit className="w-3 h-3" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>ویرایش لینک</TooltipContent>
                              </Tooltip>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button size="icon" variant="ghost" className="h-7 w-7 text-red-500" onClick={() => handleDeleteLink(link.id)}>
                                    <Trash2 className="w-3 h-3" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>حذف لینک</TooltipContent>
                              </Tooltip>
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>
            </TabsContent>
          </Tabs>

          {/* Edit Dialogs */}
          {isSupervisor && editingAnnouncement && openDialog === "announcement" && (
            <Dialog open={!!editingAnnouncement} onOpenChange={() => { setEditingAnnouncement(null); setOpenDialog(null); }}>
              <DialogContent>
                <DialogHeader><DialogTitle>ویرایش اطلاعیه</DialogTitle></DialogHeader>
                <AnnouncementForm initial={editingAnnouncement} onSave={handleUpdateAnnouncement} />
              </DialogContent>
            </Dialog>
          )}

          {isSupervisor && editingLink && openDialog === "link" && (
            <Dialog open={!!editingLink} onOpenChange={() => { setEditingLink(null); setOpenDialog(null); }}>
              <DialogContent>
                <DialogHeader><DialogTitle>ویرایش لینک پرکاربرد</DialogTitle></DialogHeader>
                <QuickLinkForm initial={editingLink} onSave={handleUpdateLink} />
              </DialogContent>
            </Dialog>
          )}
        </div>
      </>
    </TooltipProvider>
  );
}