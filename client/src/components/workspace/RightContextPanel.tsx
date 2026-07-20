import { Eye, EyeOff, Database, Zap, BarChart3 } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { ContextPanelSection } from "@/components/ContextPanelSection";
import { SimilarityBar } from "./SimilarityBar";
import { SchemaItem } from "./types";

interface RightContextPanelProps {
  rightPanelCollapsed: boolean;
  setRightPanelCollapsed: (c: boolean) => void;
  schemaAnalysis: any;
  tableSimilarity: { table: string; score: number }[];
  schema: SchemaItem[];
}

export function RightContextPanel({
  rightPanelCollapsed,
  setRightPanelCollapsed,
  schemaAnalysis,
  tableSimilarity,
  schema,
}: RightContextPanelProps) {
  return (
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
          <h3 className="font-semibold text-sm gradient-text-cyan">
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
            {/* Extracted Tables */}
            <div>
              <h4 className="text-xs font-semibold text-cyan-400 mb-2.5 flex items-center gap-1.5 uppercase tracking-wider">
                <Database className="w-3 h-3" />
                Extracted Tables
              </h4>
              <div className="space-y-1.5">
                {(schemaAnalysis && schemaAnalysis.categories
                  ? schemaAnalysis.categories
                      .map((c: any) => c.table)
                      .filter((v: any, i: any, a: any) => a.indexOf(v) === i)
                      .slice(0, 5)
                  : ["users", "orders"]
                ).map((table: string, i: number) => (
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
                {schemaAnalysis && schema && (
                  <div className="text-[10px] text-muted-foreground mt-1 text-right">
                    +{Math.max(0, schema.filter((i: any) => i.type === "table").length - 5)} more
                  </div>
                )}
              </div>
            </div>

            <Separator className="opacity-10" />

            {/* Similarity Scores */}
            <div>
              <h4 className="text-xs font-semibold text-cyan-400 mb-3 flex items-center gap-1.5 uppercase tracking-wider">
                <Zap className="w-3 h-3" />
                Connectivity Scores
              </h4>
              <div className="space-y-3">
                {tableSimilarity && tableSimilarity.length > 0 ? (
                  tableSimilarity.map((ts, i) => (
                    <SimilarityBar key={i} label={ts.table} score={ts.score} />
                  ))
                ) : (
                  <>
                    <SimilarityBar label="users" score={0.94} />
                    <SimilarityBar label="orders" score={0.87} />
                  </>
                )}
              </div>
            </div>

            <Separator className="opacity-10" />

            {/* Schema Analysis Insights */}
            {schemaAnalysis && (
              <ContextPanelSection
                title="Auto Analysis Insights"
                icon={<BarChart3 className="w-3 h-3" />}
              >
                <div className="text-xs space-y-2 text-muted-foreground">
                  <div>
                    <span className="font-semibold text-cyan-400">Relationships:</span>{" "}
                    {schemaAnalysis.relationships?.length || 0} detected
                  </div>
                  <div>
                    <span className="font-semibold text-cyan-400">Time Columns:</span>{" "}
                    {schemaAnalysis.time_columns?.length || 0} found
                  </div>
                  <div>
                    <span className="font-semibold text-cyan-400">Categorical Columns:</span>{" "}
                    {schemaAnalysis.categories?.length || 0} found
                  </div>
                </div>
              </ContextPanelSection>
            )}
          </div>
        </ScrollArea>
      )}
    </div>
  );
}
