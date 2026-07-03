
import { TrendingUp, Sparkles } from "lucide-react";

export function cn(...classes) {
  return classes.filter(Boolean).join(" ");
}

export function getUserInitials(name) {
  if (!name) return "U";
  const nameParts = name.trim().split(/\s+/);
  if (nameParts.length === 1) return nameParts[0].charAt(0).toUpperCase();
  return (nameParts[0].charAt(0) + nameParts[nameParts.length - 1].charAt(0)).toUpperCase();
}

export function ScoreBadge({ score, hasAudit }) {
  if (!hasAudit || score === 0) {
    return (
      <span className="px-2 py-0.5 rounded-full text-xs font-semibold border font-mono bg-gray-500/30 text-gray-700 dark:text-gray-400 border-gray-500/40 dark:border-gray-500/30">
        Pending
      </span>
    );
  }
  const color = score >= 80 ? "bg-green-500/30 text-green-700 dark:text-green-400 border-green-500/40 dark:border-green-500/30"
    : score >= 60 ? "bg-yellow-500/30 text-yellow-700 dark:text-yellow-400 border-yellow-500/40 dark:border-yellow-500/30"
    : "bg-red-500/30 text-red-700 dark:text-red-400 border-red-500/40 dark:border-red-500/30";
  const label = score >= 80 ? "Hot" : score >= 60 ? "Warm" : "Cold";
  return (
    <span className={cn("px-2 py-0.5 rounded-full text-xs font-semibold border font-mono", color)}>
      {label} {score}
    </span>
  );
}

export function GlowButton({ children, onClick, variant = "primary", className = "", disabled = false }) {
  const base = "inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm transition-all duration-200 cursor-pointer select-none";
  const variants = {
    primary: "bg-gradient-to-r from-primary to-violet-600 text-primary-foreground hover:opacity-90 shadow-lg hover:shadow-xl",
    secondary: "bg-secondary border border-border text-secondary-foreground hover:bg-secondary/80",
    ghost: "text-muted-foreground hover:text-foreground hover:bg-secondary",
    cyan: "bg-gradient-to-r from-accent to-teal-600 text-accent-foreground hover:opacity-90 shadow-lg hover:shadow-xl",
  };
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(base, variants[variant], disabled && "opacity-50 cursor-not-allowed", className)}
    >
      {children}
    </button>
  );
}

export function GlassCard({ children, className = "", glow = false, ...props }) {
  return (
    <div
      className={cn(
        "rounded-2xl border bg-card/50 backdrop-blur-sm transition-colors",
        glow ? "border-primary/30 shadow-lg" : "border-border",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function StatCard({ label, value, icon: Icon, change, color = "purple" }) {
  const colors = {
    purple: "from-primary/20 to-violet-600/10 border-primary/30",
    cyan: "from-accent/20 to-blue-600/10 border-accent/30",
    green: "from-green-500/20 to-teal-600/10 border-green-500/30",
    orange: "from-orange-500/20 to-red-600/10 border-orange-500/30",
  };
  const iconColors = {
    purple: "text-primary", cyan: "text-accent", green: "text-green-400", orange: "text-orange-400",
  };
  return (
    <div className={cn("rounded-2xl border bg-gradient-to-br p-5 transition-colors", colors[color])}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm text-muted-foreground">{label}</span>
        <div className={cn("p-2 rounded-lg bg-input-background", iconColors[color])}>
          <Icon className="w-4 h-4" />
        </div>
      </div>
      <div className="text-2xl font-bold text-foreground font-mono">{value}</div>
      <div className="mt-1 text-xs text-green-400 flex items-center gap-1">
        <TrendingUp className="w-3 h-3" /> {change}
      </div>
    </div>
  );
}

export function ParticleField() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {Array.from({ length: 30 }).map((_, i) => (
        <div
          key={i}
          className="absolute rounded-full"
          style={{
            width: Math.random() * 3 + 1 + "px",
            height: Math.random() * 3 + 1 + "px",
            left: Math.random() * 100 + "%",
            top: Math.random() * 100 + "%",
            background: i % 3 === 0 ? "rgba(124,58,237,0.6)" : i % 3 === 1 ? "rgba(6,182,212,0.5)" : "rgba(168,85,247,0.4)",
            animation: `float ${5 + Math.random() * 10}s ease-in-out ${Math.random() * 5}s infinite alternate`,
          }}
        />
      ))}
      <style>{`
        @keyframes float { 0% { transform: translateY(0px) translateX(0px); opacity: 0.3; } 100% { transform: translateY(-40px) translateX(20px); opacity: 0.8; } }
        @keyframes gridPulse { 0%,100% { opacity: 0.03; } 50% { opacity: 0.06; } }
        @keyframes scanline { 0% { transform: translateY(-100%); } 100% { transform: translateY(100vh); } }
        @keyframes countUp { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes shimmer { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }
        @keyframes pulseGlow { 0%,100% { box-shadow: 0 0 20px rgba(124,58,237,0.3); } 50% { box-shadow: 0 0 40px rgba(124,58,237,0.6); } }
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes blink { 0%,100% { opacity: 1; } 50% { opacity: 0; } }
        @keyframes slideInRight { from { opacity: 0; transform: translateX(20px); } to { opacity: 1; transform: translateX(0); } }
        @keyframes confetti { 0% { transform: translateY(0) rotate(0deg); opacity: 1; } 100% { transform: translateY(300px) rotate(720deg); opacity: 0; } }
      `}</style>
    </div>
  );
}
