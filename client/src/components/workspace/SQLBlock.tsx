import { Copy } from "lucide-react";

export function SQLBlock({ sql, onCopy }: { sql: string; onCopy: () => void }) {
  const keywords = ["SELECT", "FROM", "WHERE", "JOIN", "LEFT", "RIGHT", "INNER", "ON", "GROUP", "BY", "ORDER", "DESC", "ASC", "LIMIT", "OFFSET", "COUNT", "SUM", "AVG", "MAX", "MIN"];

  const renderLine = (line: string, lineIdx: number) => {
    let hl = line;
    keywords.forEach((kw) => {
      const regex = new RegExp(`\\b${kw}\\b`, "gi");
      hl = hl.replace(regex, (match) => `<kw>${match}</kw>`);
    });

    const parts = hl.split(/(<kw>.*?<\/kw>)/);
    return (
      <div key={lineIdx} className="flex">
        <span className="select-none w-6 text-right mr-4 text-xs opacity-30 font-mono">
          {lineIdx + 1}
        </span>
        <span className="flex-1 font-mono text-xs">
          {parts.map((part, i) => {
            if (part.startsWith("<kw>") && part.endsWith("</kw>")) {
              return (
                <span key={i} className="text-violet-400 font-semibold">
                  {part.slice(4, -5)}
                </span>
              );
            }
            return (
              <span key={i} className="text-cyan-300/80">
                {part}
              </span>
            );
          })}
        </span>
      </div>
    );
  };

  return (
    <div className="relative rounded-xl overflow-hidden scanline" style={{ background: "rgba(0,0,0,0.5)", border: "1px solid rgba(6,248,255,0.12)" }}>
      {/* Header bar */}
      <div
        className="flex items-center justify-between px-4 py-2"
        style={{ background: "rgba(6,248,255,0.04)", borderBottom: "1px solid rgba(6,248,255,0.08)" }}
      >
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-red-500/60" />
          <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/60" />
          <div className="w-2.5 h-2.5 rounded-full bg-green-500/60" />
          <span className="ml-2 text-xs font-semibold text-cyan-400/60 font-mono">
            generated.sql
          </span>
        </div>
        <button
          onClick={onCopy}
          className="p-1.5 rounded hover:bg-white/5 transition-colors"
          title="Copy SQL"
        >
          <Copy className="w-3 h-3 text-muted-foreground hover:text-foreground" />
        </button>
      </div>
      {/* Code */}
      <div className="p-4 space-y-1 overflow-x-auto">
        {sql.split("\n").map((line, idx) => renderLine(line, idx))}
      </div>
    </div>
  );
}
