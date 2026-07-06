import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Database,
  Zap,
  Brain,
  Search,
  Lock,
  Gauge,
  Sparkles,
  GitBranch,
  Shield,
  Cpu,
  Workflow,
  BarChart3,
  Layers,
  Rocket,
  CheckCircle,
  XCircle,
  ChevronRight,
  User,
  BrainCircuit,
  TableProperties,
  Fingerprint,
  Code2,
  ServerIcon,
  LineChart,
  type LucideIcon,
} from "lucide-react";
import { useLocation } from "wouter";
import AuroraBackground from "@/components/AuroraBackground";
import CinematicPipeline from "../components/3d/CinematicPipeline";
import TypewriterHeading from "@/components/TypewriterHeading";
import HolographicCard from "@/components/HolographicCard";
import MagneticButton from "@/components/MagneticButton";

// ── SCROLL REVEAL HOOK ──────────────────────────────────────────────────────
function useScrollReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return { ref, visible };
}

// ── ANIMATED COUNTER ────────────────────────────────────────────────────────
function AnimatedCounter({
  target,
  suffix = "",
  visible,
}: {
  target: number;
  suffix?: string;
  visible: boolean;
}) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!visible) return;
    let start = 0;
    const duration = 1400;
    const step = 16;
    const increment = target / (duration / step);
    const timer = setInterval(() => {
      start += increment;
      if (start >= target) {
        setCount(target);
        clearInterval(timer);
      } else {
        setCount(Math.floor(start));
      }
    }, step);
    return () => clearInterval(timer);
  }, [visible, target]);

  return (
    <span>
      {count}
      {suffix}
    </span>
  );
}

// ── PIPELINE NODE GRAPH ─────────────────────────────────────────────────────
const pipelineNodes: { label: string; Icon: LucideIcon; color: string }[] = [
  { label: "User",     Icon: User,            color: "#06f8ff" },
  { label: "AI Layer", Icon: BrainCircuit,    color: "#a78bfa" },
  { label: "Schema",   Icon: TableProperties, color: "#818cf8" },
  { label: "Vector",   Icon: Fingerprint,     color: "#67e8f9" },
  { label: "SQL Gen",  Icon: Code2,           color: "#a78bfa" },
  { label: "Database", Icon: ServerIcon,      color: "#818cf8" },
  { label: "Insights", Icon: LineChart,       color: "#06f8ff" },
];

function PipelineGraph({
  activeNode,
}: {
  activeNode: number;
}) {
  return (
    <div className="relative w-full overflow-x-auto py-4">
      <div className="flex items-center justify-between min-w-[600px] px-4">
        {pipelineNodes.map((node, idx) => {
          const isActive = idx === activeNode;
          const isPassed = idx < activeNode;

          return (
            <div key={idx} className="flex items-center">
              {/* Node */}
              <div className="flex flex-col items-center gap-2">
                <div
                  className="relative w-16 h-16 rounded-xl flex items-center justify-center transition-all duration-500"
                  style={{
                    background: isActive
                      ? `radial-gradient(circle, ${node.color}25, ${node.color}08)`
                      : isPassed
                        ? "rgba(13,27,62,0.6)"
                        : "rgba(13,27,62,0.35)",
                    border: `1.5px solid ${isActive ? node.color : isPassed ? node.color + "40" : "rgba(6,248,255,0.08)"}`,
                    boxShadow: isActive
                      ? `0 0 16px ${node.color}50, 0 0 32px ${node.color}15`
                      : "none",
                    transform: isActive ? "scale(1.12)" : "scale(1)",
                  }}
                >
                  <node.Icon
                    className="w-6 h-6 transition-colors duration-500"
                    style={{ color: isActive ? node.color : isPassed ? node.color + "aa" : "rgba(138,155,192,0.5)" }}
                  />
                  {/* Active pulse ring */}
                  {isActive && (
                    <span
                      className="absolute inset-0 rounded-xl"
                      style={{
                        border: `1px solid ${node.color}`,
                        animation: "pulse-ring 1.5s ease-out infinite",
                      }}
                    />
                  )}
                </div>
                <span
                  className="text-xs font-medium transition-all duration-300"
                  style={{
                    color: isActive ? node.color : "rgba(138,155,192,0.8)",
                  }}
                >
                  {node.label}
                </span>
              </div>

              {/* Connector line */}
              {idx < pipelineNodes.length - 1 && (
                <div className="relative flex-1 mx-2 h-px" style={{ minWidth: 20 }}>
                  <div
                    className="h-full transition-all duration-500"
                    style={{
                      background:
                        idx < activeNode
                          ? `linear-gradient(90deg, ${pipelineNodes[idx].color}80, ${pipelineNodes[idx + 1].color}80)`
                          : "rgba(6,248,255,0.1)",
                    }}
                  />
                  {/* Traveling dot */}
                  {idx === activeNode - 1 && (
                    <div
                      className="absolute top-1/2 -translate-y-1/2 w-2 h-2 rounded-full"
                      style={{
                        background: node.color,
                        boxShadow: `0 0 8px ${node.color}`,
                        left: "80%",
                        animation: "none",
                      }}
                    />
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── COMPARISON SCORE BAR ─────────────────────────────────────────────────────
function ScoreBar({
  label,
  score,
  max = 1,
  color = "#06f8ff",
  visible,
  delay = 0,
}: {
  label: string;
  score: number;
  max?: number;
  color?: string;
  visible: boolean;
  delay?: number;
}) {
  const pct = (score / max) * 100;
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className="text-muted-foreground">{label}</span>
        <span style={{ color }}>{Math.round(pct)}%</span>
      </div>
      <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
        <div
          className="h-full rounded-full"
          style={{
            background: `linear-gradient(90deg, ${color}90, ${color})`,
            width: visible ? `${pct}%` : "0%",
            transition: `width 1s cubic-bezier(0.23,1,0.32,1) ${delay}ms`,
            boxShadow: visible ? `0 0 8px ${color}60` : "none",
          }}
        />
      </div>
    </div>
  );
}

// ── FEATURE DATA ─────────────────────────────────────────────────────────────
const features = [
  {
    icon: Database,
    title: "Universal Database Support",
    desc: "Connect to any PostgreSQL database seamlessly",
    color: "#06f8ff",
  },
  {
    icon: Brain,
    title: "Automatic Schema Intelligence",
    desc: "AI learns your database structure and relationships automatically",
    color: "#818cf8",
  },
  {
    icon: Gauge,
    title: "Business Rule Engine",
    desc: "Define custom business logic and KPI calculations",
    color: "#06f8ff",
  },
  {
    icon: Search,
    title: "Semantic Search",
    desc: "Find relevant data using natural language queries",
    color: "#818cf8",
  },
  {
    icon: Zap,
    title: "Text-to-SQL Generation",
    desc: "Convert plain English questions into optimized SQL",
    color: "#06f8ff",
  },
  {
    icon: Lock,
    title: "Enterprise Security",
    desc: "Bank-grade encryption and access controls",
    color: "#818cf8",
  },
  {
    icon: Workflow,
    title: "Self-Learning System",
    desc: "Improves accuracy with every query you run",
    color: "#06f8ff",
  },
  {
    icon: Cpu,
    title: "JSON Understanding",
    desc: "Handles complex nested data structures effortlessly",
    color: "#818cf8",
  },
  {
    icon: GitBranch,
    title: "Join Reasoning",
    desc: "Automatically understands table relationships",
    color: "#06f8ff",
  },
  {
    icon: Layers,
    title: "Production Ready",
    desc: "Enterprise-grade reliability and performance",
    color: "#818cf8",
  },
  {
    icon: Shield,
    title: "Role-Based Access",
    desc: "Fine-grained permission controls",
    color: "#06f8ff",
  },
  {
    icon: Rocket,
    title: "Real-Time Analytics",
    desc: "Instant insights from your live data",
    color: "#818cf8",

  },
];

const comparisonRows = [
  {
    feature: "Natural Language Queries",
    scores: { traditional: 0, sql: 0, rag: 0.65, kinetic: 1 },
  },
  {
    feature: "Schema Auto-Understanding",
    scores: { traditional: 0, sql: 0.1, rag: 0.2, kinetic: 1 },
  },
  {
    feature: "Business Rule Support",
    scores: { traditional: 0.8, sql: 0.2, rag: 0.1, kinetic: 1 },
  },
  {
    feature: "Real-Time Data Access",
    scores: { traditional: 0.1, sql: 1, rag: 0.2, kinetic: 1 },
  },
  {
    feature: "Zero SQL Knowledge Needed",
    scores: { traditional: 0.2, sql: 0, rag: 0.75, kinetic: 1 },
  },
];

// ── MAIN LANDING PAGE ────────────────────────────────────────────────────────
export default function Landing() {
  const [, setLocation] = useLocation();
  const [activeNode, setActiveNode] = useState(0);

  // Stats reveal
  const statsReveal = useScrollReveal<HTMLDivElement>();
  const featuresReveal = useScrollReveal<HTMLDivElement>();
  const comparisonReveal = useScrollReveal<HTMLDivElement>();
  const archReveal = useScrollReveal<HTMLDivElement>();
  const ctaReveal = useScrollReveal<HTMLDivElement>();

  // Animate pipeline nodes
  useEffect(() => {
    const interval = setInterval(() => {
      setActiveNode((prev) => (prev + 1) % pipelineNodes.length);
    }, 900);
    return () => clearInterval(interval);
  }, []);

  const goToWorkspace = () => setLocation("/workspace");

  return (
    <div className="min-h-screen text-foreground overflow-hidden" style={{ background: "#050818" }}>
      {/* ── GLOBAL BACKGROUND ── */}
      <AuroraBackground />

      {/* ── CINEMATIC 3D SCROLL SEQUENCE ──────────────────────────────────── */}
      <div className="relative w-full cinematic-scroll-container">
        
        {/* Sticky 3D Canvas Background */}
        <div className="sticky top-0 w-full h-screen z-0">
          <CinematicPipeline />
        </div>

        {/* Scrolling Content Overlay */}
        <div className="relative z-10 w-full" style={{ marginTop: "-100vh" }}>
          
          {/* Section 0: Hero */}
          <section className="h-screen w-full flex flex-col items-center justify-center px-4">
            <div className="hero-content flex flex-col items-center pointer-events-auto">
              <div className="mb-8 inline-flex items-center gap-2 px-4 py-2 rounded-full glass-premium entrance-fade">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-400" />
                </span>
                <span className="text-sm font-medium text-foreground/90 tracking-wide">
                  Kinetic RAG — AI Database Intelligence
                </span>
              </div>
              <TypewriterHeading
                text="Universal AI Database Intelligence"
                mode="combined"
                tag="h1"
                delay={200}
                stagger={90}
                className="text-5xl md:text-7xl font-black mb-6 leading-tight text-center max-w-4xl mx-auto text-white"
              />
              <TypewriterHeading
                text="Connect any PostgreSQL database. Ask questions in plain English. Get instant, optimized SQL and rich visualizations."
                mode="typewriter"
                tag="p"
                delay={1600}
                stagger={18}
                className="text-lg md:text-xl text-muted-foreground mb-10 max-w-2xl mx-auto text-center leading-relaxed"
              />
              <div className="flex flex-col sm:flex-row gap-4 items-center mb-16">
                <MagneticButton
                  onClick={goToWorkspace}
                  className="px-8 py-4 text-base font-semibold rounded-xl bg-gradient-to-r from-violet-600 via-purple-600 to-violet-700 text-white glow-purple"
                >
                  <Sparkles className="w-4 h-4" />
                  Launch AI Workspace
                  <ArrowRight className="w-4 h-4" />
                </MagneticButton>
              </div>
            </div>
          </section>

          {/* Section 1: User Intent */}
          <section className="h-screen w-full flex items-center justify-end px-12 md:px-32">
            <div className="w-full max-w-md glass-premium p-8 rounded-2xl border border-cyan-500/20 shadow-[0_0_40px_rgba(6,248,255,0.1)]">
              <div className="text-cyan-400 font-bold tracking-widest text-sm mb-2">01. USER INTENT</div>
              <h2 className="text-3xl font-black text-white mb-4">Natural Language Parsing</h2>
              <p className="text-muted-foreground leading-relaxed">
                We capture your plain English questions instantly. No complex syntax required—just ask what you want to know about your data.
              </p>
            </div>
          </section>

          {/* Section 2: AI Brain */}
          <section className="h-screen w-full flex items-center justify-start px-12 md:px-32">
            <div className="w-full max-w-md glass-premium p-8 rounded-2xl border border-violet-500/20 shadow-[0_0_40px_rgba(129,140,248,0.1)]">
              <div className="text-violet-400 font-bold tracking-widest text-sm mb-2">02. AI LAYER</div>
              <h2 className="text-3xl font-black text-white mb-4">Semantic Understanding</h2>
              <p className="text-muted-foreground leading-relaxed">
                Our advanced LLM engine translates your human intent into strict database context, mapping semantic concepts to structural requirements.
              </p>
            </div>
          </section>

          {/* Section 3: Schema */}
          <section className="h-screen w-full flex items-center justify-end px-12 md:px-32">
            <div className="w-full max-w-md glass-premium p-8 rounded-2xl border border-cyan-500/20 shadow-[0_0_40px_rgba(6,248,255,0.1)]">
              <div className="text-cyan-400 font-bold tracking-widest text-sm mb-2">03. SCHEMA GRAPH</div>
              <h2 className="text-3xl font-black text-white mb-4">Topology Mapping</h2>
              <p className="text-muted-foreground leading-relaxed">
                The engine navigates your database schema automatically, identifying correct tables, columns, and deeply nested foreign key relations.
              </p>
            </div>
          </section>

          {/* Section 4: Vector Search */}
          <section className="h-screen w-full flex items-center justify-start px-12 md:px-32">
            <div className="w-full max-w-md glass-premium p-8 rounded-2xl border border-violet-500/20 shadow-[0_0_40px_rgba(129,140,248,0.1)]">
              <div className="text-violet-400 font-bold tracking-widest text-sm mb-2">04. VECTOR SEARCH</div>
              <h2 className="text-3xl font-black text-white mb-4">Semantic Retrieval</h2>
              <p className="text-muted-foreground leading-relaxed">
                We search through millions of embeddings in milliseconds to find exact categorical matches, ensuring your SQL queries never fail on a typo.
              </p>
            </div>
          </section>

          {/* Section 5: SQL Gen */}
          <section className="h-screen w-full flex items-center justify-end px-12 md:px-32">
            <div className="w-full max-w-md glass-premium p-8 rounded-2xl border border-cyan-500/20 shadow-[0_0_40px_rgba(6,248,255,0.1)]">
              <div className="text-cyan-400 font-bold tracking-widest text-sm mb-2">05. SQL GENERATION</div>
              <h2 className="text-3xl font-black text-white mb-4">Optimized Compilation</h2>
              <p className="text-muted-foreground leading-relaxed">
                Perfect, dialect-specific SQL is generated and thoroughly validated. We optimize for speed, precision, and zero-hallucination querying.
              </p>
            </div>
          </section>

          {/* Section 6: Database */}
          <section className="h-screen w-full flex items-center justify-start px-12 md:px-32">
            <div className="w-full max-w-md glass-premium p-8 rounded-2xl border border-violet-500/20 shadow-[0_0_40px_rgba(129,140,248,0.1)]">
              <div className="text-violet-400 font-bold tracking-widest text-sm mb-2">06. DATABASE LAYER</div>
              <h2 className="text-3xl font-black text-white mb-4">Secure Execution</h2>
              <p className="text-muted-foreground leading-relaxed">
                The validated query is executed against your live PostgreSQL or MySQL database via a secure, read-only kinetic tunnel.
              </p>
            </div>
          </section>

          {/* Section 7: Dashboard */}
          <section className="h-screen w-full flex items-center justify-end px-12 md:px-32">
            <div className="w-full max-w-md glass-premium p-8 rounded-2xl border border-cyan-500/20 shadow-[0_0_40px_rgba(6,248,255,0.1)]">
              <div className="text-cyan-400 font-bold tracking-widest text-sm mb-2">07. INSIGHTS</div>
              <h2 className="text-3xl font-black text-white mb-4">Rich Visualization</h2>
              <p className="text-muted-foreground leading-relaxed">
                Data is instantly rendered into stunning, interactive charts and insights, turning raw numbers into actionable business intelligence.
              </p>
            </div>
          </section>

        </div>
      </div>

      {/* ── STATS SECTION ────────────────────────────────────────────────── */}
      <div className="relative bg-[#050818] z-10">
        <section className="relative py-16 px-4">
        <div ref={statsReveal.ref} className="max-w-4xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-6">
          {[
            { label: "Query Accuracy", value: 97, suffix: "%" },
            { label: "Avg Response Time", value: 240, suffix: "ms" },
            { label: "Databases Supported", value: 12, suffix: "+" },
            { label: "SQL Keywords Known", value: 800, suffix: "+" },
          ].map((stat, i) => (
            <div
              key={i}
              className="glass-premium rounded-xl p-6 text-center shimmer"
              style={{
                opacity: statsReveal.visible ? 1 : 0,
                transform: statsReveal.visible ? "translateY(0)" : "translateY(24px)",
                transition: `opacity 0.6s ease ${i * 120}ms, transform 0.6s ease ${i * 120}ms`,
              }}
            >
              <div className="text-3xl font-black gradient-text-cyan mb-1">
                <AnimatedCounter
                  target={stat.value}
                  suffix={stat.suffix}
                  visible={statsReveal.visible}
                />
              </div>
              <div className="text-xs text-muted-foreground font-medium">
                {stat.label}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── HOW IT WORKS ─────────────────────────────────────────────────── */}
      <section className="relative py-24 px-4 grid-texture" style={{ zIndex: 1 }}>
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-xs font-semibold text-cyan-400 tracking-widest uppercase mb-3">
              Getting Started
            </p>
            <TypewriterHeading
              text="How It Works"
              mode="fall-in"
              tag="h2"
              delay={300}
              stagger={100}
              className="text-4xl md:text-5xl font-black text-foreground"
            />
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                step: "01",
                title: "Connect Database",
                desc: "Link any PostgreSQL database with a single connection string. We handle the rest.",
                icon: Database,
                color: "#06f8ff",
              },
              {
                step: "02",
                title: "Extract Schema Intelligence",
                desc: "Kinetic RAG automatically learns your database structure, relationships, and business context.",
                icon: Brain,
                color: "#818cf8",
              },
              {
                step: "03",
                title: "Ask in Plain English",
                desc: "Query your data using natural language — no SQL expertise required. Ever.",
                icon: Sparkles,
                color: "#06f8ff",
              },
            ].map((item, i) => {
              const Icon = item.icon;
              return (
                <HolographicCard
                  key={i}
                  glowColor={i % 2 === 0 ? "cyan" : "purple"}
                  className="glass-premium p-8"
                >
                  <div
                    className="text-6xl font-black opacity-10 mb-4 font-mono"
                    style={{ color: item.color }}
                  >
                    {item.step}
                  </div>
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center mb-5"
                    style={{
                      background: `${item.color}15`,
                      border: `1px solid ${item.color}30`,
                    }}
                  >
                    <Icon className="w-6 h-6" style={{ color: item.color }} />
                  </div>
                  <h3 className="text-lg font-bold mb-3 text-foreground">
                    {item.title}
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {item.desc}
                  </p>

                  {/* Connector arrow (not last) */}
                  {i < 2 && (
                    <div className="hidden md:flex absolute -right-4 top-1/2 -translate-y-1/2 z-30">
                      <ChevronRight
                        className="w-6 h-6"
                        style={{ color: item.color + "60" }}
                      />
                    </div>
                  )}
                </HolographicCard>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── FEATURES GRID ────────────────────────────────────────────────── */}
      <section
        id="features"
        className="relative py-24 px-4"
        style={{ zIndex: 1 }}
      >
        <div ref={featuresReveal.ref} className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-xs font-semibold text-purple-400 tracking-widest uppercase mb-3">
              What You Get
            </p>
            <h2 className="text-4xl md:text-5xl font-black text-foreground">
              Powerful <span className="gradient-text-aurora">Features</span>
            </h2>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {features.map((feature, idx) => {
              const Icon = feature.icon;
              return (
                <HolographicCard
                  key={idx}
                  className="glass p-6"
                  glowColor="cyan"
                  maxTilt={8}
                  style={{
                    opacity: featuresReveal.visible ? 1 : 0,
                    transform: featuresReveal.visible
                      ? "translateY(0)"
                      : "translateY(32px)",
                    transition: `opacity 0.5s ease ${idx * 45}ms, transform 0.5s ease ${idx * 45}ms`,
                  } as React.CSSProperties}
                >
                  <div className="flex items-start gap-4">
                    <div
                      className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                      style={{
                        background: `${feature.color}15`,
                        border: `1px solid ${feature.color}25`,
                      }}
                    >
                      <Icon
                        className="w-5 h-5"
                        style={{ color: feature.color }}
                      />
                    </div>
                    <div>
                      <h3 className="font-semibold mb-1.5 text-foreground text-sm">
                        {feature.title}
                      </h3>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {feature.desc}
                      </p>
                    </div>
                  </div>
                </HolographicCard>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── COMPARISON SECTION ───────────────────────────────────────────── */}
      <section
        className="relative py-24 px-4 grid-texture"
        style={{ zIndex: 1 }}
      >
        <div ref={comparisonReveal.ref} className="max-w-5xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-xs font-semibold text-cyan-400 tracking-widest uppercase mb-3">
              The Difference
            </p>
            <h2 className="text-4xl md:text-5xl font-black text-foreground">
              Why <span className="gradient-text-cyan">Kinetic RAG?</span>
            </h2>
          </div>

          {/* Column labels */}
          <div className="glass-premium rounded-2xl overflow-hidden">
            <div className="grid grid-cols-5 border-b border-border/30 px-6 py-4">
              <div className="text-sm font-semibold text-muted-foreground col-span-1">
                Feature
              </div>
              {[
                { name: "Traditional BI", color: "#8a9bc0" },
                { name: "SQL Queries", color: "#8a9bc0" },
                { name: "Normal RAG", color: "#8a9bc0" },
                { name: "Kinetic RAG", color: "#06f8ff" },
              ].map((col, i) => (
                <div
                  key={i}
                  className="text-center text-xs font-semibold"
                  style={{ color: col.color }}
                >
                  {col.name}
                </div>
              ))}
            </div>

            {comparisonRows.map((row, ri) => (
              <div
                key={ri}
                className="grid grid-cols-5 px-6 py-5 border-b border-border/20 hover:bg-white/[0.02] transition-colors"
              >
                <div className="text-sm font-medium text-foreground flex items-center">
                  {row.feature}
                </div>
                {[
                  {
                    score: row.scores.traditional,
                    color: "#8a9bc0",
                    isKinetic: false,
                  },
                  {
                    score: row.scores.sql,
                    color: "#8a9bc0",
                    isKinetic: false,
                  },
                  {
                    score: row.scores.rag,
                    color: "#8a9bc0",
                    isKinetic: false,
                  },
                  {
                    score: row.scores.kinetic,
                    color: "#06f8ff",
                    isKinetic: true,
                  },
                ].map((cell, ci) => (
                  <div key={ci} className="px-3 flex items-center justify-center">
                    {cell.score === 0 ? (
                      <XCircle className="w-4 h-4 text-red-500/40" />
                    ) : cell.score === 1 ? (
                      <CheckCircle
                        className="w-4 h-4"
                        style={{
                          color: cell.isKinetic ? "#06f8ff" : "#8a9bc0",
                          filter: cell.isKinetic ? "drop-shadow(0 0 6px #06f8ff80)" : "none",
                        }}
                      />
                    ) : (
                      <div className="w-full">
                        <ScoreBar
                          label=""
                          score={cell.score}
                          color={cell.color}
                          visible={comparisonReveal.visible}
                          delay={ri * 100 + ci * 50}
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── ARCHITECTURE SECTION ─────────────────────────────────────────── */}
      <section className="relative py-24 px-4" style={{ zIndex: 1 }}>
        <div ref={archReveal.ref} className="max-w-5xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-xs font-semibold text-purple-400 tracking-widest uppercase mb-3">
              Under the Hood
            </p>
            <h2 className="text-4xl md:text-5xl font-black text-foreground">
              System <span className="gradient-text-aurora">Architecture</span>
            </h2>
          </div>

          <div
            className="glass-premium rounded-2xl p-8"
            style={{
              opacity: archReveal.visible ? 1 : 0,
              transform: archReveal.visible ? "translateY(0)" : "translateY(32px)",
              transition: "opacity 0.7s ease, transform 0.7s ease",
            }}
          >
            <PipelineGraph activeNode={activeNode} />
            <div className="mt-8 grid md:grid-cols-3 gap-4">
              {[
                {
                  title: "Retrieval Layer",
                  desc: "Vector similarity search finds the most relevant schema context, business rules, and example queries",
                  color: "#06f8ff",
                },
                {
                  title: "Generation Layer",
                  desc: "LLM synthesizes context into precise, optimized SQL with full reasoning chain transparency",
                  color: "#a855f7",
                },
                {
                  title: "Execution Layer",
                  desc: "Results are validated, formatted, and visualized in real-time with export capabilities",
                  color: "#818cf8",
                },
              ].map((card, i) => (
                <div
                  key={i}
                  className="p-4 rounded-xl"
                  style={{
                    background: `${card.color}08`,
                    border: `1px solid ${card.color}20`,
                    opacity: archReveal.visible ? 1 : 0,
                    transform: archReveal.visible ? "translateY(0)" : "translateY(16px)",
                    transition: `opacity 0.5s ease ${200 + i * 120}ms, transform 0.5s ease ${200 + i * 120}ms`,
                  }}
                >
                  <div
                    className="text-xs font-bold mb-2"
                    style={{ color: card.color }}
                  >
                    {card.title}
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {card.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── FINAL CTA ────────────────────────────────────────────────────── */}
      <section className="relative py-32 px-4" style={{ zIndex: 1 }}>
        {/* Radial glow burst behind CTA */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(ellipse 60% 50% at 50% 50%, rgba(124,58,237,0.15), transparent 70%)",
          }}
        />

        <div
          ref={ctaReveal.ref}
          className="max-w-2xl mx-auto text-center"
          style={{
            opacity: ctaReveal.visible ? 1 : 0,
            transform: ctaReveal.visible ? "translateY(0)" : "translateY(24px)",
            transition: "opacity 0.7s ease, transform 0.7s ease",
          }}
        >
          <div className="mb-3 inline-flex items-center gap-2 px-3 py-1 rounded-full glass text-xs text-cyan-400 font-medium tracking-wide">
            <Sparkles className="w-3 h-3" />
            No SQL Knowledge Required
          </div>

          <TypewriterHeading
            text="Ready to Transform Your Data?"
            mode="scramble"
            tag="h2"
            delay={400}
            className="text-4xl md:text-5xl font-black mb-5 text-foreground"
          />

          <p className="text-lg text-muted-foreground mb-10 leading-relaxed">
            Start querying your database with natural language in seconds.
            <br />
            No setup, no SQL, no limits.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <MagneticButton
              onClick={goToWorkspace}
              className="px-10 py-4 text-base font-bold rounded-xl bg-gradient-to-r from-violet-600 via-purple-600 to-violet-700 text-white glow-purple"
            >
              <Rocket className="w-5 h-5" />
              Launch AI Workspace
            </MagneticButton>
          </div>

          {/* Feature pills */}
          <div className="flex flex-wrap justify-center gap-3 mt-10">
            {[
              "✓ Instant setup",
              "✓ No SQL needed",
              "✓ Auto schema learning",
              "✓ Real-time results",
            ].map((item, i) => (
              <span
                key={i}
                className="text-xs px-3 py-1.5 rounded-full"
                style={{
                  background: "rgba(6,248,255,0.07)",
                  border: "1px solid rgba(6,248,255,0.15)",
                  color: "rgba(6,248,255,0.8)",
                }}
              >
                {item}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ── FOOTER ───────────────────────────────────────────────────────── */}
      <footer className="relative border-t py-10 px-4" style={{ zIndex: 1, borderColor: "rgba(6,248,255,0.08)" }}>
        {/* Gradient line */}
        <div
          className="absolute top-0 left-0 right-0 h-px"
          style={{
            background: "linear-gradient(90deg, transparent, rgba(6,248,255,0.3), rgba(124,58,237,0.3), transparent)",
          }}
        />
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-cyan-400" />
            <span className="text-sm font-semibold text-foreground">
              Kinetic RAG
            </span>
          </div>
          <p className="text-sm text-muted-foreground">
            © 2026 Kinetic RAG. AI-Powered Database Intelligence.
          </p>
          <div className="flex gap-4 text-xs text-muted-foreground">
            <a href="#" className="hover:text-cyan-400 transition-colors">Privacy</a>
            <a href="#" className="hover:text-cyan-400 transition-colors">Docs</a>
            <a href="#" className="hover:text-cyan-400 transition-colors">GitHub</a>
          </div>
        </div>
      </footer>
      </div>
    </div>
  );
}
