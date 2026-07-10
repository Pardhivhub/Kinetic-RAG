export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  reasoning?: string;
  sql?: string;
  results?: Record<string, unknown>[];
  isStreaming?: boolean;
}

export interface SchemaItem {
  id: string;
  name: string;
  type: "table" | "column";
  parentId?: string;
  expanded?: boolean;
  dataType?: string;
}
