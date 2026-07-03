import { useEffect, useRef } from "react";

export function useAutoSession() {
  const sessionRegistered = useRef(false);

  useEffect(() => {
    const registerSession = async () => {
      try {
        const token = localStorage.getItem("local_auth_token");
        
        if (!token) {
          console.log("🔴 No token found");
          return;
        }
        
        console.log("🟡 Checking active users...");
        
        // گرفتن user id از API me
        const meRes = await fetch("/api/auth/me", {
          credentials: "include",
          headers: { Authorization: `Bearer ${token}` }
        });
        
        if (!meRes.ok) {
          console.log("🔴 Failed to get user info");
          return;
        }
        
        const me = await meRes.json();
        const userId = me.id;
        console.log("🟢 User ID:", userId);
        
        // گرفتن لیست کاربران آنلاین
        const checkRes = await fetch("/api/active-users", { credentials: "include" });
        const activeUsers = await checkRes.json();
        console.log("🟡 Active users:", activeUsers);
        
        const hasActiveSession = activeUsers.some((u: any) => u.id === userId);
        console.log("Has active session:", hasActiveSession);
        
        // اگه سشن فعال نداره، یه سشن جدید ثبت کن
        if (!hasActiveSession && !sessionRegistered.current) {
          console.log("🟡 Registering new session...");
          const registerRes = await fetch("/api/register-session", {
            method: "POST",
            credentials: "include",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
          });
          
          if (registerRes.ok) {
            console.log("✅ Auto session registered successfully");
            sessionRegistered.current = true;
          } else {
            const errorText = await registerRes.text();
            console.log("🔴 Register session failed:", errorText);
          }
        }
      } catch (err) {
        console.error("🔴 Auto session error:", err);
      }
    };

    // تأخیر برای اطمینان از آماده بودن همه چیز
    const timeout = setTimeout(() => {
      registerSession();
    }, 2000);

    return () => clearTimeout(timeout);
  }, []);
}