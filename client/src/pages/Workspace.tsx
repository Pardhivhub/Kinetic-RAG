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
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Plus,
  Search,
  Settings,
  User,
  Database,
  ChevronDown,
  ChevronRight,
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
  TrendingUp,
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

export default function Workspace() {
  const [, setLocation] = useLocation();
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "1",
      role: "assistant",
      content: "Hello! I'm Kinetic RAG. Connect a database and ask me anything about your data in natural language.",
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

    // Simulate animated query steps
    const steps = [
      "Searching Knowledge...",
      "Retrieving Schema...",
      "Understanding Rules...",
      "Generating SQL...",
      "Executing Query...",
      "Formatting Results...",
    ];

    for (let i = 0; i < steps.length; i++) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      setQuerySteps(steps.slice(0, i + 1));
    }

    // Simulate streaming response
    const fullResponse =
      "I found the top 5 customers by order count. Here are the results:";
    let streamedContent = "";

    for (const char of fullResponse) {
      await new Promise((resolve) => setTimeout(resolve, 20));
      streamedContent += char;

      setMessages((prev) => {
        const lastMsg = prev[prev.length - 1];
        if (lastMsg?.role === "assistant" && lastMsg?.isStreaming) {
          return [
            ...prev.slice(0, -1),
            { ...lastMsg, content: streamedContent },
          ];
        }
        return prev;
      });
    }

    // Add final message with SQL and results
    const assistantMessage: Message = {
      id: (Date.now() + 1).toString(),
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

    setMessages((prev) => [...prev, assistantMessage]);
    setIsLoading(false);
    setQuerySteps([]);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const syntaxHighlightSQL = (sql: string) => {
    const keywords = [
      "SELECT",
      "FROM",
      "WHERE",
      "JOIN",
      "LEFT",
      "RIGHT",
      "INNER",
      "ON",
      "GROUP",
      "BY",
      "ORDER",
      "DESC",
      "ASC",
      "LIMIT",
      "OFFSET",
    ];

    let highlighted = sql;
    keywords.forEach((keyword) => {
      const regex = new RegExp(`\\b${keyword}\\b`, "gi");
      highlighted = highlighted.replace(
        regex,
        `<span class="text-purple-400">${keyword}</span>`
      );
    });

    return highlighted;
  };

  return (
    <div className="h-screen bg-background text-foreground flex overflow-hidden">
      {/* Left Sidebar */}
      <div
        className={`${
          sidebarCollapsed ? "w-16" : "w-64"
        } border-r border-border glass flex flex-col transition-all duration-300`}
      >
        <div className="p-4 border-b border-border flex items-center justify-between">
          {!sidebarCollapsed && (
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-cyan-400" />
              <h2 className="font-bold text-sm">Kinetic RAG</h2>
            </div>
          )}
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="p-1 hover:bg-card rounded transition-colors"
          >
            <Menu className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-2 flex-1 overflow-hidden flex flex-col">
          {!sidebarCollapsed && (
            <>
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start gap-2"
              >
                <Plus className="w-4 h-4" />
                New Conversation
              </Button>

              <div className="mt-6">
                <h3 className="text-xs font-semibold text-muted-foreground mb-2">
                  Recent Chats
                </h3>
                <div className="space-y-1 text-sm">
                  <div className="p-2 rounded hover:bg-card/50 cursor-pointer transition-colors">
                    Top customers
                  </div>
                  <div className="p-2 rounded hover:bg-card/50 cursor-pointer transition-colors">
                    Revenue trends
                  </div>
                </div>
              </div>

              <Separator className="my-4" />

              <div className="mb-4">
                <h3 className="text-xs font-semibold text-cyan-400 mb-2">
                  Connected Databases
                </h3>
                <div className="p-2 rounded bg-card/50 border border-border text-xs flex items-center gap-2">
                  <Database className="w-3 h-3 text-cyan-400" />
                  <span>PostgreSQL</span>
                </div>
              </div>

              <div className="flex-1 overflow-hidden flex flex-col gap-4">
                <div>
                  <h3 className="text-xs font-semibold text-muted-foreground mb-2">
                    Schema Browser
                  </h3>
                  <SearchableSchemaTree items={schema} onToggle={toggleSchemaItem} />
                </div>
                <div className="border-t border-border pt-4">
                  <h3 className="text-xs font-semibold text-muted-foreground mb-2">
                    Business Rules
                  </h3>
                  <RulesSection />
                </div>
              </div>
            </>
          )}
        </div>

        <div className="p-4 border-t border-border space-y-2">
          {!sidebarCollapsed && (
            <>
              <Button variant="ghost" size="sm" className="w-full justify-start gap-2">
                <Settings className="w-4 h-4" />
                Settings
              </Button>
              <Button variant="ghost" size="sm" className="w-full justify-start gap-2">
                <User className="w-4 h-4" />
                Profile
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start gap-2 text-destructive hover:text-destructive"
                onClick={() => setLocation("/")}
              >
                <LogOut className="w-4 h-4" />
                Exit Workspace
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Command Bar */}
        <div className="border-b border-border glass px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {/* Logo */}
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-cyan-400" />
              <span className="font-bold text-sm hidden sm:inline">Kinetic RAG</span>
            </div>

            {/* Workspace Switcher */}
            <div className="flex items-center gap-2 px-3 py-1 rounded-lg bg-card/50 border border-border text-sm cursor-pointer hover:border-cyan-400/50 transition-colors">
              <Database className="w-4 h-4 text-cyan-400" />
              <span>PostgreSQL</span>
              <ChevronDown className="w-3 h-3 text-muted-foreground" />
            </div>

            {/* Model Selector */}
            <div className="flex items-center gap-2 px-3 py-1 rounded-lg bg-card/50 border border-border text-sm cursor-pointer hover:border-cyan-400/50 transition-colors">
              <Zap className="w-4 h-4 text-cyan-400" />
              <span>GPT-4</span>
              <ChevronDown className="w-3 h-3 text-muted-foreground" />
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Metrics */}
            <div className="flex items-center gap-4 text-sm">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-muted-foreground" />
                <span className="text-muted-foreground">245ms</span>
              </div>
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-muted-foreground" />
                <span className="text-muted-foreground">1.2K tokens</span>
              </div>
            </div>

            {/* User Avatar */}
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-cyan-400 flex items-center justify-center cursor-pointer hover:shadow-soft transition-all">
              <span className="text-xs font-bold text-background">U</span>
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
                  className={`flex ${
                    message.role === "user" ? "justify-end" : "justify-start"
                  } entrance-fade`}
                >
                  <div
                    className={`max-w-xl ${
                      message.role === "user"
                        ? "bg-purple-600/30 border border-purple-500/30"
                        : "glass"
                    } rounded-lg p-4`}
                  >
                    <p className="text-sm mb-2">{message.content}</p>

                    {message.reasoning && (
                      <div className="mt-4 pt-4 border-t border-border/50">
                        <button
                          onClick={() =>
                            setShowReasoningBubble(
                              showReasoningBubble === message.id ? null : message.id
                            )
                          }
                          className="flex items-center gap-2 text-xs text-cyan-400 hover:text-cyan-300 transition-colors"
                        >
                          <Lightbulb className="w-3 h-3" />
                          {showReasoningBubble === message.id
                            ? "Hide"
                            : "Show"}{" "}
                          AI Reasoning
                        </button>
                        {showReasoningBubble === message.id && (
                          <div className="mt-3 p-3 rounded bg-purple-600/10 border border-purple-500/20 text-xs text-muted-foreground entrance-fade">
                            {message.reasoning}
                          </div>
                        )}
                      </div>
                    )}

                    {message.sql && (
                      <div className="mt-4 pt-4 border-t border-border/50">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-semibold text-cyan-400 flex items-center gap-1">
                            <Code className="w-3 h-3" />
                            Generated SQL
                          </span>
                          <button
                            onClick={() => copyToClipboard(message.sql!)}
                            className="p-1 hover:bg-card rounded transition-colors"
                            title="Copy SQL"
                          >
                            <Copy className="w-3 h-3 text-muted-foreground hover:text-foreground" />
                          </button>
                        </div>
                        <pre className="bg-black/30 rounded p-3 overflow-x-auto text-xs font-mono text-cyan-400 border border-border/50">
                          {message.sql}
                        </pre>
                        <div className="flex gap-2 mt-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1 text-xs h-7"
                          >
                            <Play className="w-3 h-3" />
                            Run
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1 text-xs h-7"
                          >
                            <Lightbulb className="w-3 h-3" />
                            Explain
                          </Button>
                        </div>
                      </div>
                    )}

                    {message.results && (
                      <div className="mt-4 pt-4 border-t border-border/50">
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-xs font-semibold text-cyan-400 flex items-center gap-1">
                            <BarChart3 className="w-3 h-3" />
                            Results ({message.results.length} rows)
                          </span>
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1 text-xs h-6"
                            title="Export results as CSV"
                            onClick={() => {
                              if (message.results) {
                                const timestamp = new Date().toISOString().slice(0, 10);
                                exportToCSV(message.results, `query-results-${timestamp}.csv`);
                              }
                            }}
                          >
                            <Download className="w-3 h-3" />
                            Export
                          </Button>
                        </div>

                        {/* KPI Cards */}
                        {message.results.length > 0 && (
                          <div className="grid grid-cols-2 gap-2 mb-4">
                            <KPICard
                              label="Total Rows"
                              value={message.results.length}
                              color="cyan"
                            />
                            <KPICard
                              label="Columns"
                              value={Object.keys(message.results[0] || {}).length}
                              color="purple"
                            />
                          </div>
                        )}

                        {/* Chart Visualization */}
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
                        <div className="mt-2 overflow-x-auto">
                          <table className="w-full text-xs">
                            <thead>
                              <tr className="border-b border-border/50">
                                {Object.keys(message.results[0] || {}).map(
                                  (key) => (
                                    <th
                                      key={key}
                                      className="text-left py-2 px-2 text-cyan-400 font-semibold"
                                    >
                                      {key}
                                    </th>
                                  )
                                )}
                              </tr>
                            </thead>
                            <tbody>
                              {message.results.map((row, idx) => (
                                <tr
                                  key={idx}
                                  className="border-b border-border/30 hover:bg-card/30 transition-colors entrance-fade"
                                  style={{ animationDelay: `${idx * 30}ms` }}
                                >
                                  {Object.values(row).map((value, vidx) => (
                                    <td
                                      key={vidx}
                                      className="py-2 px-2 text-muted-foreground"
                                    >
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

              {isLoading && (
                <div className="flex justify-start w-full">
                  <div className="w-full max-w-xl">
                    {querySteps.length > 0 ? (
                      <div className="glass rounded-lg p-4 pulse-cyan">
                        <div className="space-y-2">
                          {querySteps.map((step, idx) => (
                            <div
                              key={idx}
                              className="flex items-center gap-2 text-xs text-cyan-400 entrance-fade"
                            >
                              <div className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                              {step}
                            </div>
                          ))}
                        </div>
                      </div>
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
          <div className="border-t border-border glass p-6">
            <div className="max-w-3xl mx-auto flex gap-3">
              <Input
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyPress={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder="Ask anything about your data... (e.g., 'Top 5 customers by order count')"
                className="flex-1 bg-card/50 border-border focus:border-cyan-400/50 focus:ring-cyan-400/20 transition-all"
              />
              <Button
                onClick={handleSendMessage}
                disabled={isLoading || !inputValue.trim()}
                className="bg-purple-600 hover:bg-purple-700 text-white gap-2 glow-cyan-sm"
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Right Context Panel */}
      <div
        className={`${
          rightPanelCollapsed ? "w-0" : "w-80"
        } border-l border-border glass flex flex-col transition-all duration-300 overflow-hidden`}
      >
        <div className="p-4 border-b border-border flex items-center justify-between">
          {!rightPanelCollapsed && <h3 className="font-semibold text-sm">Context</h3>}
          <button
            onClick={() => setRightPanelCollapsed(!rightPanelCollapsed)}
            className="p-1 hover:bg-card rounded transition-colors"
          >
            {rightPanelCollapsed ? (
              <Eye className="w-4 h-4" />
            ) : (
              <EyeOff className="w-4 h-4" />
            )}
          </button>
        </div>

        {!rightPanelCollapsed && (
          <ScrollArea className="flex-1 p-4">
            <div className="space-y-6">
              <div>
                <h4 className="text-xs font-semibold text-cyan-400 mb-2 flex items-center gap-1">
                  <Database className="w-3 h-3" />
                  Retrieved Tables
                </h4>
                <div className="space-y-1 text-xs">
                  <div className="p-2 rounded bg-card/50 border border-border entrance-fade">
                    users
                  </div>
                  <div
                    className="p-2 rounded bg-card/50 border border-border entrance-fade"
                    style={{ animationDelay: "30ms" }}
                  >
                    orders
                  </div>
                </div>
              </div>

              <Separator />

              <div>
                <h4 className="text-xs font-semibold text-cyan-400 mb-2 flex items-center gap-1">
                  <Zap className="w-3 h-3" />
                  Similarity Scores
                </h4>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">users</span>
                    <span className="text-cyan-400 font-semibold">0.94</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">orders</span>
                    <span className="text-cyan-400 font-semibold">0.87</span>
                  </div>
                </div>
              </div>

              <Separator />

              <ContextPanelSection
                title="Schema Used"
                icon={<Database className="w-3 h-3" />}
              >
                <div className="text-xs space-y-1">
                  <div className="p-2 rounded bg-card/50 border border-border/50 entrance-fade">
                    users
                  </div>
                  <div
                    className="p-2 rounded bg-card/50 border border-border/50 entrance-fade"
                    style={{ animationDelay: "30ms" }}
                  >
                    orders
                  </div>
                </div>
              </ContextPanelSection>

              <div>
                <h4 className="text-xs font-semibold text-cyan-400 mb-2 flex items-center gap-1">
                  <BarChart3 className="w-3 h-3" />
                  Execution Plan
                </h4>
                <div className="text-xs text-muted-foreground space-y-1">
                  <div className="entrance-fade">• Seq Scan on users</div>
                  <div
                    className="entrance-fade"
                    style={{ animationDelay: "30ms" }}
                  >
                    • Hash Left Join
                  </div>
                  <div
                    className="entrance-fade"
                    style={{ animationDelay: "60ms" }}
                  >
                    • GroupAggregate
                  </div>
                  <div
                    className="entrance-fade"
                    style={{ animationDelay: "90ms" }}
                  >
                    • Sort
                  </div>
                </div>
              </div>
            </div>
          </ScrollArea>
        )}
      </div>
    </div>
  );
}
