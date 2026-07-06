import { useEffect, useRef } from "react";

interface AuroraBackgroundProps {
  className?: string;
}

export default function AuroraBackground({
  className = "",
}: AuroraBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    // Aurora blobs configuration
    const blobs = [
      { x: 0.25, y: 0.2, r: 0.45, color: [124, 58, 237], phase: 0 },
      { x: 0.75, y: 0.8, r: 0.5, color: [6, 248, 255], phase: 2 },
      { x: 0.6, y: 0.3, r: 0.35, color: [224, 64, 251], phase: 4 },
      { x: 0.2, y: 0.7, r: 0.4, color: [14, 165, 233], phase: 1 },
      { x: 0.8, y: 0.4, r: 0.3, color: [168, 85, 247], phase: 3 },
    ];

    let t = 0;

    const draw = () => {
      animRef.current = requestAnimationFrame(draw);
      t += 0.004;

      const w = canvas.width;
      const h = canvas.height;

      // Base background
      ctx.fillStyle = "#050818";
      ctx.fillRect(0, 0, w, h);

      // Draw aurora blobs
      for (const blob of blobs) {
        const bx = (blob.x + Math.sin(t + blob.phase) * 0.12) * w;
        const by = (blob.y + Math.cos(t * 0.7 + blob.phase) * 0.1) * h;
        const br = blob.r * Math.min(w, h);

        const gradient = ctx.createRadialGradient(bx, by, 0, bx, by, br);
        const [r, g, b] = blob.color;
        gradient.addColorStop(0, `rgba(${r},${g},${b},0.07)`);
        gradient.addColorStop(0.5, `rgba(${r},${g},${b},0.03)`);
        gradient.addColorStop(1, `rgba(${r},${g},${b},0)`);

        ctx.beginPath();
        ctx.ellipse(
          bx,
          by,
          br * (1 + Math.sin(t * 0.5 + blob.phase) * 0.1),
          br * (1 + Math.cos(t * 0.5 + blob.phase) * 0.1),
          t * 0.1,
          0,
          Math.PI * 2
        );
        ctx.fillStyle = gradient;
        ctx.fill();
      }

      // Subtle star field — done once via dots baked into alpha
    };

    draw();

    return () => {
      cancelAnimationFrame(animRef.current);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <>
      {/* Canvas aurora blobs */}
      <canvas
        ref={canvasRef}
        className={`fixed inset-0 pointer-events-none ${className}`}
        style={{ zIndex: -2 }}
      />

      {/* Starfield grid overlay via CSS */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          zIndex: -1,
          backgroundImage: `radial-gradient(rgba(255,255,255,0.4) 1px, transparent 1px)`,
          backgroundSize: "80px 80px",
          opacity: 0.08,
        }}
      />

      {/* Subtle vignette */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          zIndex: -1,
          background:
            "radial-gradient(ellipse at 50% 50%, transparent 40%, rgba(5,8,24,0.7) 100%)",
        }}
      />
    </>
  );
}
