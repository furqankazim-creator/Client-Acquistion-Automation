import { useState, useEffect, useMemo } from "react";
import { motion } from "motion/react";
import {
  Folder, FolderOpen, ArrowLeft, Globe, MapPin, Phone, Mail,
  Building2, Users, Star, CheckCircle, Loader2,
  RefreshCw, TrendingUp, AlertTriangle, Lightbulb, ExternalLink,
  Building, Search, X, Clock, FileText, Download
} from "lucide-react";
import { GlassCard, GlowButton } from "../../utils/helpers";
import { scraperAPI } from "../../services/api";
import { useDashboard } from "../../contexts/DashboardContext";

// Helper to check if session is new
function isNewAuditSession(scrapeDate) {
  if (!scrapeDate) return false;
  const now = new Date();
  const [year, month, day] = scrapeDate.split('-').map(Number);
  const sessionDate = new Date(year, month - 1, day);

  const isToday = now.getFullYear() === year &&
    now.getMonth() === month - 1 &&
    now.getDate() === day;

  if (isToday) return true;

  const diffMs = now - sessionDate;
  const diffHours = diffMs / (1000 * 60 * 60);
  return diffHours < 24;
}

export default function AuditView() {
  const [dateGrouped, setDateGrouped] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const { refreshDashboard } = useDashboard();

  // Navigation state (like CRM: select date → session → client
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedSession, setSelectedSession] = useState(null);
  const [selectedLead, setSelectedLead] = useState(null);
  const [auditLoading, setAuditLoading] = useState(false);

  // Load grouped audits (date grouped)
  useEffect(() => {
    loadGroupedLeads();
  }, []);

  const loadGroupedLeads = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await scraperAPI.getGroupedAudits();
      setDateGrouped(res.data.dateGrouped || {});
    } catch (err) {
      console.error("Failed to load grouped audits", err);
      setError(err.message || "Failed to load audits");
    } finally {
      setLoading(false);
    }
  };

  // Filter sessions based on search query
  const filteredDateGrouped = useMemo(() => {
    if (!searchQuery.trim()) return dateGrouped;
    const query = searchQuery.toLowerCase();
    const filtered = {};
    Object.entries(dateGrouped).forEach(([date, sessions]) => {
      const matchingSessions = sessions.filter(session => {
        return session.country.toLowerCase().includes(query) ||
          session.city.toLowerCase().includes(query) ||
          session.category.toLowerCase().includes(query) ||
          (session.scrapeDate || '').includes(query) ||
          (session.scrapeTime || '').includes(query) ||
          session.clients.some(client =>
            (client.name || '').toLowerCase().includes(query) ||
            (client.email || '').toLowerCase().includes(query) ||
            (client.phone || '').toLowerCase().includes(query)
          );
      });
      if (matchingSessions.length > 0) {
        filtered[date] = matchingSessions;
      }
    });
    return filtered;
  }, [dateGrouped, searchQuery]);

  const dateKeys = Object.keys(filteredDateGrouped);
  const totalSessions = dateKeys.reduce((sum, date) =>
    sum + filteredDateGrouped[date].length, 0);
  const totalLeads = dateKeys.reduce((sum, date) =>
    sum + filteredDateGrouped[date].reduce((s, session) =>
      s + (session.clients?.length || 0), 0), 0);

  const checkAndSetAudit = async (lead) => {
    if (!lead.site || lead.site === "N/A") {
      setSelectedLead(lead);
      return;
    }
    setAuditLoading(true);
    try {
      const res = await scraperAPI.getAuditByLead(lead._id);
      if (res.data.audit) {
        setSelectedLead(prev => ({ ...prev, audit: res.data.audit, hasAudit: true }));
      } else {
          setSelectedLead(prev => ({ ...prev, audit: null, hasAudit: false }));
      }
    } catch (err) {
      console.error("Failed to check audit", err);
      setSelectedLead(prev => ({ ...prev, audit: null, hasAudit: false }));
    } finally {
      setAuditLoading(false);
    }
  };

  const handleRunAudit = async (lead, forceRegenerate = false) => {
    if (!lead.site || lead.site === "N/A") {
      alert("This lead has no website to audit!");
      return;
    }
    setAuditLoading(true);
    try {
      const res = await scraperAPI.auditWebsite(lead.site, lead._id, forceRegenerate);
      const audit = res.data.audit;

      const newScore = Math.round((audit.speed + audit.seo + audit.mobile + audit.security)/4);
      
      setSelectedLead(prev => ({
        ...prev,
        audit,
        hasAudit: true,
        score: newScore,
        status: newScore >= 80 ? "Hot" : newScore >= 60 ? "Warm" : "Cold"
      }));

      // Also update dateGrouped locally!
      setDateGrouped(prev => {
        const updated = { ...prev };
        if (selectedDate && selectedSession) {
          updated[selectedDate] = updated[selectedDate].map(s => {
          if (s === selectedSession) {
            const newClients = s.clients.map(c =>
              c._id === lead._id ? {
                ...c,
                audit,
                hasAudit: true,
                score: newScore,
                status: newScore >= 80 ? "Hot" : newScore >= 60 ? "Warm" : "Cold"
              } : c);
            return { ...s, clients: newClients };
          }
          return s;
        });
        }
        return updated;
      });

      refreshDashboard();
    } catch (err) {
      console.error("Failed to run audit", err);
      alert("Failed to run audit!");
    } finally {
      setAuditLoading(false);
    }
  };

  // Download audit report
  const downloadPDF = (audit, lead) => {
    const content = `
WEBSITE AUDIT REPORT
=====================
Business: ${lead.name}
Website: ${audit.site}
Date: ${new Date(audit.createdAt).toLocaleDateString()}

SCORES
======
Speed: ${audit.speed}/100
SEO: ${audit.seo}/100
Mobile: ${audit.mobile}/100
Security: ${audit.security}/100

ISSUES FOUND
============
${audit.issues.map((issue, i) => `${i+1}. ${issue}`).join('\n')}

RECOMMENDATIONS
===============
${audit.recommendations.map((rec, i) => `${i+1}. ${rec}`).join('\n')}
    `.trim();

    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${lead.name.replace(/\s+/g, '_')}_Audit_Report.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // If loading
  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[calc(100vh-64px)]">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <Loader2 className="w-12 h-12 animate-spin text-primary" />
          <span className="text-lg">Loading Audit Dashboard...</span>
        </div>
      </div>
    );
  }

  // Show single lead audit detail view
  if (selectedLead) {
    const audit = selectedLead.audit;
    const avgScore = audit ? Math.round((audit.speed + audit.seo + audit.mobile + audit.security)/4) : (selectedLead.score || 0);

    return (
      <div className="p-6 space-y-6">
        <div className="flex items-center gap-4">
          <GlowButton variant="ghost" onClick={() => {
            setSelectedLead(null);
          }} className="flex items-center gap-2">
            <ArrowLeft className="w-4 h-4" />
            Back
          </GlowButton>
          <div>
            <h1 className="text-2xl font-bold text-foreground">{selectedLead.name}</h1>
            <p className="text-sm text-muted-foreground">{selectedLead.location}</p>
          </div>
        </div>

        {auditLoading ? (
          <GlassCard className="p-8 text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-purple-500 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-foreground">Running Audit...</h3>
          </GlassCard>
        ) : !audit ? (
          <GlassCard className="p-8 text-center">
            <FileText className="w-16 h-16 text-primary mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-foreground mb-2">Ready to Audit</h3>
            <p className="text-muted-foreground mb-6">Website: {selectedLead.site || "N/A"}</p>
            <GlowButton onClick={() => handleRunAudit(selectedLead)} disabled={auditLoading || !selectedLead.site || selectedLead.site === "N/A"}>
              {auditLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                  Running Audit...
                </>
              ) : (
                "Run Website Audit"
              )}
            </GlowButton>
          </GlassCard>
        ) : (
          <div className="space-y-6">
            <GlassCard className="p-6">
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h3 className="text-xl font-semibold text-foreground mb-1">Audit Results</h3>
                  <p className="text-sm text-muted-foreground">Generated {new Date(audit.createdAt).toLocaleString()}</p>
                </div>
                <div className="flex gap-2">
                  <GlowButton variant="ghost" onClick={() => handleRunAudit(selectedLead, true)} disabled={auditLoading} className="flex items-center gap-2">
                    <RefreshCw className={`w-4 h-4 ${auditLoading ? 'animate-spin' : ''}`} />
                    Regenerate
                  </GlowButton>
                  <GlowButton onClick={() => downloadPDF(audit, selectedLead)} className="flex items-center gap-2">
                    <Download className="w-4 h-4" />
                    Download Report
                  </GlowButton>
                </div>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                {[
                  { label: "Speed", value: audit.speed, color: "from-blue-500 to-cyan-500" },
                  { label: "SEO", value: audit.seo, color: "from-green-500 to-emerald-500" },
                  { label: "Mobile", value: audit.mobile, color: "from-purple-500 to-violet-500" },
                  { label: "Security", value: audit.security, color: "from-orange-500 to-red-500" },
                ].map((score) => (
                  <div key={score.label} className="p-4 rounded-xl bg-input-background border border-border">
                    <p className="text-muted-foreground text-sm mb-2">{score.label}</p>
                    <div className="text-3xl font-bold text-foreground">{score.value}<span className="text-lg text-muted-foreground">/100</span></div>
                    <div className="mt-2 h-2 rounded-full bg-secondary overflow-hidden">
                      <div className={`h-full bg-gradient-to-r ${score.color}`} style={{ width: `${score.value}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="mb-8">
                <h4 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                  Issues Found
                </h4>
                <div className="space-y-2">
                  {audit.issues.map((issue, i) => (
                    <div key={i} className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-200 text-sm">
                      {issue}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                  <Lightbulb className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
                  Recommendations
                </h4>
                <div className="space-y-2">
                  {audit.recommendations.map((rec, i) => (
                    <div key={i} className="p-3 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-800 dark:text-cyan-200 text-sm">
                      {rec}
                    </div>
                  ))}
                </div>
              </div>
            </GlassCard>
          </div>
        )}
      </div>
    );
  }

  // Show selected session (leads list view)
  if (selectedDate && selectedSession) {
    const clients = selectedSession.clients || [];
    return (
      <div className="p-6 space-y-6">
        <div className="flex items-center gap-4">
          <GlowButton variant="ghost" onClick={() => {
            setSelectedSession(null);
          }} className="flex items-center gap-2">
            <ArrowLeft className="w-4 h-4" />
            Back
          </GlowButton>
          <h1 className="text-xl font-bold text-foreground" style={{ fontFamily: "Orbitron, sans-serif" }}>
            {selectedSession.category} - {selectedSession.city}, {selectedSession.country}
          </h1>
          <span className="text-xs text-muted-foreground/70 bg-secondary px-2 py-0.5 rounded-full">
            {clients.length} businesses
          </span>
          <span className="text-xs text-gray-600/70 bg-gray-500/10 px-2 py-0.5 rounded-full">
            {selectedSession.scrapeDate} {selectedSession.scrapeTime || ''}
          </span>
        </div>

        <GlassCard className="overflow-hidden">
          {clients.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground/50 gap-3">
              <FolderOpen className="w-12 h-12" />
              <p className="text-sm">No businesses in this batch</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-white/5">
                  <tr>
                    {[
                      "Business",
                      "Location",
                      "Country",
                      "Website",
                      "Type",
                      "Score",
                      "Audit Status"
                    ].map(h => (
                      <th key={h} className="px-4 py-3 text-left text-xs text-muted-foreground font-medium whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {clients.map((client, i) => {
                    const score = client.hasAudit && client.audit
                      ? Math.round(
                        (client.audit.speed + client.audit.seo + client.audit.mobile + client.audit.security
                      ) / 4)
                      : client.score || 0;

                    return (
                      <motion.tr
                        key={client._id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.04 }}
                        onClick={() => checkAndSetAudit(client)}
                        className="border-t border-border hover:bg-secondary/50 transition-colors cursor-pointer"
                      >
                        <td className="px-4 py-3">
                          <div className="font-medium text-foreground max-w-[200px] truncate">{client.name}</div>
                          {client.phone && <div className="text-xs text-muted-foreground/70 mt-0.5">{client.phone}</div>}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground text-xs max-w-[160px] truncate">{client.location}</td>
                        <td className="px-4 py-3 text-muted-foreground text-xs">{client.country || 'Unknown'}</td>
                        <td className="px-4 py-3 text-xs">
                          {client.site && client.site !== "N/A" ? (
                            <span className="text-primary truncate block max-w-[140px]">{client.site}</span>
                          ) : (
                            <span className="text-muted-foreground/50">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground text-xs">{client.type}</td>
                        <td className="px-4 py-3">
                          <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded-full border ${
                            score >= 80
                              ? "bg-green-500/30 text-green-700 dark:text-green-400 border-green-500/40 dark:border-green-500/30"
                              : score >= 60
                              ? "bg-yellow-500/30 text-yellow-700 dark:text-yellow-400 border-yellow-500/40 dark:border-yellow-500/30"
                              : "bg-red-500/30 text-red-700 dark:text-red-400 border-red-500/40 dark:border-red-500/30"
                          }`}>
                            {score > 0 ? score : '—'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          {client.hasAudit
                            ? <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400 mx-auto" />
                            : <span className="text-muted-foreground/50 text-xs">Not audited</span>}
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

  // Default view: date-wise audit folders!
  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-foreground" style={{ fontFamily: "Orbitron, sans-serif" }}>
            Audit Dashboard
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {totalLeads} businesses across {totalSessions} sessions
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <div className="relative flex-1 sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search businesses, country, city..."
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
          <GlowButton variant="secondary" onClick={loadGroupedLeads}>
            <RefreshCw className="w-4 h-4" /> Refresh
          </GlowButton>
        </div>
      </div>

      {/* Error message */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-red-400 text-sm">
          ⚠️ {error}
        </div>
      )}

      {/* No data */}
      {dateKeys.length === 0 ? (
        <GlassCard className="p-16 text-center">
          <Globe className="w-16 h-16 text-purple-400/30 mx-auto mb-4" />
          <p className="text-muted-foreground font-medium">No audit sessions yet</p>
          <p className="text-muted-foreground/70 text-sm mt-2 max-w-md mx-auto">
            Scrape some leads and run audits to get started!
          </p>
        </GlassCard>
      ) : (
        <div className="space-y-8">
          {/* Date-wise groups */}
          {dateKeys.map((dateKey, dateIndex) => {
            const sessions = filteredDateGrouped[dateKey];
            return (
              <div key={dateKey} className="space-y-4">
                <div className="flex items-center gap-3">
                  <h2 className="text-lg font-semibold text-foreground">{dateKey}</h2>
                  <div className="h-px bg-border flex-1" />
                  <span className="text-xs text-muted-foreground">{sessions.length} sessions</span>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {sessions.map((session, sessionIndex) => {
                    const clients = session.clients || [];
                    const audited = clients.filter(c => c.hasAudit).length;
                    const hotCount = clients.filter(c => (c.score || 0) >= 80).length;
                    const isNew = isNewAuditSession(session.scrapeDate);

                    return (
                      <motion.div
                        key={`${dateKey}-${sessionIndex}`}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: (dateIndex * 0.05) + (sessionIndex * 0.03) }}
                      >
                        <GlassCard
                          className="p-6 cursor-pointer hover:bg-secondary/50 transition-all group relative"
                          onClick={() => {
                            setSelectedDate(dateKey);
                            setSelectedSession(session);
                          }}
                        >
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
                              {clients.length} {clients.length === 1 ? 'business' : 'businesses'}
                            </span>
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
