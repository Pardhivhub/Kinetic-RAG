import { useRef, useState, type ReactNode } from "react";

interface HolographicCardProps {
  children: ReactNode;
  className?: string;
  maxTilt?: number; // degrees, default 12
  glowColor?: "cyan" | "purple";
  shimmer?: boolean;
}

const GLOW_COLORS = {
  cyan: "rgba(6,248,255,0.18)",
  purple: "rgba(124,58,237,0.2)",
};

const BORDER_COLORS = {
  cyan: "rgba(6,248,255,0.35)",
  purple: "rgba(124,58,237,0.4)",
};

export default function HolographicCard({
  children,
  className = "",
  maxTilt = 10,
  glowColor = "cyan",
  shimmer = true,
}: HolographicCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [shine, setShine] = useState({ x: 50, y: 50 });
  const [isHovered, setIsHovered] = useState(false);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const card = cardRef.current;
    if (!card) return;

    const rect = card.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    const mx = e.clientX - cx;
    const my = e.clientY - cy;

    const rotY = (mx / (rect.width / 2)) * maxTilt;
    const rotX = -(my / (rect.height / 2)) * maxTilt;

    const shineX = ((e.clientX - rect.left) / rect.width) * 100;
    const shineY = ((e.clientY - rect.top) / rect.height) * 100;

    setTilt({ x: rotX, y: rotY });
    setShine({ x: shineX, y: shineY });
  };

  const handleMouseLeave = () => {
    setTilt({ x: 0, y: 0 });
    setShine({ x: 50, y: 50 });
    setIsHovered(false);
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={handleMouseLeave}
      className={`holo-card relative rounded-xl overflow-hidden ${className}`}
      style={{
        transform: isHovered
          ? `perspective(800px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg) scale(1.02)`
          : `perspective(800px) rotateX(0deg) rotateY(0deg) scale(1)`,
        transition: isHovered
          ? "transform 0.08s ease, box-shadow 0.2s ease, border-color 0.2s ease"
          : "transform 0.5s cubic-bezier(0.23,1,0.32,1), box-shadow 0.4s ease, border-color 0.4s ease",
        boxShadow: isHovered
          ? `0 0 40px ${GLOW_COLORS[glowColor]}, 0 30px 80px rgba(0,0,0,0.5)`
          : "0 4px 24px rgba(0,0,0,0.3)",
        borderColor: isHovered ? BORDER_COLORS[glowColor] : undefined,
      }}
    >
      {/* Iridescent shine overlay */}
      {isHovered && (
        <div
          className="absolute inset-0 pointer-events-none z-10 rounded-xl"
          style={{
            background: `radial-gradient(circle at ${shine.x}% ${shine.y}%, rgba(255,255,255,0.06), transparent 60%)`,
            transition: "background 0.06s ease",
          }}
        />
      )}

      {/* Rainbow edge */}
      {isHovered && (
        <div
          className="absolute inset-0 pointer-events-none z-10 rounded-xl"
          style={{
            background: `conic-gradient(
              from ${(tilt.y / maxTilt) * 180}deg at ${shine.x}% ${shine.y}%,
              rgba(6,248,255,0.04),
              rgba(224,64,251,0.04),
              rgba(124,58,237,0.04),
              rgba(6,248,255,0.04)
            )`,
          }}
        />
      )}

      {/* Shimmer sweep */}
      {shimmer && (
        <div
          className="absolute inset-0 pointer-events-none z-10 rounded-xl overflow-hidden"
          aria-hidden
        >
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(105deg, transparent 30%, rgba(6,248,255,0.05) 50%, transparent 70%)`,
              animation: "shimmer-sweep 4s ease-in-out infinite",
              backgroundSize: "200% 100%",
            }}
          />
        </div>
      )}

      {/* Card content */}
      <div className="relative z-20">{children}</div>
    </div>
  );
}
