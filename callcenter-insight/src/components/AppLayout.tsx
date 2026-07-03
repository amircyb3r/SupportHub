// src/components/AppLayout.tsx

import { ReactNode, useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useSocket } from "@/hooks/useSocket";
import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import {
  Headset,
  LayoutDashboard,
  MessageSquarePlus,
  List,
  BarChart3,
  LogOut,
  ChevronRight,
  ChevronLeft,
  Settings2,
  FileSpreadsheet,
  Bell,
  User,
  Bot,
  Vote,
  Menu,
  X,
  Sun,
  Moon,
  Activity,
  Clock,
  Shield,
  Crown,
  Sparkles,
  Zap,
  MessageCircle,
  Radio,
  Network,
  Gauge, // 🆕 آیکون برای آنالیزگر کیو
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import ProfileEditor from "@/components/profile/ProfileEditor";

interface NavItem {
  label: string;
  path: string;
  icon: ReactNode;
  description?: string;
  badge?: string;
}

const BackgroundWithRockets = () => (
  <div className="fixed inset-0 -z-10 overflow-hidden">
    <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-indigo-900 to-purple-900" />
    {[...Array(60)].map((_, i) => (
      <div
        key={i}
        className="absolute rounded-full bg-white"
        style={{
          width: Math.random() * 2 + 1,
          height: Math.random() * 2 + 1,
          left: Math.random() * 100 + "%",
          top: Math.random() * 100 + "%",
          opacity: 0.2 + Math.random() * 0.5,
          animation: `float ${2 + Math.random() * 4}s ease-in-out infinite`,
        }}
      />
    ))}
    <div className="absolute text-2xl left-[5%] top-[15%] animate-flyRight opacity-30">🚀</div>
    <div className="absolute text-xl left-[88%] top-[55%] animate-flyLeft opacity-30">🛸</div>
    <div className="absolute text-xl left-[15%] top-[75%] animate-flyUp opacity-30">📡</div>
    <div className="absolute text-lg left-[75%] top-[25%] animate-flyDown opacity-30">🚀</div>
    <div className="absolute text-2xl left-[45%] top-[85%] animate-flyRight opacity-30">🌐</div>
    <style>{`
      @keyframes float { 0%,100% { transform: translateY(0px) translateX(0px); } 50% { transform: translateY(-15px) translateX(8px); } }
      @keyframes flyRight { 0% { transform: translateX(0); opacity: 0.3; } 100% { transform: translateX(200px); opacity: 0; } }
      @keyframes flyLeft { 0% { transform: translateX(0); opacity: 0.3; } 100% { transform: translateX(-200px); opacity: 0; } }
      @keyframes flyUp { 0% { transform: translateY(0); opacity: 0.3; } 100% { transform: translateY(-160px); opacity: 0; } }
      @keyframes flyDown { 0% { transform: translateY(0); opacity: 0.3; } 100% { transform: translateY(160px); opacity: 0; } }
    `}</style>
  </div>
);

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "صبح بخیر ☀️";
  if (hour < 18) return "بعدازظهر بخیر 🌤️";
  return "شب بخیر 🌙";
};

const getAvatarColor = (role?: string) => {
  if (role === "shiftlead") return "from-amber-500 to-orange-600 ring-amber-400";
  return "from-blue-500 to-cyan-600 ring-blue-400";
};

const getRoleTitle = (role?: string) => {
  if (role === "shiftlead") return "سرشیفت فنی";
  return "کارشناس فنی";
};

const getRoleIcon = (role?: string) => {
  if (role === "shiftlead") return <Crown className="w-3.5 h-3.5" />;
  return <Sparkles className="w-3.5 h-3.5" />;
};

const chatNavItem: NavItem = {
  label: "شاتل چت",
  path: "/chat",
  icon: <MessageCircle className="w-5 h-5" />,
  description: "ارتباط سریع با تیم",
};

const nocToolNavItem: NavItem = {
  label: "استعلام مراکز",
  path: "/noc-tool",
  icon: <Radio className="w-5 h-5" />,
  description: "بررسی وضعیت مراکز مخابراتی",
  badge: "NOC",
};

const networkToolsNavItem: NavItem = {
  label: "ابزارهای شبکه",
  path: "/network-tools",
  icon: <Network className="w-5 h-5" />,
  description: "Ping، Trace، DNS، Whois و بیشتر",
  badge: "NET",
};

const queueDashboardNavItem: NavItem = {
  label: "آنالیزگر کیو",
  path: "/queue-dashboard",
  icon: <Gauge className="w-5 h-5" />,
  description: "داشبورد لحظه‌ای صف‌ها",
  badge: "Live",
};

const agentNav: NavItem[] = [
  { label: "داشبورد", path: "/", icon: <LayoutDashboard className="w-5 h-5" />, description: "نمایش وضعیت کلی" },
  chatNavItem,
  nocToolNavItem,
  networkToolsNavItem,
  queueDashboardNavItem, // 🆕 اضافه شد
  { label: "ثبت فیدبک", path: "/feedback", icon: <MessageSquarePlus className="w-5 h-5" />, description: "ثبت مشکل مشتریان" },
  { label: "اطلاعیه‌ها", path: "/announcements", icon: <Bell className="w-5 h-5" />, description: "مشاهده اعلان‌ها" },
  { label: "دستیار شبکه", path: "/network-ai", icon: <Bot className="w-5 h-5" />, description: "مشاوره هوشمند", badge: "AI" },
  { label: "نظرسنجی", path: "/polls", icon: <Vote className="w-5 h-5" />, description: "نظرسنجی تیم" },
];

const shiftLeadNav: NavItem[] = [
  { label: "داشبورد وضعیت", path: "/", icon: <LayoutDashboard className="w-5 h-5" />, description: "نمایش وضعیت کلی" },
  chatNavItem,
  nocToolNavItem,
  networkToolsNavItem,
  queueDashboardNavItem, // 🆕 اضافه شد
  { label: "فیدبک زنده", path: "/live-feedback", icon: <Zap className="w-5 h-5" />, description: "فیدبک‌های لحظه‌ای", badge: "Live" },
  { label: "تحلیل و نمودار", path: "/analytics", icon: <BarChart3 className="w-5 h-5" />, description: "تحلیل داده‌ها" },
  { label: "مدیریت فاز", path: "/phases", icon: <Settings2 className="w-5 h-5" />, description: "مدیریت فازهای کاری" },
  { label: "تحلیل اکسل", path: "/excel-analytics", icon: <FileSpreadsheet className="w-5 h-5" />, description: "خروجی اکسل" },
  { label: "اطلاعیه‌ها", path: "/announcements", icon: <Bell className="w-5 h-5" />, description: "مشاهده اعلان‌ها" },
  { label: "دستیار شبکه", path: "/network-ai", icon: <Bot className="w-5 h-5" />, description: "مشاوره هوشمند", badge: "AI" },
  { label: "نظرسنجی", path: "/polls", icon: <Vote className="w-5 h-5" />, description: "نظرسنجی تیم" },
];

const ROCKET_BACKGROUND_PATHS = ["/polls", "/network-ai"];

export default function AppLayout({ children }: { children: ReactNode }) {
  const { user, role, profile, signOut, refreshProfile } = useAuth();
  const { socket, isConnected: socketConnected } = useSocket();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [ripple, setRipple] = useState<{ x: number; y: number } | null>(null);
  const [showProfileEditor, setShowProfileEditor] = useState(false);
  const [userStatus, setUserStatus] = useState<"online" | "offline" | "idle">("offline");
  const [isIdle, setIsIdle] = useState(false);

  // ── وضعیت آنلاین از Socket ──
  useEffect(() => {
    if (!socket || !socketConnected) return;

    const handleUsersOnline = (users: string[]) => {
      if (user?.id && users.includes(user.id)) {
        setUserStatus("online");
      } else {
        setUserStatus("offline");
      }
    };

    socket.on("users_online", handleUsersOnline);
    socket.on("user_status", (data: { userId: string; status: string }) => {
      if (data.userId === user?.id) {
        setUserStatus(data.status as "online" | "offline" | "idle");
      }
    });

    return () => {
      socket.off("users_online", handleUsersOnline);
      socket.off("user_status");
    };
  }, [socket, socketConnected, user?.id]);

  // ── تشخیص Idle ──
  useEffect(() => {
    let idleTimer: NodeJS.Timeout | null = null;

    const resetIdleTimer = () => {
      if (idleTimer) clearTimeout(idleTimer);
      setIsIdle(false);
      idleTimer = setTimeout(() => {
        setIsIdle(true);
        if (socket && socketConnected && user?.id) {
          socket.emit("user_status", { userId: user.id, status: "idle" });
        }
      }, 5 * 60 * 1000); // 5 دقیقه
    };

    const events = ["mousemove", "mousedown", "keydown", "scroll", "touchstart"];
    events.forEach((event) => document.addEventListener(event, resetIdleTimer));
    resetIdleTimer();

    return () => {
      events.forEach((event) => document.removeEventListener(event, resetIdleTimer));
      if (idleTimer) clearTimeout(idleTimer);
    };
  }, [socket, socketConnected, user?.id]);

  // ── ترکیب وضعیت ──
  const finalStatus = isIdle ? "idle" : userStatus;
  const statusColors = {
    online: "bg-emerald-500",
    offline: "bg-gray-400",
    idle: "bg-amber-500",
  };

  const shouldShowRocketBackground = ROCKET_BACKGROUND_PATHS.includes(location.pathname);
  const isChatPage = location.pathname.startsWith("/chat");
  const isNocToolPage = location.pathname === "/noc-tool";
  const isNetworkToolsPage = location.pathname === "/network-tools";
  const isQueueDashboardPage = location.pathname === "/queue-dashboard"; // برای تشخیص صفحه کیو

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [isDarkMode]);

  const handleRipple = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setRipple({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    setTimeout(() => setRipple(null), 600);
  };

  const nav = role === "shiftlead" ? shiftLeadNav : agentNav;
  const isShiftLead = role === "shiftlead";
  const greeting = getGreeting();
  const roleTitle = getRoleTitle(role);
  const roleIcon = getRoleIcon(role);
  
  // ── اطلاعات کاربر از profile ──
  const userInitial = profile?.full_name?.charAt(0) || profile?.email?.charAt(0) || "ک";
  const userName = profile?.full_name?.split(" ")[0] || profile?.email?.split("@")[0] || "کاربر";
  const avatarColor = getAvatarColor(role);
  const avatarUrl = profile?.avatar_url || null;
  const statusText = profile?.status_text || null;

  // 🔥 تابع ساخت آدرس کامل تصویر
  const getImageUrl = (path: string | null | undefined) => {
    if (!path) return null;
    if (path.startsWith("http://") || path.startsWith("https://")) {
      return path;
    }
    if (path.startsWith("/uploads")) {
      return path;
    }
    return `/${path}`;
  };

  const formattedTime = currentTime.toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" });
  const formattedDate = currentTime.toLocaleDateString("fa-IR", { weekday: "long", year: "numeric", month: "long", day: "numeric" });

  return (
    <>
      {shouldShowRocketBackground && <BackgroundWithRockets />}

      <div
        className={cn(
          "flex h-screen overflow-hidden transition-colors duration-300",
          shouldShowRocketBackground
            ? "bg-transparent"
            : "bg-gradient-to-br from-slate-100 via-blue-50 to-indigo-100 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900"
        )}
      >
        {/* ─── Sidebar Desktop ─── */}
        <aside
          className={cn(
            "hidden md:flex flex-col flex-shrink-0 transition-all duration-300 h-screen z-30 shadow-2xl",
            "bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900",
            collapsed ? "w-20" : "w-64"
          )}
        >
          {/* Logo */}
          <div
            className={cn(
              "flex items-center border-b border-white/10 py-5 transition-all duration-300 flex-shrink-0",
              collapsed ? "justify-center px-2" : "justify-between px-5"
            )}
          >
            <div className="flex items-center gap-3">
              <div className="relative group">
                <div className="absolute inset-0 bg-gradient-to-r from-shatel-orange to-amber-500 rounded-xl blur-lg opacity-50 group-hover:opacity-75 transition-opacity duration-300" />
                <div className="relative w-10 h-10 rounded-xl bg-gradient-to-r from-shatel-orange to-amber-500 flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform duration-300">
                  <Headset className="w-5 h-5 text-white" />
                </div>
              </div>
              {!collapsed && (
                <div className="flex flex-col">
                  <span className="font-bold text-lg text-white tracking-wide">SupportHub</span>
                  <span className="text-[10px] text-slate-400">مدیریت حرفه‌ای تیم</span>
                </div>
              )}
            </div>
          </div>

          {/* Nav */}
          <nav className="flex-1 py-6 space-y-1.5 px-3 overflow-y-auto">
            {nav.map((item) => {
              const isActive = location.pathname === item.path || (item.path === "/chat" && isChatPage);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={cn(
                    "group relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 overflow-hidden",
                    isActive
                      ? "bg-gradient-to-r from-shatel-blue to-blue-600 text-white shadow-lg shadow-blue-500/20"
                      : "text-slate-400 hover:text-white hover:bg-white/10",
                    "hover:translate-x-1",
                    item.path === "/chat" && !isActive && "hover:bg-gradient-to-r hover:from-emerald-500/20 hover:to-blue-500/20"
                  )}
                >
                  {!isActive && (
                    <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-gradient-to-r from-white/5 to-transparent" />
                  )}
                  <div className={cn("transition-all duration-200 relative z-10", isActive && "scale-110")}>{item.icon}</div>
                  {!collapsed && (
                    <div className="flex-1 flex items-center justify-between relative z-10">
                      <span className="group-hover:translate-x-1 transition-transform duration-200">{item.label}</span>
                      {item.badge && (
                        <Badge
                          className={cn(
                            "text-[10px] border-0 transition-all duration-200",
                            isActive
                              ? "bg-white/20 text-white"
                              : "bg-amber-500/20 text-amber-400 group-hover:bg-amber-500/30"
                          )}
                        >
                          {item.badge}
                        </Badge>
                      )}
                    </div>
                  )}
                  {collapsed && item.badge && (
                    <Badge className="absolute top-0 right-0 text-[8px] px-1 py-0 bg-amber-500 text-white z-10">
                      {item.badge}
                    </Badge>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* User Section */}
          <div className="border-t border-white/10 p-4 space-y-4 bg-white/5 backdrop-blur-sm flex-shrink-0">
            {!collapsed && (
              <div className="relative group">
                <div className="absolute inset-0 bg-gradient-to-r from-white/5 to-transparent rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                <div className="relative flex items-center gap-3 p-3 rounded-xl bg-white/5 group-hover:bg-white/10 transition-all duration-300">
                  <div className="relative">
                    <div className="absolute inset-0 rounded-full bg-gradient-to-r from-shatel-orange to-amber-500 blur-md opacity-50 group-hover:opacity-100 transition-opacity duration-300" />
                    <Avatar className="h-12 w-12 ring-2 ring-slate-600 group-hover:ring-slate-500 transition-all duration-300">
                      {avatarUrl ? (
                        <AvatarImage src={getImageUrl(avatarUrl)} alt={userName} className="object-cover" />
                      ) : (
                        <AvatarFallback
                          className={cn("bg-gradient-to-r text-white text-base font-bold", avatarColor)}
                        >
                          {userInitial}
                        </AvatarFallback>
                      )}
                    </Avatar>
                    <div
                      className={`absolute -bottom-1 -right-1 rounded-full p-0.5 border-2 border-slate-900 ${statusColors[finalStatus]}`}
                    >
                      <div
                        className={`w-2 h-2 rounded-full ${finalStatus === "online" ? "animate-pulse" : ""}`}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold text-white truncate">{userName}</span>
                      {roleIcon}
                    </div>
                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                      {isShiftLead ? <Shield className="w-3 h-3" /> : <Headset className="w-3 h-3" />}
                      {roleTitle}
                    </span>
                    <span className="text-[9px] text-slate-500 mt-0.5">{statusText || greeting}</span>
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={(e) => {
                    handleRipple(e);
                    setIsDarkMode(!isDarkMode);
                  }}
                  className="relative overflow-hidden text-slate-400 hover:text-white hover:bg-white/10 transition-all duration-300 hover:scale-110"
                >
                  {ripple && (
                    <span
                      className="absolute w-8 h-8 rounded-full bg-white/30 animate-ripple"
                      style={{ left: ripple.x - 16, top: ripple.y - 16 }}
                    />
                  )}
                  {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </Button>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-slate-400 hover:text-white hover:bg-white/10 transition-all duration-300 hover:scale-110"
                    >
                      <User className="w-4 h-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56 bg-slate-800 border-slate-700 text-white">
                    <DropdownMenuLabel className="text-slate-300 flex items-center gap-2">
                      <User className="w-4 h-4" /> حساب من
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator className="bg-slate-700" />
                    <DropdownMenuItem
                      className="hover:bg-slate-700 cursor-pointer transition-colors duration-200"
                      onClick={() => setShowProfileEditor(true)}
                    >
                      <User className="ml-2 h-4 w-4" /> ویرایش پروفایل
                    </DropdownMenuItem>
                    <DropdownMenuItem className="hover:bg-slate-700 cursor-pointer transition-colors duration-200">
                      <Settings2 className="ml-2 h-4 w-4" /> تنظیمات
                    </DropdownMenuItem>
                    <DropdownMenuSeparator className="bg-slate-700" />
                    <DropdownMenuItem
                      onClick={signOut}
                      className="text-red-400 hover:text-red-300 hover:bg-red-500/10 cursor-pointer transition-colors duration-200"
                    >
                      <LogOut className="ml-2 h-4 w-4" /> خروج از حساب
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              <Button
                variant="ghost"
                size="icon"
                onClick={() => setCollapsed(!collapsed)}
                className="text-slate-400 hover:text-white hover:bg-white/10 transition-all duration-300 hover:scale-110"
              >
                {collapsed ? <ChevronLeft className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
              </Button>
            </div>
          </div>
        </aside>

        {/* ─── Mobile Header ─── */}
        <div className="md:hidden fixed top-0 left-0 right-0 z-50 bg-gradient-to-r from-slate-900 to-slate-800 shadow-lg">
          <div className="flex items-center justify-between px-4 py-3">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-r from-shatel-orange to-amber-500 flex items-center justify-center">
                <Headset className="w-4 h-4 text-white" />
              </div>
              <span className="font-bold text-white">SupportHub</span>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="text-white hover:bg-white/10 transition-all duration-300"
            >
              {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </Button>
          </div>
        </div>

        {/* ─── Mobile Menu ─── */}
        {isMobileMenuOpen && (
          <div className="md:hidden fixed inset-0 z-40 bg-slate-900/95 backdrop-blur-lg pt-16 animate-in slide-in-from-right duration-300">
            <nav className="flex flex-col p-4 space-y-2">
              {nav.map((item) => {
                const isActive = location.pathname === item.path || (item.path === "/chat" && isChatPage);
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={cn(
                      "flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200",
                      isActive
                        ? "bg-gradient-to-r from-shatel-blue to-blue-600 text-white"
                        : "text-slate-300 hover:bg-white/10 hover:translate-x-1"
                    )}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                    {item.badge && (
                      <Badge className="mr-auto text-[10px] bg-amber-500/20 text-amber-400 border-0">
                        {item.badge}
                      </Badge>
                    )}
                  </Link>
                );
              })}
              <div className="border-t border-white/10 my-4 pt-4">
                <Button
                  onClick={signOut}
                  variant="ghost"
                  className="w-full justify-start text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-all duration-200"
                >
                  <LogOut className="ml-2 h-4 w-4" />
                  خروج
                </Button>
              </div>
            </nav>
          </div>
        )}

        {/* ─── Main Content ─── */}
        <main
          className={cn(
            "flex-1 flex flex-col min-w-0 pt-16 md:pt-0",
            (isChatPage || isNocToolPage || isNetworkToolsPage || isQueueDashboardPage) ? "overflow-hidden" : "overflow-auto"
          )}
        >
          {/* Top Bar — فقط در صفحات غیر چت و NOC و Network Tools و Queue Dashboard */}
          {!isChatPage && !isNocToolPage && !isNetworkToolsPage && !isQueueDashboardPage && (
            <div className="hidden md:flex items-center justify-between px-8 py-4 bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm border-b border-slate-200 dark:border-slate-700 sticky top-0 z-20 flex-shrink-0">
              <div className="flex items-center gap-3">
                <h2 className="text-lg font-semibold text-slate-700 dark:text-slate-200">
                  {nav.find((item) => item.path === location.pathname)?.label || "داشبورد"}
                </h2>
                <Badge variant="outline" className="text-xs bg-white/50 dark:bg-slate-800">
                  {isShiftLead ? <Shield className="w-3 h-3 ml-1 inline" /> : <Headset className="w-3 h-3 ml-1 inline" />}
                  {isShiftLead ? "مدیریت" : "کاربر عادی"}
                </Badge>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-left">
                  <p className="text-xs text-slate-500 dark:text-slate-400">{formattedDate}</p>
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">{greeting}، {userName}</p>
                </div>
                <div className="h-8 w-px bg-slate-300 dark:bg-slate-600" />
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-slate-500" />
                  <span className="text-sm text-slate-600 dark:text-slate-400">{formattedTime}</span>
                </div>
              </div>
            </div>
          )}

          {/* محتوای صفحه */}
          <div
            className={cn(
              (isChatPage || isNocToolPage || isNetworkToolsPage || isQueueDashboardPage)
                ? "flex-1 overflow-hidden"
                : "flex-1 max-w-7xl mx-auto w-full p-4 md:p-8 animate-fade-in"
            )}
          >
            {children}
          </div>
        </main>
      </div>

      {/* ─── مودال ویرایش پروفایل ─── */}
      <ProfileEditor isOpen={showProfileEditor} onClose={() => setShowProfileEditor(false)} />
    </>
  );
}