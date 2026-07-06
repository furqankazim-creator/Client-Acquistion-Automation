
import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Bell, ChevronRight, X } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { getUserInitials } from "../../utils/helpers";
import { ThemeToggle } from "../../components/ThemeToggle";
import { notificationsAPI } from "../../services/api";

const POLL_MS = 20000;

const DOT_BY_TYPE = {
  reply: "bg-purple-400",
  new_lead: "bg-cyan-400",
  meeting: "bg-green-400",
};

function timeAgo(dateStr) {
  const seconds = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export default function TopBar({ view }) {
  const { user } = useAuth();
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const hasMarkedRef = useRef(false);

  const loadNotifications = async () => {
    try {
      const res = await notificationsAPI.getNotifications();
      setNotifications(res.data.notifications || []);
      setUnreadCount(res.data.unreadCount || 0);
    } catch (err) {
      console.error("Failed to load notifications:", err);
    }
  };

  useEffect(() => {
    loadNotifications();
    const interval = setInterval(loadNotifications, POLL_MS);
    return () => clearInterval(interval);
  }, []);

  const toggleNotifications = async () => {
    const opening = !notifOpen;
    setNotifOpen(opening);
    if (opening && unreadCount > 0 && !hasMarkedRef.current) {
      hasMarkedRef.current = true;
      try {
        await notificationsAPI.markAllRead();
        setUnreadCount(0);
      } catch (err) {
        console.error("Failed to mark notifications read:", err);
      } finally {
        hasMarkedRef.current = false;
      }
    }
  };

  return (
    <div className="h-16 bg-sidebar/80 backdrop-blur-xl border-b border-sidebar-border flex items-center justify-between px-6 sticky top-0 z-40">
      <div className="flex items-center gap-2 text-sm">
        <span className="text-muted-foreground">Dashboard</span>
        <ChevronRight className="w-3 h-3 text-muted-foreground/50" />
        <span className="text-foreground/80 capitalize">{view.replace("-", " ")}</span>
      </div>
      <div className="flex items-center gap-3">
        <ThemeToggle />
        <div className="relative">
          <button onClick={toggleNotifications} className="relative w-8 h-8 rounded-xl bg-input-background border border-border flex items-center justify-center hover:bg-secondary transition-colors">
            <Bell className="w-4 h-4 text-muted-foreground" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[14px] h-3.5 px-0.5 rounded-full bg-primary text-primary-foreground text-[9px] font-bold flex items-center justify-center">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </button>
          <AnimatePresence>
            {notifOpen && (
              <motion.div initial={{ opacity: 0, y: 5, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 5, scale: 0.95 }}
                className="absolute right-0 top-10 w-72 bg-card border border-border rounded-2xl shadow-2xl overflow-hidden z-50">
                <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                  <span className="text-xs font-semibold text-card-foreground">Notifications</span>
                  <button onClick={() => setNotifOpen(false)}><X className="w-3.5 h-3.5 text-muted-foreground" /></button>
                </div>
                <div className="max-h-80 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="px-4 py-8 text-center text-xs text-muted-foreground">No notifications yet</div>
                  ) : (
                    notifications.map((n) => (
                      <div key={n._id} className="px-4 py-3 border-b border-border last:border-b-0 flex items-start gap-3 hover:bg-secondary transition-colors">
                        <div className={"w-2 h-2 rounded-full mt-1.5 shrink-0 " + (DOT_BY_TYPE[n.type] || "bg-slate-400")} />
                        <div>
                          <p className="text-xs text-card-foreground/80">{n.message}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">{timeAgo(n.createdAt)}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-600 to-blue-500 flex items-center justify-center text-white text-xs font-bold">
          {getUserInitials(user?.name)}
        </div>
      </div>
    </div>
  );
}
