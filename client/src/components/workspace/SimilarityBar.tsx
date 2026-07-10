import { useState, useEffect } from "react";

export function SimilarityBar({ label, score }: { label: string; score: number }) {
  const [filled, setFilled] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setFilled(true), 200);
    return () => clearTimeout(t);
  }, []);
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className="text-muted-foreground">{label}</span>
        <span className="text-cyan-400 font-mono">{score.toFixed(2)}</span>
      </div>
      <div className="h-1 rounded-full bg-white/5 overflow-hidden">
        <div
          className="h-full rounded-full"
          style={{
            width: filled ? `${score * 100}%` : "0%",
            background: "linear-gradient(90deg, #7c3aed80, #06f8ff)",
            transition: "width 0.9s cubic-bezier(0.23,1,0.32,1) 0.3s",
            boxShadow: "0 0 6px rgba(6,248,255,0.4)",
          }}
        />
      </div>
    </div>
  );
}
