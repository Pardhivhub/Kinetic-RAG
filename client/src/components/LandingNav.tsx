import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { Database, ArrowRight } from "lucide-react";

const NAV_LINKS = [
  { label: "Features", href: "#features" },
  { label: "How it Works", href: "#how-it-works" },
  { label: "Architecture", href: "#architecture" },
  { label: "Use Cases", href: "#use-cases" },
  { label: "Pricing", href: "#pricing" },
  { label: "Docs", href: "/docs" },
];

export default function LandingNav() {
  const [, setLocation] = useLocation();

  return (
    <motion.nav
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.23, 1, 0.32, 1] }}
      className="fixed top-0 left-0 right-0 z-50"
    >
      <div className="mx-auto max-w-kinetic px-6 py-4">
        <div
          className="flex items-center justify-between rounded-2xl px-6 py-3"
          style={{
            background: "rgba(10, 10, 10, 0.6)",
            backdropFilter: "blur(20px) saturate(180%)",
            WebkitBackdropFilter: "blur(20px) saturate(180%)",
            border: "1px solid rgba(0, 245, 157, 0.08)",
          }}
        >
          <div className="flex items-center gap-2">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center"
              style={{
                background: "rgba(0, 245, 157, 0.1)",
                border: "1px solid rgba(0, 245, 157, 0.2)",
              }}
            >
              <Database className="w-4 h-4" style={{ color: "#00F59D" }} />
            </div>
            <span className="text-sm font-semibold text-white tracking-tight">
              Kinetic<span style={{ color: "#00F59D" }}>RAG</span>
            </span>
          </div>

          <div className="hidden md:flex items-center gap-1">
            {NAV_LINKS.map(link => (
              <a
                key={link.label}
                href={link.href}
                className="relative px-3 py-1.5 text-xs font-medium tracking-wide"
                style={{ color: "rgba(232, 232, 232, 0.6)" }}
                onMouseEnter={e => {
                  e.currentTarget.style.color = "#00F59D";
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.color = "rgba(232, 232, 232, 0.6)";
                }}
              >
                {link.label}
                <span
                  className="absolute bottom-0 left-1/2 -translate-x-1/2 w-0 h-px transition-all duration-300"
                  style={{ background: "#00F59D" }}
                  onMouseEnter={e => {
                    e.currentTarget.style.width = "60%";
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.width = "0";
                  }}
                />
              </a>
            ))}
          </div>

          <button
            onClick={() => setLocation("/workspace")}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-300"
            style={{
              background: "rgba(0, 245, 157, 0.1)",
              border: "1px solid rgba(0, 245, 157, 0.2)",
              color: "#00F59D",
            }}
            onMouseEnter={e => {
              e.currentTarget.style.background = "rgba(0, 245, 157, 0.2)";
              e.currentTarget.style.boxShadow =
                "0 0 20px rgba(0, 245, 157, 0.15)";
            }}
            onMouseLeave={e => {
              e.currentTarget.style.background = "rgba(0, 245, 157, 0.1)";
              e.currentTarget.style.boxShadow = "none";
            }}
          >
            Launch Workspace
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>
    </motion.nav>
  );
}
