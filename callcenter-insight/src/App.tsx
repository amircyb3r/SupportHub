// App.tsx

import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import type { ReactNode } from "react";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
// ❌ خط ۴ رو حذف کن - این خط اضافی هست
// import { SocketProvider } from "@/hooks/useSocket";  // <-- حذف کن

// ✅ فقط این یکی رو نگه دار
import { SocketProvider } from "@/hooks/SocketProvider";
import { ChatProvider } from "@/contexts/ChatContext";
import AppLayout from "@/components/AppLayout";
import Login from "@/pages/Login";
import Dashboard from "@/pages/Dashboard";
import FeedbackPage from "@/pages/FeedbackPage";
import LiveFeedbackPage from "@/pages/LiveFeedbackPage";
import AnalyticsPage from "@/pages/AnalyticsPage";
import PhasesPage from "@/pages/PhasesPage";
import ExcelAnalytics from "@/pages/ExcelAnalytics";
import Unauthorized from "@/pages/Unauthorized";
import AnnouncementsPage from "@/pages/Announcements";
import NetworkAIChat from "@/pages/NetworkAIChat";
import PollsPage from "@/pages/PollsPage";
import IncidentsPage from "@/pages/IncidentsPage";
import ChatPage from "@/pages/ChatPage";
import NocToolPage from "@/pages/NocToolPage";
import NetworkToolsPage from "@/pages/NetworkToolsPage";
import QueueDashboardPage from "@/pages/QueueDashboardPage"; // 🆕 اضافه شد
import { GlobalNotification } from "@/components/GlobalNotification";
import { toast } from "sonner";
import { useAutoSession } from "@/hooks/useAutoSession";

function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center text-lg">
      در حال بارگذاری...
    </div>
  );
}

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;

  return <>{children}</>;
}

function RoleBasedRoute({ 
  children, 
  allowedRoles 
}: { 
  children: ReactNode; 
  allowedRoles: string[] 
}) {
  const { user, loading, role } = useAuth();

  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  
  if (!allowedRoles.includes(role || "agent")) {
    toast.error("⛔ شما دسترسی به این صفحه را ندارید", {
      position: "top-center",
      duration: 3000,
    });
    return <Navigate to="/unauthorized" replace />;
  }

  return <>{children}</>;
}

// کامپوننت جدا برای بخشی که نیاز به useAuth داره
function AuthenticatedApp() {
  useAutoSession();
  
  return (
    <>
      <GlobalNotification />
      <Routes>
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="/unauthorized" element={<Unauthorized />} />

        <Route
          path="/"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Dashboard />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/feedback"
          element={
            <ProtectedRoute>
              <AppLayout>
                <FeedbackPage />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/live-feedback"
          element={
            <RoleBasedRoute allowedRoles={["shiftlead"]}>
              <AppLayout>
                <LiveFeedbackPage />
              </AppLayout>
            </RoleBasedRoute>
          }
        />

        <Route
          path="/analytics"
          element={
            <RoleBasedRoute allowedRoles={["shiftlead"]}>
              <AppLayout>
                <AnalyticsPage />
              </AppLayout>
            </RoleBasedRoute>
          }
        />

        <Route
          path="/phases"
          element={
            <RoleBasedRoute allowedRoles={["shiftlead"]}>
              <AppLayout>
                <PhasesPage />
              </AppLayout>
            </RoleBasedRoute>
          }
        />

        <Route
          path="/excel-analytics"
          element={
            <RoleBasedRoute allowedRoles={["shiftlead"]}>
              <AppLayout>
                <ExcelAnalytics />
              </AppLayout>
            </RoleBasedRoute>
          }
        />

        <Route
          path="/announcements"
          element={
            <ProtectedRoute>
              <AppLayout>
                <AnnouncementsPage />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/network-ai"
          element={
            <ProtectedRoute>
              <AppLayout>
                <NetworkAIChat />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/polls"
          element={
            <RoleBasedRoute allowedRoles={["shiftlead", "agent"]}>
              <AppLayout>
                <PollsPage />
              </AppLayout>
            </RoleBasedRoute>
          }
        />

        <Route
          path="/incidents"
          element={
            <RoleBasedRoute allowedRoles={["shiftlead"]}>
              <AppLayout>
                <IncidentsPage />
              </AppLayout>
            </RoleBasedRoute>
          }
        />

        {/* 🆕 مسیرهای چت سازمانی */}
        <Route
          path="/chat"
          element={
            <ProtectedRoute>
              <AppLayout>
                <ChatPage />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/chat/:channelId"
          element={
            <ProtectedRoute>
              <AppLayout>
                <ChatPage />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* 🆕 ابزار NOC — استعلام مراکز مخابراتی */}
        <Route
          path="/noc-tool"
          element={
            <ProtectedRoute>
              <AppLayout>
                <NocToolPage />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* 🆕 ابزارهای شبکه — Ping, Trace, DNS, Whois, Port, MTR */}
        <Route
          path="/network-tools"
          element={
            <ProtectedRoute>
              <AppLayout>
                <NetworkToolsPage />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* 🆕 آنالیزگر کیو — نمایش داشبورد پورت ۴۰۰۰ */}
        <Route
          path="/queue-dashboard"
          element={
            <ProtectedRoute>
              <AppLayout>
                <QueueDashboardPage />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

function AppRoutes() {
  const { user } = useAuth();

  return (
    <BrowserRouter>
      {user ? <AuthenticatedApp /> : (
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/unauthorized" element={<Unauthorized />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      )}
    </BrowserRouter>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <ChatProvider>
          <AppRoutes />
        </ChatProvider>
      </SocketProvider>
    </AuthProvider>
  );
}