import { Plus, Database, Sparkles, Menu, Settings, User, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { SearchableSchemaTree } from "@/components/SearchableSchemaTree";
import { useLocation } from "wouter";
import { SchemaItem } from "./types";

interface LeftSidebarProps {
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (c: boolean) => void;
  connectedDb: string | null;
  setIsConnectDialogOpen: (c: boolean) => void;
  setIsConfigModalOpen: (c: boolean) => void;
  selectedModel: string;
  handleModelChange: (e: any) => void;
  availableModels: any[];
  schema: SchemaItem[];
  toggleSchemaItem: (id: string) => void;
}

export function LeftSidebar({
  sidebarCollapsed,
  setSidebarCollapsed,
  connectedDb,
  setIsConnectDialogOpen,
  setIsConfigModalOpen,
  selectedModel,
  handleModelChange,
  availableModels,
  schema,
  toggleSchemaItem
}: LeftSidebarProps) {
  const [, setLocation] = useLocation();

  return (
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
                className="p-2.5 rounded-lg flex items-center gap-2 text-xs cursor-pointer hover:bg-white/5 transition-colors"
                style={{
                  background: "rgba(6,248,255,0.05)",
                  border: "1px solid rgba(6,248,255,0.12)",
                }}
                onClick={() => setIsConnectDialogOpen(true)}
              >
                <div className="relative flex-shrink-0">
                  <div
                    className={`w-2 h-2 rounded-full ${connectedDb ? 'bg-green-400 status-dot-online' : 'bg-red-500'}`}
                  />
                </div>
                <Database className="w-3.5 h-3.5 text-cyan-400" />
                <span className="font-medium truncate max-w-[120px]">
                  {connectedDb ? connectedDb.split('/').pop() : "Disconnected"}
                </span>
              </div>
              {connectedDb && (
                <div 
                  className="mt-2 p-2 rounded-lg flex items-center justify-center gap-2 text-xs cursor-pointer hover:bg-cyan-500/20 text-cyan-400 transition-colors border border-cyan-400/20 bg-cyan-500/10"
                  onClick={() => setIsConfigModalOpen(true)}
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span className="font-semibold">Configure Rules</span>
                </div>
              )}
            </div>

            <div className="mb-3">
              <h3 className="text-xs font-semibold text-cyan-400 mb-2 uppercase tracking-wider">
                Active Model
              </h3>
              <div
                className="p-2.5 rounded-lg flex items-center gap-2 text-xs"
                style={{
                  background: "rgba(6,248,255,0.05)",
                  border: "1px solid rgba(6,248,255,0.12)",
                }}
              >
                <select
                  className="w-full bg-transparent border-none text-cyan-400 focus:outline-none focus:ring-0 appearance-none font-medium truncate"
                  value={selectedModel}
                  onChange={handleModelChange}
                >
                  <option value="" disabled className="bg-[#050818]">Select a model...</option>
                  {availableModels.map((m, i) => (
                    <option key={i} value={`${m.provider}|${m.model}`} className="bg-[#050818]">
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto scroll-smooth pr-2 flex flex-col gap-3 pb-4">
              <div>
                <h3 className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wider">
                  Schema Browser
                </h3>
                <SearchableSchemaTree items={schema} onToggle={toggleSchemaItem} />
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
  );
}
