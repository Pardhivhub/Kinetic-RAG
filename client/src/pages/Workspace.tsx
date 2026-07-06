import { useState, useRef, useEffect } from "react";
import { KPICard } from "@/components/KPICard";
import { ResultChart } from "@/components/ResultChart";
import { SearchableSchemaTree } from "@/components/SearchableSchemaTree";
import { ResultSkeleton } from "@/components/ResultSkeleton";
import { RulesSection } from "@/components/RulesSection";
import { ContextPanelSection } from "@/components/ContextPanelSection";
import { exportToCSV, findNumericColumn, findStringColumn } from "@/lib/exportUtils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import AuroraBackground from "@/components/AuroraBackground";
import ParticleCanvas from "@/components/ParticleCanvas";
import MagneticButton from "@/components/MagneticButton";
import {
  Plus,
  Search,
  Settings,
  User,
  Database,
  ChevronDown,
  Send,
  Copy,
  Play,
  Lightbulb,
  BarChart3,
  Code,
  Clock,
  Zap,
  Eye,
  EyeOff,
  Menu,
  LogOut,
  Sparkles,
  Download,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { useLocation } from "wouter";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  reasoning?: string;
  sql?: string;
  results?: Record<string, unknown>[];
  isStreaming?: boolean;
}

interface SchemaItem {
  id: string;
  name: string;
  type: "table" | "column";
  parentId?: string;
  expanded?: boolean;
  dataType?: string;
}

const QUERY_STEPS = [
  "Searching Knowledge Base",
  "Retrieving Schema",
  "Understanding Business Rules",
  "Generating SQL",
  "Executing Query",
  "Formatting Results",
];

// ── SQL Syntax Highlighter ──────────────────────────────────────────────────
function SQLBlock({ sql, onCopy }: { sql: string; onCopy: () => void }) {
  const keywords = ["SELECT", "FROM", "WHERE", "JOIN", "LEFT", "RIGHT", "INNER", "ON", "GROUP", "BY", "ORDER", "DESC", "ASC", "LIMIT", "OFFSET", "COUNT", "SUM", "AVG", "MAX", "MIN"];

  const highlighted = sql
    .split("\n")
    .map((line) => {
      let hl = line;
      keywords.forEach((kw) => {
        const regex = new RegExp(`\\b${kw}\\b`, "gi");
        hl = hl.replace(regex, (match) => `<kw>${match}</kw>`);
      });
      return hl;
    })
    .join("\n");

  const renderLine = (line: string, lineIdx: number) => {
    const parts = line.split(/(<kw>.*?<\/kw>)/);
    return (
      <div key={lineIdx} className="flex">
        <span className="select-none w-6 text-right mr-4 text-xs opacity-30 font-mono">
          {lineIdx + 1}
        </span>
        <span className="flex-1 font-mono text-xs">
          {parts.map((part, i) => {
            if (part.startsWith("<kw>") && part.endsWith("</kw>")) {
              return (
                <span key={i} className="text-violet-400 font-semibold">
                  {part.slice(4, -5)}
                </span>
              );
            }
            return (
              <span key={i} className="text-cyan-300/80">
                {part}
              </span>
            );
          })}
        </span>
      </div>
    );
  };

  return (
    <div className="relative rounded-xl overflow-hidden scanline" style={{ background: "rgba(0,0,0,0.5)", border: "1px solid rgba(6,248,255,0.12)" }}>
      {/* Header bar */}
      <div
        className="flex items-center justify-between px-4 py-2"
        style={{ background: "rgba(6,248,255,0.04)", borderBottom: "1px solid rgba(6,248,255,0.08)" }}
      >
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-red-500/60" />
          <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/60" />
          <div className="w-2.5 h-2.5 rounded-full bg-green-500/60" />
          <span className="ml-2 text-xs font-semibold text-cyan-400/60 font-mono">
            generated.sql
          </span>
        </div>
        <button
          onClick={onCopy}
          className="p-1.5 rounded hover:bg-white/5 transition-colors"
          title="Copy SQL"
        >
          <Copy className="w-3 h-3 text-muted-foreground hover:text-foreground" />
        </button>
      </div>
      {/* Code */}
      <div className="p-4 space-y-1 overflow-x-auto">
        {sql.split("\n").map((line, idx) => renderLine(line, idx))}
      </div>
    </div>
  );
}

// ── Query Steps Loader ──────────────────────────────────────────────────────
function QueryStepsLoader({ steps }: { steps: string[] }) {
  return (
    <div
      className="rounded-xl p-5"
      style={{
        background: "rgba(13,27,62,0.7)",
        border: "1px solid rgba(6,248,255,0.12)",
        backdropFilter: "blur(12px)",
      }}
    >
      <div className="text-xs font-semibold text-cyan-400 mb-4 flex items-center gap-2">
        <Loader2 className="w-3 h-3 animate-spin" />
        Processing Query…
      </div>
      <div className="space-y-2.5">
        {QUERY_STEPS.map((step, idx) => {
          const isDone = idx < steps.length - 1;
          const isCurrent = idx === steps.length - 1;
          const isPending = idx >= steps.length;
          return (
            <div
              key={idx}
              className="flex items-center gap-3 text-xs transition-all duration-300"
              style={{
                opacity: isPending ? 0.3 : 1,
                transform: isCurrent ? "translateX(4px)" : "none",
              }}
            >
              <div className="flex-shrink-0">
                {isDone ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" />
                ) : isCurrent ? (
                  <div className="w-3.5 h-3.5 rounded-full border-2 border-cyan-400 border-t-transparent animate-spin" />
                ) : (
                  <div className="w-3.5 h-3.5 rounded-full border border-white/10" />
                )}
              </div>
              <span
                style={{
                  color: isDone
                    ? "rgba(6,248,255,0.7)"
                    : isCurrent
                      ? "#06f8ff"
                      : "rgba(138,155,192,0.5)",
                  fontWeight: isCurrent ? 600 : 400,
                }}
              >
                {step}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Similarity Score Bar ────────────────────────────────────────────────────
function SimilarityBar({ label, score }: { label: string; score: number }) {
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

// ── MAIN WORKSPACE ──────────────────────────────────────────────────────────
export default function Workspace() {
  const [, setLocation] = useLocation();
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "1",
      role: "assistant",
      content:
        "Hello! I'm Kinetic RAG. Connect a database and ask me anything about your data in natural language.",
      timestamp: new Date(),
    },
  ]);

  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [schema, setSchema] = useState<SchemaItem[]>([
    { id: "1", name: "users", type: "table", expanded: true },
    { id: "1-1", name: "id", type: "column", parentId: "1", dataType: "INT" },
    { id: "1-2", name: "email", type: "column", parentId: "1", dataType: "VARCHAR" },
    { id: "1-3", name: "created_at", type: "column", parentId: "1", dataType: "TIMESTAMP" },
    { id: "2", name: "orders", type: "table", expanded: false },
    { id: "2-1", name: "id", type: "column", parentId: "2", dataType: "INT" },
    { id: "2-2", name: "user_id", type: "column", parentId: "2", dataType: "INT" },
    { id: "2-3", name: "total", type: "column", parentId: "2", dataType: "DECIMAL" },
  ]);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [rightPanelCollapsed, setRightPanelCollapsed] = useState(false);
  const [showReasoningBubble, setShowReasoningBubble] = useState<string | null>(null);
  const [querySteps, setQuerySteps] = useState<string[]>([]);
  const [inputFocused, setInputFocused] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const toggleSchemaItem = (id: string) => {
    setSchema(
      schema.map((item) =>
        item.id === id ? { ...item, expanded: !item.expanded } : item
      )
    );
  };

  const handleSendMessage = async () => {
    if (!inputValue.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: inputValue,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputValue("");
    setIsLoading(true);

    for (let i = 0; i < QUERY_STEPS.length; i++) {
      await new Promise((resolve) => setTimeout(resolve, 320));
      setQuerySteps(QUERY_STEPS.slice(0, i + 1));
    }

    const fullResponse = "I found the top 5 customers by order count. Here are the results:";
    let streamedContent = "";

    const streamMsg: Message = {
      id: (Date.now() + 1).toString(),
      role: "assistant",
      content: "",
      timestamp: new Date(),
      isStreaming: true,
    };
    setMessages((prev) => [...prev, streamMsg]);

    for (const char of fullResponse) {
      await new Promise((resolve) => setTimeout(resolve, 18));
      streamedContent += char;
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        if (last?.isStreaming) {
          return [...prev.slice(0, -1), { ...last, content: streamedContent }];
        }
        return prev;
      });
    }

    const assistantMessage: Message = {
      id: (Date.now() + 2).toString(),
      role: "assistant",
      content: fullResponse,
      timestamp: new Date(),
      reasoning:
        "The user asked for top customers by order count. I need to join users and orders tables, group by user, count orders, and sort by count descending.",
      sql: "SELECT u.id, u.email, COUNT(o.id) as order_count\nFROM users u\nLEFT JOIN orders o ON u.id = o.user_id\nGROUP BY u.id, u.email\nORDER BY order_count DESC\nLIMIT 5;",
      results: [
        { id: 1, email: "alice@example.com", order_count: 12 },
        { id: 2, email: "bob@example.com", order_count: 8 },
        { id: 3, email: "charlie@example.com", order_count: 6 },
        { id: 4, email: "diana@example.com", order_count: 5 },
        { id: 5, email: "eve@example.com", order_count: 4 },
      ],
    };

    setMessages((prev) => [...prev.slice(0, -1), assistantMessage]);
    setIsLoading(false);
    setQuerySteps([]);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  return (
    <div
      className="h-screen text-foreground flex overflow-hidden"
      style={{ background: "#050818" }}
    >
      {/* Subtle bg for workspace */}
      <AuroraBackground />
      <ParticleCanvas count={60} />

      {/* ── LEFT SIDEBAR ─────────────────────────────────────────────────── */}
      <div
        className={`${sidebarCollapsed ? "w-16" : "w-64"} border-r flex flex-col transition-all duration-300 relative z-10`}
        style={{
          background: "rgba(13,27,62,0.75)",
          backdropFilter: "blur(20px)",
          borderColor: "rgba(6,248,255,0.1)",
        }}
      >
        {/* Sidebar header */}
        <div
          className="p-4 flex items-center justify-between"
          style={{ borderBottom: "1px solid rgba(6,248,255,0.08)" }}
        >
          {!sidebarCollapsed && (
            <div className="flex items-center gap-2">
              <div className="relative">
                <Sparkles className="w-5 h-5 text-cyan-400" style={{ filter: "drop-shadow(0 0 6px #06f8ff60)" }} />
              </div>
              <h2 className="font-bold text-sm gradient-text-cyan">
                Kinetic RAG
              </h2>
            </div>
          )}
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="p-1.5 rounded-lg hover:bg-white/5 transition-colors"
          >
            <Menu className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        <div className="p-4 space-y-2 flex-1 overflow-hidden flex flex-col">
          {!sidebarCollapsed && (
            <>
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start gap-2 text-xs"
                style={{
                  background: "rgba(124,58,237,0.1)",
                  borderColor: "rgba(124,58,237,0.3)",
                }}
              >
                <Plus className="w-3.5 h-3.5 text-purple-400" />
                New Conversation
              </Button>

              <div className="mt-4">
                <h3 className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wider">
                  Recent Chats
                </h3>
                <div className="space-y-1 text-xs">
                  {["Top customers by revenue", "Monthly sales trends"].map((chat, i) => (
                    <div
                      key={i}
                      className="p-2 rounded-lg hover:bg-white/5 cursor-pointer transition-all duration-200 text-muted-foreground hover:text-foreground truncate"
                    >
                      {chat}
                    </div>
                  ))}
                </div>
              </div>

              <Separator className="my-3 opacity-20" />

              <div className="mb-3">
                <h3 className="text-xs font-semibold text-cyan-400 mb-2 uppercase tracking-wider">
                  Connected
                </h3>
                <div
                  className="p-2.5 rounded-lg flex items-center gap-2 text-xs"
                  style={{
                    background: "rgba(6,248,255,0.05)",
                    border: "1px solid rgba(6,248,255,0.12)",
                  }}
                >
                  <div className="relative flex-shrink-0">
                    <div
                      className="w-2 h-2 rounded-full bg-green-400 status-dot-online"
                    />
                  </div>
                  <Database className="w-3.5 h-3.5 text-cyan-400" />
                  <span className="font-medium">PostgreSQL</span>
                </div>
              </div>

              <div className="flex-1 overflow-hidden flex flex-col gap-3">
                <div>
                  <h3 className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wider">
                    Schema Browser
                  </h3>
                  <SearchableSchemaTree items={schema} onToggle={toggleSchemaItem} />
                </div>
                <div style={{ borderTop: "1px solid rgba(6,248,255,0.08)" }} className="pt-3">
                  <h3 className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wider">
                    Business Rules
                  </h3>
                  <RulesSection />
                </div>
              </div>
            </>
          )}
        </div>

        {/* Sidebar footer */}
        <div
          className="p-4 space-y-1"
          style={{ borderTop: "1px solid rgba(6,248,255,0.08)" }}
        >
          {!sidebarCollapsed && (
            <>
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start gap-2 text-xs hover:bg-white/5"
              >
                <Settings className="w-3.5 h-3.5 text-muted-foreground" />
                Settings
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start gap-2 text-xs hover:bg-white/5"
              >
                <User className="w-3.5 h-3.5 text-muted-foreground" />
                Profile
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start gap-2 text-xs text-red-400 hover:text-red-300 hover:bg-red-500/10"
                onClick={() => setLocation("/")}
              >
                <LogOut className="w-3.5 h-3.5" />
                Exit Workspace
              </Button>
            </>
          )}
        </div>
      </div>

      {/* ── MAIN CONTENT ─────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col overflow-hidden relative z-10">
        {/* Top Command Bar */}
        <div
          className="px-6 py-3 flex items-center justify-between gap-4"
          style={{
            background: "rgba(13,27,62,0.8)",
            backdropFilter: "blur(16px)",
            borderBottom: "1px solid rgba(6,248,255,0.08)",
          }}
        >
          <div className="flex items-center gap-3">
            <Sparkles
              className="w-4 h-4 text-cyan-400"
              style={{ filter: "drop-shadow(0 0 6px #06f8ff60)" }}
            />
            <span className="font-bold text-sm hidden sm:inline gradient-text-cyan">
              Kinetic RAG
            </span>

            {/* DB badge */}
            <div
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs cursor-pointer transition-all"
              style={{
                background: "rgba(6,248,255,0.06)",
                border: "1px solid rgba(6,248,255,0.12)",
              }}
            >
              <div className="w-1.5 h-1.5 rounded-full bg-green-400 status-dot-online" />
              <Database className="w-3.5 h-3.5 text-cyan-400" />
              <span className="text-muted-foreground">PostgreSQL</span>
              <ChevronDown className="w-3 h-3 text-muted-foreground/60" />
            </div>

            {/* Model badge */}
            <div
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs cursor-pointer transition-all"
              style={{
                background: "rgba(124,58,237,0.06)",
                border: "1px solid rgba(124,58,237,0.15)",
              }}
            >
              <Zap className="w-3.5 h-3.5 text-purple-400" />
              <span className="text-muted-foreground">GPT-4</span>
              <ChevronDown className="w-3 h-3 text-muted-foreground/60" />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <div className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span className="font-mono">245ms</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5" />
                <span className="font-mono">1.2K tok</span>
              </div>
            </div>
            {/* Avatar */}
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer text-xs font-bold text-white"
              style={{
                background: "linear-gradient(135deg, #7c3aed, #06f8ff)",
                boxShadow: "0 0 12px rgba(124,58,237,0.4)",
              }}
            >
              U
            </div>
          </div>
        </div>

        {/* Chat Area */}
        <div className="flex-1 overflow-hidden flex flex-col">
          <ScrollArea className="flex-1 p-6">
            <div className="max-w-3xl mx-auto space-y-6">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${message.role === "user" ? "justify-end" : "justify-start"} entrance-fade`}
                >
                  {/* AI avatar */}
                  {message.role === "assistant" && (
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 mr-3 mt-1"
                      style={{
                        background: "linear-gradient(135deg, rgba(124,58,237,0.3), rgba(6,248,255,0.2))",
                        border: "1px solid rgba(6,248,255,0.15)",
                      }}
                    >
                      <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                    </div>
                  )}

                  <div
                    className="max-w-xl rounded-2xl p-4"
                    style={
                      message.role === "user"
                        ? {
                            background:
                              "linear-gradient(135deg, rgba(124,58,237,0.25), rgba(167,85,247,0.15))",
                            border: "1px solid rgba(124,58,237,0.3)",
                            borderBottomRightRadius: 4,
                          }
                        : {
                            background: "rgba(13,27,62,0.6)",
                            backdropFilter: "blur(12px)",
                            border: "1px solid rgba(6,248,255,0.1)",
                            borderBottomLeftRadius: 4,
                          }
                    }
                  >
                    <p className="text-sm leading-relaxed">{message.content}</p>

                    {/* Reasoning toggle */}
                    {message.reasoning && (
                      <div className="mt-4 pt-3" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                        <button
                          onClick={() =>
                            setShowReasoningBubble(
                              showReasoningBubble === message.id ? null : message.id
                            )
                          }
                          className="flex items-center gap-1.5 text-xs text-cyan-400 hover:text-cyan-300 transition-colors"
                        >
                          <Lightbulb className="w-3 h-3" />
                          {showReasoningBubble === message.id ? "Hide" : "Show"} AI Reasoning
                        </button>
                        {showReasoningBubble === message.id && (
                          <div
                            className="mt-3 p-3 rounded-xl text-xs text-muted-foreground entrance-fade leading-relaxed"
                            style={{
                              background: "rgba(124,58,237,0.08)",
                              border: "1px solid rgba(124,58,237,0.15)",
                            }}
                          >
                            {message.reasoning}
                          </div>
                        )}
                      </div>
                    )}

                    {/* SQL block */}
                    {message.sql && (
                      <div className="mt-4 pt-3" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                        <div className="flex items-center gap-1.5 mb-3">
                          <Code className="w-3 h-3 text-cyan-400" />
                          <span className="text-xs font-semibold text-cyan-400">Generated SQL</span>
                        </div>
                        <SQLBlock
                          sql={message.sql}
                          onCopy={() => copyToClipboard(message.sql!)}
                        />
                        <div className="flex gap-2 mt-3">
                          <Button size="sm" variant="outline" className="gap-1.5 text-xs h-7">
                            <Play className="w-3 h-3" />
                            Run
                          </Button>
                          <Button size="sm" variant="outline" className="gap-1.5 text-xs h-7">
                            <Lightbulb className="w-3 h-3" />
                            Explain
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* Results */}
                    {message.results && (
                      <div className="mt-4 pt-3" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-xs font-semibold text-cyan-400 flex items-center gap-1.5">
                            <BarChart3 className="w-3 h-3" />
                            Results ({message.results.length} rows)
                          </span>
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1.5 text-xs h-6"
                            onClick={() => {
                              if (message.results) {
                                exportToCSV(
                                  message.results,
                                  `query-results-${new Date().toISOString().slice(0, 10)}.csv`
                                );
                              }
                            }}
                          >
                            <Download className="w-3 h-3" />
                            Export
                          </Button>
                        </div>

                        {/* KPI mini cards */}
                        <div className="grid grid-cols-2 gap-2 mb-4">
                          <KPICard label="Total Rows" value={message.results.length} color="cyan" />
                          <KPICard
                            label="Columns"
                            value={Object.keys(message.results[0] || {}).length}
                            color="purple"
                          />
                        </div>

                        {/* Chart */}
                        {message.results.length > 0 && (() => {
                          const xKey = findStringColumn(message.results) || Object.keys(message.results[0] || {})[0];
                          const yKey = findNumericColumn(message.results) || Object.keys(message.results[0] || {})[1];
                          return (
                            <ResultChart
                              type="bar"
                              data={message.results}
                              xKey={xKey}
                              yKey={yKey}
                              title="Data Visualization"
                            />
                          );
                        })()}

                        {/* Table */}
                        <div className="mt-3 overflow-x-auto rounded-xl" style={{ border: "1px solid rgba(6,248,255,0.08)" }}>
                          <table className="w-full text-xs">
                            <thead>
                              <tr style={{ background: "rgba(6,248,255,0.04)", borderBottom: "1px solid rgba(6,248,255,0.08)" }}>
                                {Object.keys(message.results[0] || {}).map((key) => (
                                  <th key={key} className="text-left py-2.5 px-3 text-cyan-400 font-semibold uppercase tracking-wider text-xs">
                                    {key}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {message.results.map((row, idx) => (
                                <tr
                                  key={idx}
                                  className="entrance-fade hover:bg-white/[0.02] transition-colors"
                                  style={{
                                    borderBottom: "1px solid rgba(6,248,255,0.04)",
                                    animationDelay: `${idx * 30}ms`,
                                  }}
                                >
                                  {Object.values(row).map((value, vidx) => (
                                    <td key={vidx} className="py-2.5 px-3 text-muted-foreground font-mono">
                                      {String(value)}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {/* Loading state */}
              {isLoading && (
                <div className="flex justify-start entrance-fade">
                  <div
                    className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 mr-3 mt-1"
                    style={{
                      background: "linear-gradient(135deg, rgba(124,58,237,0.3), rgba(6,248,255,0.2))",
                      border: "1px solid rgba(6,248,255,0.15)",
                    }}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
                  </div>
                  <div className="w-full max-w-xl">
                    {querySteps.length > 0 ? (
                      <QueryStepsLoader steps={querySteps} />
                    ) : (
                      <ResultSkeleton />
                    )}
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          </ScrollArea>

          {/* Input Area */}
          <div
            className="p-4"
            style={{
              background: "rgba(13,27,62,0.75)",
              backdropFilter: "blur(16px)",
              borderTop: "1px solid rgba(6,248,255,0.08)",
            }}
          >
            <div className="max-w-3xl mx-auto">
              <div
                className="flex gap-3 p-1 rounded-2xl transition-all duration-300"
                style={{
                  background: "rgba(13,27,62,0.6)",
                  border: `1px solid ${inputFocused ? "rgba(6,248,255,0.3)" : "rgba(6,248,255,0.1)"}`,
                  boxShadow: inputFocused
                    ? "0 0 20px rgba(6,248,255,0.1), inset 0 0 20px rgba(6,248,255,0.03)"
                    : "none",
                }}
              >
                <input
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  onFocus={() => setInputFocused(true)}
                  onBlur={() => setInputFocused(false)}
                  placeholder="Ask anything about your data… e.g. 'Top 5 customers by order count'"
                  className="flex-1 bg-transparent outline-none text-sm text-foreground placeholder:text-muted-foreground/50 px-4 py-3 font-medium"
                />
                <MagneticButton
                  onClick={handleSendMessage}
                  disabled={isLoading || !inputValue.trim()}
                  className={`px-5 py-3 rounded-xl text-white font-semibold text-sm transition-all ${
                    isLoading || !inputValue.trim()
                      ? "opacity-40 cursor-not-allowed bg-purple-700"
                      : "bg-gradient-to-r from-violet-600 to-purple-600 glow-purple"
                  }`}
                >
                  {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </MagneticButton>
              </div>
              <p className="text-center text-xs text-muted-foreground/40 mt-2">
                Press Enter to send · Shift+Enter for new line
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ── RIGHT CONTEXT PANEL ───────────────────────────────────────────── */}
      <div
        className={`${rightPanelCollapsed ? "w-0" : "w-80"} flex flex-col transition-all duration-300 overflow-hidden relative z-10`}
        style={{
          background: "rgba(13,27,62,0.75)",
          backdropFilter: "blur(20px)",
          borderLeft: "1px solid rgba(6,248,255,0.08)",
        }}
      >
        <div
          className="p-4 flex items-center justify-between flex-shrink-0"
          style={{ borderBottom: "1px solid rgba(6,248,255,0.08)" }}
        >
          {!rightPanelCollapsed && (
            <h3
              className="font-semibold text-sm gradient-text-cyan"
            >
              Context Panel
            </h3>
          )}
          <button
            onClick={() => setRightPanelCollapsed(!rightPanelCollapsed)}
            className="p-1.5 rounded-lg hover:bg-white/5 transition-colors"
          >
            {rightPanelCollapsed ? (
              <Eye className="w-4 h-4 text-muted-foreground" />
            ) : (
              <EyeOff className="w-4 h-4 text-muted-foreground" />
            )}
          </button>
        </div>

        {!rightPanelCollapsed && (
          <ScrollArea className="flex-1 p-4">
            <div className="space-y-6">
              {/* Retrieved Tables */}
              <div>
                <h4 className="text-xs font-semibold text-cyan-400 mb-2.5 flex items-center gap-1.5 uppercase tracking-wider">
                  <Database className="w-3 h-3" />
                  Retrieved Tables
                </h4>
                <div className="space-y-1.5">
                  {["users", "orders"].map((table, i) => (
                    <div
                      key={i}
                      className="px-3 py-2 rounded-lg text-xs font-mono text-muted-foreground entrance-fade"
                      style={{
                        background: "rgba(6,248,255,0.04)",
                        border: "1px solid rgba(6,248,255,0.1)",
                        animationDelay: `${i * 40}ms`,
                      }}
                    >
                      {table}
                    </div>
                  ))}
                </div>
              </div>

              <Separator className="opacity-10" />

              {/* Similarity Scores */}
              <div>
                <h4 className="text-xs font-semibold text-cyan-400 mb-3 flex items-center gap-1.5 uppercase tracking-wider">
                  <Zap className="w-3 h-3" />
                  Similarity Scores
                </h4>
                <div className="space-y-3">
                  <SimilarityBar label="users" score={0.94} />
                  <SimilarityBar label="orders" score={0.87} />
                  <SimilarityBar label="products" score={0.42} />
                </div>
              </div>

              <Separator className="opacity-10" />

              {/* Schema Used */}
              <ContextPanelSection
                title="Schema Used"
                icon={<Database className="w-3 h-3" />}
              >
                <div className="text-xs space-y-1.5">
                  {["users", "orders"].map((t, i) => (
                    <div
                      key={i}
                      className="px-3 py-2 rounded-lg font-mono text-muted-foreground entrance-fade"
                      style={{
                        background: "rgba(124,58,237,0.06)",
                        border: "1px solid rgba(124,58,237,0.12)",
                        animationDelay: `${i * 40}ms`,
                      }}
                    >
                      {t}
                    </div>
                  ))}
                </div>
              </ContextPanelSection>

              <Separator className="opacity-10" />

              {/* Execution Plan */}
              <div>
                <h4 className="text-xs font-semibold text-cyan-400 mb-2.5 flex items-center gap-1.5 uppercase tracking-wider">
                  <BarChart3 className="w-3 h-3" />
                  Execution Plan
                </h4>
                <div className="text-xs text-muted-foreground space-y-2">
                  {[
                    "Seq Scan on users",
                    "Hash Left Join",
                    "GroupAggregate",
                    "Sort",
                  ].map((step, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-2 entrance-fade"
                      style={{ animationDelay: `${i * 40}ms` }}
                    >
                      <div
                        className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                        style={{ background: "#06f8ff60" }}
                      />
                      <span className="font-mono">{step}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </ScrollArea>
        )}
      </div>
    </div>
  );
}
