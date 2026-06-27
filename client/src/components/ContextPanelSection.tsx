import { ChevronDown, ChevronRight } from "lucide-react";
import { useState } from "react";

interface ContextPanelSectionProps {
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  defaultExpanded?: boolean;
}

export function ContextPanelSection({
  title,
  icon,
  children,
  defaultExpanded = true,
}: ContextPanelSectionProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <div className="space-y-2">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-2 p-2 rounded hover:bg-card/50 transition-colors text-xs font-semibold text-cyan-400"
      >
        {expanded ? (
          <ChevronDown className="w-3 h-3" />
        ) : (
          <ChevronRight className="w-3 h-3" />
        )}
        {icon}
        {title}
      </button>

      {expanded && (
        <div className="ml-2 space-y-2 entrance-fade">
          {children}
        </div>
      )}
    </div>
  );
}
