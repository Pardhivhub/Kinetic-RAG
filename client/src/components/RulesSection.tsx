import { ChevronDown, ChevronRight, AlertCircle } from "lucide-react";
import { useState } from "react";

interface Rule {
  id: string;
  name: string;
  description: string;
  type: "business" | "technical";
}

interface RulesSectionProps {
  rules?: Rule[];
  onAddRule?: () => void;
}

export function RulesSection({ rules = [], onAddRule }: RulesSectionProps) {
  const [expanded, setExpanded] = useState(false);

  const defaultRules: Rule[] = [
    {
      id: "1",
      name: "Revenue Filter",
      description: "Only include orders > $100",
      type: "business",
    },
    {
      id: "2",
      name: "Date Range",
      description: "Last 90 days only",
      type: "technical",
    },
  ];

  const displayRules = rules.length > 0 ? rules : defaultRules;

  return (
    <div className="space-y-2">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-2 p-2 rounded hover:bg-card/50 transition-colors text-sm font-semibold text-muted-foreground"
      >
        {expanded ? (
          <ChevronDown className="w-3 h-3 text-cyan-400" />
        ) : (
          <ChevronRight className="w-3 h-3 text-cyan-400" />
        )}
        <AlertCircle className="w-3 h-3" />
        <span>Rules</span>
      </button>

      {expanded && (
        <div className="ml-4 space-y-2">
          {displayRules.map((rule, idx) => (
            <div
              key={rule.id}
              className="p-2 rounded bg-card/30 border border-border/50 entrance-fade"
              style={{ animationDelay: `${idx * 30}ms` }}
            >
              <div className="text-xs font-semibold text-cyan-400">
                {rule.name}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                {rule.description}
              </div>
              <div className="text-xs text-purple-400/70 mt-1">
                {rule.type === "business" ? "📊 Business" : "⚙️ Technical"}
              </div>
            </div>
          ))}

          {displayRules.length === 0 && (
            <div className="text-xs text-muted-foreground p-2">
              No rules configured
            </div>
          )}
        </div>
      )}
    </div>
  );
}
