export default function RocketBackground() {
  return (
    <div className="absolute inset-0 -z-10 overflow-hidden rounded-2xl">
      <div className="absolute inset-0 bg-gradient-to-br from-[#0A1628] via-[#1A2A4A] to-[#2A1A3A]" />
      
      {[...Array(50)].map((_, i) => (
        <div
          key={i}
          className="absolute w-0.5 h-0.5 bg-white rounded-full"
          style={{
            left: `${Math.random() * 100}%`,
            top: `${Math.random() * 100}%`,
            opacity: 0.3 + Math.random() * 0.7,
          }}
        />
      ))}
      
      <div className="absolute text-2xl" style={{ left: "5%", top: "20%", animation: "rocket1 8s linear infinite" }}>🚀</div>
      <div className="absolute text-2xl" style={{ left: "85%", top: "60%", animation: "rocket2 10s linear infinite" }}>🚀</div>
      <div className="absolute text-2xl" style={{ left: "25%", top: "75%", animation: "rocket3 7s linear infinite" }}>🛸</div>
      <div className="absolute text-2xl" style={{ left: "75%", top: "15%", animation: "rocket4 9s linear infinite" }}>🚀</div>
      <div className="absolute text-2xl" style={{ left: "45%", top: "45%", animation: "rocket5 6s linear infinite" }}>🔥</div>

      <style>{`
        @keyframes rocket1 {
          0% { transform: translateX(0) translateY(0) rotate(0deg); opacity: 1; }
          100% { transform: translateX(180px) translateY(-50px) rotate(15deg); opacity: 0; }
        }
        @keyframes rocket2 {
          0% { transform: translateX(0) translateY(0) rotate(0deg); opacity: 1; }
          100% { transform: translateX(-180px) translateY(40px) rotate(-15deg); opacity: 0; }
        }
        @keyframes rocket3 {
          0% { transform: translateX(0) translateY(0) rotate(0deg); opacity: 1; }
          100% { transform: translateX(40px) translateY(-160px) rotate(-10deg); opacity: 0; }
        }
        @keyframes rocket4 {
          0% { transform: translateX(0) translateY(0) rotate(0deg); opacity: 1; }
          100% { transform: translateX(-40px) translateY(160px) rotate(10deg); opacity: 0; }
        }
        @keyframes rocket5 {
          0% { transform: translateX(0) translateY(0) rotate(0deg); opacity: 1; }
          100% { transform: translateX(130px) translateY(-30px) rotate(8deg); opacity: 0; }
        }
      `}</style>
    </div>
  );
}