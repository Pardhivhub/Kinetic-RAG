import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

interface ResultChartProps {
  type: "bar" | "line" | "pie";
  data: Record<string, unknown>[];
  xKey?: string;
  yKey?: string;
  title?: string;
}

const COLORS = ["#06f8ff", "#6d28d9", "#8b5cf6", "#a78bfa", "#c4b5fd"];

export function ResultChart({
  type,
  data,
  xKey,
  yKey,
  title,
}: ResultChartProps) {
  if (!data || data.length === 0) return <div />;

  const renderChart = () => {
    if (type === "bar" && xKey && yKey) {
      return (
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(6, 248, 255, 0.1)" />
          <XAxis dataKey={xKey} stroke="rgba(224, 231, 255, 0.5)" />
          <YAxis stroke="rgba(224, 231, 255, 0.5)" />
          <Tooltip
            contentStyle={{
              backgroundColor: "rgba(10, 14, 39, 0.9)",
              border: "1px solid rgba(6, 248, 255, 0.2)",
              borderRadius: "8px",
            }}
            labelStyle={{ color: "#06f8ff" }}
          />
          <Legend />
          <Bar dataKey={yKey} fill="#06f8ff" radius={[8, 8, 0, 0]} />
        </BarChart>
      );
    }

    if (type === "line" && xKey && yKey) {
      return (
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(6, 248, 255, 0.1)" />
          <XAxis dataKey={xKey} stroke="rgba(224, 231, 255, 0.5)" />
          <YAxis stroke="rgba(224, 231, 255, 0.5)" />
          <Tooltip
            contentStyle={{
              backgroundColor: "rgba(10, 14, 39, 0.9)",
              border: "1px solid rgba(6, 248, 255, 0.2)",
              borderRadius: "8px",
            }}
            labelStyle={{ color: "#06f8ff" }}
          />
          <Legend />
          <Line
            type="monotone"
            dataKey={yKey}
            stroke="#06f8ff"
            strokeWidth={2}
            dot={{ fill: "#06f8ff", r: 4 }}
          />
        </LineChart>
      );
    }

    if (type === "pie" && yKey) {
      return (
        <PieChart>
          <Pie
            data={data}
            dataKey={yKey}
            nameKey={xKey || "name"}
            cx="50%"
            cy="50%"
            outerRadius={80}
            label
          >
            {data.map((_, index) => (
              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              backgroundColor: "rgba(10, 14, 39, 0.9)",
              border: "1px solid rgba(6, 248, 255, 0.2)",
              borderRadius: "8px",
            }}
            labelStyle={{ color: "#06f8ff" }}
          />
        </PieChart>
      );
    }

    return <div />;
  };

  return (
    <div className="w-full entrance-fade">
      {title && (
        <h4 className="text-sm font-semibold text-cyan-400 mb-4">{title}</h4>
      )}
      <div className="w-full h-64 bg-black/20 rounded-lg p-4 border border-border/50">
        <ResponsiveContainer width="100%" height="100%">
          {renderChart()}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
