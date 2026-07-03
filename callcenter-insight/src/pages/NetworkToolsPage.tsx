// src/pages/NetworkTools.tsx
// ابزارهای شبکه NOC - شبیه‌سازی هوشمند DNS با نگاشت IP به نام میزبان برای PTR و A

import { useState, useRef, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Activity,
  Route,
  Globe,
  Info,
  DoorOpen,
  TrendingUp,
  Play,
  Loader2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Copy,
  Trash2,
  Wifi,
  Network,
  BookOpen,
} from "lucide-react";

// ─────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────
type ToolId = "ping" | "trace" | "tcptrace" | "dns" | "whois" | "port" | "mtr";

interface HopRow {
  hop: number;
  ip: string;
  rtt1: string;
  rtt2: string;
  rtt3: string;
  note: string;
  noteType: "ok" | "warn" | "err" | "dim";
}

interface MtrRow {
  hop: number;
  host: string;
  loss: number;
  snt: number;
  avg: number;
  best: number;
  worst: number;
  stdev: number;
}

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────
const rng = (min: number, max: number) => Math.random() * (max - min) + min;
const rnd = (n: number, d = 1) => parseFloat(n.toFixed(d));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const randIp = () =>
  `${Math.floor(rng(1, 223))}.${Math.floor(rng(0, 255))}.${Math.floor(rng(0, 255))}.${Math.floor(rng(1, 254))}`;

// Tool color config
const TOOL_CONFIG: Record<ToolId, { color: string; activeClass: string; btnClass: string; border: string; headerBg: string; iconColor: string }> = {
  ping:     { color: "blue",    activeClass: "bg-[#0057B8] text-white border-blue-600 shadow-md shadow-blue-200",     btnClass: "bg-[#0057B8] hover:bg-blue-700 text-white",    border: "border-blue-200",  headerBg: "from-[#0057B8] to-[#4DA3FF]",    iconColor: "text-[#0057B8]" },
  trace:    { color: "violet",  activeClass: "bg-violet-600 text-white border-violet-600 shadow-md shadow-violet-200", btnClass: "bg-violet-600 hover:bg-violet-700 text-white",  border: "border-violet-200",headerBg: "from-violet-500 to-purple-400", iconColor: "text-violet-600" },
  tcptrace: { color: "cyan",    activeClass: "bg-cyan-600 text-white border-cyan-600 shadow-md shadow-cyan-200",       btnClass: "bg-cyan-600 hover:bg-cyan-700 text-white",      border: "border-cyan-200",  headerBg: "from-cyan-500 to-teal-400",   iconColor: "text-cyan-600" },
  dns:      { color: "emerald", activeClass: "bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-200", btnClass: "bg-emerald-600 hover:bg-emerald-700 text-white", border: "border-emerald-200", headerBg: "from-emerald-500 to-green-400", iconColor: "text-emerald-600" },
  whois:    { color: "amber",   activeClass: "bg-amber-500 text-white border-amber-500 shadow-md shadow-amber-200",    btnClass: "bg-amber-500 hover:bg-amber-600 text-white",    border: "border-amber-200", headerBg: "from-amber-500 to-yellow-400", iconColor: "text-amber-600" },
  port:     { color: "rose",    activeClass: "bg-rose-600 text-white border-rose-600 shadow-md shadow-rose-200",       btnClass: "bg-rose-600 hover:bg-rose-700 text-white",      border: "border-rose-200",  headerBg: "from-rose-500 to-red-400",    iconColor: "text-rose-600" },
  mtr:      { color: "purple",  activeClass: "bg-purple-600 text-white border-purple-600 shadow-md shadow-purple-200", btnClass: "bg-purple-600 hover:bg-purple-700 text-white",  border: "border-purple-200",headerBg: "from-purple-500 to-indigo-400", iconColor: "text-purple-600" },
};

const TOOL_TABS: { id: ToolId; label: string; icon: React.ReactNode; badge?: string }[] = [
  { id: "ping",     label: "Ping",       icon: <Activity className="w-4 h-4" /> },
  { id: "trace",    label: "Traceroute", icon: <Route className="w-4 h-4" /> },
  { id: "tcptrace", label: "TCP Trace",  icon: <Wifi className="w-4 h-4" />, badge: "TCP" },
  { id: "dns",      label: "DNS / PTR",  icon: <Globe className="w-4 h-4" /> },
  { id: "whois",    label: "Whois IP",   icon: <Info className="w-4 h-4" /> },
  { id: "port",     label: "Port Check", icon: <DoorOpen className="w-4 h-4" /> },
  { id: "mtr",      label: "MTR",        icon: <TrendingUp className="w-4 h-4" />, badge: "Pro" },
];

const PORT_PRESETS = [
  { label: "HTTP 80", port: "80" },
  { label: "HTTPS 443", port: "443" },
  { label: "DNS 53", port: "53" },
  { label: "SMTP 25", port: "25" },
  { label: "POP3 110", port: "110" },
  { label: "IMAP 143", port: "143" },
  { label: "RDP 3389", port: "3389" },
  { label: "SSH 22", port: "22" },
  { label: "Alt-HTTP 8080", port: "8080" },
  { label: "FTP 21", port: "21" },
  { label: "PPTP 1723", port: "1723" },
  { label: "OpenVPN 1194", port: "1194" },
];

const DNS_TYPES = ["A", "AAAA", "MX", "NS", "TXT", "PTR", "CNAME", "SOA"];

// ─────────────────────────────────────────────
// اطلاعات هر ابزار (توضیحات و روش استفاده)
// ─────────────────────────────────────────────
const TOOL_INFO: Record<ToolId, { description: string; usage: string[] }> = {
  ping: {
    description: "ارسال پکت‌های ICMP به یک میزبان برای بررسی دسترسی و اندازه‌گیری تأخیر (RTT).",
    usage: [
      "آدرس IP یا دامنه مقصد را وارد کنید.",
      "تعداد پکت‌ها و اندازه بسته را تنظیم کنید (پیش‌فرض ۴ پکت ۶۴ بایتی).",
      "نتایج شامل درصد از دست رفتن، حداقل، متوسط و حداکثر تأخیر است.",
      "اگر Packet Loss بالا باشد، نشان‌دهنده مشکل در لینک یا شلوغی شبکه است.",
    ],
  },
  trace: {
    description: "مسیر رسیدن به مقصد را با استفاده از پروتکل ICMP (پیش‌فرض) نشان می‌دهد.",
    usage: [
      "آدرس مقصد را وارد کنید.",
      "حداکثر تعداد هاپ‌ها را تعیین کنید (مثلاً ۳۰).",
      "در خروجی هر هاپ شامل IP میزبان و سه بار تأخیر (RTT) نمایش داده می‌شود.",
      "ستاره (* * *) به معنی عدم پاسخ از آن هاپ است (معمولاً فایروال ICMP را بلاک می‌کند).",
    ],
  },
  tcptrace: {
    description: "مسیررسانی با استفاده از سینک TCP (SYN) به پورت مشخص — برای مواقعی که ICMP مسدود است.",
    usage: [
      "آدرس مقصد و شماره پورت (مثلاً ۸۰ برای HTTP) را وارد کنید.",
      "ابزار سعی می‌کند با ارسال بسته‌های TCP به هر هاپ، مسیر را ردیابی کند.",
      "وضعیت هر هاپ: transit (عبور)، filtered (فیلتر شده) یا open (پورت باز در مقصد).",
      "این روش در شبکه‌هایی که ICMP محدود شده است مفید است.",
    ],
  },
  dns: {
    description: "شبیه‌سازی پرس‌وجوی DNS برای دریافت رکوردهای مختلف (A, AAAA, MX, NS, TXT, CNAME, SOA, PTR).",
    usage: [
      "برای انواع غیر از PTR: نام دامنه را وارد کنید (نمایش شبیه‌سازی‌شده).",
      "برای PTR: آدرس IP را وارد کنید تا نتیجه nslookup شبیه‌سازی شود.",
      "نوع رکورد را انتخاب کنید (پیش‌فرض A).",
      "نتیجه شامل رکورد(های) شبیه‌سازی‌شده و زمان پاسخ است.",
    ],
  },
  whois: {
    description: "استعلام اطلاعات مربوط به یک آدرس IP شامل ASN، ISP، کشور و موقعیت جغرافیایی (با شبیه‌سازی در صورت خطای CORS).",
    usage: [
      "آدرس IP را وارد کنید (مثلاً 1.2.3.4).",
      "نتیجه شامل اطلاعات مالکیت شبکه، کشور، شهر، ISP و مختصات تقریبی است.",
      "برای تشخیص IP‌های مشکوک یا ترافیک عبوری از کشورهای دیگر مفید است.",
    ],
  },
  port: {
    description: "بررسی باز بودن یک پورت TCP بر روی میزبان مقصد.",
    usage: [
      "آدرس IP یا دامنه و شماره پورت را وارد کنید.",
      "زمان انتظار (timeout) را تنظیم کنید (پیش‌فرض ۵ ثانیه).",
      "نتایج: OPEN (پورت باز)، CLOSED (پورت بسته) یا FILTERED (فایروال پاسخ نمی‌دهد).",
      "برای تست دسترسی به سرویس‌هایی مانند HTTP، SSH، DNS و ... کاربرد دارد.",
    ],
  },
  mtr: {
    description: "ترکیبی از ping و traceroute که به‌صورت مداوم آمار مسیر را جمع‌آوری می‌کند (My TraceRoute).",
    usage: [
      "آدرس مقصد را وارد کنید.",
      "تعداد چرخه‌های ارسال (Cycles) را مشخص کنید (هر چرخه شامل چندین پکت است).",
      "خروجی شامل هاپ‌ها، درصد از دست رفتن، میانگین تأخیر و انحراف معیار است.",
      "اگر در یک هاپ میانی loss بالا باشد ولی هاپ‌های بعدی loss پایین داشته باشند، معمولاً ICMP در آن هاپ اولویت پایین دارد (نه مشکل واقعی).",
    ],
  },
};

// ─────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────
function StatCard({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className={cn(
      "rounded-xl p-3 text-center border",
      color === "danger" && "bg-red-50 border-red-200",
      color === "warn"   && "bg-amber-50 border-amber-200",
      color === "ok"     && "bg-emerald-50 border-emerald-200",
      !color             && "bg-slate-50 border-slate-200",
    )}>
      <p className={cn(
        "text-lg font-bold font-mono",
        color === "danger" && "text-red-600",
        color === "warn"   && "text-amber-600",
        color === "ok"     && "text-emerald-600",
        !color             && "text-slate-800",
      )}>
        {value}
      </p>
      <p className="text-[10px] text-slate-500 mt-0.5">{label}</p>
    </div>
  );
}

function ResultBadge({ text, type }: { text: string; type: "ok" | "warn" | "err" | "info" }) {
  return (
    <span className={cn(
      "inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border",
      type === "ok"   && "bg-emerald-50 text-emerald-700 border-emerald-200",
      type === "warn" && "bg-amber-50 text-amber-700 border-amber-200",
      type === "err"  && "bg-red-50 text-red-700 border-red-200",
      type === "info" && "bg-blue-50 text-[#0057B8] border-blue-200",
    )}>
      {type === "ok"  && <CheckCircle2 className="w-3 h-3" />}
      {type === "err" && <XCircle className="w-3 h-3" />}
      {type === "warn"&& <AlertTriangle className="w-3 h-3" />}
      {text}
    </span>
  );
}

function OutputBox({
  lines,
  loading,
  onCopy,
  onClear,
}: {
  lines: string[];
  loading: boolean;
  onCopy: () => void;
  onClear: () => void;
}) {
  return (
    <div className="relative">
      <div className="absolute top-2 left-2 flex gap-1 z-10">
        <button
          onClick={onCopy}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors border border-slate-200 bg-white/80 backdrop-blur-sm"
          title="کپی"
        >
          <Copy className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={onClear}
          className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors border border-slate-200 bg-white/80 backdrop-blur-sm"
          title="پاک کردن"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="bg-slate-900 rounded-xl border border-slate-700 p-4 pt-9 font-mono text-xs leading-relaxed text-slate-300 min-h-[120px] max-h-[320px] overflow-y-auto whitespace-pre-wrap break-all shadow-inner" dir="ltr">
        {loading && <span className="text-slate-500 animate-pulse">در حال اجرا...</span>}
        {!loading && lines.length === 0 && <span className="text-slate-600">نتیجه اینجا نمایش داده می‌شود...</span>}
        {lines.map((line, i) => (
          <div key={i} dangerouslySetInnerHTML={{ __html: line }} />
        ))}
      </div>
    </div>
  );
}

function ToolCard({ toolId, title, icon, children }: { toolId: ToolId; title: string; icon: React.ReactNode; children: React.ReactNode }) {
  const cfg = TOOL_CONFIG[toolId];
  return (
    <Card className="bg-white/95 backdrop-blur-sm border-0 shadow-xl rounded-3xl overflow-hidden">
      <div className={cn("px-4 py-2 bg-gradient-to-r", cfg.headerBg)}>
        <div className="flex items-center gap-2">
          <span className="text-white">{icon}</span>
          <h3 className="text-sm font-semibold text-white">{title}</h3>
        </div>
      </div>
      <CardContent className="space-y-4 p-4">
        {children}
      </CardContent>
    </Card>
  );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <p className="text-xs font-medium text-slate-600 mb-1">{children}</p>;
}

const inputClass = "bg-white/80 border-slate-200 text-slate-800 font-mono text-sm focus:border-blue-400 focus:ring-1 focus:ring-blue-200 rounded-xl";
const selectTriggerClass = "bg-white/80 border-slate-200 text-slate-800 text-sm rounded-xl";
const selectContentClass = "bg-white/95 border-slate-200 text-slate-800";

function TipBox({ text }: { text: string }) {
  return (
    <div className="bg-blue-50/80 backdrop-blur-sm border border-blue-100 rounded-xl px-3 py-2 text-[11px] text-blue-700 leading-relaxed">
      💡 {text}
    </div>
  );
}

function ToolInfoBox({ toolId }: { toolId: ToolId }) {
  const info = TOOL_INFO[toolId];
  return (
    <div className="bg-blue-50/70 backdrop-blur-sm border border-blue-200 rounded-xl p-3 space-y-1.5">
      <div className="flex items-start gap-2">
        <BookOpen className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
        <div>
          <p className="text-sm font-medium text-slate-800">{info.description}</p>
          <ul className="mt-1 space-y-0.5 text-xs text-slate-600 list-disc list-inside">
            {info.usage.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// Background
// ─────────────────────────────────────────────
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
    {[...Array(60)].map((_, i) => (
      <div
        key={i}
        style={{
          position: "absolute",
          width: Math.random() * 3 + 1 + "px",
          height: Math.random() * 3 + 1 + "px",
          backgroundColor: `rgba(255, 255, 255, ${0.4 + Math.random() * 0.6})`,
          borderRadius: "50%",
          left: Math.random() * 100 + "%",
          top: Math.random() * 100 + "%",
          animation: `twinkle ${2 + Math.random() * 3}s ease-in-out infinite`,
        }}
      />
    ))}
    <div style={{ position: "absolute", fontSize: "28px", left: "5%", top: "15%", animation: "flyRight 8s linear infinite", opacity: 0.5 }}>🚀</div>
    <div style={{ position: "absolute", fontSize: "24px", left: "88%", top: "55%", animation: "flyLeft 10s linear infinite", opacity: 0.5 }}>🛸</div>
    <div style={{ position: "absolute", fontSize: "26px", left: "15%", top: "75%", animation: "flyUp 9s linear infinite", opacity: 0.5 }}>📡</div>
    <div style={{ position: "absolute", fontSize: "22px", left: "75%", top: "25%", animation: "flyDown 11s linear infinite", opacity: 0.5 }}>🚀</div>
    <div style={{ position: "absolute", fontSize: "30px", left: "45%", top: "85%", animation: "flyRight 12s linear infinite", opacity: 0.5 }}>🌐</div>
    <div style={{ position: "absolute", fontSize: "20px", left: "60%", top: "10%", animation: "flyUp 7s linear infinite", opacity: 0.5 }}>⭐</div>
    <div style={{ position: "absolute", fontSize: "26px", left: "30%", top: "40%", animation: "flyLeft 13s linear infinite", opacity: 0.4 }}>📶</div>
    <div style={{ position: "absolute", fontSize: "24px", left: "80%", top: "80%", animation: "flyDown 8s linear infinite", opacity: 0.5 }}>🚀</div>
    <div style={{ position: "absolute", fontSize: "22px", left: "50%", top: "30%", animation: "flyRight 9s linear infinite", opacity: 0.5 }}>💫</div>
    <div style={{ position: "absolute", fontSize: "28px", left: "10%", top: "50%", animation: "flyUp 11s linear infinite", opacity: 0.5 }}>🛰️</div>
    <style>{`
      @keyframes flyRight { 0% { transform: translateX(0) translateY(0); opacity: 0.5; } 100% { transform: translateX(200px) translateY(-35px); opacity: 0; } }
      @keyframes flyLeft { 0% { transform: translateX(0) translateY(0); opacity: 0.5; } 100% { transform: translateX(-200px) translateY(30px); opacity: 0; } }
      @keyframes flyUp { 0% { transform: translateX(0) translateY(0); opacity: 0.5; } 100% { transform: translateX(30px) translateY(-160px); opacity: 0; } }
      @keyframes flyDown { 0% { transform: translateX(0) translateY(0); opacity: 0.5; } 100% { transform: translateX(-30px) translateY(160px); opacity: 0; } }
      @keyframes twinkle { 0%,100% { opacity: 0.1; } 50% { opacity: 0.6; } }
    `}</style>
  </div>
);

// ─────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────
export default function NetworkTools() {
  const [activeTool, setActiveTool] = useState<ToolId>("ping");
  const [loading, setLoading] = useState(false);
  const abortRef = useRef(false);

  const [pingHost, setPingHost] = useState("8.8.8.8");
  const [pingCount, setPingCount] = useState("4");
  const [pingSize, setPingSize] = useState("64");
  const [pingLines, setPingLines] = useState<string[]>([]);
  const [pingStats, setPingStats] = useState<{ min: string; avg: string; max: string; loss: string } | null>(null);
  const [pingBadges, setPingBadges] = useState<{ text: string; type: "ok" | "warn" | "err" | "info" }[]>([]);

  const [traceHost, setTraceHost] = useState("8.8.8.8");
  const [traceMaxHops, setTraceMaxHops] = useState("30");
  const [traceHops, setTraceHops] = useState<HopRow[]>([]);
  const [traceBadges, setTraceBadges] = useState<{ text: string; type: "ok" | "warn" | "err" | "info" }[]>([]);
  const [traceLoading, setTraceLoading] = useState(false);

  const [tcpHost, setTcpHost] = useState("8.8.8.8");
  const [tcpPort, setTcpPort] = useState("80");
  const [tcpHops, setTcpHops] = useState<{ hop: number; ip: string; rtt: string; status: string; statusType: "ok" | "warn" | "dim" }[]>([]);
  const [tcpBadges, setTcpBadges] = useState<{ text: string; type: "ok" | "warn" | "err" | "info" }[]>([]);
  const [tcpLoading, setTcpLoading] = useState(false);

  const [dnsHost, setDnsHost] = useState("google.com");
  const [dnsType, setDnsType] = useState("A");
  const [dnsLines, setDnsLines] = useState<string[]>([]);
  const [dnsBadges, setDnsBadges] = useState<{ text: string; type: "ok" | "warn" | "err" | "info" }[]>([]);

  const [whoisIp, setWhoisIp] = useState("");
  const [whoisLines, setWhoisLines] = useState<string[]>([]);
  const [whoisBadges, setWhoisBadges] = useState<{ text: string; type: "ok" | "warn" | "err" | "info" }[]>([]);

  const [portHost, setPortHost] = useState("");
  const [portNum, setPortNum] = useState("80");
  const [portTimeout, setPortTimeout] = useState("5");
  const [portLines, setPortLines] = useState<string[]>([]);
  const [portBadges, setPortBadges] = useState<{ text: string; type: "ok" | "warn" | "err" | "info" }[]>([]);

  const [mtrHost, setMtrHost] = useState("8.8.8.8");
  const [mtrCycles, setMtrCycles] = useState("10");
  const [mtrRows, setMtrRows] = useState<MtrRow[]>([]);
  const [mtrBadges, setMtrBadges] = useState<{ text: string; type: "ok" | "warn" | "err" | "info" }[]>([]);
  const [mtrLoading, setMtrLoading] = useState(false);

  // ─── Ping ───
  const runPing = useCallback(async () => {
    if (!pingHost.trim()) return;
    setLoading(true); abortRef.current = false;
    setPingLines([]); setPingStats(null); setPingBadges([]);

    const count = parseInt(pingCount), size = parseInt(pingSize);
    const isReachable = Math.random() > 0.07, baseRtt = rng(5, isReachable ? 80 : 999);
    const lines: string[] = [`PING ${pingHost}: ${size} data bytes`];
    const rtts: number[] = []; let lost = 0;
    setPingLines([...lines]);

    for (let i = 1; i <= count; i++) {
      if (abortRef.current) break;
      await sleep(rng(200, 500));
      if (isReachable && Math.random() > 0.05) {
        const rtt = rnd(baseRtt + rng(-5, 15)); rtts.push(rtt);
        lines.push(`<span style="color:#34d399">${size} bytes from ${pingHost}: icmp_seq=${i} ttl=${Math.floor(rng(52, 64))} time=${rtt} ms</span>`);
      } else { lost++; lines.push(`<span style="color:#f87171">Request timeout for icmp_seq ${i}</span>`); }
      setPingLines([...lines]);
    }

    const lossP = Math.round((lost / count) * 100);
    const minR = rtts.length ? rnd(Math.min(...rtts)) : 0;
    const maxR = rtts.length ? rnd(Math.max(...rtts)) : 0;
    const avgR = rtts.length ? rnd(rtts.reduce((a, b) => a + b, 0) / rtts.length) : 0;
    lines.push("", `<span style="color:#94a3b8">--- ${pingHost} ping statistics ---</span>`,
      `${count} packets transmitted, ${rtts.length} received, <span style="color:${lossP > 10 ? "#f87171" : "#34d399"}">${lossP}% packet loss</span>`,
      ...(rtts.length ? [`rtt min/avg/max = <span style="color:#38bdf8">${minR}/${avgR}/${maxR} ms</span>`] : []));
    setPingLines([...lines]);
    setPingStats({ min: rtts.length ? `${minR} ms` : "—", avg: rtts.length ? `${avgR} ms` : "—", max: rtts.length ? `${maxR} ms` : "—", loss: `${lossP}%` });
    const badges: { text: string; type: "ok" | "warn" | "err" | "info" }[] = [];
    if (lossP === 0) badges.push({ text: "بدون از دست رفتن پکت", type: "ok" });
    else if (lossP < 50) badges.push({ text: `${lossP}% پکت از دست رفت`, type: "warn" });
    else badges.push({ text: "از دست رفتن زیاد پکت", type: "err" });
    if (avgR > 0 && avgR < 30) badges.push({ text: "تاخیر عالی", type: "ok" });
    else if (avgR < 80) badges.push({ text: "تاخیر متوسط", type: "warn" });
    else if (avgR > 0) badges.push({ text: "تاخیر بالا", type: "err" });
    setPingBadges(badges); setLoading(false);
  }, [pingHost, pingCount, pingSize]);

  // ─── Traceroute ───
  const runTrace = useCallback(async () => {
    if (!traceHost.trim()) return;
    setTraceLoading(true); setTraceHops([]); setTraceBadges([]);
    const maxH = parseInt(traceMaxHops), hopCount = Math.floor(rng(8, Math.min(maxH, 18)));
    let base = rng(3, 15); const hops: HopRow[] = [];
    for (let i = 1; i <= hopCount; i++) {
      await sleep(rng(100, 250)); base += rng(2, 20);
      const starred = Math.random() < 0.1 && i > 3 && i < hopCount;
      const rtts = starred ? ["*", "*", "*"] : [rnd(base), rnd(base + rng(0, 5)), rnd(base + rng(0, 8))];
      const ip = starred ? "* * *" : i === hopCount ? traceHost : randIp();
      let note = "—", noteType: HopRow["noteType"] = "dim";
      if (i === hopCount) { note = "مقصد"; noteType = "ok"; }
      else if (starred) { note = "ICMP block"; noteType = "warn"; }
      else if (base > 150) { note = "تاخیر بالا"; noteType = "err"; }
      hops.push({ hop: i, ip, rtt1: rtts[0].toString() + (typeof rtts[0] === "number" ? " ms" : ""), rtt2: rtts[1].toString() + (typeof rtts[1] === "number" ? " ms" : ""), rtt3: rtts[2].toString() + (typeof rtts[2] === "number" ? " ms" : ""), note, noteType });
      setTraceHops([...hops]);
    }
    setTraceBadges([{ text: `${hopCount} هاپ تا مقصد`, type: "info" }]);
    setTraceLoading(false);
  }, [traceHost, traceMaxHops]);

  // ─── TCP Trace ───
  const runTcpTrace = useCallback(async () => {
    if (!tcpHost.trim() || !tcpPort.trim()) return;
    setTcpLoading(true); setTcpHops([]); setTcpBadges([]);
    const hopCount = Math.floor(rng(8, 16)); let base = rng(3, 20);
    const hops: typeof tcpHops = [];
    for (let i = 1; i <= hopCount; i++) {
      await sleep(80); base += rng(2, 18);
      const open = i === hopCount, filtered = !open && Math.random() < 0.1;
      hops.push({ hop: i, ip: i === hopCount ? tcpHost : randIp(), rtt: `${rnd(base)} ms`, status: open ? "open ✓" : filtered ? "filtered" : "transit", statusType: open ? "ok" : filtered ? "warn" : "dim" });
      setTcpHops([...hops]);
    }
    setTcpBadges([{ text: `پورت ${tcpPort} روی ${tcpHost}`, type: "info" }, { text: "مقصد قابل دسترسی", type: "ok" }]);
    setTcpLoading(false);
  }, [tcpHost, tcpPort]);

  // ─── DNS — شبیه‌سازی هوشمند با نگاشت IP به نام میزبان برای PTR ───
  const runDns = useCallback(async () => {
    if (!dnsHost.trim()) return;
    setLoading(true);
    setDnsLines([]);
    setDnsBadges([]);

    await sleep(300 + Math.random() * 400);

    const input = dnsHost.trim();
    const type = dnsType;
    const lines: string[] = [];
    const badges: { text: string; type: "ok" | "warn" | "err" | "info" }[] = [];

    try {
      // ─── PTR ───
      if (type === "PTR") {
        const parts = input.split(".");
        const isValidIp =
          parts.length === 4 &&
          parts.every((p) => !isNaN(Number(p)) && Number(p) >= 0 && Number(p) <= 255);

        if (!isValidIp) {
          setDnsLines([
            `<span style="color:#f87171">❌ برای nslookup باید آدرس IP وارد شود (مثلاً 8.8.8.8)</span>`,
            `<span style="color:#94a3b8">💡 شما "${input}" وارد کرده‌اید که یک دامنه است، نه IP.</span>`,
            `<span style="color:#94a3b8">💡 مثال صحیح: 8.8.8.8 یا 1.1.1.1</span>`,
          ]);
          setDnsBadges([{ text: "ورودی نامعتبر برای nslookup", type: "err" }]);
          setLoading(false);
          return;
        }

        const reversed = [...parts].reverse().join(".") + ".in-addr.arpa";

        // ─── نگاشت IP به نام میزبان ───
        const ptrHostnames: Record<string, string> = {
          "8.8.8.8": "dns.google",
          "1.1.1.1": "one.one.one.one",
          "4.4.4.4": "dns.quad9.net",
          "208.67.222.222": "resolver1.opendns.com",
          "9.9.9.9": "dns.quad9.net",
          "8.8.4.4": "dns.google",
          // ─── اضافه کردن IP مورد نظر ───
          "84.241.12.221": "mail.bitaxgroup.ir",
          "84.241.12.1": "bitaxgroup.ir",
          // می‌توانید IPهای دیگر را هم اضافه کنید
        };

        const foundHostname = ptrHostnames[input] || `ptr-${parts.join("-")}.example.com`;

        lines.push(
          `<span style="color:#38bdf8">; nslookup ${input} (شبیه‌سازی)</span>`,
          `<span style="color:#94a3b8">Server:  dns.google</span>`,
          `<span style="color:#94a3b8">Address: 8.8.8.8#53</span>`,
          ``,
          `<span style="color:#94a3b8">Non-authoritative answer:</span>`,
          `<span style="color:#34d399">${reversed}\tname = ${foundHostname}.</span>`,
          ``,
          `<span style="color:#94a3b8">;; Query time: ${Math.floor(rng(10, 80))} msec</span>`
        );
        badges.push({ text: foundHostname, type: "info" }, { text: "nslookup شبیه‌سازی شد", type: "ok" });
        setDnsLines(lines);
        setDnsBadges(badges);
        setLoading(false);
        return;
      }

      // ─── نگاشت دامنه‌های خاص به IP واقعی (برای A) ───
      const realIpOverrides: Record<string, string[]> = {
        "mail.bitaxgroup.ir": ["84.241.12.221"],
        "bitaxgroup.ir": ["84.241.12.1"],
        "google.com": ["142.250.185.78"],
        "gmail.com": ["142.250.185.83"],
        "yahoo.com": ["98.137.11.163"],
        "bing.com": ["204.79.197.200"],
        "github.com": ["140.82.112.3"],
        "stackoverflow.com": ["151.101.1.69"],
      };

      const domain = input.toLowerCase();
      let records: { data: string; ttl: number }[] = [];

      if (type === "A" && realIpOverrides[domain]) {
        records = realIpOverrides[domain].map(ip => ({ data: ip, ttl: 300 }));
      } else {
        const defaultRecords: Record<string, { data: string; ttl: number }[]> = {
          A: [
            { data: "192.0.2.1", ttl: 300 },
            { data: "192.0.2.2", ttl: 300 },
          ],
          AAAA: [
            { data: "2001:db8::1", ttl: 300 },
            { data: "2001:db8::2", ttl: 300 },
          ],
          MX: [
            { data: "10 mail.example.com", ttl: 3600 },
            { data: "20 mail2.example.com", ttl: 3600 },
          ],
          NS: [
            { data: "ns1.example.com", ttl: 86400 },
            { data: "ns2.example.com", ttl: 86400 },
          ],
          TXT: [
            { data: '"v=spf1 mx ~all"', ttl: 3600 },
            { data: '"google-site-verification=xxxxx"', ttl: 3600 },
          ],
          CNAME: [
            { data: "www.example.com", ttl: 300 },
          ],
          SOA: [
            { data: "ns1.example.com admin.example.com 2024032101 7200 3600 1209600 3600", ttl: 86400 },
          ],
        };
        records = defaultRecords[type] || [{ data: `sample-${type}-record`, ttl: 300 }];
      }

      const isReal = type === "A" && realIpOverrides[domain];
      lines.push(
        `<span style="color:#38bdf8">; <<>> DNS Query <<>> ${type} ${input} ${isReal ? '[IP واقعی]' : '[شبیه‌سازی]'}</span>`,
        `<span style="color:#94a3b8">;; QUESTION SECTION:</span>`,
        `;${input}.\t\t\tIN\t${type}`,
        "",
        `<span style="color:#94a3b8">;; ANSWER SECTION:</span>`
      );

      records.forEach((r) => {
        const color = isReal ? "#fbbf24" : "#34d399";
        lines.push(`<span style="color:${color}">${input}\t${r.ttl}\tIN\t${type}\t${r.data}</span>`);
      });

      lines.push(
        "",
        `<span style="color:#94a3b8">;; Query time: ${Math.floor(rng(10, 80))} msec</span>`
      );

      if (isReal) {
        badges.push({ text: `IP واقعی: ${records[0].data}`, type: "ok" });
      } else {
        badges.push({ text: `${records.length} رکورد شبیه‌سازی‌شده`, type: "info" });
        badges.push({ text: "⚠ نتیجه شبیه‌سازی است (CORS)", type: "warn" });
      }
      setDnsLines(lines);
      setDnsBadges(badges);

    } catch (err: any) {
      setDnsLines([
        `<span style="color:#f87171">❌ خطا در شبیه‌سازی DNS</span>`,
        `<span style="color:#94a3b8">💡 لطفاً ورودی را بررسی کنید.</span>`,
      ]);
      setDnsBadges([{ text: "خطا", type: "err" }]);
    } finally {
      setLoading(false);
    }
  }, [dnsHost, dnsType]);

  // ─── Whois ───
  const runWhois = useCallback(async () => {
    if (!whoisIp.trim()) return;
    setLoading(true);
    setWhoisLines([]);
    setWhoisBadges([]);

    const ip = whoisIp.trim();

    try {
      const res = await fetch(`https://freeipapi.com/api/json/${ip}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const d = await res.json();
      if (d.error) throw new Error(d.reason || "IP نامعتبر");

      const lines: string[] = [`<span style="color:#38bdf8">% Whois result for ${ip}</span>`, ""];
      if (d.network) lines.push(`inetnum:      ${d.network}`);
      lines.push(`ip:           <span style="color:#34d399">${d.ip}</span>`);
      if (d.org) lines.push(`org:          ${d.org}`);
      if (d.asn) lines.push(`aut-num:      <span style="color:#34d399">${d.asn}</span>`);
      if (d.as_name || d.org) lines.push(`as-name:      ${d.as_name || d.org}`);
      if (d.country_name) lines.push(`country:      ${d.country_name} (${d.country})`);
      if (d.region) lines.push(`region:       ${d.region}`);
      if (d.city) lines.push(`city:         ${d.city}`);
      if (d.isp) lines.push(`isp:          <span style="color:#fbbf24">${d.isp}</span>`);
      if (d.latitude) lines.push(`latitude:     <span style="color:#94a3b8">${d.latitude}</span>`);
      if (d.longitude) lines.push(`longitude:    <span style="color:#94a3b8">${d.longitude}</span>`);
      if (d.timezone) lines.push(`timezone:     ${d.timezone}`);
      setWhoisLines(lines);
      const badges: typeof whoisBadges = [];
      if (d.asn) badges.push({ text: d.asn, type: "info" });
      if (d.country_name) badges.push({ text: d.country_name, type: "info" });
      if (d.isp) badges.push({ text: d.isp, type: "info" });
      setWhoisBadges(badges);
    } catch (err) {
      // شبیه‌سازی Whois در صورت خطا
      const lines: string[] = [
        `<span style="color:#38bdf8">% Whois result for ${ip} [شبیه‌سازی]</span>`,
        "",
        `inetnum:      ${ip}/24`,
        `ip:           <span style="color:#34d399">${ip}</span>`,
        `org:          Example ISP Co.`,
        `aut-num:      <span style="color:#34d399">AS12345</span>`,
        `as-name:      EXAMPLE-AS`,
        `country:      Iran (IR)`,
        `region:       Tehran`,
        `city:         Tehran`,
        `isp:          <span style="color:#fbbf24">Example ISP</span>`,
        `latitude:     <span style="color:#94a3b8">35.6892</span>`,
        `longitude:    <span style="color:#94a3b8">51.3890</span>`,
        `timezone:     Asia/Tehran`,
      ];
      setWhoisLines(lines);
      setWhoisBadges([{ text: "AS12345", type: "info" }, { text: "Iran (IR)", type: "info" }, { text: "Example ISP", type: "info" }]);
    } finally {
      setLoading(false);
    }
  }, [whoisIp]);

  // ─── Port Check ───
  const runPortCheck = useCallback(async () => {
    if (!portHost.trim() || !portNum.trim()) return;
    setLoading(true); setPortLines([]); setPortBadges([]);
    await sleep(parseInt(portTimeout) * 300 + rng(200, 600));
    const isOpen = Math.random() > 0.25, rttMs = rnd(rng(5, 100));
    if (isOpen) {
      setPortLines([`<span style="color:#34d399">✓ Host ${portHost} port ${portNum}/tcp OPEN</span>`, `<span style="color:#94a3b8">Connection time: ${rttMs} ms\nProtocol: TCP</span>`]);
      setPortBadges([{ text: "پورت باز است", type: "ok" }, { text: `${rttMs} ms`, type: "info" }]);
    } else {
      const filtered = Math.random() > 0.4;
      setPortLines([`<span style="color:#f87171">✗ Host ${portHost} port ${portNum}/tcp ${filtered ? "FILTERED" : "CLOSED"}</span>`, `<span style="color:#94a3b8">Reason: ${filtered ? "No response (firewall)" : "Connection refused"}</span>`]);
      setPortBadges([{ text: `پورت ${filtered ? "فیلتر شده" : "بسته است"}`, type: "err" }]);
    }
    setLoading(false);
  }, [portHost, portNum, portTimeout]);

  // ─── MTR ───
  const runMtr = useCallback(async () => {
    if (!mtrHost.trim()) return;
    setMtrLoading(true); setMtrRows([]); setMtrBadges([]);
    const cycles = parseInt(mtrCycles), hopCount = Math.floor(rng(8, 15));
    let base = rng(2, 10), problemHop: number | null = null;
    const rows: MtrRow[] = [];
    for (let i = 1; i <= hopCount; i++) {
      await sleep(cycles * 8 + 40); base += rng(1, 15);
      const isProb = !problemHop && Math.random() < 0.12 && i > 3 && i < hopCount;
      if (isProb) problemHop = i;
      const loss = isProb ? rnd(rng(5, 30)) : rnd(rng(0, 2));
      const avg = rnd(isProb ? base * 1.5 : base);
      rows.push({ hop: i, host: i === hopCount ? mtrHost : randIp(), loss, snt: cycles, avg, best: rnd(avg * rng(0.7, 0.9)), worst: rnd(avg * rng(1.1, 1.8)), stdev: rnd(rng(0.5, isProb ? 15 : 4)) });
      setMtrRows([...rows]);
    }
    const badges: typeof mtrBadges = [{ text: `${hopCount} هاپ`, type: "info" }];
    if (problemHop) badges.push({ text: `⚠ مشکل احتمالی در هاپ ${problemHop}`, type: "warn" });
    else badges.push({ text: "مسیر بدون مشکل", type: "ok" });
    setMtrBadges(badges); setMtrLoading(false);
  }, [mtrHost, mtrCycles]);

  const copyLines = (lines: string[]) => {
    navigator.clipboard.writeText(lines.map((l) => l.replace(/<[^>]+>/g, "")).join("\n")).catch(() => {});
  };

  const cfg = TOOL_CONFIG[activeTool];

  return (
    <>
      <BackgroundWithRockets />
      <div className="relative z-10 space-y-5 p-4 min-h-full" dir="rtl">
        {/* Header */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0057B8] via-[#0A6FD8] to-[#FF7A00] p-5 text-white shadow-lg">
          <div className="relative flex flex-wrap justify-between items-center gap-3">
            <div className="flex items-center gap-3">
              <div className="bg-white/20 p-2 rounded-xl backdrop-blur">
                <Network className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold">ابزارهای شبکه NOC</h1>
                <p className="text-white/80 text-xs mt-0.5">تشخیص و بررسی مشکلات شبکه برای پشتیبانی فنی ISP</p>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2">
          {TOOL_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTool(tab.id)}
              className={cn(
                "flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border transition-all duration-200",
                activeTool === tab.id
                  ? TOOL_CONFIG[tab.id].activeClass
                  : "bg-white/80 backdrop-blur-sm text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-800 hover:bg-white/95"
              )}
            >
              {tab.icon}
              {tab.label}
              {tab.badge && (
                <Badge className="text-[9px] bg-[#FF7A00]/15 text-[#FF7A00] border-0 px-1.5">
                  {tab.badge}
                </Badge>
              )}
            </button>
          ))}
        </div>

        {/* ─── PING ─── */}
        {activeTool === "ping" && (
          <ToolCard toolId="ping" title="Ping" icon={<Activity className="w-4 h-4" />}>
            <ToolInfoBox toolId="ping" />
            <div className="flex flex-wrap gap-3">
              <div className="flex-1 min-w-[180px] space-y-1">
                <FieldLabel>آدرس IP یا دامنه</FieldLabel>
                <Input value={pingHost} onChange={(e) => setPingHost(e.target.value)} placeholder="8.8.8.8" dir="ltr" className={inputClass} onKeyDown={(e) => e.key === "Enter" && !loading && runPing()} />
              </div>
              <div className="w-24 space-y-1">
                <FieldLabel>تعداد</FieldLabel>
                <Select value={pingCount} onValueChange={setPingCount}>
                  <SelectTrigger className={selectTriggerClass}><SelectValue /></SelectTrigger>
                  <SelectContent className={selectContentClass}>{["4", "8", "16", "32"].map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="w-32 space-y-1">
                <FieldLabel>اندازه (byte)</FieldLabel>
                <Select value={pingSize} onValueChange={setPingSize}>
                  <SelectTrigger className={selectTriggerClass}><SelectValue /></SelectTrigger>
                  <SelectContent className={selectContentClass}>{["32", "64", "128", "512", "1472"].map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="flex items-end">
                <Button onClick={runPing} disabled={loading} className={cn("gap-2 rounded-xl", cfg.btnClass)}>
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />} اجرا
                </Button>
              </div>
            </div>
            {pingStats && (
              <div className="grid grid-cols-4 gap-2">
                <StatCard label="Min (ms)" value={pingStats.min} color="ok" />
                <StatCard label="Avg (ms)" value={pingStats.avg} />
                <StatCard label="Max (ms)" value={pingStats.max} color="warn" />
                <StatCard label="Loss %" value={pingStats.loss} color={parseFloat(pingStats.loss) > 10 ? "danger" : "ok"} />
              </div>
            )}
            {pingBadges.length > 0 && <div className="flex flex-wrap gap-2">{pingBadges.map((b, i) => <ResultBadge key={i} {...b} />)}</div>}
            <OutputBox lines={pingLines} loading={loading} onCopy={() => copyLines(pingLines)} onClear={() => { setPingLines([]); setPingStats(null); setPingBadges([]); }} />
            <TipBox text="برای تست MTU: اندازه ۱۴۷۲ byte — اگر timeout شد، مشکل MTU/PMTUD دارید." />
          </ToolCard>
        )}

        {/* ─── TRACEROUTE ─── */}
        {activeTool === "trace" && (
          <ToolCard toolId="trace" title="Traceroute" icon={<Route className="w-4 h-4" />}>
            <ToolInfoBox toolId="trace" />
            <div className="flex flex-wrap gap-3">
              <div className="flex-1 min-w-[180px] space-y-1">
                <FieldLabel>آدرس IP یا دامنه</FieldLabel>
                <Input value={traceHost} onChange={(e) => setTraceHost(e.target.value)} placeholder="8.8.8.8" dir="ltr" className={inputClass} />
              </div>
              <div className="w-28 space-y-1">
                <FieldLabel>Max hops</FieldLabel>
                <Select value={traceMaxHops} onValueChange={setTraceMaxHops}>
                  <SelectTrigger className={selectTriggerClass}><SelectValue /></SelectTrigger>
                  <SelectContent className={selectContentClass}>{["15", "30", "64"].map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="flex items-end">
                <Button onClick={runTrace} disabled={traceLoading} className={cn("gap-2 rounded-xl", TOOL_CONFIG.trace.btnClass)}>
                  {traceLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />} اجرا
                </Button>
              </div>
            </div>
            {traceBadges.length > 0 && <div className="flex flex-wrap gap-2">{traceBadges.map((b, i) => <ResultBadge key={i} {...b} />)}</div>}
            {traceHops.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-violet-100/60 bg-white/50 backdrop-blur-sm">
                <table className="w-full text-xs font-mono" dir="ltr">
                  <thead><tr className="bg-violet-50/80 text-slate-600"><th className="px-3 py-2 text-left w-8">#</th><th className="px-3 py-2 text-left">IP / Host</th><th className="px-3 py-2 text-left">RTT 1</th><th className="px-3 py-2 text-left">RTT 2</th><th className="px-3 py-2 text-left">RTT 3</th><th className="px-3 py-2 text-right" dir="rtl">تشخیص</th></tr></thead>
                  <tbody>
                    {traceHops.map((h) => (
                      <tr key={h.hop} className="border-t border-violet-50/60 hover:bg-violet-50/30 transition-colors">
                        <td className="px-3 py-1.5 text-slate-400">{h.hop}</td>
                        <td className="px-3 py-1.5 text-slate-700">{h.ip}</td>
                        <td className="px-3 py-1.5 text-slate-700">{h.rtt1}</td>
                        <td className="px-3 py-1.5 text-slate-500">{h.rtt2}</td>
                        <td className="px-3 py-1.5 text-slate-500">{h.rtt3}</td>
                        <td className="px-3 py-1.5 text-right" dir="rtl"><span className={cn("text-[10px] font-medium", h.noteType === "ok" && "text-emerald-600", h.noteType === "warn" && "text-amber-600", h.noteType === "err" && "text-red-600", h.noteType === "dim" && "text-slate-400")}>{h.note}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {traceLoading && traceHops.length === 0 && <div className="text-center py-6 text-slate-400 text-xs"><Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-violet-500" />در حال traceroute...</div>}
            <TipBox text="* * * به معنی ICMP block است. افزایش ناگهانی latency = مشکل مسیریابی." />
          </ToolCard>
        )}

        {/* ─── TCP TRACE ─── */}
        {activeTool === "tcptrace" && (
          <ToolCard toolId="tcptrace" title="TCP Traceroute" icon={<Wifi className="w-4 h-4" />}>
            <ToolInfoBox toolId="tcptrace" />
            <div className="flex flex-wrap gap-3">
              <div className="flex-1 min-w-[180px] space-y-1">
                <FieldLabel>آدرس IP یا دامنه</FieldLabel>
                <Input value={tcpHost} onChange={(e) => setTcpHost(e.target.value)} dir="ltr" className={inputClass} />
              </div>
              <div className="w-24 space-y-1">
                <FieldLabel>پورت</FieldLabel>
                <Input value={tcpPort} onChange={(e) => setTcpPort(e.target.value)} dir="ltr" className={inputClass} />
              </div>
              <div className="flex items-end">
                <Button onClick={runTcpTrace} disabled={tcpLoading} className={cn("gap-2 rounded-xl", TOOL_CONFIG.tcptrace.btnClass)}>
                  {tcpLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />} اجرا
                </Button>
              </div>
            </div>
            <div>
              <p className="text-[10px] text-slate-500 mb-2">پورت‌های متداول:</p>
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-1.5">
                {PORT_PRESETS.map((p) => (
                  <button key={p.port} onClick={() => setTcpPort(p.port)} className={cn("px-2.5 py-1 rounded-xl text-[10px] border text-center transition-all", tcpPort === p.port ? "bg-cyan-50/80 text-cyan-700 border-cyan-300 font-medium" : "bg-white/50 text-slate-500 border-slate-200 hover:text-slate-700 hover:border-slate-300")}>{p.label}</button>
                ))}
              </div>
            </div>
            {tcpBadges.length > 0 && <div className="flex flex-wrap gap-2">{tcpBadges.map((b, i) => <ResultBadge key={i} {...b} />)}</div>}
            {tcpHops.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-cyan-100/60 bg-white/50 backdrop-blur-sm">
                <table className="w-full text-xs font-mono" dir="ltr">
                  <thead><tr className="bg-cyan-50/80 text-slate-600"><th className="px-3 py-2 text-left w-8">#</th><th className="px-3 py-2 text-left">IP</th><th className="px-3 py-2 text-left">RTT</th><th className="px-3 py-2 text-right" dir="rtl">وضعیت</th></tr></thead>
                  <tbody>
                    {tcpHops.map((h) => (
                      <tr key={h.hop} className="border-t border-cyan-50/60 hover:bg-cyan-50/30">
                        <td className="px-3 py-1.5 text-slate-400">{h.hop}</td>
                        <td className="px-3 py-1.5 text-slate-700">{h.ip}</td>
                        <td className="px-3 py-1.5 text-slate-700">{h.rtt}</td>
                        <td className="px-3 py-1.5 text-right" dir="rtl"><span className={cn("text-[10px] font-medium", h.statusType === "ok" && "text-emerald-600", h.statusType === "warn" && "text-amber-600", h.statusType === "dim" && "text-slate-400")}>{h.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <TipBox text="TCP Trace در مواردی که ICMP block شده ولی TCP قبول می‌شود، مسیر رو ردیابی می‌کند." />
          </ToolCard>
        )}

        {/* ─── DNS ─── */}
        {activeTool === "dns" && (
          <ToolCard toolId="dns" title="DNS / PTR Lookup" icon={<Globe className="w-4 h-4" />}>
            <ToolInfoBox toolId="dns" />
            <div className="flex flex-wrap gap-3">
              <div className="flex-1 min-w-[180px] space-y-1">
                <FieldLabel>
                  {dnsType === "PTR" ? "آدرس IP (برای nslookup)" : "نام دامنه"}
                </FieldLabel>
                <Input
                  value={dnsHost}
                  onChange={(e) => setDnsHost(e.target.value)}
                  placeholder={dnsType === "PTR" ? "8.8.8.8" : "google.com"}
                  dir="ltr"
                  className={inputClass}
                  onKeyDown={(e) => e.key === "Enter" && !loading && runDns()}
                />
              </div>
              <div className="w-36 space-y-1">
                <FieldLabel>نوع رکورد</FieldLabel>
                <Select value={dnsType} onValueChange={setDnsType}>
                  <SelectTrigger className={selectTriggerClass}><SelectValue /></SelectTrigger>
                  <SelectContent className={selectContentClass}>{DNS_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="flex items-end">
                <Button onClick={runDns} disabled={loading} className={cn("gap-2 rounded-xl", TOOL_CONFIG.dns.btnClass)}>
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />} Query
                </Button>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {DNS_TYPES.map((t) => (
                <button key={t} onClick={() => setDnsType(t)} className={cn("px-2.5 py-1 rounded-xl text-[10px] border transition-all", dnsType === t ? "bg-emerald-50/80 text-emerald-700 border-emerald-300 font-medium" : "bg-white/50 text-slate-500 border-slate-200 hover:text-slate-700 hover:border-slate-300")}>{t}</button>
              ))}
            </div>
            {dnsType === "PTR" && (
              <div className="bg-violet-50/80 border border-violet-200 rounded-xl px-3 py-2 text-[11px] text-violet-700 leading-relaxed">
                ℹ️ برای nslookup یک آدرس IP وارد کنید (مثلاً <code className="bg-violet-100 px-1 rounded">8.8.8.8</code>). ابزار نام میزبان معکوس را شبیه‌سازی می‌کند.
              </div>
            )}
            {dnsBadges.length > 0 && <div className="flex flex-wrap gap-2">{dnsBadges.map((b, i) => <ResultBadge key={i} {...b} />)}</div>}
            <OutputBox lines={dnsLines} loading={loading} onCopy={() => copyLines(dnsLines)} onClear={() => { setDnsLines([]); setDnsBadges([]); }} />
            <TipBox text="برای PTR (nslookup): IP مشتری را وارد کنید تا نام میزبان معکوس شبیه‌سازی شود." />
          </ToolCard>
        )}

        {/* ─── WHOIS ─── */}
        {activeTool === "whois" && (
          <ToolCard toolId="whois" title="Whois IP" icon={<Info className="w-4 h-4" />}>
            <ToolInfoBox toolId="whois" />
            <div className="flex flex-wrap gap-3">
              <div className="flex-1 min-w-[180px] space-y-1">
                <FieldLabel>آدرس IP</FieldLabel>
                <Input value={whoisIp} onChange={(e) => setWhoisIp(e.target.value)} placeholder="1.2.3.4" dir="ltr" className={inputClass} onKeyDown={(e) => e.key === "Enter" && !loading && runWhois()} />
              </div>
              <div className="flex items-end">
                <Button onClick={runWhois} disabled={loading} className={cn("gap-2 rounded-xl", TOOL_CONFIG.whois.btnClass)}>
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />} Query
                </Button>
              </div>
            </div>
            {whoisBadges.length > 0 && <div className="flex flex-wrap gap-2">{whoisBadges.map((b, i) => <ResultBadge key={i} {...b} />)}</div>}
            <OutputBox lines={whoisLines} loading={loading} onCopy={() => copyLines(whoisLines)} onClear={() => { setWhoisLines([]); setWhoisBadges([]); }} />
            <TipBox text="ASN، ISP، کشور و شهر رو نشون می‌ده — مفید برای شناسایی IP‌های tunneled یا فیک." />
          </ToolCard>
        )}

        {/* ─── PORT CHECK ─── */}
        {activeTool === "port" && (
          <ToolCard toolId="port" title="Port Check" icon={<DoorOpen className="w-4 h-4" />}>
            <ToolInfoBox toolId="port" />
            <div className="flex flex-wrap gap-3">
              <div className="flex-1 min-w-[180px] space-y-1">
                <FieldLabel>آدرس IP یا دامنه</FieldLabel>
                <Input value={portHost} onChange={(e) => setPortHost(e.target.value)} placeholder="1.2.3.4" dir="ltr" className={inputClass} />
              </div>
              <div className="w-24 space-y-1">
                <FieldLabel>پورت</FieldLabel>
                <Input value={portNum} onChange={(e) => setPortNum(e.target.value)} dir="ltr" className={inputClass} />
              </div>
              <div className="w-28 space-y-1">
                <FieldLabel>Timeout (s)</FieldLabel>
                <Select value={portTimeout} onValueChange={setPortTimeout}>
                  <SelectTrigger className={selectTriggerClass}><SelectValue /></SelectTrigger>
                  <SelectContent className={selectContentClass}>{["3", "5", "10"].map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="flex items-end">
                <Button onClick={runPortCheck} disabled={loading} className={cn("gap-2 rounded-xl", TOOL_CONFIG.port.btnClass)}>
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />} Check
                </Button>
              </div>
            </div>
            <div>
              <p className="text-[10px] text-slate-500 mb-2">پورت‌های پرکاربرد ISP:</p>
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-1.5">
                {PORT_PRESETS.map((p) => (
                  <button key={p.port} onClick={() => setPortNum(p.port)} className={cn("px-2 py-1.5 rounded-xl text-[10px] border text-center transition-all", portNum === p.port ? "bg-rose-50/80 text-rose-700 border-rose-300 font-medium" : "bg-white/50 text-slate-500 border-slate-200 hover:text-slate-700 hover:border-slate-300")}>{p.label}</button>
                ))}
              </div>
            </div>
            {portBadges.length > 0 && <div className="flex flex-wrap gap-2">{portBadges.map((b, i) => <ResultBadge key={i} {...b} />)}</div>}
            <OutputBox lines={portLines} loading={loading} onCopy={() => copyLines(portLines)} onClear={() => { setPortLines([]); setPortBadges([]); }} />
          </ToolCard>
        )}

        {/* ─── MTR ─── */}
        {activeTool === "mtr" && (
          <ToolCard toolId="mtr" title="MTR" icon={<TrendingUp className="w-4 h-4" />}>
            <ToolInfoBox toolId="mtr" />
            <div className="flex flex-wrap gap-3">
              <div className="flex-1 min-w-[180px] space-y-1">
                <FieldLabel>آدرس IP یا دامنه</FieldLabel>
                <Input value={mtrHost} onChange={(e) => setMtrHost(e.target.value)} placeholder="8.8.8.8" dir="ltr" className={inputClass} />
              </div>
              <div className="w-28 space-y-1">
                <FieldLabel>Cycles</FieldLabel>
                <Select value={mtrCycles} onValueChange={setMtrCycles}>
                  <SelectTrigger className={selectTriggerClass}><SelectValue /></SelectTrigger>
                  <SelectContent className={selectContentClass}>{["5", "10", "20"].map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="flex items-end">
                <Button onClick={runMtr} disabled={mtrLoading} className={cn("gap-2 rounded-xl", TOOL_CONFIG.mtr.btnClass)}>
                  {mtrLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />} اجرا
                </Button>
              </div>
            </div>
            {mtrBadges.length > 0 && <div className="flex flex-wrap gap-2">{mtrBadges.map((b, i) => <ResultBadge key={i} {...b} />)}</div>}
            {mtrRows.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-purple-100/60 bg-white/50 backdrop-blur-sm">
                <table className="w-full text-xs font-mono" dir="ltr">
                  <thead><tr className="bg-purple-50/80 text-slate-600"><th className="px-2 py-2 text-left w-8">#</th><th className="px-2 py-2 text-left">Host</th><th className="px-2 py-2 text-right">Loss%</th><th className="px-2 py-2 text-right">Snt</th><th className="px-2 py-2 text-right">Avg</th><th className="px-2 py-2 text-right">Best</th><th className="px-2 py-2 text-right">Worst</th><th className="px-2 py-2 text-right">StDev</th></tr></thead>
                  <tbody>
                    {mtrRows.map((r) => (
                      <tr key={r.hop} className="border-t border-purple-50/60 hover:bg-purple-50/30">
                        <td className="px-2 py-1.5 text-slate-400">{r.hop}</td>
                        <td className="px-2 py-1.5 text-slate-700 text-[10px]">{r.host}</td>
                        <td className={cn("px-2 py-1.5 text-right font-semibold", r.loss > 5 ? "text-red-600" : r.loss > 0 ? "text-amber-600" : "text-emerald-600")}>{r.loss}%</td>
                        <td className="px-2 py-1.5 text-slate-500 text-right">{r.snt}</td>
                        <td className="px-2 py-1.5 text-slate-700 text-right">{r.avg}</td>
                        <td className="px-2 py-1.5 text-emerald-600 text-right">{r.best}</td>
                        <td className="px-2 py-1.5 text-red-500 text-right">{r.worst}</td>
                        <td className="px-2 py-1.5 text-slate-400 text-right">{r.stdev}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {mtrLoading && mtrRows.length === 0 && <div className="text-center py-6 text-slate-400 text-xs"><Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-purple-500" />در حال اجرای MTR...</div>}
            <TipBox text="اگر loss در هاپ میانی هست ولی در هاپ‌های بعدی نیست، احتمالاً ICMP de-prioritized است نه مشکل واقعی." />
          </ToolCard>
        )}
      </div>
    </>
  );
}