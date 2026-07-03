// src/components/RocketBackground.tsx
import { useEffect, useState } from "react";

interface Rocket {
  id: number;
  left: string;
  top: string;
  delay: string;
  duration: string;
  direction: "left" | "right" | "up" | "down";
  emoji: string;
}

const rockets: Rocket[] = [
  { id: 1, left: "10%", top: "20%", delay: "0s", duration: "8s", direction: "right", emoji: "🚀" },
  { id: 2, left: "85%", top: "60%", delay: "2s", duration: "10s", direction: "left", emoji: "🚀" },
  { id: 3, left: "30%", top: "80%", delay: "1s", duration: "7s", direction: "up", emoji: "🚀" },
  { id: 4, left: "70%", top: "15%", delay: "3s", duration: "9s", direction: "down", emoji: "🛸" },
  { id: 5, left: "50%", top: "50%", delay: "4s", duration: "6s", direction: "right", emoji: "🔥" },
  { id: 6, left: "15%", top: "70%", delay: "5s", duration: "11s", direction: "left", emoji: "🚀" },
  { id: 7, left: "90%", top: "40%", delay: "1.5s", duration: "8.5s", direction: "up", emoji: "⭐" },
  { id: 8, left: "45%", top: "85%", delay: "3.5s", duration: "7.5s", direction: "right", emoji: "🚀" },
];

export default function RocketBackground() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none rounded-2xl">
      {/* گرادیان پس‌زمینه ابری */}
      <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-[#0A1A3A] to-[#1A3A5A]" />
      
      {/* ابرهای پراکنده */}
      <div className="absolute inset-0 opacity-30">
        <div className="absolute top-10 left-5 w-32 h-20 bg-white/10 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-20 right-10 w-40 h-24 bg-orange-500/10 rounded-full blur-3xl animate-pulse delay-1000" />
        <div className="absolute top-1/3 right-1/4 w-28 h-28 bg-blue-400/10 rounded-full blur-3xl animate-pulse delay-2000" />
        <div className="absolute bottom-1/3 left-1/3 w-36 h-20 bg-amber-500/10 rounded-full blur-3xl animate-pulse delay-1500" />
      </div>

      {/* ستاره‌های کوچک */}
      <div className="absolute inset-0">
        {[...Array(50)].map((_, i) => (
          <div
            key={i}
            className="absolute w-0.5 h-0.5 bg-white rounded-full animate-twinkle"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 3}s`,
              opacity: 0.3 + Math.random() * 0.7,
            }}
          />
        ))}
      </div>

      {/* راکت‌های متحرک */}
      {rockets.map((rocket) => {
        let animationClass = "";
        switch (rocket.direction) {
          case "right":
            animationClass = "animate-rocket-right";
            break;
          case "left":
            animationClass = "animate-rocket-left";
            break;
          case "up":
            animationClass = "animate-rocket-up";
            break;
          case "down":
            animationClass = "animate-rocket-down";
            break;
        }

        return (
          <div
            key={rocket.id}
            className={`absolute text-2xl ${animationClass}`}
            style={{
              left: rocket.left,
              top: rocket.top,
              animationDelay: rocket.delay,
              animationDuration: rocket.duration,
              filter: "drop-shadow(0 0 5px rgba(255,122,0,0.5))",
            }}
          >
            {rocket.emoji}
            {/* دود پشت راکت */}
            <div className="absolute -left-2 top-1/2 -translate-y-1/2 w-4 h-2 bg-orange-400/50 rounded-full blur-sm animate-pulse" />
          </div>
        );
      })}

      {/* استایل‌های انیمیشن */}
      <style>{`
        @keyframes rocket-right {
          0% {
            transform: translateX(0) translateY(0) rotate(0deg);
            opacity: 1;
          }
          100% {
            transform: translateX(150px) translateY(-30px) rotate(10deg);
            opacity: 0;
          }
        }
        
        @keyframes rocket-left {
          0% {
            transform: translateX(0) translateY(0) rotate(0deg);
            opacity: 1;
          }
          100% {
            transform: translateX(-150px) translateY(20px) rotate(-10deg);
            opacity: 0;
          }
        }
        
        @keyframes rocket-up {
          0% {
            transform: translateX(0) translateY(0) rotate(0deg);
            opacity: 1;
          }
          100% {
            transform: translateX(20px) translateY(-120px) rotate(-5deg);
            opacity: 0;
          }
        }
        
        @keyframes rocket-down {
          0% {
            transform: translateX(0) translateY(0) rotate(0deg);
            opacity: 1;
          }
          100% {
            transform: translateX(-20px) translateY(120px) rotate(5deg);
            opacity: 0;
          }
        }
        
        @keyframes twinkle {
          0%, 100% {
            opacity: 0.3;
          }
          50% {
            opacity: 1;
          }
        }
        
        .animate-rocket-right {
          animation: rocket-right linear infinite;
        }
        
        .animate-rocket-left {
          animation: rocket-left linear infinite;
        }
        
        .animate-rocket-up {
          animation: rocket-up linear infinite;
        }
        
        .animate-rocket-down {
          animation: rocket-down linear infinite;
        }
        
        .animate-twinkle {
          animation: twinkle 3s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
}