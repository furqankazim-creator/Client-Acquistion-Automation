import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  Folder, FolderOpen, ArrowLeft, Globe, MapPin, Phone, Mail,
  Building2, Users, Star, CheckCircle, Loader2,
  RefreshCw, TrendingUp, AlertTriangle, Lightbulb, ExternalLink,
  Building,
} from 'lucide-react';
import { GlassCard, GlowButton, cn } from '../../utils/helpers';
import { crmAPI } from '../../services/api';

// No demo data — CRM shows only real scraped & audited clients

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

// ── Main component ───────────────────────────────────────────────────────────
export default function CRMView() {
  const [grouped, setGrouped] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Navigation state
  const [selectedCountry, setSelectedCountry] = useState(null);
  const [selectedCity, setSelectedCity] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [selectedClient, setSelectedClient] = useState(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await crmAPI.getClients();
      const realGrouped = res.data.grouped || {};
      setGrouped(realGrouped);
    } catch (err) {
      console.error('CRM fetch error:', err);
      setError(err.response?.data?.message || err.message || 'Failed to load CRM data');
      setGrouped({});
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  // Helper to get country stats (sums across every city → category → batch)
  const getCountryStats = (countryKey) => {
    const countryData = grouped[countryKey] || {};
    let totalClients = 0;
    let totalAudited = 0;

    Object.values(countryData).forEach(cityData => {
      Object.values(cityData).forEach(categoryData => {
        Object.values(categoryData).forEach(batchData => {
          const clients = batchData.clients || [];
          totalClients += clients.length;
          totalAudited += clients.filter(c => c.hasAudit).length;
        });
      });
    });

    return { totalClients, totalAudited };
  };

  // Helper to get stats for one city within a country
  const getCityStats = (countryKey, cityKey) => {
    const cityData = (grouped[countryKey] || {})[cityKey] || {};
    let totalClients = 0;
    let totalAudited = 0;

    Object.values(cityData).forEach(categoryData => {
      Object.values(categoryData).forEach(batchData => {
        const clients = batchData.clients || [];
        totalClients += clients.length;
        totalAudited += clients.filter(c => c.hasAudit).length;
      });
    });

    return { totalClients, totalAudited };
  };

  // ── Loading ────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <span className="text-sm">Loading CRM…</span>
        </div>
      </div>
    );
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
            <ArrowLeft className="w-4 h-4" /> {selectedCity} · {selectedCategory} - Folder {selectedBatch}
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
                className="flex items-center gap-1.5 text-xs text-primary hover:text-purple-300 transition-colors border border-purple-500/30 rounded-lg px-3 py-2">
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
                    <div key={i} className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-200 text-sm">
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
                    <div key={i} className="p-3 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-800 dark:text-cyan-200 text-sm">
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

  // ── Batch → Client list ────────────────────────────────────────────────────
  if (selectedBatch && selectedCategory && selectedCity && selectedCountry) {
    const countryData = grouped[selectedCountry] || {};
    const cityData = countryData[selectedCity] || {};
    const categoryData = cityData[selectedCategory] || {};
    const batchData = categoryData[selectedBatch] || {};
    const clients = batchData.clients || [];

    return (
      <div className="p-6 space-y-6">
        {/* Breadcrumb */}
        <div className="flex items-center gap-3">
          <button onClick={() => setSelectedBatch(null)}
            className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors text-sm">
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
          <h1 className="text-xl font-bold text-foreground" style={{ fontFamily: "Orbitron, sans-serif" }}>
            {selectedCity} · {selectedCategory} - Folder {selectedBatch}
          </h1>
          <span className="text-xs text-muted-foreground/70 bg-secondary px-2 py-0.5 rounded-full">{clients.length} clients</span>
          {batchData.scrapeDate && (
            <span className="text-xs text-gray-600/70 bg-gray-500/10 px-2 py-0.5 rounded-full">
              {batchData.scrapeDate} {batchData.scrapeTime || ''}
            </span>
          )}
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
                    {["Company", "Location", "Country", "Scraped", "Website", "Type", "Score", "Audit", "Follow-up", "Meeting"].map(h => (
                      <th key={h} className="px-4 py-3 text-left text-xs text-muted-foreground font-medium whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {clients.map((c, i) => {
                    const score = c.audit
                      ? Math.round((c.audit.speed + c.audit.seo + c.audit.mobile + c.audit.security) / 4)
                      : c.score || 0;
                    return (
                      <motion.tr
                        key={c._id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.04 }}
                        onClick={() => setSelectedClient(c)}
                        className="border-t border-border hover:bg-secondary/50 transition-colors cursor-pointer"
                      >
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

  // ── Country → City → Category → Batch grid ────────────────────────────────
  if (selectedCategory && selectedCity && selectedCountry) {
    const countryData = grouped[selectedCountry] || {};
    const cityData = countryData[selectedCity] || {};
    const categoryData = cityData[selectedCategory] || {};
    const batchKeys = Object.keys(categoryData).sort((a, b) => parseInt(b) - parseInt(a));

    return (
      <div className="p-6 space-y-6">
        {/* Breadcrumb */}
        <div className="flex items-center gap-3">
          <button onClick={() => setSelectedCategory(null)}
            className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors text-sm">
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
          <h1 className="text-xl font-bold text-foreground" style={{ fontFamily: "Orbitron, sans-serif" }}>
            <Folder className="w-5 h-5 inline mr-2" /> {selectedCity} · {selectedCategory}
          </h1>
        </div>

        {batchKeys.length === 0 ? (
          <GlassCard className="p-16 text-center">
            <Folder className="w-16 h-16 text-purple-400/30 mx-auto mb-4" />
            <p className="text-muted-foreground font-medium">No scrape batches yet</p>
          </GlassCard>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {batchKeys.map((batchKey, i) => {
              const batchData = categoryData[batchKey];
              const clients = batchData.clients || [];
              const audited = clients.filter(c => c.hasAudit).length;
              const hotCount = clients.filter(c => (c.score || 0) >= 80).length;

              return (
                <motion.div
                  key={batchKey}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.06 }}
                >
                  <GlassCard
                    className="p-6 cursor-pointer hover:bg-secondary/50 transition-all group"
                    onClick={() => setSelectedBatch(batchKey)}
                  >
                    <div className="flex items-start justify-between">
                      <Folder className="w-12 h-12 text-primary mb-3 transition-colors" />
                      <span className="text-xs px-2 py-1 rounded-full bg-purple-500/20 text-purple-700 dark:text-purple-400 font-bold">
                        {batchKey}
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-foreground truncate">
                      {selectedCategory} - Folder {batchKey}
                    </h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      {clients.length} client{clients.length !== 1 ? "s" : ""}
                    </p>
                    <div className="flex gap-2 mt-3 flex-wrap">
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
                      {batchData.scrapeDate && (
                        <span className="text-xs px-1.5 py-0.5 rounded bg-gray-500/10 text-gray-700 dark:text-gray-400 border border-gray-500/20">
                          {batchData.scrapeDate}
                        </span>
                      )}
                    </div>
                  </GlassCard>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ── Country → City grid ──────────────────────────────────────────────────────
  if (selectedCountry && !selectedCity) {
    const countryData = grouped[selectedCountry] || {};
    const cityKeys = Object.keys(countryData);
    const { totalClients, totalAudited } = getCountryStats(selectedCountry);

    return (
      <div className="p-6 space-y-6">
        {/* Breadcrumb */}
        <div className="flex items-center gap-3">
          <button onClick={() => setSelectedCountry(null)}
            className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors text-sm">
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
          <h1 className="text-xl font-bold text-foreground" style={{ fontFamily: "Orbitron, sans-serif" }}>
            <Globe className="w-5 h-5 inline mr-2" /> {selectedCountry}
          </h1>
          <span className="text-xs text-muted-foreground/70 bg-secondary px-2 py-0.5 rounded-full">{totalClients} clients</span>
          <span className="text-xs text-cyan-600/70 bg-cyan-500/10 px-2 py-0.5 rounded-full">{totalAudited} audited</span>
        </div>

        {cityKeys.length === 0 ? (
          <GlassCard className="p-16 text-center">
            <Building className="w-16 h-16 text-purple-400/30 mx-auto mb-4" />
            <p className="text-muted-foreground font-medium">No cities for this country yet</p>
          </GlassCard>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {cityKeys.map((key, i) => {
              const { totalClients: cityTotalClients, totalAudited: cityTotalAudited } = getCityStats(selectedCountry, key);
              const categoryCount = Object.keys(countryData[key] || {}).length;

              return (
                <motion.div
                  key={key}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.06 }}
                >
                  <GlassCard
                    className="p-6 cursor-pointer hover:bg-secondary/50 transition-all group"
                    onClick={() => setSelectedCity(key)}
                  >
                    <Building className="w-12 h-12 text-primary mb-3 transition-colors" />
                    <h3 className="text-base font-semibold text-foreground truncate">{key}</h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      {cityTotalClients} client{cityTotalClients !== 1 ? "s" : ""}
                    </p>
                    <div className="flex gap-2 mt-3 flex-wrap">
                      <span className="text-xs px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/20">
                        {categoryCount} categor{categoryCount !== 1 ? "ies" : "y"}
                      </span>
                      {cityTotalAudited > 0 && (
                        <span className="text-xs px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-700 dark:text-cyan-400 border border-cyan-500/20">
                          {cityTotalAudited} audited
                        </span>
                      )}
                    </div>
                  </GlassCard>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ── Country → City → Category grid ────────────────────────────────────────
  if (selectedCity && selectedCountry) {
    const countryData = grouped[selectedCountry] || {};
    const cityData = countryData[selectedCity] || {};
    const categoryKeys = Object.keys(cityData);
    const { totalClients, totalAudited } = getCityStats(selectedCountry, selectedCity);

    return (
      <div className="p-6 space-y-6">
        {/* Breadcrumb */}
        <div className="flex items-center gap-3">
          <button onClick={() => setSelectedCity(null)}
            className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors text-sm">
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
          <h1 className="text-xl font-bold text-foreground" style={{ fontFamily: "Orbitron, sans-serif" }}>
            <Building className="w-5 h-5 inline mr-2" /> {selectedCity}, {selectedCountry}
          </h1>
          <span className="text-xs text-muted-foreground/70 bg-secondary px-2 py-0.5 rounded-full">{totalClients} clients</span>
          <span className="text-xs text-cyan-600/70 bg-cyan-500/10 px-2 py-0.5 rounded-full">{totalAudited} audited</span>
        </div>

        {categoryKeys.length === 0 ? (
          <GlassCard className="p-16 text-center">
            <Folder className="w-16 h-16 text-purple-400/30 mx-auto mb-4" />
            <p className="text-muted-foreground font-medium">No categories for this city yet</p>
          </GlassCard>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {categoryKeys.map((key, i) => {
              const categoryData = cityData[key];
              // Calculate total clients for this category
              let categoryTotalClients = 0;
              Object.values(categoryData).forEach(batchData => {
                categoryTotalClients += (batchData.clients || []).length;
              });

              return (
                <motion.div
                  key={key}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.06 }}
                >
                  <GlassCard
                    className="p-6 cursor-pointer hover:bg-secondary/50 transition-all group"
                    onClick={() => setSelectedCategory(key)}
                  >
                    <Folder className="w-12 h-12 text-primary mb-3 transition-colors" />
                    <h3 className="text-base font-semibold text-foreground truncate">{key}</h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      {categoryTotalClients} client{categoryTotalClients !== 1 ? "s" : ""}
                    </p>
                    <div className="flex gap-2 mt-3 flex-wrap">
                      <span className="text-xs px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/20">
                        {Object.keys(categoryData).length} batches
                      </span>
                    </div>
                  </GlassCard>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ── Country grid (default view) ─────────────────────────────────────────────
  const countryKeys = Object.keys(grouped);
  const total = countryKeys.reduce((sum, countryKey) => {
    const { totalClients } = getCountryStats(countryKey);
    return sum + totalClients;
  }, 0);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground" style={{ fontFamily: "Orbitron, sans-serif" }}>
            CRM
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {total} clients across {countryKeys.length} countr{countryKeys.length !== 1 ? "ies" : "y"}
          </p>
        </div>
        <GlowButton variant="secondary" onClick={fetchData}>
          <RefreshCw className="w-4 h-4" /> Refresh
        </GlowButton>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-red-400 text-sm">
          ⚠️ {error}
        </div>
      )}

      {countryKeys.length === 0 ? (
        <GlassCard className="p-16 text-center">
          <Globe className="w-16 h-16 text-purple-400/30 mx-auto mb-4" />
          <p className="text-muted-foreground font-medium">No CRM clients yet</p>
          <p className="text-muted-foreground/70 text-sm mt-2 max-w-md mx-auto">
            Scrape leads using the Scraper page. The system will automatically audit each lead and save them to CRM.
          </p>
        </GlassCard>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {countryKeys.map((key, i) => {
            const { totalClients, totalAudited } = getCountryStats(key);
            return (
              <motion.div
                key={key}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.06 }}
              >
                <GlassCard
                  className="p-6 cursor-pointer hover:bg-secondary/50 transition-all group"
                  onClick={() => setSelectedCountry(key)}
                >
                  <Globe className="w-12 h-12 text-primary mb-3 transition-colors" />
                  <h3 className="text-base font-semibold text-foreground truncate">{key}</h3>
                  <p className="text-sm text-muted-foreground mt-1">
                    {totalClients} client{totalClients !== 1 ? "s" : ""}
                  </p>
                  <div className="flex gap-2 mt-3 flex-wrap">
                    {totalAudited > 0 && (
                      <span className="text-xs px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-700 dark:text-cyan-400 border border-cyan-500/20">
                        {totalAudited} audited
                      </span>
                    )}
                  </div>
                </GlassCard>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
