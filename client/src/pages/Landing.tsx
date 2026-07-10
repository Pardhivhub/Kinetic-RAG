import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence, useInView } from "framer-motion";
import { ArrowRight, MessageSquare, Code2, LineChart, Database, Play } from "lucide-react";
import { SignedIn, SignedOut, SignInButton } from "@clerk/clerk-react";
import LandingNav from "@/components/LandingNav";
import ReactorScene from "@/components/3d/ReactorScene";

const CHAR_INTERVAL = 50;
const LINES = ["Universal AI", "Database", "Intelligence"];

// --- Typewriter Hook ---
function useTypewriter() {
  const [progress, setProgress] = useState({ line: 0, char: 0, phase: "typing" });
  const [started, setStarted] = useState(false);

  useEffect(() => {
    // Start after badge appears
    const timer = setTimeout(() => setStarted(true), 1200);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!started || progress.phase === "done") return;

    if (progress.line >= LINES.length) {
      setProgress(p => ({ ...p, phase: "done" }));
      return;
    }

    const currentLine = LINES[progress.line];
    if (progress.char < currentLine.length) {
      const timer = setTimeout(() => setProgress(p => ({ ...p, char: p.char + 1 })), CHAR_INTERVAL);
      return () => clearTimeout(timer);
    }

    const lineDelay = progress.line === 0 ? 200 : 100;
    const timer = setTimeout(() => setProgress(p => ({ line: p.line + 1, char: 0, phase: "typing" })), lineDelay);
    return () => clearTimeout(timer);
  }, [started, progress.line, progress.char, progress.phase]);

  return { progress, started };
}

// --- Terminal Heading Component ---
function TerminalHeading() {
  const { progress } = useTypewriter();

  return (
    <div className="font-ibm-mono leading-none z-10 relative">
      {LINES.map((line, lineIdx) => {
        const isActiveLine = lineIdx === progress.line;
        const isPastLine = lineIdx < progress.line;
        
        return (
          <div key={lineIdx} className="overflow-hidden py-1">
            <div className="flex">
              {line.split("").map((char, charIdx) => {
                const visible = isPastLine || (isActiveLine && charIdx < progress.char);
                return (
                  <span
                    key={charIdx}
                    className="inline-block transition-all duration-150"
                    style={{
                      opacity: visible ? 1 : 0,
                      transform: visible ? "translateY(0)" : "translateY(10px)",
                      filter: visible ? "blur(0)" : "blur(4px)",
                      color: lineIdx === 0 ? "#FFFFFF" : lineIdx === 2 ? "#00F59D" : "rgba(255,255,255,0.9)",
                      fontSize: "clamp(2.5rem, 5vw, 5rem)",
                      fontWeight: lineIdx === 2 ? 700 : 600,
                      textShadow: lineIdx === 2 ? "0 0 30px rgba(0, 245, 157, 0.4)" : "none"
                    }}
                  >
                    {char}
                  </span>
                );
              })}
              {lineIdx === LINES.length - 1 && isActiveLine && (
                <span
                  className="inline-block"
                  style={{
                    width: "4px",
                    height: "clamp(2.5rem, 5vw, 5rem)",
                    background: "#00F59D",
                    marginLeft: "8px",
                    animation: "cursor-blink 1s step-end infinite",
                    opacity: progress.phase === "done" ? 1 : undefined,
                  }}
                />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// --- Animated Counter ---
function AnimatedCounter({ end, suffix = "", duration = 2 }: { end: number, suffix?: string, duration?: number }) {
  const [count, setCount] = useState(0);
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });

  useEffect(() => {
    if (!isInView) return;
    let start = 0;
    const increment = end / (duration * 60);
    const timer = setInterval(() => {
      start += increment;
      if (start >= end) {
        setCount(end);
        clearInterval(timer);
      } else {
        setCount(Math.floor(start));
      }
    }, 1000 / 60);
    return () => clearInterval(timer);
  }, [isInView, end, duration]);

  return <span ref={ref}>{end % 1 !== 0 && count === Math.floor(end) ? end : count}{suffix}</span>;
}

// --- Bottom Stats Section ---
function StatsRow() {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 1, delay: 4, ease: "easeOut" }}
      className="absolute bottom-0 left-0 right-0 z-20 pointer-events-auto"
    >
      <div className="w-full border-t border-[rgba(0,245,157,0.15)] bg-black/40 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-6 py-6 flex flex-wrap justify-between gap-6">
          
          <div className="flex flex-col items-center flex-1">
            <span className="text-[#00F59D] text-3xl font-mono font-bold drop-shadow-[0_0_15px_rgba(0,245,157,0.3)]">
              <AnimatedCounter end={10} suffix="K+" duration={1.5} />
            </span>
            <span className="text-gray-400 text-xs tracking-wider uppercase mt-1">Databases Connected</span>
          </div>

          <div className="w-px bg-white/10 hidden md:block" />

          <div className="flex flex-col items-center flex-1">
            <span className="text-[#00F59D] text-3xl font-mono font-bold drop-shadow-[0_0_15px_rgba(0,245,157,0.3)]">
              <AnimatedCounter end={1} suffix="M+" duration={1.5} />
            </span>
            <span className="text-gray-400 text-xs tracking-wider uppercase mt-1">Queries Generated</span>
          </div>

          <div className="w-px bg-white/10 hidden md:block" />

          <div className="flex flex-col items-center flex-1">
            <span className="text-[#00F59D] text-3xl font-mono font-bold drop-shadow-[0_0_15px_rgba(0,245,157,0.3)]">
              <AnimatedCounter end={99.9} suffix="%" duration={1.5} />
            </span>
            <span className="text-gray-400 text-xs tracking-wider uppercase mt-1">Query Accuracy</span>
          </div>

          <div className="w-px bg-white/10 hidden lg:block" />

          <div className="flex flex-col items-center flex-1">
            <span className="text-[#00F59D] text-3xl font-mono font-bold drop-shadow-[0_0_15px_rgba(0,245,157,0.3)]">
              <AnimatedCounter end={50} suffix="ms" duration={1.5} />
            </span>
            <span className="text-gray-400 text-xs tracking-wider uppercase mt-1">Avg Response Time</span>
          </div>

        </div>
      </div>
    </motion.div>
  );
}

// --- Main Landing Page ---
export default function Landing() {
  const [, setLocation] = useLocation();

  const handleScrollToDemo = () => {
    // In a real app, you'd use a ref. For now, we simulate smooth scroll slightly down.
    window.scrollBy({ top: window.innerHeight, behavior: 'smooth' });
  };

  return (
    <div className="relative min-h-screen bg-[#010201] text-white overflow-hidden">
      
      {/* 1. Full Screen 3D Background */}
      <ReactorScene className="fixed inset-0 z-0 pointer-events-auto" />

      {/* 2. Top Navigation Overlay */}
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="relative z-50 pointer-events-auto"
      >
        <LandingNav />
      </motion.div>

      {/* 3. Hero Content Overlay */}
      <div className="relative z-10 pointer-events-none min-h-screen flex flex-col pt-32 pb-40 px-8 max-w-7xl mx-auto">
        <div className="max-w-[45%] flex flex-col justify-center h-full">
          
          {/* Badge */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.8 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full mb-6 w-max border border-[#00F59D]/20 bg-black/40 backdrop-blur-md shadow-[0_0_20px_rgba(0,245,157,0.1)]"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full rounded-full bg-[#00F59D] animate-ping opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#00F59D]" />
            </span>
            <span className="text-xs font-medium text-gray-300 tracking-wide">AI Powered Database Intelligence</span>
          </motion.div>

          {/* Heading */}
          <div className="mb-6">
            <TerminalHeading />
          </div>

          {/* Description */}
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 3 }}
            className="text-lg md:text-xl text-gray-400 leading-relaxed mb-10 max-w-lg drop-shadow-md"
          >
            Connect any PostgreSQL database.
            <br />
            Ask questions in plain English.
            <br />
            Generate optimized SQL.
            <br />
            Visualize your data instantly.
          </motion.p>

          {/* Buttons */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 3.4 }}
            className="flex flex-wrap gap-4 mb-12 pointer-events-auto"
          >
            <SignedIn>
              <button
                onClick={() => setLocation("/workspace")}
                className="group flex items-center gap-2 px-8 py-4 rounded-xl text-sm font-bold bg-[#00F59D] text-black shadow-[0_0_30px_rgba(0,245,157,0.3)] transition-all duration-300 hover:shadow-[0_0_50px_rgba(0,245,157,0.5)] hover:-translate-y-1"
              >
                Launch Workspace
                <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
              </button>
            </SignedIn>
            <SignedOut>
              <SignInButton mode="modal" fallbackRedirectUrl="/workspace">
                <button
                  className="group flex items-center gap-2 px-8 py-4 rounded-xl text-sm font-bold bg-[#00F59D] text-black shadow-[0_0_30px_rgba(0,245,157,0.3)] transition-all duration-300 hover:shadow-[0_0_50px_rgba(0,245,157,0.5)] hover:-translate-y-1"
                >
                  Launch Workspace
                  <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
                </button>
              </SignInButton>
            </SignedOut>
            <button
              onClick={handleScrollToDemo}
              className="flex items-center gap-2 px-8 py-4 rounded-xl text-sm font-bold border border-white/10 bg-white/5 backdrop-blur-md text-white transition-all duration-300 hover:bg-white/10 hover:border-[#00F59D]/40"
            >
              <Play className="w-4 h-4" />
              Watch Demo
            </button>
          </motion.div>

          {/* Feature Chips */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 3.8 }}
            className="flex flex-wrap gap-3 pointer-events-auto"
          >
            {[
              { text: "Natural Language", Icon: MessageSquare },
              { text: "Smart SQL", Icon: Code2 },
              { text: "Instant Results", Icon: LineChart },
              { text: "Any Database", Icon: Database },
            ].map((chip) => (
              <button 
                key={chip.text} 
                onClick={handleScrollToDemo}
                className="flex items-center gap-2 px-4 py-2 rounded-lg border border-white/5 bg-black/30 backdrop-blur-md transition-all duration-300 hover:border-[#00F59D]/40 hover:bg-[#00F59D]/10 group"
              >
                <chip.Icon className="w-4 h-4 text-[#00F59D] opacity-70 group-hover:opacity-100 transition-opacity" />
                <span className="text-xs font-medium text-gray-300 group-hover:text-white transition-colors">{chip.text}</span>
              </button>
            ))}
          </motion.div>
          
        </div>
      </div>

      {/* 4. Stats Section */}
      <StatsRow />

      {/* Subtle overlay gradients for depth, not blocking clicks */}
      <div className="absolute inset-0 z-0 pointer-events-none bg-[radial-gradient(ellipse_at_top_left,rgba(0,245,157,0.05),transparent_50%)]" />
      <div className="absolute inset-0 z-0 pointer-events-none bg-[linear-gradient(to_right,rgba(0,0,0,0.7)_0%,transparent_50%)]" />
    </div>
  );
}
