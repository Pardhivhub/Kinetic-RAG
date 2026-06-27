import { ReactNode } from "react";
import { TrendingUp, TrendingDown } from "lucide-react";

interface KPICardProps {
  label: string;
  value: string | number;
  unit?: string;
  trend?: "up" | "down" | null;
  trendPercent?: number;
  icon?: ReactNode;
  color?: "cyan" | "purple" | "green" | "orange";
}

export function KPICard({
  label,
  value,
  unit,
  trend,
  trendPercent,
  icon,
  color = "cyan",
}: KPICardProps) {
  const colorClasses = {
    cyan: "border-cyan-500/30 bg-cyan-500/10",
    purple: "border-purple-500/30 bg-purple-500/10",
    green: "border-green-500/30 bg-green-500/10",
    orange: "border-orange-500/30 bg-orange-500/10",
  };

  const trendColors = {
    up: "text-green-400",
    down: "text-red-400",
  };

  return (
    <div
      className={`p-4 rounded-lg border ${colorClasses[color]} entrance-fade`}
    >
      <div className="flex items-start justify-between mb-2">
        <span className="text-xs font-semibold text-muted-foreground uppercase">
          {label}
        </span>
        {icon && <div className="text-cyan-400">{icon}</div>}
      </div>

      <div className="flex items-baseline gap-2 mb-2">
        <span className={`text-2xl font-bold text-foreground`}>{value}</span>
        {unit && <span className="text-sm text-muted-foreground">{unit}</span>}
      </div>

      {trend && trendPercent !== undefined && (
        <div className={`flex items-center gap-1 text-xs ${trendColors[trend]}`}>
          {trend === "up" ? (
            <TrendingUp className="w-3 h-3" />
          ) : (
            <TrendingDown className="w-3 h-3" />
          )}
          <span>{Math.abs(trendPercent)}% {trend === "up" ? "increase" : "decrease"}</span>
        </div>
      )}
    </div>
  );
}
