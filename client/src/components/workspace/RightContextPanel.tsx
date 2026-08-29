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
  metrics?: any;
  trace?: any[];
}

export function RightContextPanel({
  rightPanelCollapsed,
  setRightPanelCollapsed,
  schemaAnalysis,
  tableSimilarity,
  schema,
  metrics,
  trace,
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
            {/* Agent Trace */}
            {trace && trace.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-cyan-400 mb-3 flex items-center gap-1.5 uppercase tracking-wider">
                  <Zap className="w-3 h-3 text-yellow-400" />
                  Agent Execution Trace
                </h4>
                <div className="space-y-2.5">
                  {trace.map((step: any, idx: number) => {
                    const isSuccess = step.result && !step.result.toLowerCase().includes("error");
                    return (
                      <details
                        key={idx}
                        className="p-2.5 rounded-lg border text-xs font-mono entrance-fade group"
                        style={{
                          background: "rgba(6,248,255,0.02)",
                          borderColor: "rgba(6,248,255,0.08)",
                        }}
                        open
                      >
                        <summary className="flex items-center justify-between text-[10px] text-cyan-400 cursor-pointer select-none font-semibold">
                          <span>Step {step.step !== undefined ? step.step : idx + 1}: {step.tool}</span>
                          {isSuccess ? (
                            <span className="text-emerald-400 font-bold">✓ success</span>
                          ) : (
                            <span className="text-rose-400 font-bold">✗ failed</span>
                          )}
                        </summary>
                        {step.thought && (
                          <div className="text-muted-foreground text-[10px] italic mt-2 mb-1.5">
                            "{step.thought}"
                          </div>
                        )}
                        {step.args && Object.keys(step.args).length > 0 && (
                          <div className="text-[10px] text-cyan-300/80 bg-black/35 p-2 rounded overflow-x-auto whitespace-pre-wrap mb-1.5 border border-cyan-500/10 max-h-60 overflow-y-auto">
                            <strong>Args:</strong> {JSON.stringify(step.args, null, 2)}
                          </div>
                        )}
                        {step.result && (
                          <div className="text-[10px] text-muted-foreground bg-black/40 p-2 rounded max-h-80 overflow-y-auto overflow-x-auto whitespace-pre-wrap font-mono border border-white/5">
                            {step.result}
                          </div>
                        )}
                      </details>
                    );
                  })}
                </div>
              </div>
            )}

            {trace && trace.length > 0 && <Separator className="opacity-10" />}

            {/* Execution Metrics */}
            {metrics && (
              <div>
                <h4 className="text-xs font-semibold text-cyan-400 mb-3 flex items-center gap-1.5 uppercase tracking-wider">
                  <BarChart3 className="w-3 h-3" />
                  Execution Telemetry
                </h4>
                <div className="space-y-2 text-xs text-muted-foreground">
                  <div className="flex justify-between">
                    <span>Total Latency:</span>
                    <span className="font-semibold text-cyan-400">{metrics.total_ms}ms</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Schema Recall:</span>
                    <span className={`font-semibold ${metrics.schema_recall_at_5 ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {metrics.schema_recall_at_5 ? '100% (Recall@5)' : 'Partial'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>SQL Validity:</span>
                    <span className={`font-semibold ${metrics.sql_valid ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {metrics.sql_valid ? 'Valid AST' : 'Invalid'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Self-Repair:</span>
                    <span className="font-semibold">
                      {metrics.repair_triggered ? (metrics.repair_succeeded ? '✓ Recovered' : '✗ Failed') : 'Not Needed'}
                    </span>
                  </div>
                  
                  {/* Pipeline Breakdown */}
                  <div className="mt-2.5 pt-2 border-t border-white/5 space-y-1.5 text-[10px]">
                    <div className="flex justify-between text-muted-foreground/60">
                      <span>• Retrieval:</span>
                      <span>{metrics.retrieval_ms}ms</span>
                    </div>
                    <div className="flex justify-between text-muted-foreground/60">
                      <span>• Planning:</span>
                      <span>{metrics.planning_ms}ms</span>
                    </div>
                    <div className="flex justify-between text-muted-foreground/60">
                      <span>• Generation:</span>
                      <span>{metrics.generation_ms}ms</span>
                    </div>
                    <div className="flex justify-between text-muted-foreground/60">
                      <span>• DB Execution:</span>
                      <span>{metrics.execution_ms}ms</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {metrics && <Separator className="opacity-10" />}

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
