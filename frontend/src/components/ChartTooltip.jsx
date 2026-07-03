import { useTheme } from "../contexts/ThemeContext";

// Theme-aware tooltip styles for Recharts
export const useChartTooltipStyles = () => {
  const { theme } = useTheme();

  return {
    contentStyle: {
      background: theme === "dark" ? "#262626" : "#ffffff",
      border: theme === "dark" ? "1px solid rgba(139,92,246,0.3)" : "1px solid rgba(99,102,241,0.3)",
      borderRadius: 8,
      color: theme === "dark" ? "#f5f5f5" : "#1e293b",
      fontSize: 13,
      fontWeight: 600,
      boxShadow: theme === "dark" 
        ? "0 4px 6px -1px rgba(0, 0, 0, 0.3)" 
        : "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
    },
    labelStyle: { 
      color: theme === "dark" ? "#f5f5f5" : "#1e293b",
      fontWeight: 600,
    },
    itemStyle: { 
      color: theme === "dark" ? "#f5f5f5" : "#1e293b",
    },
  };
};

// Custom Tooltip Component for Recharts (optional, more flexible)
export const CustomChartTooltip = ({ active, payload, label }) => {
  const { theme } = useTheme();

  if (!active || !payload || !payload.length) return null;

  return (
    <div
      className={`rounded-lg p-3 shadow-lg border ${
        theme === "dark"
          ? "bg-card border-primary/30"
          : "bg-white border-primary/20"
      }`}
    >
      {label && (
        <p className="text-xs font-semibold text-foreground mb-2">{label}</p>
      )}
      {payload.map((entry, index) => (
        <p key={index} className="text-xs text-muted-foreground">
          <span style={{ color: entry.color }}>{entry.name}: </span>
          <span className="font-semibold text-foreground">{entry.value}</span>
        </p>
      ))}
    </div>
  );
};
