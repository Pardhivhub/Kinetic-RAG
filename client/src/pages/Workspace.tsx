import { useState, useRef, useEffect } from "react";
import { KPICard } from "@/components/KPICard";
import { ResultChart } from "@/components/ResultChart";
import { SearchableSchemaTree } from "@/components/SearchableSchemaTree";
import { SignedIn, SignedOut, SignIn, UserButton } from "@clerk/clerk-react";
import { DatabaseConfigModal } from "@/components/DatabaseConfigModal";
import { ContextPanelSection } from "@/components/ContextPanelSection";
import { DatabaseOnboardingWizard } from "@/components/DatabaseOnboardingWizard";
import { exportToCSV, findNumericColumn, findStringColumn } from "@/lib/exportUtils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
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

import { SQLBlock } from "@/components/workspace/SQLBlock";
import { QueryStepsLoader } from "@/components/workspace/QueryStepsLoader";
import { SimilarityBar } from "@/components/workspace/SimilarityBar";



import { LeftSidebar } from "@/components/workspace/LeftSidebar";
import { RightContextPanel } from "@/components/workspace/RightContextPanel";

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
  const [tableSimilarity, setTableSimilarity] = useState<{ table: string; score: number }[]>([]);
  const [schemaAnalysis, setSchemaAnalysis] = useState<any>(null);
  const [activeMetrics, setActiveMetrics] = useState<any>(null);
  const [activeTrace, setActiveTrace] = useState<any[]>([]);
  
  // Database Connection State
  const [isConnectDialogOpen, setIsConnectDialogOpen] = useState(false);
  const [dbUrlInput, setDbUrlInput] = useState("");
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectedDb, setConnectedDb] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);

  useEffect(() => {
    if (connectedDb) {
      fetch("http://localhost:8000/rules/has-rules")
        .then(res => res.json())
        .then(data => {
          if (!data.has_rules) {
            setIsWizardOpen(true);
          }
        })
        .catch(console.error);
    }
  }, [connectedDb]);

  // LLM State
  const [availableModels, setAvailableModels] = useState<any[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>("");

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    fetch("http://localhost:8000/llm/models")
      .then(res => res.json())
      .then(data => {
        setAvailableModels(data.available_models || []);
        setSelectedModel(`${data.current_provider}|${data.current_model}`);
      })
      .catch(console.error);
  }, []);

  const handleModelChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setSelectedModel(val);
    const [provider, model] = val.split("|");
    try {
      await fetch("http://localhost:8000/llm/select", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, model })
      });
    } catch (err) {
      console.error(err);
    }
  };

  const handleConnectDatabase = async () => {
    if (!dbUrlInput.trim()) return;
    setIsConnecting(true);
    try {
      const res = await fetch("http://localhost:8000/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ db_url: dbUrlInput }),
      });
      if (!res.ok) throw new Error("Connection failed");
      const data = await res.json();
      if (data.status === "success") {
        setConnectedDb(dbUrlInput);
        setIsConnectDialogOpen(false);
        
        if (data.schema_info && data.schema_info.tables) {
          const newSchema: SchemaItem[] = [];
          data.schema_info.tables.forEach((table: any, tIdx: number) => {
            const tableId = `t-${tIdx}`;
            newSchema.push({
              id: tableId,
              name: table.name,
              type: "table",
              expanded: false
            });
            if (table.columns) {
              table.columns.forEach((col: any, cIdx: number) => {
                newSchema.push({
                  id: `${tableId}-${cIdx}`,
                  name: col.name,
                  type: "column",
                  parentId: tableId,
                  dataType: col.type
                });
              });
            }
          });
          setSchema(newSchema);

          // Compute table similarities using Jaccard Similarity on column names
          const tables = data.schema_info.tables;
          if (tables && tables.length > 0) {
            const scores: { table: string; score: number }[] = [];
            tables.forEach((t1: any) => {
              const cols1 = new Set((t1.columns || []).map((c: any) => c.name.toLowerCase()));
              let connectedTablesCount = 0;
              
              tables.forEach((t2: any) => {
                if (t1.name !== t2.name) {
                  const cols2 = new Set((t2.columns || []).map((c: any) => c.name.toLowerCase()));
                  // If they share at least one non-generic column that looks like a key
                  let sharesMeaningfulKey = false;
                  cols1.forEach(c => { 
                    if (cols2.has(c) && (c.endsWith('_id') || c.endsWith('_code') || c === 'email' || c === 'uuid' || c === 'username')) {
                      sharesMeaningfulKey = true;
                    }
                  });
                  if (sharesMeaningfulKey) connectedTablesCount++;
                }
              });
              
              // Score based on percentage of other tables this table can join to
              const maxPossible = Math.max(1, tables.length - 1);
              const score = connectedTablesCount / maxPossible;
              // Add a slight boost based on number of columns to differentiate slightly, but cap at 0.99
              const finalScore = Math.min(0.99, score + (cols1.size * 0.01));
              scores.push({ table: t1.name, score: Number(finalScore.toFixed(2)) });
            });
            scores.sort((a, b) => b.score - a.score);
            setTableSimilarity(scores.slice(0, 8)); // Top 8 tables
          }

          // Call /analyze endpoint
          fetch("http://localhost:8000/analyze", {
            method: "POST",
          })
            .then(res => res.json())
            .then(analysis => setSchemaAnalysis(analysis))
            .catch(console.error);
        }
      } else {
        alert("Connection returned error: " + data.message);
      }
    } catch (err) {
      console.error(err);
      alert("Failed to connect to database");
    } finally {
      setIsConnecting(false);
    }
  };

  const toggleSchemaItem = (id: string) => {
    setSchema((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, expanded: !item.expanded } : item
      )
    );
  };

  const handleSendMessage = async () => {
    if (!inputValue.trim()) return;

    const query = inputValue;
    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: query,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputValue("");
    setIsLoading(true);
    setQuerySteps(["Initializing query..."]);

    const assistantId = (Date.now() + 1).toString();
    const streamMsg: Message = {
      id: assistantId,
      role: "assistant",
      content: "",
      timestamp: new Date(),
      isStreaming: true,
    };
    setMessages((prev) => [...prev, streamMsg]);

    let currentAnswer = "";
    let currentSql = "";
    let currentResults: Record<string, unknown>[] | undefined = undefined;

    try {
      const response = await fetch("http://localhost:8000/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: query, session_id: "default" }),
      });

      if (!response.ok || !response.body) {
        throw new Error("Failed to connect to chat API");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let partialData = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        partialData += decoder.decode(value, { stream: true });
        const lines = partialData.split("\n\n");
        partialData = lines.pop() || ""; // Keep the incomplete part

        for (const block of lines) {
          const linesInBlock = block.split("\n");
          const eventLine = linesInBlock.find(l => l.startsWith("event: "));
          const dataLine = linesInBlock.find(l => l.startsWith("data: "));

          if (!dataLine) continue;

          const event = eventLine ? eventLine.replace("event: ", "") : "message";
          const dataStr = dataLine.replace("data: ", "");
          let dataObj;
          try {
            dataObj = JSON.parse(dataStr);
          } catch (e) {
            continue;
          }

          if (event === "pipeline") {
            setQuerySteps(prev => [...prev, `Pipeline: ${dataObj.stage || ''} ${dataObj.status || ''}`]);
            if (dataObj.sql) {
              currentSql = dataObj.sql;
            }
            if (dataObj.results) {
              currentResults = Array.isArray(dataObj.results) ? dataObj.results : dataObj.results.rows;
            }
          } else if (event === "answer") {
            if (dataObj.answer) {
              currentAnswer = dataObj.answer;
            }
            if (dataObj.sql) {
              currentSql = dataObj.sql;
            }
            if (dataObj.results) {
              currentResults = Array.isArray(dataObj.results) ? dataObj.results : dataObj.results.rows;
            }
            if (dataObj.metrics) {
              setActiveMetrics(dataObj.metrics);
            }
            if (dataObj.trace) {
              setActiveTrace(dataObj.trace);
            }
          } else if (event === "clarification") {
            currentAnswer = dataObj.question;
            if (dataObj.suggestions && dataObj.suggestions.length > 0) {
              const sugText = dataObj.suggestions.map((s: string) => `• ${s}`).join("\n");
              currentAnswer += `\n\nSuggestions:\n${sugText}`;
            }
          } else if (event === "error") {
            currentAnswer = `Error: ${dataObj.message || 'Unknown error'}`;
          }

          setMessages(prev => prev.map(msg => 
            msg.id === assistantId ? { 
              ...msg, 
              content: currentAnswer,
              sql: currentSql || msg.sql,
              results: currentResults || msg.results 
            } : msg
          ));
        }
      }

      setMessages(prev => prev.map(msg => 
        msg.id === assistantId ? { ...msg, isStreaming: false } : msg
      ));
    } catch (err: any) {
      console.error("Chat error:", err);
      setMessages(prev => prev.map(msg => 
        msg.id === assistantId ? { 
          ...msg, 
          content: currentAnswer || `Connection Error: ${err?.message || 'Unable to reach backend at http://localhost:8000. Please ensure python server is running.'}`, 
          isStreaming: false 
        } : msg
      ));
    } finally {
      setIsLoading(false);
      setQuerySteps([]);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  return (
    <div className="flex h-screen overflow-hidden bg-[#050818] font-sans">
      <SignedOut>
        <div className="flex items-center justify-center w-full h-full bg-[#050818]">
          <SignIn routing="hash" />
        </div>
      </SignedOut>

      <SignedIn>
        {/* Subtle bg for workspace */}
        <AuroraBackground />
        <ParticleCanvas count={60} />

      {/* ── LEFT SIDEBAR ─────────────────────────────────────────────────── */}
      <LeftSidebar
          sidebarCollapsed={sidebarCollapsed}
          setSidebarCollapsed={setSidebarCollapsed}
          connectedDb={connectedDb}
          setIsConnectDialogOpen={setIsConnectDialogOpen}
          setIsConfigModalOpen={setIsConfigModalOpen}
          selectedModel={selectedModel}
          handleModelChange={handleModelChange}
          availableModels={availableModels}
          schema={schema}
          toggleSchemaItem={toggleSchemaItem}
        />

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
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs cursor-pointer transition-all hover:bg-white/5"
              style={{
                background: "rgba(6,248,255,0.06)",
                border: "1px solid rgba(6,248,255,0.12)",
              }}
              onClick={() => setIsConnectDialogOpen(true)}
            >
              <div className={`w-1.5 h-1.5 rounded-full ${connectedDb ? 'bg-green-400 status-dot-online' : 'bg-red-500'}`} />
              <Database className="w-3.5 h-3.5 text-cyan-400" />
              <span className="text-muted-foreground truncate max-w-[100px]">
                {connectedDb ? connectedDb.split('/').pop() : "Disconnected"}
              </span>
              <ChevronDown className="w-3 h-3 text-muted-foreground/60" />
            </div>

          </div>

          <div className="flex items-center gap-3">
            <UserButton afterSignOutUrl="/" appearance={{ elements: { avatarBox: "w-8 h-8" } }} />
          </div>
        </div>

        {/* Chat Area */}
        <div className="flex-1 overflow-y-auto scroll-smooth flex flex-col p-6">
            <div className="max-w-3xl mx-auto w-full space-y-6">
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
        </div>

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

      {/* ── RIGHT CONTEXT PANEL ───────────────────────────────────────────── */}
      <RightContextPanel
        rightPanelCollapsed={rightPanelCollapsed}
        setRightPanelCollapsed={setRightPanelCollapsed}
        schemaAnalysis={schemaAnalysis}
        tableSimilarity={tableSimilarity}
        schema={schema}
        metrics={activeMetrics}
        trace={activeTrace}
      />

      {/* Database Connection Dialog */}
      <Dialog open={isConnectDialogOpen} onOpenChange={setIsConnectDialogOpen}>
        <DialogContent className="sm:max-w-[425px]" style={{ background: "rgba(13,27,62,0.95)", borderColor: "rgba(6,248,255,0.2)" }}>
          <DialogHeader>
            <DialogTitle className="text-cyan-400 flex items-center gap-2">
              <Database className="w-4 h-4" /> Connect Database
            </DialogTitle>
            <DialogDescription className="text-muted-foreground">
              Enter a valid SQLite path or PostgreSQL connection string to analyze your data.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <Input
              id="db-url"
              placeholder="e.g. itciot.db or postgresql://..."
              value={dbUrlInput}
              onChange={(e) => setDbUrlInput(e.target.value)}
              className="bg-black/40 border-cyan-400/20 text-white placeholder:text-muted-foreground/50"
            />
          </div>
          <DialogFooter>
            <Button
              onClick={handleConnectDatabase}
              disabled={!dbUrlInput.trim() || isConnecting}
              className="bg-cyan-500 hover:bg-cyan-600 text-black font-semibold"
            >
              {isConnecting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Connecting...
                </>
              ) : (
                "Connect"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Database Onboarding Wizard */}
      <DatabaseOnboardingWizard 
        open={isWizardOpen} 
        onOpenChange={setIsWizardOpen} 
        connectedDb={connectedDb}
        onComplete={() => console.log("Wizard complete!")}
      />

      {/* Database Configuration Modal */}
      <DatabaseConfigModal
        open={isConfigModalOpen}
        onOpenChange={setIsConfigModalOpen}
        connectedDb={connectedDb}
      />
      </SignedIn>
    </div>
  );
}
