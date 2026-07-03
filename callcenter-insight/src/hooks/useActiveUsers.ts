import { useState, useEffect, useRef } from "react";

interface ActiveUser {
  id: string;
  full_name: string;
  email: string;
  last_activity: string;
}

export function useActiveUsers() {
  const [activeUsers, setActiveUsers] = useState<ActiveUser[]>([]);
  const [loading, setLoading] = useState(true);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const heartbeatRef = useRef<NodeJS.Timeout | null>(null);

  // تابع heartbeat: هر 15 ثانیه به سرور بگو "من زنده‌ام"
  const sendHeartbeat = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return;
      
      await fetch("/api/heartbeat", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
    } catch (err) {
      console.error("Heartbeat error:", err);
    }
  };

  // دریافت لیست کاربران آنلاین
  const fetchActiveUsers = async () => {
    try {
      const res = await fetch("/api/active-users", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setActiveUsers(data);
      }
    } catch (err) {
      console.error("Fetch active users error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // شروع heartbeat و polling
    sendHeartbeat();
    fetchActiveUsers();

    heartbeatRef.current = setInterval(sendHeartbeat, 15000); // هر 15 ثانیه
    intervalRef.current = setInterval(fetchActiveUsers, 5000); // هر 5 ثانیه

    return () => {
      if (heartbeatRef.current) clearInterval(heartbeatRef.current);
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  return { activeUsers, loading, count: activeUsers.length };
}