// src/pages/ChatPage.tsx
// صفحه چت سازمانی با دیزاین هماهنگ با داشبورد - ساعت لایو و تاریخ یکبار

import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import ChatRoom from '@/components/chat/ChatRoom';
import { MessageCircle, Users, Menu, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';

// ============================================
// پس‌زمینه متحرک (مشابه Dashboard)
// ============================================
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
          left: Math.random() * 100 + '%',
          top: Math.random() * 100 + '%',
          opacity: 0.2 + Math.random() * 0.5,
          animation: `float ${2 + Math.random() * 4}s ease-in-out infinite`,
          animationDelay: `${Math.random() * 3}s`,
        }}
      />
    ))}
    <div className="absolute text-2xl left-[5%] top-[15%] animate-flyRight opacity-30">🚀</div>
    <div className="absolute text-xl left-[88%] top-[55%] animate-flyLeft opacity-30">🛸</div>
    <div className="absolute text-xl left-[15%] top-[75%] animate-flyUp opacity-30">📡</div>
    <div className="absolute text-lg left-[75%] top-[25%] animate-flyDown opacity-30">🚀</div>
    <div className="absolute text-2xl left-[45%] top-[85%] animate-flyRight opacity-30">🌐</div>
    <div className="absolute text-xl left-[60%] top-[10%] animate-flyUp opacity-30">⭐</div>
    <div className="absolute text-lg left-[30%] top-[40%] animate-flyLeft opacity-25">📶</div>
    <div className="absolute text-xl left-[80%] top-[80%] animate-flyDown opacity-30">🚀</div>
    <div className="absolute text-lg left-[50%] top-[30%] animate-flyRight opacity-30">💫</div>
    <div className="absolute text-xl left-[10%] top-[50%] animate-flyUp opacity-30">🛰️</div>
    <style>{`
      @keyframes float { 0%,100% { transform: translateY(0px) translateX(0px); } 50% { transform: translateY(-15px) translateX(8px); } }
      @keyframes flyRight { 0% { transform: translateX(0); opacity: 0.3; } 100% { transform: translateX(200px); opacity: 0; } }
      @keyframes flyLeft { 0% { transform: translateX(0); opacity: 0.3; } 100% { transform: translateX(-200px); opacity: 0; } }
      @keyframes flyUp { 0% { transform: translateY(0); opacity: 0.3; } 100% { transform: translateY(-160px); opacity: 0; } }
      @keyframes flyDown { 0% { transform: translateY(0); opacity: 0.3; } 100% { transform: translateY(160px); opacity: 0; } }
    `}</style>
  </div>
);

// ============================================
// هدر صفحه چت (هماهنگ با داشبورد)
// ============================================
interface ChatHeaderProps {
  channelName?: string;
  memberCount?: number;
  onToggleSidebar?: () => void;
  showSidebarToggle?: boolean;
  isSidebarOpen?: boolean;
}

const ChatHeader: React.FC<ChatHeaderProps> = ({
  channelName,
  memberCount,
  onToggleSidebar,
  showSidebarToggle = false,
  isSidebarOpen = false,
}) => {
  const { user } = useAuth();
  const [currentTime, setCurrentTime] = useState(new Date());

  // آپدیت هر ثانیه برای نمایش ساعت لایو
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const formattedDate = currentTime.toLocaleDateString('fa-IR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const formattedTime = currentTime.toLocaleTimeString('fa-IR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  return (
    <div className="relative z-10 bg-gradient-to-r from-[#0057B8] via-[#0A6FD8] to-[#FF7A00] text-white shadow-lg">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.12),transparent_70%)]" />
      <div className="relative flex items-center justify-between px-4 py-3 md:px-6">
        {/* سمت چپ: آیکون + عنوان کانال + تعداد اعضا */}
        <div className="flex items-center gap-3 min-w-0">
          {showSidebarToggle && (
            <button
              onClick={onToggleSidebar}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition-colors md:hidden"
              aria-label="Toggle sidebar"
            >
              {isSidebarOpen ? (
                <X className="w-5 h-5 text-white" />
              ) : (
                <Menu className="w-5 h-5 text-white" />
              )}
            </button>
          )}

          <div className="w-9 h-9 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center shadow-md flex-shrink-0">
            <MessageCircle className="w-4.5 h-4.5 text-white" />
          </div>

          <div className="min-w-0">
            <h1 className="text-base md:text-lg font-bold text-white truncate">
              {channelName || 'چت سازمانی'}
            </h1>
            <div className="flex items-center gap-3 text-xs text-white/80">
              {memberCount !== undefined && (
                <span className="flex items-center gap-1">
                  <Users className="w-3 h-3" />
                  {memberCount} عضو
                </span>
              )}
            </div>
          </div>
        </div>

        {/* سمت راست: ساعت لایو + تاریخ (فقط یکبار) */}
        <div className="flex items-center gap-3 text-sm text-white/90 flex-shrink-0">
          <div className="hidden md:flex items-center gap-2 bg-white/10 backdrop-blur px-3 py-1.5 rounded-full">
            <span className="text-xs font-medium text-white/90">{formattedDate}</span>
            <span className="text-sm font-bold text-white bg-white/20 px-2.5 py-0.5 rounded-md font-mono tracking-wide">
              {formattedTime}
            </span>
          </div>
          {/* آواتار کاربر (بدون نام) */}
          <div className="flex items-center">
            <div className="w-8 h-8 rounded-full bg-white/20 backdrop-blur flex items-center justify-center text-white text-sm font-bold shadow-sm flex-shrink-0 ring-2 ring-white/30">
              {user?.full_name?.charAt(0) || user?.email?.charAt(0) || 'ک'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================
// کامپوننت اصلی
// ============================================
const ChatPage: React.FC = () => {
  const { channelId } = useParams<{ channelId?: string }>();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [channelName, setChannelName] = useState<string | undefined>(undefined);
  const [memberCount, setMemberCount] = useState<number | undefined>(undefined);

  const handleChannelInfo = (name?: string, count?: number) => {
    if (name) setChannelName(name);
    if (count !== undefined) setMemberCount(count);
  };

  return (
    <div className="h-screen w-full overflow-hidden relative bg-gray-50 dark:bg-gray-900">
      <BackgroundWithRockets />

      <ChatHeader
        channelName={channelName || (channelId ? `کانال ${channelId.slice(0, 8)}` : 'شاتل ')}
        memberCount={memberCount}
        showSidebarToggle={true}
        isSidebarOpen={isSidebarOpen}
        onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
      />

      <div className={cn(
        "relative z-10 h-[calc(100vh-64px)] md:h-[calc(100vh-72px)] transition-all duration-300",
        isSidebarOpen ? 'md:mr-80' : 'md:mr-0'
      )}>
        <ChatRoom 
          channelId={channelId}
          onChannelInfo={handleChannelInfo}
        />
      </div>

      {isSidebarOpen && (
        <div className="md:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-sm" onClick={() => setIsSidebarOpen(false)}>
          <div className="absolute top-0 right-0 h-full w-80 bg-white dark:bg-gray-800 shadow-xl" onClick={e => e.stopPropagation()}>
            <div className="p-4 border-b border-gray-200 dark:border-gray-700">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-gray-900 dark:text-white">کانال‌ها</h3>
                <button onClick={() => setIsSidebarOpen(false)} className="p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700">
                  <X className="w-5 h-5 text-gray-600 dark:text-gray-300" />
                </button>
              </div>
            </div>
            <div className="p-4 text-gray-600 dark:text-gray-400">
              <p className="text-sm">لیست کانال‌ها در اینجا نمایش داده می‌شود</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ChatPage;