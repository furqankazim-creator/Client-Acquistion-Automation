import { useState, useEffect, useMemo } from 'react';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import {
  Folder, FolderOpen, ArrowLeft, Globe, MapPin, Phone, Mail,
  Building2, Users, Star, CheckCircle, Trash2,
  RefreshCw, TrendingUp, AlertTriangle, Lightbulb, ExternalLink,
  Building, Search, X, Clock
} from 'lucide-react';
import { GlassCard, GlowButton } from '../../utils/helpers';
import { crmAPI, leadsAPI, scraperAPI } from '../../services/api';
import LoadingScreen from '../../components/LoadingScreen';

// ── Score badge ──────────────────────────────────────────────────────────────
function ScoreBar({ label, value, color }) {
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-mono font-bold" style={{ color }}>{value}/100</span>
      </div>
      <div className="w-full bg-secondary rounded-full h-2">
        <div className="h-2 rounded-full transition-all duration-700" style={{ width: `${value}%`, background: color }} />
      </div>
    </div>
  );
}

function StatusBadge({ status, score }) {
  const cfg = score >= 80
    ? { cls: "bg-green-500/30 text-green-700 dark:text-green-400 border-green-500/40 dark:border-green-500/30",  label: "Hot"  }
    : score >= 60
    ? { cls: "bg-yellow-500/30 text-yellow-700 dark:text-yellow-400 border-yellow-500/40 dark:border-yellow-500/30", label: "Warm" }
    : { cls: "bg-red-500/30 text-red-700 dark:text-red-400 border-red-500/40 dark:border-red-500/30",         label: "Cold" };
  return (
    <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded-full border ${cfg.cls}`}>
      {cfg.label} {score > 0 ? score : ""}
    </span>
  );
}

// Helper to check if a session is new (within last 24 hours)
function isNewSession(scrapeDate, scrapeTime) {
  if (!scrapeDate) return false;
  const now = new Date();
  const [year, month, day] = scrapeDate.split('-').map(Number);
  const sessionDate = new Date(year, month - 1, day);
  
  // If it's today, it's new
  const isToday = now.getFullYear() === year && 
                  now.getMonth() === month - 1 && 
                  now.getDate() === day;
  
  if (isToday) return true;
  
  // Or within last 24 hours
  const diffMs = now - sessionDate;
  const diffHours = diffMs / (1000 * 60 * 60);
  return diffHours < 24;
}

// ── Main component ───────────────────────────────────────────────────────────
export default function CRMView() {
  const [dateGrouped, setDateGrouped] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Navigation state
  const [selectedSession, setSelectedSession] = useState(null); // { date, sessionIndex }
  const [selectedClient, setSelectedClient] = useState(null);

  // Select-multiple / delete-all state for the session client table
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  // Select-multiple / delete-all state for the folder grid (date-wise sessions)
  const [folderSelectMode, setFolderSelectMode] = useState(false);
  const [folderSelectedKeys, setFolderSelectedKeys] = useState([]);

  const fetchGroupedClients = async () => {
    const res = await crmAPI.getClients();
    return res.data.dateGrouped || {};
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      const grouped = await fetchGroupedClients();
      setDateGrouped(grouped);
    } catch (err) {
      console.error('CRM fetch error:', err);
      setError(err.message || 'Failed to load CRM data');
      setDateGrouped({});
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  // Re-fetch after a delete and keep the currently open session in sync —
  // sessions are grouped/derived, so we re-find them by identity, not index,
  // since deleting leads can shift array positions.
  const refreshAfterDelete = async (sessionIdentity) => {
    try {
      const grouped = await fetchGroupedClients();
      setDateGrouped(grouped);
      if (sessionIdentity) {
        const bucket = grouped[sessionIdentity.date] || [];
        const newIndex = bucket.findIndex((s) =>
          s.country === sessionIdentity.country &&
          s.city === sessionIdentity.city &&
          s.category === sessionIdentity.category &&
          s.batchNumber === sessionIdentity.batchNumber
        );
        setSelectedSession(newIndex >= 0 ? { date: sessionIdentity.date, sessionIndex: newIndex } : null);
      }
    } catch (err) {
      console.error('Failed to refresh CRM after delete', err);
    }
  };

  const toggleSelectMode = () => {
    setSelectMode((v) => !v);
    setSelectedIds([]);
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAll = (clients) => {
    const allSelected = clients.length > 0 && clients.every((c) => selectedIds.includes(c._id));
    setSelectedIds(allSelected ? [] : clients.map((c) => c._id));
  };

  const handleDeleteClient = async (client, sessionIdentity) => {
    if (!window.confirm(`Delete "${client.name}"? This removes it permanently, including from Leads and Audit.`)) return;
    try {
      await leadsAPI.deleteLead(client._id);
      toast.success('Lead deleted');
      setSelectedIds((prev) => prev.filter((id) => id !== client._id));
      await refreshAfterDelete(sessionIdentity);
    } catch (err) {
      toast.error(err.message || 'Failed to delete lead');
    }
  };

  const handleBulkDeleteClients = async (ids, sessionIdentity) => {
    if (!ids.length) return;
    if (!window.confirm(`Delete ${ids.length} lead${ids.length > 1 ? 's' : ''}? This removes them permanently, including from Leads and Audit.`)) return;
    setBulkDeleting(true);
    try {
      await leadsAPI.deleteLeads(ids);
      toast.success(`${ids.length} lead${ids.length > 1 ? 's' : ''} deleted`);
      setSelectedIds([]);
      setSelectMode(false);
      await refreshAfterDelete(sessionIdentity);
    } catch (err) {
      toast.error(err.message || 'Failed to delete leads');
    } finally {
      setBulkDeleting(false);
    }
  };

  // Delete a whole folder from the grid — removes the session shell itself
  // (via scrapeHistoryId) so it doesn't linger as an empty "0 clients"
  // folder, and works even when the session has no clients yet.
  const handleDeleteSession = async (session) => {
    const count = (session.clients || []).length;
    if (!window.confirm(`Delete this session${count > 0 ? ` and its ${count} client${count > 1 ? 's' : ''}` : ''}? This removes the whole folder permanently.`)) return;
    setBulkDeleting(true);
    try {
      if (session.scrapeHistoryId) {
        await scraperAPI.deleteSession(session.scrapeHistoryId);
      } else if (count > 0) {
        await leadsAPI.deleteLeads(session.clients.map((c) => c._id));
      }
      toast.success('Session deleted');
      await fetchData();
    } catch (err) {
      toast.error(err.message || 'Failed to delete session');
    } finally {
      setBulkDeleting(false);
    }
  };

  const toggleFolderSelectMode = () => {
    setFolderSelectMode((v) => !v);
    setFolderSelectedKeys([]);
  };

  const toggleFolderSelect = (key) => {
    setFolderSelectedKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const toggleSelectAllFolders = () => {
    const allKeys = allVisibleSessions.map((s) => s.key);
    const allSelected = allKeys.length > 0 && allKeys.every((k) => folderSelectedKeys.includes(k));
    setFolderSelectedKeys(allSelected ? [] : allKeys);
  };

  const handleDeleteFolders = async (keys) => {
    if (!keys.length) return;
    const targets = allVisibleSessions.filter((s) => keys.includes(s.key)).map((s) => s.session);
    const count = targets.length;
    if (!count) return;
    if (!window.confirm(`Delete ${count} session${count > 1 ? 's' : ''}? This removes the whole folder(s) permanently, including any clients inside them.`)) return;
    setBulkDeleting(true);
    try {
      const withHistory = targets.filter((s) => s.scrapeHistoryId).map((s) => s.scrapeHistoryId);
      const withoutHistory = targets.filter((s) => !s.scrapeHistoryId && (s.clients || []).length > 0);
      if (withHistory.length) await scraperAPI.deleteSessions(withHistory);
      for (const s of withoutHistory) {
        await leadsAPI.deleteLeads(s.clients.map((c) => c._id));
      }
      toast.success(`${count} session${count > 1 ? 's' : ''} deleted`);
      setFolderSelectedKeys([]);
      setFolderSelectMode(false);
      await fetchData();
    } catch (err) {
      toast.error(err.message || 'Failed to delete sessions');
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleDeleteSelectedFolders = () => handleDeleteFolders(folderSelectedKeys);
  const handleDeleteAllFolders = () => handleDeleteFolders(allVisibleSessions.map((s) => s.key));

  // Filter sessions based on search query
  const filteredDateGrouped = useMemo(() => {
    if (!searchQuery.trim()) return dateGrouped;

    const query = searchQuery.toLowerCase();
    const filtered = {};

    Object.entries(dateGrouped).forEach(([date, sessions]) => {
      const matchingSessions = sessions.filter(session => {
        return (
          session.country.toLowerCase().includes(query) ||
          session.city.toLowerCase().includes(query) ||
          session.category.toLowerCase().includes(query) ||
          (session.scrapeDate || '').includes(query) ||
          (session.scrapeTime || '').includes(query) ||
          session.clients.some(client => 
            (client.name || '').toLowerCase().includes(query) ||
            (client.email || '').toLowerCase().includes(query) ||
            (client.phone || '').toLowerCase().includes(query)
          )
        );
      });

      if (matchingSessions.length > 0) {
        filtered[date] = matchingSessions;
      }
    });

    return filtered;
  }, [dateGrouped, searchQuery]);

  const dateKeys = Object.keys(filteredDateGrouped);
  const totalSessions = dateKeys.reduce((sum, date) => sum + filteredDateGrouped[date].length, 0);
  const totalClients = dateKeys.reduce((sum, date) =>
    sum + filteredDateGrouped[date].reduce((s, session) => s + (session.clients?.length || 0), 0), 0
  );

  // Flat list of every visible folder (across all date groups) — used for the
  // folder-grid select-all / delete-all controls
  const allVisibleSessions = dateKeys.flatMap((dateKey) =>
    filteredDateGrouped[dateKey].map((session, sessionIndex) => ({
      key: `${dateKey}::${sessionIndex}`,
      session,
    }))
  );

  // ── Loading ────────────────────────────────────────────────────────────────
  if (loading) {
    return <LoadingScreen fullScreen={false} />;
  }

  // ── Client detail view ─────────────────────────────────────────────────────
  if (selectedClient) {
    const c = selectedClient;
    const audit = c.audit;
    const avgScore = audit
      ? Math.round((audit.speed + audit.seo + audit.mobile + audit.security) / 4)
      : c.score || 0;

    return (
      <div className="p-6 space-y-6">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <button onClick={() => { setSelectedClient(null); }} className="hover:text-foreground transition-colors flex items-center gap-1">
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
          <span>/</span>
          <span className="text-foreground/85">{c.name}</span>
        </div>

        {/* Header card */}
        <GlassCard className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-purple-500/30 to-violet-600/20 border border-purple-500/30 flex items-center justify-center shrink-0">
                <Building2 className="w-7 h-7 text-primary" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-foreground">{c.name}</h1>
                <p className="text-sm text-muted-foreground mt-1">{c.type} · {c.keyword}</p>
                <div className="flex items-center gap-2 mt-2 flex-wrap">
                  <StatusBadge status={c.status} score={avgScore} />
                  {c.country && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-700 dark:text-purple-400 border border-purple-500/20">
                      <Globe className="w-3 h-3 inline mr-1" /> {c.country}
                    </span>
                  )}
                  {c.scrapeDate && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-gray-500/10 text-gray-700 dark:text-gray-400 border border-gray-500/20">
                      {c.scrapeDate} {c.scrapeTime || ''}
                    </span>
                  )}
                  {c.followUpSent && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/20">
                      Follow-up Sent
                    </span>
                  )}
                  {c.meetingBooked && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-700 dark:text-cyan-400 border border-cyan-500/20">
                      Meeting Booked
                    </span>
                  )}
                </div>
              </div>
            </div>
            {c.site && c.site !== "N/A" && (
              <a href={c.site.startsWith("http") ? c.site : `https://${c.site}`}
                target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-1.5 text-xs text-primary hover:text-purple-300 transition-colors border border-purple-500/30 rounded-xl px-3 py-2"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Visit Site
              </a>
            )}
          </div>
        </GlassCard>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Contact Details */}
          <GlassCard className="p-5">
            <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
              <Users className="w-4 h-4 text-primary" /> Contact Details
            </h3>
            <div className="space-y-3">
              {[
                { icon: MapPin, label: "Location", value: c.location },
                { icon: Globe, label: "Country", value: c.country },
                { icon: Globe, label: "Website", value: c.site },
                { icon: Phone, label: "Phone", value: c.phone },
                { icon: Mail, label: "Email", value: c.email },
                { icon: Building2, label: "Type", value: c.type },
                { icon: Users, label: "Employees", value: c.employees },
                { icon: TrendingUp, label: "Revenue", value: c.revenue },
              ].filter(row => row.value && row.value !== "N/A").map(row => (
                <div key={row.label} className="flex items-start gap-3">
                  <row.icon className="w-4 h-4 text-purple-400/70 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs text-muted-foreground">{row.label}</div>
                    <div className="text-sm text-foreground/90 break-all">{row.value}</div>
                  </div>
                </div>
              ))}
              {c.rating > 0 && (
                <div className="flex items-start gap-3">
                  <Star className="w-4 h-4 text-yellow-400/70 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs text-muted-foreground">Rating</div>
                    <div className="text-sm text-foreground/90">{c.rating} ★ ({c.reviews} reviews)</div>
                  </div>
                </div>
              )}
            </div>
          </GlassCard>

          {/* Audit Report */}
          <GlassCard className="p-5">
            <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-cyan-600 dark:text-cyan-400" /> Website Audit Report
            </h3>
            {!audit ? (
              <div className="flex flex-col items-center justify-center py-8 text-muted-foreground/50 text-sm gap-2">
                <AlertTriangle className="w-8 h-8" />
                No audit done yet
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex gap-2 flex-wrap">
                  {audit.country && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-700 dark:text-purple-400 border border-purple-500/20">
                      <Globe className="w-3 h-3 inline mr-1" /> {audit.country}
                    </span>
                  )}
                  {audit.auditDate && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-gray-500/10 text-gray-700 dark:text-gray-400 border border-gray-500/20">
                      {audit.auditDate} {audit.auditTime || ''}
                    </span>
                  )}
                </div>
                <ScoreBar label="Speed" value={audit.speed} color="#7C3AED" />
                <ScoreBar label="SEO" value={audit.seo} color="#06B6D4" />
                <ScoreBar label="Mobile" value={audit.mobile} color="#10B981" />
                <ScoreBar label="Security" value={audit.security} color="#F59E0B" />
                <div className="pt-2 border-t border-border flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Overall Score</span>
                  <span className="font-mono font-bold text-foreground text-base">{avgScore}/100</span>
                </div>
              </div>
            )}
          </GlassCard>
        </div>

        {/* Issues + Recommendations */}
        {audit && (
          <div className="grid lg:grid-cols-2 gap-6">
            <GlassCard className="p-5">
              <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" /> Issues Found
              </h3>
              {audit.issues.length === 0 ? (
                <p className="text-sm text-muted-foreground">No issues found</p>
              ) : (
                <div className="space-y-2">
                  {audit.issues.map((issue, i) => (
                    <div key={i} className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-200 text-sm">
                      {issue}
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>

            <GlassCard className="p-5">
              <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-cyan-600 dark:text-cyan-400" /> Recommendations
              </h3>
              {audit.recommendations.length === 0 ? (
                <p className="text-sm text-muted-foreground">No recommendations</p>
              ) : (
                <div className="space-y-2">
                  {audit.recommendations.map((rec, i) => (
                    <div key={i} className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-800 dark:text-cyan-200 text-sm">
                      {rec}
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>
          </div>
        )}
      </div>
    );
  }

  // ── Session → Client list ──────────────────────────────────────────────────
  if (selectedSession) {
    const session = filteredDateGrouped[selectedSession.date][selectedSession.sessionIndex];
    const clients = session.clients || [];
    const sessionIdentity = {
      date: selectedSession.date,
      country: session.country,
      city: session.city,
      category: session.category,
      batchNumber: session.batchNumber,
    };

    return (
      <div className="p-6 space-y-6">
        {/* Breadcrumb */}
        <div className="flex items-center gap-3 flex-wrap">
          <button onClick={() => { setSelectedSession(null); setSelectMode(false); setSelectedIds([]); }}
            className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors text-sm"
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
          <h1 className="text-xl font-bold text-foreground" style={{ fontFamily: "Orbitron, sans-serif" }}>
            {session.category} - {session.city}, {session.country}
          </h1>
          <span className="text-xs text-muted-foreground/70 bg-secondary px-2 py-0.5 rounded-full">
            {clients.length} clients
          </span>
          <span className="text-xs text-gray-600/70 bg-gray-500/10 px-2 py-0.5 rounded-full">
            {session.scrapeDate} {session.scrapeTime || ''}
          </span>
          <div className="flex items-center gap-3 ml-auto flex-wrap">
            {selectMode && (
              <button
                onClick={() => toggleSelectAll(clients)}
                className="text-xs px-3 py-1.5 rounded-lg bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 transition-colors whitespace-nowrap"
              >
                {clients.length > 0 && clients.every((c) => selectedIds.includes(c._id)) ? 'Deselect All' : 'Select All'}
              </button>
            )}
            {selectMode && selectedIds.length > 0 && (
              <button
                onClick={() => handleBulkDeleteClients(selectedIds, sessionIdentity)}
                disabled={bulkDeleting}
                className="text-xs px-3 py-1.5 rounded-lg bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20 transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete ({selectedIds.length})
              </button>
            )}
            {clients.length > 0 && (
              <button
                onClick={toggleSelectMode}
                className="text-xs px-3 py-1.5 rounded-lg bg-secondary/50 text-muted-foreground border border-border hover:bg-secondary transition-colors whitespace-nowrap"
              >
                {selectMode ? 'Cancel' : 'Select'}
              </button>
            )}
            {clients.length > 0 && (
              <button
                onClick={() => handleBulkDeleteClients(clients.map((c) => c._id), sessionIdentity)}
                disabled={bulkDeleting}
                className="text-xs px-3 py-1.5 rounded-lg bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20 transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete All
              </button>
            )}
          </div>
        </div>

        {/* Table */}
        <GlassCard className="overflow-hidden">
          {clients.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground/50 gap-3">
              <FolderOpen className="w-12 h-12" />
              <p className="text-sm">No clients in this batch</p>
              <p className="text-xs text-muted-foreground/70">
                No new clients were found in this scraping session
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-white/5">
                  <tr>
                    {selectMode && <th className="px-2 py-3 w-8"></th>}
                    {["Company", "Location", "Country", "Scraped", "Website", "Type", "Score", "Audit", "Follow-up", "Meeting"].map(h => (
                      <th key={h} className="px-4 py-3 text-left text-xs text-muted-foreground font-medium whitespace-nowrap">{h}</th>
                    ))}
                    <th className="px-4 py-3 text-right text-xs text-muted-foreground font-medium whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {clients.map((c, i) => {
                    const score = c.audit
                      ? Math.round((c.audit.speed + c.audit.seo + c.audit.mobile + c.audit.security) / 4)
                      : c.score || 0;
                    const isSelected = selectedIds.includes(c._id);
                    return (
                      <motion.tr
                        key={c._id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.04 }}
                        onClick={() => (selectMode ? toggleSelect(c._id) : setSelectedClient(c))}
                        className={`border-t border-border hover:bg-secondary/50 transition-colors cursor-pointer ${isSelected ? 'bg-primary/5' : ''}`}
                      >
                        {selectMode && (
                          <td className="px-2 py-3" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelect(c._id)}
                              className="w-3.5 h-3.5 accent-primary"
                            />
                          </td>
                        )}
                        <td className="px-4 py-3">
                          <div className="font-medium text-foreground max-w-[200px] truncate">{c.name}</div>
                          {c.phone && <div className="text-xs text-muted-foreground/70 mt-0.5">{c.phone}</div>}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground text-xs max-w-[160px] truncate">{c.location}</td>
                        <td className="px-4 py-3 text-muted-foreground text-xs">{c.country || 'Unknown'}</td>
                        <td className="px-4 py-3 text-muted-foreground text-xs">
                          {c.scrapeDate ? `${c.scrapeDate} ${c.scrapeTime || ''}` : '—'}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {c.site && c.site !== "N/A" ? (
                            <span className="text-primary truncate block max-w-[140px]">{c.site}</span>
                          ) : <span className="text-muted-foreground/50">—</span>}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground text-xs">{c.type}</td>
                        <td className="px-4 py-3">
                          <StatusBadge status={c.status} score={score} />
                        </td>
                        <td className="px-4 py-3 text-center">
                          {c.hasAudit
                            ? <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400 mx-auto" />
                            : <span className="text-muted-foreground/50 text-xs">—</span>}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {c.followUpSent
                            ? <CheckCircle className="w-4 h-4 text-blue-600 dark:text-blue-400 mx-auto" />
                            : <span className="text-muted-foreground/50 text-xs">—</span>}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {c.meetingBooked
                            ? <CheckCircle className="w-4 h-4 text-cyan-600 dark:text-cyan-400 mx-auto" />
                            : <span className="text-muted-foreground/50 text-xs">—</span>}
                        </td>
                        <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => handleDeleteClient(c, sessionIdentity)}
                            title="Delete this client"
                            className="text-xs px-3 py-1.5 rounded-lg bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20 transition-colors inline-flex items-center gap-1.5"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete
                          </button>
                        </td>
                      </motion.tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>
      </div>
    );
  }

  // ── Date-wise session grid (default view) ─────────────────────────────────
  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-foreground" style={{ fontFamily: "Orbitron, sans-serif" }}>
            CRM
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {totalClients} clients across {totalSessions} sessions
          </p>
        </div>
        <div className="flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
            {/* Search Bar */}
            <div className="relative flex-1 sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search clients, country, city…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-input-background border border-border rounded-xl pl-10 pr-4 py-2 text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:border-primary/50 transition-colors"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <GlowButton variant="secondary" onClick={fetchData}>
              <RefreshCw className="w-4 h-4" /> Refresh
            </GlowButton>
          </div>
          {allVisibleSessions.length > 0 && (
            <div className="flex flex-wrap gap-3 items-center justify-end">
              {folderSelectMode && (
                <button
                  onClick={toggleSelectAllFolders}
                  className="text-xs px-3 py-1.5 rounded-lg bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 transition-colors whitespace-nowrap"
                >
                  {allVisibleSessions.every((s) => folderSelectedKeys.includes(s.key)) ? 'Deselect All' : 'Select All'}
                </button>
              )}
              {folderSelectMode && folderSelectedKeys.length > 0 && (
                <button
                  onClick={handleDeleteSelectedFolders}
                  disabled={bulkDeleting}
                  className="text-xs px-3 py-1.5 rounded-lg bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20 transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete ({folderSelectedKeys.length})
                </button>
              )}
              <button
                onClick={toggleFolderSelectMode}
                className="text-xs px-3 py-1.5 rounded-lg bg-secondary/50 text-muted-foreground border border-border hover:bg-secondary transition-colors whitespace-nowrap"
              >
                {folderSelectMode ? 'Cancel' : 'Select'}
              </button>
              <button
                onClick={handleDeleteAllFolders}
                disabled={bulkDeleting}
                className="text-xs px-3 py-1.5 rounded-lg bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20 transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete All
              </button>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-red-400 text-sm">
          ⚠️ {error}
        </div>
      )}

      {dateKeys.length === 0 ? (
        <GlassCard className="p-16 text-center">
          <Globe className="w-16 h-16 text-purple-400/30 mx-auto mb-4" />
          <p className="text-muted-foreground font-medium">No CRM clients yet</p>
          <p className="text-muted-foreground/70 text-sm mt-2 max-w-md mx-auto">
            Scrape leads using the Scraper page. The system will automatically audit each lead and save them to CRM.
          </p>
        </GlassCard>
      ) : (
        <div className="space-y-8">
          {/* Date-wise groups */}
          {dateKeys.map((dateKey, dateIndex) => {
            const sessions = filteredDateGrouped[dateKey];
            return (
              <div key={dateKey} className="space-y-4">
                {/* Date header */}
                <div className="flex items-center gap-3">
                  <h2 className="text-lg font-semibold text-foreground">{dateKey}</h2>
                  <div className="h-px bg-border flex-1" />
                  <span className="text-xs text-muted-foreground">{sessions.length} sessions</span>
                </div>

                {/* Sessions grid */}
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {sessions.map((session, sessionIndex) => {
                    const clients = session.clients || [];
                    const audited = clients.filter(c => c.hasAudit).length;
                    const hotCount = clients.filter(c => (c.score || 0) >= 80).length;
                    const isNew = isNewSession(session.scrapeDate, session.scrapeTime);
                    const folderKey = `${dateKey}::${sessionIndex}`;
                    const isFolderSelected = folderSelectedKeys.includes(folderKey);

                    return (
                      <motion.div
                        key={`${dateKey}-${sessionIndex}`}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: (dateIndex * 0.05) + (sessionIndex * 0.03) }}
                      >
                        <GlassCard
                          className={`p-6 cursor-pointer hover:bg-secondary/50 transition-all group relative ${isFolderSelected ? 'ring-2 ring-primary' : ''}`}
                          onClick={() => {
                            if (folderSelectMode) {
                              toggleFolderSelect(folderKey);
                              return;
                            }
                            setSelectedSession({ date: dateKey, sessionIndex });
                          }}
                        >
                          {folderSelectMode && (
                            <input
                              type="checkbox"
                              checked={isFolderSelected}
                              onChange={() => toggleFolderSelect(folderKey)}
                              onClick={(e) => e.stopPropagation()}
                              className="absolute top-3 left-3 w-4 h-4 accent-primary z-10"
                            />
                          )}
                          {isNew && (
                            <span className="absolute top-3 right-3 text-xs px-2 py-0.5 rounded-full bg-green-500/20 text-green-700 dark:text-green-400 border border-green-500/30">
                              NEW
                            </span>
                          )}

                          <div className="flex items-start justify-between">
                            <Folder className="w-12 h-12 text-primary mb-3 transition-colors" />
                            <span className="text-xs px-2 py-1 rounded-full bg-purple-500/20 text-purple-700 dark:text-purple-400 font-bold">
                              #{session.batchNumber}
                            </span>
                          </div>

                          <h3 className="text-base font-semibold text-foreground truncate">
                            {session.category}
                          </h3>
                          <p className="text-sm text-muted-foreground mt-1 truncate">
                            {session.city}, {session.country}
                          </p>

                          <div className="flex gap-2 mt-3 flex-wrap items-center">
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Clock className="w-3.5 h-3.5" />
                              {session.scrapeTime || 'N/A'}
                            </div>
                            {audited > 0 && (
                              <span className="text-xs px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-700 dark:text-cyan-400 border border-cyan-500/20">
                                {audited} audited
                              </span>
                            )}
                            {hotCount > 0 && (
                              <span className="text-xs px-1.5 py-0.5 rounded bg-green-500/10 text-green-700 dark:text-green-400 border border-green-500/20">
                                {hotCount} hot
                              </span>
                            )}
                            <span className="text-xs px-1.5 py-0.5 rounded bg-gray-500/10 text-gray-700 dark:text-gray-400 border border-gray-500/20">
                              {clients.length} {clients.length === 1 ? 'client' : 'clients'}
                            </span>
                            <button
                              onClick={(e) => { e.stopPropagation(); handleDeleteSession(session); }}
                              disabled={bulkDeleting}
                              title="Delete this session"
                              className="ml-auto text-xs px-3 py-1.5 rounded-lg bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20 transition-colors opacity-0 group-hover:opacity-100 disabled:opacity-50 inline-flex items-center gap-1.5"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Delete
                            </button>
                          </div>
                        </GlassCard>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
