import { Loader2, CheckCircle2 } from "lucide-react";

export const QUERY_STEPS = [
  "Searching Knowledge Base",
  "Retrieving Schema",
  "Understanding Business Rules",
  "Generating SQL",
  "Executing Query",
  "Formatting Results",
];

export function QueryStepsLoader({ steps }: { steps: string[] }) {
  return (
    <div
      className="rounded-xl p-5"
      style={{
        background: "rgba(13,27,62,0.7)",
        border: "1px solid rgba(6,248,255,0.12)",
        backdropFilter: "blur(12px)",
      }}
    >
      <div className="text-xs font-semibold text-cyan-400 mb-4 flex items-center gap-2">
        <Loader2 className="w-3 h-3 animate-spin" />
        Processing Query…
      </div>
      <div className="space-y-2.5">
        {QUERY_STEPS.map((step, idx) => {
          const isDone = idx < steps.length - 1;
          const isCurrent = idx === steps.length - 1;
          const isPending = idx >= steps.length;
          return (
            <div
              key={idx}
              className="flex items-center gap-3 text-xs transition-all duration-300"
              style={{
                opacity: isPending ? 0.3 : 1,
                transform: isCurrent ? "translateX(4px)" : "none",
              }}
            >
              <div className="flex-shrink-0">
                {isDone ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" />
                ) : isCurrent ? (
                  <div className="w-3.5 h-3.5 rounded-full border-2 border-cyan-400 border-t-transparent animate-spin" />
                ) : (
                  <div className="w-3.5 h-3.5 rounded-full border border-white/10" />
                )}
              </div>
              <span
                style={{
                  color: isDone
                    ? "rgba(6,248,255,0.7)"
                    : isCurrent
                      ? "#06f8ff"
                      : "rgba(138,155,192,0.5)",
                  fontWeight: isCurrent ? 600 : 400,
                }}
              >
                {step}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
