import { motion } from "motion/react";
import { Bot } from "lucide-react";

// Animated splash used both for the initial app boot (auth check) and for
// any in-app view waiting on its own data — same branded animation instead
// of a plain spinner, so the wait always feels consistent.
// `fullScreen` (default true) covers the whole viewport; pass false to fit
// inside a content area (e.g. the dashboard's main panel).
export default function LoadingScreen({ fullScreen = true }) {
  return (
    <div className={`${fullScreen ? "min-h-screen" : "min-h-[60vh]"} bg-background flex items-center justify-center overflow-hidden relative`}>
      <motion.div
        className="absolute w-72 h-72 rounded-full bg-gradient-to-br from-purple-500/30 to-violet-600/30 blur-3xl"
        animate={{ scale: [1, 1.3, 1], opacity: [0.4, 0.75, 0.4] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
      />

      <div className="relative flex flex-col items-center gap-5">
        <motion.div
          className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-violet-600 flex items-center justify-center shadow-2xl"
          animate={{ rotate: [0, 8, -8, 0], scale: [1, 1.08, 1] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
        >
          <Bot className="w-8 h-8 text-white" />
        </motion.div>

        <motion.span
          className="font-bold text-foreground text-lg tracking-wide"
          style={{ fontFamily: "Orbitron, sans-serif" }}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          Client Acquisition Automation
        </motion.span>

        <div className="flex gap-1.5">
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="w-2 h-2 rounded-full bg-primary"
              animate={{ y: [0, -6, 0], opacity: [0.4, 1, 0.4] }}
              transition={{ duration: 1, repeat: Infinity, delay: i * 0.15, ease: "easeInOut" }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
