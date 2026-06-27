import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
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
  Lightbulb,
  Rocket,
} from "lucide-react";
import { useLocation } from "wouter";

export default function Landing() {
  const [, setLocation] = useLocation();
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollY, setScrollY] = useState(0);
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      setScrollY(window.scrollY);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Animate hero flow steps
  useEffect(() => {
    const interval = setInterval(() => {
      setActiveStep((prev) => (prev + 1) % 7);
    }, 800);
    return () => clearInterval(interval);
  }, []);

  const handleLaunchWorkspace = () => {
    setLocation("/workspace");
  };

  const heroSteps = [
    { label: "Database", icon: Database, color: "from-cyan-400" },
    { label: "Schema", icon: GitBranch, color: "via-purple-400" },
    { label: "Knowledge", icon: Brain, color: "via-purple-500" },
    { label: "Vector", icon: Search, color: "via-cyan-400" },
    { label: "AI", icon: Sparkles, color: "via-purple-400" },
    { label: "SQL", icon: Zap, color: "to-cyan-400" },
    { label: "Insights", icon: BarChart3, color: "to-purple-400" },
  ];

  const features = [
    { icon: Database, title: "Universal Database Support", desc: "Connect to any PostgreSQL database seamlessly" },
    { icon: Brain, title: "Automatic Schema Intelligence", desc: "AI learns your database structure and relationships automatically" },
    { icon: Gauge, title: "Business Rule Engine", desc: "Define custom business logic and KPI calculations" },
    { icon: Search, title: "Semantic Search", desc: "Find relevant data using natural language queries" },
    { icon: Zap, title: "Text-to-SQL Generation", desc: "Convert plain English questions into optimized SQL" },
    { icon: Lock, title: "Enterprise Security", desc: "Bank-grade encryption and access controls" },
    { icon: Workflow, title: "Self-Learning System", desc: "Improves accuracy with every query you run" },
    { icon: Cpu, title: "JSON Understanding", desc: "Handles complex nested data structures effortlessly" },
    { icon: GitBranch, title: "Join Reasoning", desc: "Automatically understands table relationships" },
    { icon: Layers, title: "Production Ready", desc: "Enterprise-grade reliability and performance" },
    { icon: Shield, title: "Role-Based Access", desc: "Fine-grained permission controls" },
    { icon: Rocket, title: "Real-Time Analytics", desc: "Instant insights from your live data" },
  ];

  const architectureSteps = [
    { label: "User Input", icon: "👤", desc: "Natural language question" },
    { label: "AI Interface", icon: "🤖", desc: "LLM processing layer" },
    { label: "Schema Intelligence", icon: "📊", desc: "Database structure analysis" },
    { label: "Vector Database", icon: "🔍", desc: "Semantic similarity search" },
    { label: "SQL Generator", icon: "⚙️", desc: "Optimized query creation" },
    { label: "PostgreSQL", icon: "🗄️", desc: "Data execution engine" },
    { label: "Results", icon: "✨", desc: "Formatted insights" },
  ];

  return (
    <div ref={containerRef} className="min-h-screen bg-background text-foreground overflow-hidden">
      {/* Animated background gradient */}
      <div className="fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-background via-[#0f1535] to-background" />
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-purple-600/10 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl animate-pulse" />
      </div>

      {/* Hero Section */}
      <section className="relative min-h-screen flex items-center justify-center px-4 pt-20">
        <div className="max-w-4xl mx-auto text-center">
          {/* Logo/Title */}
          <div className="mb-6 inline-flex items-center gap-2 px-4 py-2 rounded-full glass-light entrance-fade">
            <Database className="w-4 h-4 text-accent" />
            <span className="text-sm font-medium text-foreground">Kinetic RAG</span>
          </div>

          {/* Main Headline */}
          <h1 className="text-5xl md:text-7xl font-bold mb-6 leading-tight entrance-fade">
            <span className="bg-gradient-to-r from-cyan-400 via-purple-400 to-cyan-400 bg-clip-text text-transparent">
              Universal AI Database Intelligence
            </span>
          </h1>

          {/* Subheading */}
          <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-2xl mx-auto entrance-fade">
            Connect any PostgreSQL database and instantly interact with it using natural language. Kinetic RAG understands schemas, business logic, relationships, KPIs, and automatically generates optimized SQL.
          </p>

          {/* CTA Button */}
          <Button
            onClick={handleLaunchWorkspace}
            size="lg"
            className="bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 text-white border-0 shadow-soft-lg glow-cyan mb-12 group entrance-fade"
          >
            Launch AI Workspace
            <ArrowRight className="ml-2 w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </Button>

          {/* Animated Hero Flow */}
          <div className="relative mt-16 p-8 glass rounded-2xl entrance-fade">
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
              {heroSteps.map((step, idx) => {
                const Icon = step.icon;
                const isActive = idx === activeStep;
                const isPassed = idx < activeStep;

                return (
                  <div key={idx} className="flex flex-col items-center">
                    <div
                      className={`w-14 h-14 rounded-lg border-2 flex items-center justify-center mb-2 transition-all duration-500 ${
                        isActive
                          ? "bg-purple-600/40 border-cyan-400 glow-cyan scale-110"
                          : isPassed
                          ? "bg-purple-600/20 border-purple-500/30"
                          : "bg-purple-600/10 border-purple-500/20"
                      }`}
                    >
                      <Icon
                        className={`w-6 h-6 transition-colors duration-500 ${
                          isActive ? "text-cyan-300" : "text-cyan-400"
                        }`}
                      />
                    </div>
                    <span className={`text-xs font-medium transition-colors duration-500 ${isActive ? "text-cyan-400" : "text-muted-foreground"}`}>
                      {step.label}
                    </span>

                    {idx < heroSteps.length - 1 && (
                      <div className="hidden md:block absolute left-full ml-2 text-cyan-400/50 text-xl">
                        →
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Progress indicator */}
            <div className="mt-6 flex justify-center gap-2">
              {heroSteps.map((_, idx) => (
                <div
                  key={idx}
                  className={`h-1 rounded-full transition-all duration-500 ${
                    idx <= activeStep ? "bg-cyan-400 w-3" : "bg-border w-2"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="relative py-24 px-4">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-4xl md:text-5xl font-bold text-center mb-16 entrance-fade">How It Works</h2>

          <div className="grid md:grid-cols-3 gap-8">
            {[
              { step: "1", title: "Connect Database", desc: "Link any PostgreSQL database with a single connection string", delay: 0 },
              { step: "2", title: "Extract Schema", desc: "Kinetic RAG automatically learns your database structure and relationships", delay: 100 },
              { step: "3", title: "Ask Questions", desc: "Query your data using plain English—no SQL knowledge required", delay: 200 },
            ].map((item, idx) => (
              <div
                key={idx}
                className="group p-6 glass rounded-xl hover:glass-light transition-all duration-300 entrance-fade"
                style={{ animationDelay: `${item.delay}ms` }}
              >
                <div className="w-10 h-10 rounded-lg bg-purple-600/30 border border-purple-500/50 flex items-center justify-center mb-4 text-cyan-400 font-bold group-hover:glow-cyan transition-all duration-300">
                  {item.step}
                </div>
                <h3 className="text-lg font-semibold mb-2">{item.title}</h3>
                <p className="text-muted-foreground text-sm">{item.desc}</p>

                {/* Animated arrow between steps */}
                {idx < 2 && (
                  <div className="hidden md:flex absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 text-cyan-400/30 group-hover:text-cyan-400/60 transition-colors">
                    <ArrowRight className="w-6 h-6" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section - 12 Cards */}
      <section className="relative py-24 px-4">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-4xl md:text-5xl font-bold text-center mb-16 entrance-fade">Powerful Features</h2>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature, idx) => {
              const Icon = feature.icon;
              return (
                <div
                  key={idx}
                  className="p-6 glass rounded-xl hover:glass-light transition-all duration-300 group entrance-fade"
                  style={{ animationDelay: `${idx * 50}ms` }}
                >
                  <div className="w-10 h-10 rounded-lg bg-purple-600/20 border border-purple-500/30 flex items-center justify-center mb-4 group-hover:glow-cyan-sm transition-all duration-300">
                    <Icon className="w-5 h-5 text-cyan-400 group-hover:scale-110 transition-transform" />
                  </div>
                  <h3 className="font-semibold mb-2 group-hover:text-cyan-400 transition-colors">{feature.title}</h3>
                  <p className="text-sm text-muted-foreground">{feature.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Comparison Section */}
      <section className="relative py-24 px-4">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-4xl md:text-5xl font-bold text-center mb-16 entrance-fade">Why Kinetic RAG?</h2>

          <div className="overflow-x-auto entrance-fade">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-4 px-4 font-semibold">Feature</th>
                  <th className="text-center py-4 px-4 font-semibold">Traditional BI</th>
                  <th className="text-center py-4 px-4 font-semibold">SQL Queries</th>
                  <th className="text-center py-4 px-4 font-semibold">Normal RAG</th>
                  <th className="text-center py-4 px-4 font-semibold text-cyan-400">Kinetic RAG</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { feature: "Natural Language", traditional: "✗", sql: "✗", rag: "✓", kinetic: "✓" },
                  { feature: "Schema Understanding", traditional: "✗", sql: "✗", rag: "✗", kinetic: "✓" },
                  { feature: "Business Rules", traditional: "✓", sql: "✗", rag: "✗", kinetic: "✓" },
                  { feature: "Real-time Data", traditional: "✗", sql: "✓", rag: "✗", kinetic: "✓" },
                  { feature: "No SQL Required", traditional: "✗", sql: "✗", rag: "✓", kinetic: "✓" },
                ].map((row, idx) => (
                  <tr key={idx} className="border-b border-border/50 hover:bg-card/30 transition-colors">
                    <td className="py-4 px-4 font-medium">{row.feature}</td>
                    <td className="text-center py-4 px-4">{row.traditional}</td>
                    <td className="text-center py-4 px-4">{row.sql}</td>
                    <td className="text-center py-4 px-4">{row.rag}</td>
                    <td className="text-center py-4 px-4 text-cyan-400 font-semibold">{row.kinetic}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Architecture Section with Animated Flow */}
      <section className="relative py-24 px-4">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-4xl md:text-5xl font-bold text-center mb-16 entrance-fade">Architecture</h2>

          <div className="p-8 glass rounded-2xl entrance-fade">
            <div className="space-y-4">
              {architectureSteps.map((item, idx) => (
                <div key={idx} className="flex items-center gap-4 group">
                  <div className="w-12 h-12 rounded-lg bg-purple-600/20 border border-purple-500/30 flex items-center justify-center flex-shrink-0 glow-cyan-sm group-hover:glow-cyan transition-all duration-300 text-lg">
                    {item.icon}
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-cyan-400">{item.label}</p>
                    <p className="text-sm text-muted-foreground">{item.desc}</p>
                  </div>
                  {idx < architectureSteps.length - 1 && (
                    <div className="text-cyan-400/30 group-hover:text-cyan-400/60 transition-colors text-2xl animate-bounce">
                      ↓
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA Section */}
      <section className="relative py-24 px-4">
        <div className="max-w-2xl mx-auto text-center entrance-fade">
          <h2 className="text-4xl md:text-5xl font-bold mb-6">Ready to Transform Your Data?</h2>
          <p className="text-lg text-muted-foreground mb-8">Start querying your database with natural language in seconds.</p>
          <Button
            onClick={handleLaunchWorkspace}
            size="lg"
            className="bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 text-white border-0 shadow-soft-lg glow-cyan group"
          >
            Launch AI Workspace
            <ArrowRight className="ml-2 w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative border-t border-border/50 py-8 px-4">
        <div className="max-w-6xl mx-auto text-center text-sm text-muted-foreground">
          <p>© 2026 Kinetic RAG. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
