import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Settings, Trash2, Plus, Terminal, Link, Database, Calculator } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface DatabaseConfigModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  connectedDb: string | null;
}

export function DatabaseConfigModal({ open, onOpenChange, connectedDb }: DatabaseConfigModalProps) {
  const [rules, setRules] = useState<any>({
    formulas: {},
    relationships: [],
  });
  const [systemPrompt, setSystemPrompt] = useState("");
  const [editedPrompt, setEditedPrompt] = useState("");
  const [isEditingPrompt, setIsEditingPrompt] = useState(false);

  // New formula state
  const [newMetric, setNewMetric] = useState("");
  const [newFormula, setNewFormula] = useState("");

  // New relationship state
  const [newRelFromTable, setNewRelFromTable] = useState("");
  const [newRelFromCol, setNewRelFromCol] = useState("");
  const [newRelToTable, setNewRelToTable] = useState("");
  const [newRelToCol, setNewRelToCol] = useState("");

  const fetchRules = async () => {
    try {
      const res = await fetch("http://localhost:8000/rules");
      if (res.ok) setRules(await res.json());

      const promptRes = await fetch("http://localhost:8000/rules/prompt");
      if (promptRes.ok) {
        const data = await promptRes.json();
        setSystemPrompt(data.content || "");
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (open) fetchRules();
  }, [open, connectedDb]);

  const addFormula = async () => {
    if (!newMetric || !newFormula) return;
    try {
      await fetch("http://localhost:8000/rules/formula", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          metric: newMetric,
          aliases: [],
          table: "",
          formula: newFormula,
          query: ""
        })
      });
      setNewMetric("");
      setNewFormula("");
      fetchRules();
    } catch (e) {
      console.error(e);
    }
  };

  const deleteFormula = async (metric: string) => {
    try {
      await fetch(`http://localhost:8000/rules/formula/${metric}`, { method: 'DELETE' });
      fetchRules();
    } catch (e) {
      console.error(e);
    }
  };

  const addRelationship = async () => {
    if (!newRelFromTable || !newRelFromCol || !newRelToTable || !newRelToCol) return;
    try {
      await fetch("http://localhost:8000/rules/relationship", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          from_table: newRelFromTable,
          from_column: newRelFromCol,
          to_table: newRelToTable,
          to_column: newRelToCol,
          description: "Manually added via UI"
        })
      });
      setNewRelFromTable("");
      setNewRelFromCol("");
      setNewRelToTable("");
      setNewRelToCol("");
      fetchRules();
    } catch (e) {
      console.error(e);
    }
  };

  const deleteRelationship = async (rel: any) => {
    try {
      const params = new URLSearchParams({
        from_table: rel.from_table,
        from_column: rel.from_column,
        to_table: rel.to_table,
        to_column: rel.to_column
      });
      await fetch(`http://localhost:8000/rules/relationship?${params}`, { method: 'DELETE' });
      fetchRules();
    } catch (e) {
      console.error(e);
    }
  };

  const savePrompt = async () => {
    try {
      const res = await fetch("http://localhost:8000/rules/prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: editedPrompt })
      });
      if (res.ok) {
        setSystemPrompt(editedPrompt);
        setIsEditingPrompt(false);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const resetRules = async () => {
    if (!confirm("Are you sure? This will delete all formulas and relationships. You will need to reconnect to trigger the AI Wizard again.")) return;
    try {
      const res = await fetch("http://localhost:8000/rules/clear-cache", { method: "DELETE" });
      if (res.ok) {
        onOpenChange(false);
        alert("Database rules wiped. Please refresh or reconnect the database to trigger the wizard.");
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[900px] h-[85vh] bg-black/95 border-cyan-400/20 shadow-[0_0_50px_rgba(6,248,255,0.1)] text-cyan-50 flex flex-col p-0 overflow-hidden">
        
        {/* Header */}
        <DialogHeader className="px-6 py-4 border-b border-cyan-400/10 flex-shrink-0 bg-black/40">
          <div className="flex items-center justify-between w-full">
            <DialogTitle className="flex items-center gap-2 text-cyan-400 text-xl font-bold">
              <Settings className="w-5 h-5" />
              Database Configuration Hub
            </DialogTitle>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={resetRules}
              className="border-red-500/20 text-red-400 hover:bg-red-500/10 hover:text-red-300 gap-2 h-8 mr-6"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Reset Database Rules
            </Button>
          </div>
        </DialogHeader>

        {/* Content */}
        <div className="flex-1 overflow-hidden">
          <Tabs defaultValue="formulas" className="h-full flex flex-col">
            <div className="px-6 pt-4 flex-shrink-0">
              <TabsList className="bg-black/40 border border-cyan-400/20">
                <TabsTrigger value="formulas" className="data-[state=active]:bg-cyan-500/20 data-[state=active]:text-cyan-300">
                  <Calculator className="w-4 h-4 mr-2" /> KPI Formulas
                </TabsTrigger>
                <TabsTrigger value="relationships" className="data-[state=active]:bg-cyan-500/20 data-[state=active]:text-cyan-300">
                  <Link className="w-4 h-4 mr-2" /> Table Relationships
                </TabsTrigger>
                <TabsTrigger value="prompt" className="data-[state=active]:bg-purple-500/20 data-[state=active]:text-purple-300">
                  <Terminal className="w-4 h-4 mr-2" /> System Prompt
                </TabsTrigger>
              </TabsList>
            </div>

            {/* Formulas Tab */}
            <TabsContent value="formulas" className="flex-1 overflow-y-auto px-6 py-4 focus-visible:outline-none">
              <div className="space-y-6">
                {/* Add new */}
                <div className="bg-black/60 border border-cyan-400/20 p-4 rounded-xl flex items-center gap-3">
                  <Input 
                    value={newMetric} 
                    onChange={e => setNewMetric(e.target.value)} 
                    placeholder="Metric Name (e.g., Conversion Rate)" 
                    className="bg-black/40 border-cyan-400/20 text-cyan-50"
                  />
                  <Input 
                    value={newFormula} 
                    onChange={e => setNewFormula(e.target.value)} 
                    placeholder="SQL Formula (e.g., SUM(orders)/COUNT(users))" 
                    className="bg-black/40 border-cyan-400/20 text-cyan-50 font-mono text-sm"
                  />
                  <Button onClick={addFormula} className="bg-cyan-500/20 text-cyan-400 hover:bg-cyan-500/40 shrink-0">
                    <Plus className="w-4 h-4 mr-2" /> Add KPI
                  </Button>
                </div>

                {/* Table */}
                <div className="border border-cyan-400/10 rounded-xl overflow-hidden bg-black/40">
                  <Table>
                    <TableHeader className="bg-cyan-950/20">
                      <TableRow className="border-cyan-400/10 hover:bg-transparent">
                        <TableHead className="text-cyan-400 font-semibold">Metric</TableHead>
                        <TableHead className="text-cyan-400 font-semibold">Formula Definition</TableHead>
                        <TableHead className="text-cyan-400 font-semibold text-right w-[100px]">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {Object.entries(rules.formulas || {}).length === 0 ? (
                        <TableRow className="border-cyan-400/10 hover:bg-transparent">
                          <TableCell colSpan={3} className="text-center text-muted-foreground py-8">
                            No formulas defined for this database.
                          </TableCell>
                        </TableRow>
                      ) : (
                        Object.entries(rules.formulas).map(([metric, data]: [string, any]) => (
                          <TableRow key={metric} className="border-cyan-400/10 hover:bg-white/5">
                            <TableCell className="font-bold text-purple-300">{metric}</TableCell>
                            <TableCell className="font-mono text-xs text-muted-foreground">{data.formula}</TableCell>
                            <TableCell className="text-right">
                              <Button variant="ghost" size="sm" onClick={() => deleteFormula(metric)} className="h-8 w-8 p-0 text-red-400/50 hover:text-red-400 hover:bg-red-400/10">
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </TabsContent>

            {/* Relationships Tab */}
            <TabsContent value="relationships" className="flex-1 overflow-y-auto px-6 py-4 focus-visible:outline-none">
              <div className="space-y-6">
                {/* Add new */}
                <div className="bg-black/60 border border-cyan-400/20 p-4 rounded-xl flex items-center gap-3">
                  <Input value={newRelFromTable} onChange={e => setNewRelFromTable(e.target.value)} placeholder="From Table" className="bg-black/40 border-cyan-400/20" />
                  <Input value={newRelFromCol} onChange={e => setNewRelFromCol(e.target.value)} placeholder="Column" className="bg-black/40 border-cyan-400/20" />
                  <Link className="w-4 h-4 text-cyan-400/50 shrink-0 mx-2" />
                  <Input value={newRelToTable} onChange={e => setNewRelToTable(e.target.value)} placeholder="To Table" className="bg-black/40 border-cyan-400/20" />
                  <Input value={newRelToCol} onChange={e => setNewRelToCol(e.target.value)} placeholder="Column" className="bg-black/40 border-cyan-400/20" />
                  <Button onClick={addRelationship} className="bg-cyan-500/20 text-cyan-400 hover:bg-cyan-500/40 shrink-0">
                    <Plus className="w-4 h-4 mr-2" /> Add Join
                  </Button>
                </div>

                {/* Table */}
                <div className="border border-cyan-400/10 rounded-xl overflow-hidden bg-black/40">
                  <Table>
                    <TableHeader className="bg-cyan-950/20">
                      <TableRow className="border-cyan-400/10 hover:bg-transparent">
                        <TableHead className="text-cyan-400 font-semibold">From Source</TableHead>
                        <TableHead className="text-cyan-400 font-semibold w-[40px] text-center"></TableHead>
                        <TableHead className="text-cyan-400 font-semibold">To Target</TableHead>
                        <TableHead className="text-cyan-400 font-semibold text-right w-[100px]">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rules.relationships?.length === 0 ? (
                        <TableRow className="border-cyan-400/10 hover:bg-transparent">
                          <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                            No manual relationships defined.
                          </TableCell>
                        </TableRow>
                      ) : (
                        rules.relationships?.map((rel: any, idx: number) => (
                          <TableRow key={idx} className="border-cyan-400/10 hover:bg-white/5">
                            <TableCell className="font-mono text-sm text-muted-foreground">
                              {rel.from_table}.<span className="text-cyan-300">{rel.from_column}</span>
                            </TableCell>
                            <TableCell className="text-center">
                              <Link className="w-3 h-3 text-cyan-400/30 inline-block" />
                            </TableCell>
                            <TableCell className="font-mono text-sm text-muted-foreground">
                              {rel.to_table}.<span className="text-cyan-300">{rel.to_column}</span>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button variant="ghost" size="sm" onClick={() => deleteRelationship(rel)} className="h-8 w-8 p-0 text-red-400/50 hover:text-red-400 hover:bg-red-400/10">
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </TabsContent>

            {/* Prompt Tab */}
            <TabsContent value="prompt" className="flex-1 flex flex-col h-full focus-visible:outline-none overflow-hidden">
              <div className="p-6 pt-2 flex flex-col h-full">
                <div className="flex justify-between items-center mb-4">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-purple-400">System Instructions</h3>
                    <p className="text-xs text-muted-foreground">Modify the underlying rules given to the LLM for query generation.</p>
                  </div>
                  {!isEditingPrompt ? (
                    <Button onClick={() => { setIsEditingPrompt(true); setEditedPrompt(systemPrompt); }} className="bg-purple-500/20 text-purple-400 hover:bg-purple-500/30">
                      Edit Prompt
                    </Button>
                  ) : (
                    <div className="flex gap-2">
                      <Button variant="ghost" onClick={() => setIsEditingPrompt(false)} className="text-muted-foreground hover:text-white">Cancel</Button>
                      <Button onClick={savePrompt} className="bg-purple-500 hover:bg-purple-600 text-white">Save Changes</Button>
                    </div>
                  )}
                </div>

                <div className="flex-1 rounded-xl border border-purple-500/20 bg-black/40 overflow-hidden relative">
                  {isEditingPrompt ? (
                    <Textarea 
                      value={editedPrompt}
                      onChange={e => setEditedPrompt(e.target.value)}
                      className="w-full h-full p-4 font-mono text-sm resize-none bg-transparent border-none focus-visible:ring-0 text-purple-100"
                    />
                  ) : (
                    <div className="w-full h-full p-4 font-mono text-sm overflow-y-auto text-muted-foreground whitespace-pre-wrap">
                      {systemPrompt || "No prompt loaded."}
                    </div>
                  )}
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
}
