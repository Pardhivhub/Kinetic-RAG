import { useRef, useState, type ReactNode } from "react";

interface MagneticButtonProps {
  children: ReactNode;
  className?: string;
  strength?: number; // magnetic pull strength, default 0.35
  onClick?: () => void;
  disabled?: boolean;
}

export default function MagneticButton({
  children,
  className = "",
  strength = 0.35,
  onClick,
  disabled = false,
}: MagneticButtonProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isHovered, setIsHovered] = useState(false);
  const [ripples, setRipples] = useState<{ id: number; x: number; y: number }[]>([]);

  const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    const btn = buttonRef.current;
    if (!btn || disabled) return;

    const rect = btn.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    setOffset({
      x: (e.clientX - cx) * strength,
      y: (e.clientY - cy) * strength,
    });
  };

  const handleMouseLeave = () => {
    setOffset({ x: 0, y: 0 });
    setIsHovered(false);
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const btn = buttonRef.current;
    if (!btn || disabled) return;

    const rect = btn.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const id = Date.now();

    setRipples((prev) => [...prev, { id, x, y }]);
    setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 700);

    onClick?.();
  };

  return (
    <button
      ref={buttonRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={handleMouseLeave}
      onClick={handleClick}
      disabled={disabled}
      className={`relative overflow-hidden ${className}`}
      style={{
        transform: `translate(${offset.x}px, ${offset.y}px)`,
        transition: isHovered
          ? "transform 0.1s cubic-bezier(0.23,1,0.32,1)"
          : "transform 0.5s cubic-bezier(0.23,1,0.32,1)",
      }}
    >
      {/* Shimmer sweep on hover */}
      {isHovered && !disabled && (
        <div
          className="absolute inset-0 pointer-events-none z-10"
          style={{
            background:
              "linear-gradient(105deg, transparent 25%, rgba(255,255,255,0.12) 50%, transparent 75%)",
            backgroundSize: "200% 100%",
            animation: "shimmer-sweep 1.5s ease-in-out infinite",
          }}
          aria-hidden
        />
      )}

      {/* Ripple effects on click */}
      {ripples.map((ripple) => (
        <span
          key={ripple.id}
          className="absolute rounded-full bg-white/20 pointer-events-none"
          style={{
            left: ripple.x - 40,
            top: ripple.y - 40,
            width: 80,
            height: 80,
            animation: "pulse-ring 0.7s ease-out forwards",
          }}
        />
      ))}

      {/* Outer glow ring on hover */}
      {isHovered && !disabled && (
        <span
          className="absolute inset-0 rounded-lg pointer-events-none"
          style={{
            boxShadow:
              "0 0 0 1px rgba(6,248,255,0.3), 0 0 30px rgba(6,248,255,0.2), 0 0 60px rgba(6,248,255,0.08)",
          }}
          aria-hidden
        />
      )}

      {/* Content */}
      <span className="relative z-20 flex items-center justify-center gap-2">
        {children}
      </span>
    </button>
  );
}
