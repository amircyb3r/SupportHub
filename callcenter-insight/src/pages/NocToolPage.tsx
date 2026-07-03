// src/pages/NocToolPage.tsx
// صفحه استعلام وضعیت مراکز مخابراتی — ابزار Flask داخل iframe

import { useState, useRef } from "react";
import { Radio, RefreshCw, ExternalLink, Maximize2, Minimize2, Wifi } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

// ─── آدرس سرور Flask — در صورت نیاز تغییر دهید ───
const NOC_TOOL_URL = "http://localhost:5000";

export default function NocToolPage() {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const handleReload = () => {
    setIsLoaded(false);
    setHasError(false);
    setReloadKey((k) => k + 1);
  };

  const handleLoad = () => {
    setIsLoaded(true);
    setHasError(false);
  };

  const handleError = () => {
    setIsLoaded(true);
    setHasError(true);
  };

  return (
    <div
      className={cn(
        "flex flex-col h-full transition-all duration-300",
        isFullscreen && "fixed inset-0 z-50 bg-slate-900"
      )}
    >
      {/* ─── Header Bar ─── */}
      <div
        className={cn(
          "flex items-center justify-between px-4 py-2.5 flex-shrink-0 border-b",
          isFullscreen
            ? "bg-slate-900 border-slate-700"
            : "bg-white/70 dark:bg-slate-800/70 backdrop-blur-sm border-slate-200 dark:border-slate-700"
        )}
      >
        {/* عنوان و وضعیت */}
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 blur-md opacity-50" />
            <div className="relative w-8 h-8 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 flex items-center justify-center shadow-md">
              <Radio className="w-4 h-4 text-white" />
            </div>
          </div>
          <div>
            <h2
              className={cn(
                "text-sm font-bold leading-none",
                isFullscreen ? "text-white" : "text-slate-800 dark:text-white"
              )}
            >
              استعلام مراکز مخابراتی
            </h2>
            <p
              className={cn(
                "text-[10px] mt-0.5",
                isFullscreen ? "text-slate-400" : "text-slate-500 dark:text-slate-400"
              )}
            >
              بررسی وضعیت ICMP و گراف Zabbix
            </p>
          </div>

          {/* نشانگر وضعیت اتصال */}
          <Badge
            className={cn(
              "text-[10px] border-0 transition-all duration-300",
              isLoaded && !hasError
                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                : hasError
                ? "bg-red-500/15 text-red-500"
                : "bg-amber-500/15 text-amber-500"
            )}
          >
            <span
              className={cn(
                "w-1.5 h-1.5 rounded-full mr-1 inline-block",
                isLoaded && !hasError
                  ? "bg-emerald-500 animate-pulse"
                  : hasError
                  ? "bg-red-500"
                  : "bg-amber-500 animate-pulse"
              )}
            />
            {isLoaded && !hasError ? "متصل" : hasError ? "خطا در اتصال" : "در حال اتصال..."}
          </Badge>
        </div>

        {/* دکمه‌های کنترلی */}
        <div className="flex items-center gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleReload}
            className={cn(
              "h-8 px-3 text-xs gap-1.5 transition-all duration-200",
              isFullscreen
                ? "text-slate-400 hover:text-white hover:bg-white/10"
                : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10"
            )}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">بارگذاری مجدد</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => window.open(NOC_TOOL_URL, "_blank")}
            className={cn(
              "h-8 px-3 text-xs gap-1.5 transition-all duration-200",
              isFullscreen
                ? "text-slate-400 hover:text-white hover:bg-white/10"
                : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10"
            )}
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">باز در تب جدید</span>
          </Button>

          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsFullscreen(!isFullscreen)}
            className={cn(
              "h-8 w-8 transition-all duration-200",
              isFullscreen
                ? "text-slate-400 hover:text-white hover:bg-white/10"
                : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10"
            )}
            title={isFullscreen ? "خروج از تمام‌صفحه" : "تمام‌صفحه"}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </Button>
        </div>
      </div>

      {/* ─── iframe wrapper ─── */}
      <div className="flex-1 relative overflow-hidden">
        {/* Skeleton / loading overlay */}
        {!isLoaded && !hasError && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-slate-50 dark:bg-slate-900">
            <div className="relative">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-xl shadow-blue-500/30 animate-pulse">
                <Radio className="w-8 h-8 text-white" />
              </div>
              <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-amber-400 border-2 border-white dark:border-slate-900 flex items-center justify-center">
                <Wifi className="w-2.5 h-2.5 text-white" />
              </div>
            </div>
            <div className="text-center space-y-1">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">در حال اتصال به سرور NOC...</p>
              <p className="text-xs text-slate-400">{NOC_TOOL_URL}</p>
            </div>
            <div className="flex gap-1.5">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="w-2 h-2 rounded-full bg-blue-500"
                  style={{ animation: `bounce 1s ease-in-out ${i * 0.15}s infinite` }}
                />
              ))}
            </div>
            <style>{`@keyframes bounce { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-8px)} }`}</style>
          </div>
        )}

        {/* Error state */}
        {hasError && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-slate-50 dark:bg-slate-900">
            <div className="w-16 h-16 rounded-2xl bg-red-100 dark:bg-red-500/10 flex items-center justify-center">
              <Radio className="w-8 h-8 text-red-500" />
            </div>
            <div className="text-center space-y-1 max-w-xs">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">اتصال به سرور NOC ممکن نیست</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                مطمئن شوید سرور Flask روی{" "}
                <code className="font-mono bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded text-[10px]">
                  {NOC_TOOL_URL}
                </code>{" "}
                در حال اجراست.
              </p>
            </div>
            <Button
              size="sm"
              onClick={handleReload}
              className="bg-gradient-to-r from-cyan-500 to-blue-600 text-white border-0 hover:opacity-90 transition-opacity gap-2"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              تلاش مجدد
            </Button>
          </div>
        )}

        {/* iframe اصلی */}
        <iframe
          key={reloadKey}
          ref={iframeRef}
          src={NOC_TOOL_URL}
          title="NOC Tool — استعلام مراکز مخابراتی"
          className="w-full h-full border-0"
          onLoad={handleLoad}
          onError={handleError}
          allow="same-origin"
          style={{ display: hasError ? "none" : "block" }}
        />
      </div>
    </div>
  );
}