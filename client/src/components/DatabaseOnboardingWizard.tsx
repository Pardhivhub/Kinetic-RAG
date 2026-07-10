import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { BrainCircuit, CheckCircle2, ChevronRight, Loader2, Sparkles, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";

interface DatabaseOnboardingWizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  connectedDb: string | null;
  onComplete: () => void;
}

export function DatabaseOnboardingWizard({ open, onOpenChange, connectedDb, onComplete }: DatabaseOnboardingWizardProps) {
  const [step, setStep] = useState(1);
  const [isScanning, setIsScanning] = useState(false);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (open && step === 1) {
      handleScan();
    }
  }, [open]);

  const handleScan = async () => {
    setIsScanning(true);
    try {
      const res = await fetch("http://localhost:8000/analyze_schema_for_rules", {
        method: "POST"
      });
      if (res.ok) {
        const data = await res.json();
        setSuggestions(data.suggestions || []);
      }
    } catch (e) {
      console.error(e);
    }
    setIsScanning(false);
    setStep(2);
  };

  const removeSuggestion = (index: number) => {
    setSuggestions(suggestions.filter((_, i) => i !== index));
  };

  const updateSuggestion = (index: number, field: string, value: string) => {
    const updated = [...suggestions];
    updated[index] = { ...updated[index], [field]: value };
    setSuggestions(updated);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      for (const s of suggestions) {
        await fetch("http://localhost:8000/rules/formula", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            metric: s.metric,
            aliases: [],
            table: s.table || "",
            formula: s.formula,
            query: ""
          })
        });
      }
    } catch (e) {
      console.error("Failed to save rules", e);
    }
    setIsSaving(false);
    setStep(3);
    setTimeout(() => {
      onOpenChange(false);
      onComplete();
    }, 2000);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] bg-black/90 border-cyan-400/20 shadow-[0_0_40px_rgba(6,248,255,0.1)] text-cyan-50">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-cyan-400 text-xl font-bold font-mono">
            <Sparkles className="w-5 h-5" />
            AI Database Onboarding
          </DialogTitle>
        </DialogHeader>

        <div className="py-6">
          {/* Progress Bar */}
          <div className="flex items-center justify-between mb-8 relative">
            <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-cyan-900/50 -z-10" />
            
            {[1, 2, 3].map((s) => (
              <div key={s} className="flex flex-col items-center gap-2 bg-black px-2">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold border-2 transition-colors ${
                  step >= s ? 'bg-cyan-500/20 border-cyan-400 text-cyan-400' : 'bg-black border-cyan-900/50 text-cyan-900'
                }`}>
                  {step > s ? <CheckCircle2 className="w-4 h-4" /> : s}
                </div>
                <span className={`text-[10px] uppercase font-bold tracking-wider ${
                  step >= s ? 'text-cyan-400' : 'text-cyan-900'
                }`}>
                  {s === 1 ? 'Scan' : s === 2 ? 'Review' : 'Complete'}
                </span>
              </div>
            ))}
          </div>

          {/* Steps Content */}
          <div className="min-h-[250px] flex flex-col">
            {step === 1 && (
              <div className="flex-1 flex flex-col items-center justify-center text-center space-y-4">
                <div className="relative">
                  <BrainCircuit className={`w-16 h-16 text-cyan-400 ${isScanning ? 'animate-pulse' : ''}`} />
                  {isScanning && (
                    <div className="absolute inset-0 border-2 border-cyan-400 rounded-full animate-ping opacity-20" />
                  )}
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-cyan-50 mb-2">
                    {isScanning ? "Scanning Database Schema..." : "Ready to Scan"}
                  </h3>
                  <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                    {isScanning 
                      ? "AI is analyzing your tables, columns, and relationships to suggest business KPIs automatically."
                      : "We'll use AI to analyze your new database and generate starter KPI formulas."}
                  </p>
                </div>
                {!isScanning && (
                  <Button onClick={handleScan} className="bg-cyan-500/20 text-cyan-400 hover:bg-cyan-500/30 border border-cyan-400/50 mt-4">
                    Start Scan <ChevronRight className="w-4 h-4 ml-2" />
                  </Button>
                )}
              </div>
            )}

            {step === 2 && (
              <div className="flex-1 flex flex-col h-full max-h-[400px]">
                <h3 className="text-sm font-semibold text-cyan-400 mb-4 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  AI Suggested {suggestions.length} KPIs
                </h3>
                
                <div className="flex-1 overflow-y-auto space-y-3 pr-2">
                  {suggestions.length === 0 ? (
                    <div className="text-center text-sm text-muted-foreground py-8">
                      No KPIs could be automatically suggested for this schema.
                    </div>
                  ) : (
                    suggestions.map((s, i) => (
                      <div key={i} className="p-3 rounded-lg bg-black border border-cyan-400/20 space-y-3 group">
                        <div className="flex justify-between items-start gap-4">
                          <div className="flex-1 space-y-2">
                            <Input 
                              value={s.metric} 
                              onChange={(e) => updateSuggestion(i, 'metric', e.target.value)}
                              className="h-7 text-sm font-bold text-purple-400 bg-transparent border-cyan-400/20 px-2"
                              placeholder="Metric Name"
                            />
                            <Input 
                              value={s.formula} 
                              onChange={(e) => updateSuggestion(i, 'formula', e.target.value)}
                              className="h-7 text-xs font-mono text-muted-foreground bg-transparent border-cyan-400/20 px-2"
                              placeholder="SQL Formula"
                            />
                          </div>
                          <button 
                            onClick={() => removeSuggestion(i)}
                            className="text-red-400/50 hover:text-red-400 p-1 rounded hover:bg-red-400/10 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="pt-4 mt-4 border-t border-cyan-400/10 flex justify-end">
                  <Button 
                    onClick={handleSave} 
                    disabled={isSaving}
                    className="bg-cyan-500 text-black hover:bg-cyan-400 font-bold"
                  >
                    {isSaving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                    {isSaving ? "Saving..." : "Save & Apply Rules"}
                  </Button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="flex-1 flex flex-col items-center justify-center text-center space-y-4">
                <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8 text-green-400" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-green-400 mb-2">Setup Complete!</h3>
                  <p className="text-sm text-muted-foreground">
                    Your database has been onboarded and rules have been saved successfully.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
