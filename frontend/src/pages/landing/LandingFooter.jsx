
import { Bot } from "lucide-react";

export default function LandingFooter() {
  return (
    <footer className="bg-card border-t border-border px-6 py-12">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500 to-violet-600 flex items-center justify-center">
              <Bot className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-foreground" style={{ fontFamily: "Orbitron, sans-serif" }}>Client Acquisition Automation</span>
            <span className="text-muted-foreground text-sm ml-2">© 2026 Client Acquisition Automation</span>
          </div>
          <div className="flex items-center gap-6 text-sm text-muted-foreground">
            <span>
              Built By{" "}
              <a
                href="https://timeglobaltech.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-foreground hover:underline font-medium"
              >
                Time Global
              </a>
            </span>
            {["Privacy", "Terms", "Security", "Support"].map(l => <a key={l} href="#" className="hover:text-foreground transition-colors">{l}</a>)}
          </div>
        </div>
      </div>
    </footer>
  );
}
