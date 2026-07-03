// src/pages/QueueDashboardPage.tsx
import { useEffect, useRef } from "react";

export default function QueueDashboardPage() {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (iframe) {
      iframe.style.height = "100vh";
      iframe.style.width = "100%";
      iframe.style.border = "none";
    }
  }, []);

  return (
    <div className="w-full h-full min-h-screen">
      <iframe
        ref={iframeRef}
        src="http://localhost:4000"
        title="آنالیزگر کیو"
        className="w-full h-screen border-0"
        allowFullScreen
      />
    </div>
  );
}