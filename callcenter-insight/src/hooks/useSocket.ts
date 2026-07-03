// src/hooks/useSocket.ts

import { useEffect, useState } from "react";
import { io, Socket } from "socket.io-client";
import { useAuth } from "./useAuth";

const SOCKET_URL = import.meta.env.VITE_WS_URL || "http://localhost:3001";

// ──────────────────────────────────────────────────────────────────────────
// ⚠️ نکته خیلی مهم: این هوک از چند جای مختلف برنامه صدا زده می‌شود
// (مثلاً هم داخل useChat و هم مستقیم داخل ChatRoom). قبلاً هر بار که
// useSocket() صدا زده می‌شد یک اتصال Socket.IO کاملاً جدید ساخته می‌شد؛
// یعنی دو (یا بیشتر) اتصال جدا به سرور داشتیم. نتیجه این بود که یک
// کامپوننت روی یک اتصال عضو روم کانال می‌شد (join_chat_channel) ولی
// listenerهای رویدادهایی مثل ریکشن و پیام جدید روی اتصال دیگری ست شده
// بودند که اصلاً عضو آن روم نبود — پس هیچ‌وقت رویدادها به آن نمی‌رسید.
// این دقیقاً همان دلیلی بود که ریکشن‌ها و ترد بدون رفرش آپدیت نمی‌شدند.
//
// راه‌حل: یک سوکت Singleton که بین همهٔ صداکننده‌های useSocket مشترک است.
// هر چقدر هم useSocket() صدا زده شود، فقط یک اتصال واقعی به سرور وجود
// خواهد داشت و همهٔ join/listenerها روی همان یک اتصال انجام می‌شود.
// ──────────────────────────────────────────────────────────────────────────

let sharedSocket: Socket | null = null;
let sharedToken: string | null = null;
let refCount = 0;
let pendingDisconnectTimer: ReturnType<typeof setTimeout> | null = null;

const connectionListeners = new Set<(connected: boolean) => void>();

function notifyConnection(connected: boolean) {
  connectionListeners.forEach((cb) => {
    try {
      cb(connected);
    } catch (e) {
      console.error("Socket listener error:", e);
    }
  });
}

function createSocket(token: string, userId: string): Socket {
  console.log("🔄 Creating shared socket connection...");

  const socket = io(SOCKET_URL, {
    auth: { token },
    withCredentials: true,
    path: "/socket.io",
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    timeout: 20000,
  });

  socket.on("connect", () => {
    console.log("✅ Socket connected (shared):", socket.id);
    socket.emit("register", userId);
    notifyConnection(true);
  });

  socket.on("disconnect", (reason) => {
    console.log(`🔴 Socket disconnected: ${reason}`);
    notifyConnection(false);
  });

  socket.on("connect_error", (err) => {
    console.error("❌ Socket connection error:", err.message);
    notifyConnection(false);
  });

  socket.on("users_online", (data) => {
    console.log("👥 Online users:", data);
  });

  return socket;
}

export function useSocket() {
  const { user, token } = useAuth();
  const [socketInstance, setSocketInstance] = useState<Socket | null>(sharedSocket);
  const [isConnected, setIsConnected] = useState<boolean>(sharedSocket?.connected || false);

  useEffect(() => {
    if (!user || !token) {
      console.log("⏳ Waiting for user/token...");
      return;
    }

    // اگر تایمر قطع‌کردن سوکت در حال اجراست، چون دوباره یک مصرف‌کننده
    // پیدا شد، آن را کنسل می‌کنیم تا اتصال موجود باقی بماند.
    if (pendingDisconnectTimer) {
      clearTimeout(pendingDisconnectTimer);
      pendingDisconnectTimer = null;
    }

    // اگر سوکت مشترکی وجود ندارد یا توکن عوض شده (مثلاً لاگین کاربر جدید)،
    // یک اتصال جدید می‌سازیم. در غیر این صورت از همان اتصال موجود استفاده می‌شود.
    if (!sharedSocket || sharedToken !== token) {
      if (sharedSocket) {
        sharedSocket.disconnect();
      }
      sharedSocket = createSocket(token, user.id);
      sharedToken = token;
    }

    refCount += 1;
    setSocketInstance(sharedSocket);
    setIsConnected(sharedSocket.connected);

    const handleConnectionChange = (connected: boolean) => setIsConnected(connected);
    connectionListeners.add(handleConnectionChange);

    return () => {
      connectionListeners.delete(handleConnectionChange);
      refCount = Math.max(0, refCount - 1);

      if (refCount === 0) {
        // یک مهلت کوتاه قبل از قطع واقعی می‌دیم تا اگر کامپوننت دیگری
        // (یا React Strict Mode) دوباره سریع mount شد، اتصال از نو ساخته نشود.
        pendingDisconnectTimer = setTimeout(() => {
          if (refCount === 0 && sharedSocket) {
            console.log("🧹 No more listeners, disconnecting shared socket...");
            sharedSocket.disconnect();
            sharedSocket = null;
            sharedToken = null;
          }
          pendingDisconnectTimer = null;
        }, 300);
      }
    };
  }, [user, token]);

  return {
    socket: socketInstance,
    isConnected,
  };
}