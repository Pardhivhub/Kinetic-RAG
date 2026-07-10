import { useState, useMemo } from "react";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Database, ChevronDown, ChevronRight, Search } from "lucide-react";

interface SchemaItem {
  id: string;
  name: string;
  type: "table" | "column";
  parentId?: string;
  expanded?: boolean;
  dataType?: string;
}

interface SearchableSchemaTreeProps {
  items: SchemaItem[];
  onToggle: (id: string) => void;
}

export function SearchableSchemaTree({
  items,
  onToggle,
}: SearchableSchemaTreeProps) {
  const [searchQuery, setSearchQuery] = useState("");

  const filteredItems = useMemo(() => {
    if (!searchQuery.trim()) return items;

    const query = searchQuery.toLowerCase();
    const matchingIds = new Set<string>();

    // Find all matching items and their parents
    items.forEach((item) => {
      const itemName = item.name || "";
      if (itemName.toLowerCase().includes(query)) {
        matchingIds.add(item.id);
        // Add parent to matching set
        if (item.parentId) {
          matchingIds.add(item.parentId);
        }
      }
    });

    // Add all children of matching tables
    items.forEach((item) => {
      if (item.parentId && matchingIds.has(item.parentId)) {
        matchingIds.add(item.id);
      }
    });

    return items.filter((item) => matchingIds.has(item.id));
  }, [items, searchQuery]);

  const tables = filteredItems.filter((item) => item.type === "table");

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search tables..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-8 h-8 text-xs bg-card/50 border-border"
        />
      </div>

      <ScrollArea className="h-48">
        <div className="space-y-1 pr-4">
          {tables.length > 0 ? (
            tables.map((table) => (
              <div key={table.id}>
                <button
                  onClick={() => onToggle(table.id)}
                  className="w-full flex items-center gap-2 p-2 rounded hover:bg-card/50 transition-colors text-sm entrance-fade"
                >
                  {table.expanded || searchQuery.trim() !== "" ? (
                    <ChevronDown className="w-3 h-3 text-cyan-400" />
                  ) : (
                    <ChevronRight className="w-3 h-3 text-cyan-400" />
                  )}
                  <Database className="w-3 h-3" />
                  <span>{table.name}</span>
                </button>

                {(table.expanded || searchQuery.trim() !== "") && (
                  <div className="ml-4 space-y-1">
                    {filteredItems
                      .filter((item) => item.parentId === table.id)
                      .map((column, idx) => (
                        <div
                          key={column.id}
                          className="flex items-center gap-2 p-2 rounded hover:bg-card/50 transition-colors text-xs text-muted-foreground entrance-fade"
                          style={{ animationDelay: `${idx * 30}ms` }}
                        >
                          <div className="w-3 h-3 rounded-full border border-cyan-400/50" />
                          <span>{column.name}</span>
                          <span className="ml-auto text-cyan-400/70">
                            {column.dataType}
                          </span>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            ))
          ) : (
            <div className="text-xs text-muted-foreground p-2">
              No tables found
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
