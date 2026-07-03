import { useState, useRef, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Send,
  Bot,
  User,
  Copy,
  CheckCheck,
  Loader2,
  ExternalLink,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  links?: { title: string; url: string }[];
}

type LinkItem = { title: string; url: string };

const PROXY_URL = "/gapgpt/chat/completions";
const STORAGE_KEY = "network_chat_history_v2";
const MAX_HISTORY = 100;
const MAX_CONTEXT_MESSAGES = 10;

const SYSTEM_PROMPT = `شما یک کارشناس ارشد شبکه و پشتیبانی اینترنت هستید.

قوانین:
1. پاسخ فقط متن ساده باشد، بدون markdown و بدون **.
2. پاسخ فارسی باشد.
3. پاسخ حداکثر 6 خط باشد.
4. پاسخ مستقیم، اجرایی و مناسب اپراتور پشتیبانی باشد.
5. اگر سؤال مربوط به مودم باشد، اول IP ورود و سپس نام کاربری/رمز را بگو.
6. IP مودم‌های سیم‌کارتی معمولاً 192.168.70.1 یا 192.168.100.1 است.
7. IP مودم‌های ADSL/VDSL معمولاً 192.168.1.1 است.
8. نام کاربری و رمز عبور پیش‌فرض معمولاً admin / admin است.
9. هرگز لینک نده. لینک‌ها را حذف کن.
10. اگر سؤال مبهم بود، فقط یک سؤال کوتاه برای روشن شدن موضوع بپرس.
`;

function extractModemModel(text: string): string | null {
  const patterns = [
    /ZLT [\w\d]+/i,
    /TD-W\d{4}/i,
    /(Huawei|HUAWEI) [\w\d]+/i,
    /MikroTik [\w\d]+/i,
    /TP-Link [\w\d]+/i,
    /D-Link [\w\d]+/i,
  ];
  for (const regex of patterns) {
    const match = text.match(regex);
    if (match) return match[0];
  }
  return null;
}

function isConfigQuery(query: string): boolean {
  const keywords = ["کانفیگ", "config", "کانفینگ", "تنظیمات مودم", "راه اندازی مودم"];
  return keywords.some(kw => query.toLowerCase().includes(kw.toLowerCase()));
}

const LinksCard = ({ links }: { links?: LinkItem[] }) => {
  if (!links?.length) return null;
  return (
    <div className="mt-3 rounded-lg bg-amber-50 p-3 border border-amber-200">
      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-amber-700">
        <ExternalLink className="h-3.5 w-3.5" />
        لینک کمکی از آپارات:
      </p>
      {links.map((link, idx) => (
        <a
          key={idx}
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          className="block break-all rounded-md bg-white p-2 text-xs text-blue-600 hover:bg-amber-100"
        >
          {link.title}
        </a>
      ))}
    </div>
  );
};

const BackgroundWithRockets = () => {
  const stars = useMemo(
    () =>
      Array.from({ length: 40 }, () => ({
        left: Math.random() * 100,
        top: Math.random() * 100,
        size: Math.random() * 2 + 1,
        opacity: 0.3 + Math.random() * 0.5,
        duration: 2 + Math.random() * 3,
      })),
    []
  );

  return (
    <div className="fixed inset-0 -z-10 overflow-hidden">
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(135deg, #FFFFFF 0%, #80B5E0 30%, #0057B8 60%, #FF7A00 85%, #FFB347 100%)",
        }}
      />
      {stars.map((s, i) => (
        <div
          key={i}
          className="absolute rounded-full bg-white"
          style={{
            width: s.size,
            height: s.size,
            left: `${s.left}%`,
            top: `${s.top}%`,
            opacity: s.opacity,
            animation: `twinkle ${s.duration}s ease-in-out infinite`,
          }}
        />
      ))}
      <div className="absolute text-2xl left-[5%] top-[15%] animate-flyRight opacity-50">🚀</div>
      <div className="absolute text-xl left-[88%] top-[55%] animate-flyLeft opacity-50">🛸</div>
      <div className="absolute text-xl left-[15%] top-[75%] animate-flyUp opacity-50">📡</div>
      <div className="absolute text-lg left-[75%] top-[25%] animate-flyDown opacity-50">🚀</div>
      <div className="absolute text-2xl left-[45%] top-[85%] animate-flyRight opacity-50">🌐</div>
      <style>{`
        @keyframes twinkle { 0%,100% { opacity: 0.1; } 50% { opacity: 0.5; } }
        @keyframes flyRight { 0% { transform: translateX(0); opacity: 0.5; } 100% { transform: translateX(200px); opacity: 0; } }
        @keyframes flyLeft { 0% { transform: translateX(0); opacity: 0.5; } 100% { transform: translateX(-200px); opacity: 0; } }
        @keyframes flyUp { 0% { transform: translateY(0); opacity: 0.5; } 100% { transform: translateY(-160px); opacity: 0; } }
        @keyframes flyDown { 0% { transform: translateY(0); opacity: 0.5; } 100% { transform: translateY(160px); opacity: 0; } }
      `}</style>
    </div>
  );
};

export default function NetworkAIChat() {
  const [messages, setMessages] = useState<Message[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed.map((m: any) => ({ ...m, timestamp: new Date(m.timestamp) }));
      }
    } catch {}
    return [
      {
        id: "welcome",
        role: "assistant",
        content:
          "سلام! 👋 من دستیار هوشمند شبکه هستم.\n\nبرای دریافت آموزش تصویری کانفیگ مودم، کافی است مدل مودم خود را همراه با واژه «کانفیگ» بپرسید.\n\nمثال: «کانفیگ مودم ZLT X28 Pro»",
        timestamp: new Date(),
      },
    ];
  });

  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-MAX_HISTORY)));
    } catch {}
  }, [messages]);

  const copyToClipboard = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
      toast.success("کپی شد");
    } catch {
      toast.error("کپی ناموفق بود");
    }
  };

  const clearHistory = () => {
    setMessages([
      {
        id: "welcome-new",
        role: "assistant",
        content:
          "سلام! تاریخچه پاک شد. فراموش نکنید برای دریافت لینک آپارات، واژه «کانفیگ» را همراه با مدل مودم بپرسید.",
        timestamp: new Date(),
      },
    ]);
    toast.info("تاریخچه چت پاک شد");
  };

  const sendMessage = async () => {
    const userQuery = input.trim();
    if (!userQuery || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: userQuery,
      timestamp: new Date(),
    };

    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInput("");
    setIsLoading(true);

    try {
      const historyMessages = nextMessages.slice(-MAX_CONTEXT_MESSAGES);
      const apiMessages = [
        { role: "system", content: SYSTEM_PROMPT },
        ...historyMessages.map((m) => ({
          role: m.role === "user" ? "user" : "assistant",
          content: m.content,
        })),
      ];

      const response = await fetch(PROXY_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "gpt-4o",
          messages: apiMessages,
          temperature: 0.3,
          max_tokens: 800,
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`HTTP ${response.status}: ${errText}`);
      }
      const data = await response.json();
      let aiContent = data.choices?.[0]?.message?.content;
      if (!aiContent) throw new Error("پاسخ نامعتبر");

      aiContent = aiContent.replace(/\*\*/g, "").trim();

      let finalLinks: LinkItem[] | undefined = undefined;
      if (isConfigQuery(userQuery)) {
        const model = extractModemModel(userQuery);
        if (model) {
          finalLinks = [
            {
              title: `📺 آموزش تصویری کانفیگ ${model} در آپارات`,
              url: `https://www.aparat.com/search/${encodeURIComponent(`کانفیگ مودم ${model}`)}`,
            },
          ];
        }
      }

      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content: aiContent,
          timestamp: new Date(),
          links: finalLinks,
        },
      ]);
    } catch (err: any) {
      console.error(err);
      toast.error(`❌ خطا: ${err.message || "مشکل در ارتباط با سرور"}`);
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content: `⚠️ خطا در دریافت پاسخ: ${err.message}. لطفاً دوباره تلاش کنید.`,
          timestamp: new Date(),
        },
      ]);
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
    }
  };

  return (
    <>
      <BackgroundWithRockets />
      <div className="relative z-10 container mx-auto flex h-[calc(100vh-6rem)] flex-col p-4 md:p-6">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-4 overflow-hidden rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 p-4 text-white shadow-xl"
        >
          <div className="relative flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-white/20 p-2 backdrop-blur">
                <Bot className="h-6 w-6" />
              </div>
              <div>
                <h1 className="flex items-center gap-2 text-xl font-bold">
                  🤖 دستیار تخصصی شبکه
                  <Badge className="border-none bg-emerald-500/30 text-[10px] text-emerald-300">GPT-4o</Badge>
                  <Badge className="border-none bg-blue-500/30 text-[10px] text-blue-300">🔗 لینک آپارات</Badge>
                </h1>
                <p className="text-xs text-white/70">پاسخ تخصصی + لینک آپارات (در صورت کانفیگ مودم)</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={clearHistory}
                className="border-white/20 bg-white/10 text-white hover:bg-red-500/50 hover:border-red-400 transition-all"
                title="پاک کردن تمام تاریخچه چت"
              >
                <Trash2 className="h-4 w-4 ml-1" />
                پاک کردن تاریخچه
              </Button>
            </div>
          </div>
        </motion.div>

        <Card className="flex flex-1 flex-col overflow-hidden rounded-2xl border-0 bg-white/80 shadow-xl backdrop-blur-sm">
          <ScrollArea className="flex-1 p-4">
            <div className="space-y-4">
              <AnimatePresence initial={false}>
                {messages.map((msg, idx) => (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, x: msg.role === "user" ? 20 : -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.05, duration: 0.2 }}
                    className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                  >
                    {msg.role === "assistant" && (
                      <Avatar className="h-8 w-8 shrink-0">
                        <AvatarFallback className="bg-gradient-to-br from-[#0057B8] to-[#FF7A00] text-white">
                          <Bot className="h-4 w-4" />
                        </AvatarFallback>
                      </Avatar>
                    )}

                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-2 shadow-sm lg:max-w-[70%] ${
                        msg.role === "user"
                          ? "rounded-br-none bg-gradient-to-r from-[#0057B8] to-[#0A6FD8] text-white"
                          : "rounded-bl-none border border-slate-200 bg-white text-slate-800"
                      }`}
                    >
                      <p className="whitespace-pre-wrap text-sm leading-relaxed">{msg.content}</p>
                      {msg.role === "assistant" && msg.links && msg.links.length > 0 && <LinksCard links={msg.links} />}
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <span className="text-[9px] opacity-60">
                          {new Intl.DateTimeFormat("fa-IR", {
                            hour: "2-digit",
                            minute: "2-digit",
                          }).format(msg.timestamp)}
                        </span>
                        {msg.role === "assistant" && (
                          <button
                            onClick={() => copyToClipboard(msg.content, msg.id)}
                            className="text-slate-400 transition hover:text-slate-600"
                          >
                            {copiedId === msg.id ? (
                              <CheckCheck className="h-3 w-3 text-green-500" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    {msg.role === "user" && (
                      <Avatar className="h-8 w-8 shrink-0">
                        <AvatarFallback className="bg-slate-700 text-white">
                          <User className="h-4 w-4" />
                        </AvatarFallback>
                      </Avatar>
                    )}
                  </motion.div>
                ))}

                {isLoading && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex justify-start gap-3"
                  >
                    <Avatar className="h-8 w-8 shrink-0">
                      <AvatarFallback className="bg-gradient-to-br from-[#0057B8] to-[#FF7A00] text-white">
                        <Bot className="h-4 w-4" />
                      </AvatarFallback>
                    </Avatar>
                    <div className="rounded-2xl rounded-bl-none border border-slate-200 bg-white px-4 py-2 shadow-sm">
                      <div className="flex items-center gap-1">
                        <Loader2 className="h-4 w-4 animate-spin text-[#0057B8]" />
                        <span className="text-xs text-slate-500">در حال دریافت پاسخ...</span>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
              <div ref={messagesEndRef} />
            </div>
          </ScrollArea>

          <div className="border-t border-slate-200 bg-white/50 p-4 backdrop-blur-sm">
            <div className="flex gap-2">
              <Input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !isLoading && sendMessage()}
                placeholder="مثال: کانفیگ مودم ZLT X28 Pro ..."
                className="flex-1 rounded-xl border-slate-200 bg-white"
                disabled={isLoading}
              />
              <Button
                onClick={sendMessage}
                disabled={!input.trim() || isLoading}
                className="rounded-xl bg-gradient-to-r from-[#0057B8] to-[#FF7A00] px-5 text-white hover:from-[#0057B8]/90 hover:to-[#FF7A00]/90"
              >
                {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
              </Button>
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}