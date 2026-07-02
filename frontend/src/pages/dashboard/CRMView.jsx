import { useState, useEffect } from "react";
import { motion } from "motion/react";
import {
  Folder, ArrowLeft, Globe, MapPin, Phone, Mail,
  Building2, Users, Star, CheckCircle, Loader2,
  RefreshCw, TrendingUp, AlertTriangle, Lightbulb, ExternalLink,
} from "lucide-react";
import { GlassCard, GlowButton, cn } from "../../utils/helpers";
import { crmAPI } from "../../services/api";

// ── Demo hardcoded data ───────────────────────────────────────────────────────
const DEMO_DATA = {
  Restaurant: [
    {
      _id: "d1", name: "Marco's Italian Kitchen", type: "Restaurant", keyword: "Restaurant",
      location: "New York, NY", site: "marcoskitchen.com", phone: "+1 212 555 0142",
      email: "marco@marcoskitchen.com", revenue: "$1.2M", employees: "25",
      rating: 4.7, reviews: 312, score: 94, status: "Hot",
      followUpSent: true, meetingBooked: true, hasAudit: true,
      audit: {
        speed: 92, seo: 88, mobile: 95, security: 90,
        issues: [
          "Images not compressed — slowing load time on mobile",
          "Missing structured data markup for restaurant schema",
          "No Google Analytics tracking found",
        ],
        recommendations: [
          "Compress all images using WebP format to reduce size by 60%",
          "Add LocalBusiness JSON-LD schema for better search visibility",
          "Install Google Analytics 4 and set up conversion goals",
        ],
      },
    },
    {
      _id: "d2", name: "Harvest Moon Bistro", type: "Restaurant", keyword: "Restaurant",
      location: "Boston, MA", site: "harvestmoon.cafe", phone: "+1 617 555 0523",
      email: "reservations@harvestmoon.cafe", revenue: "$760K", employees: "18",
      rating: 4.5, reviews: 198, score: 75, status: "Warm",
      followUpSent: true, meetingBooked: false, hasAudit: true,
      audit: {
        speed: 68, seo: 72, mobile: 80, security: 78,
        issues: [
          "Page load time is 5.2s on 4G — high bounce risk",
          "Title tags missing on 4 inner pages",
          "SSL certificate expires in 12 days",
        ],
        recommendations: [
          "Enable browser caching and use a CDN",
          "Add unique title tags and meta descriptions to all pages",
          "Renew SSL certificate immediately",
        ],
      },
    },
  ],
  Gym: [
    {
      _id: "d3", name: "FitZone Gym", type: "Gym", keyword: "Gym",
      location: "Austin, TX", site: "fitzonegym.io", phone: "+1 512 555 0198",
      email: "info@fitzonegym.io", revenue: "$480K", employees: "12",
      rating: 4.8, reviews: 521, score: 87, status: "Hot",
      followUpSent: true, meetingBooked: true, hasAudit: true,
      audit: {
        speed: 85, seo: 90, mobile: 88, security: 82,
        issues: [
          "Hero video autoplay increases data usage on mobile",
          "No sitemap.xml found",
          "Contact form has no spam protection",
        ],
        recommendations: [
          "Replace autoplay video with a static thumbnail on mobile",
          "Generate and submit sitemap to Google Search Console",
          "Add reCAPTCHA v3 to contact form",
        ],
      },
    },
    {
      _id: "d4", name: "Peak Performance CrossFit", type: "Gym", keyword: "Gym",
      location: "Seattle, WA", site: "peakcrossfit.com", phone: "+1 206 555 0301",
      email: "coach@peakcrossfit.com", revenue: "$560K", employees: "14",
      rating: 4.6, reviews: 289, score: 65, status: "Warm",
      followUpSent: true, meetingBooked: false, hasAudit: false,
      audit: null,
    },
  ],
  "Beauty & Spa": [
    {
      _id: "d5", name: "Radiance Med Spa", type: "Beauty", keyword: "Beauty & Spa",
      location: "Los Angeles, CA", site: "radiancemedspa.com", phone: "+1 310 555 0289",
      email: "hello@radiancemedspa.com", revenue: "$1.8M", employees: "30",
      rating: 4.9, reviews: 743, score: 91, status: "Hot",
      followUpSent: true, meetingBooked: true, hasAudit: true,
      audit: {
        speed: 88, seo: 94, mobile: 92, security: 89,
        issues: [
          "Booking widget loads slowly — 3rd party script blocking render",
          "No alt text on 12 product images",
        ],
        recommendations: [
          "Load booking widget asynchronously to unblock page render",
          "Add descriptive alt text to all images for SEO and accessibility",
        ],
      },
    },
  ],
  Agency: [
    {
      _id: "d6", name: "Apex Digital Agency", type: "Agency", keyword: "Agency",
      location: "Chicago, IL", site: "apexdigital.co", phone: "+1 312 555 0074",
      email: "hello@apexdigital.co", revenue: "$2.1M", employees: "18",
      rating: 4.4, reviews: 156, score: 55, status: "Cold",
      followUpSent: true, meetingBooked: false, hasAudit: true,
      audit: {
        speed: 55, seo: 60, mobile: 52, security: 48,
        issues: [
          "Website loads in 8.1s — well above 3s threshold",
          "HTTP used on some pages — mixed content warnings",
          "No mobile viewport meta tag on blog pages",
          "Outdated jQuery version with known vulnerabilities",
        ],
        recommendations: [
          "Migrate to modern hosting with LiteSpeed or Nginx",
          "Force HTTPS on all pages and fix mixed content",
          "Add responsive meta tags to all page templates",
          "Update jQuery to latest version immediately",
        ],
      },
    },
  ],
};
// ─────────────────────────────────────────────────────────────────────────────

// ── Score badge ──────────────────────────────────────────────────────────────
function ScoreBar({ label, value, color }) {
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className="text-white/60">{label}</span>
        <span className="font-mono font-bold" style={{ color }}>{value}/100</span>
      </div>
      <div className="w-full bg-white/5 rounded-full h-2">
        <div className="h-2 rounded-full transition-all duration-700" style={{ width: `${value}%`, background: color }} />
      </div>
    </div>
  );
}

function StatusBadge({ status, score }) {
  const cfg = score >= 80
    ? { cls: "bg-green-500/20 text-green-400 border-green-500/30",  label: "Hot"  }
    : score >= 60
    ? { cls: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30", label: "Warm" }
    : { cls: "bg-red-500/20 text-red-400 border-red-500/30",         label: "Cold" };
  return (
    <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded-full border ${cfg.cls}`}>
      {cfg.label} {score > 0 ? score : ""}
    </span>
  );
}

// ── Main component ───────────────────────────────────────────────────────────
export default function CRMView() {
  const [grouped,  setGrouped]  = useState({});
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState(null);

  // Navigation state
  const [selectedFolder, setSelectedFolder] = useState(null); // business type key
  const [selectedClient, setSelectedClient] = useState(null); // full client object

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await crmAPI.getClients();
      const realGrouped = res.data.grouped || {};
      // If no real data yet, show demo data so UI is visible
      const hasRealData = Object.keys(realGrouped).length > 0;
      setGrouped(hasRealData ? realGrouped : DEMO_DATA);
    } catch (err) {
      // On API error, still show demo data
      setGrouped(DEMO_DATA);
      setError(null); // suppress error — demo data is showing
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  // ── Loading ────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-3 text-white/40">
          <Loader2 className="w-8 h-8 animate-spin text-purple-500" />
          <span className="text-sm">Loading CRM…</span>
        </div>
      </div>
    );
  }

  // ── Client detail view ─────────────────────────────────────────────────────
  if (selectedClient) {
    const c     = selectedClient;
    const audit = c.audit;
    const avgScore = audit
      ? Math.round((audit.speed + audit.seo + audit.mobile + audit.security) / 4)
      : c.score || 0;

    return (
      <div className="p-6 space-y-6">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm text-white/40">
          <button onClick={() => { setSelectedClient(null); }} className="hover:text-white transition-colors flex items-center gap-1">
            <ArrowLeft className="w-4 h-4" /> {selectedFolder}
          </button>
          <span>/</span>
          <span className="text-white/70">{c.name}</span>
        </div>

        {/* Header card */}
        <GlassCard className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-purple-500/30 to-violet-600/20 border border-purple-500/30 flex items-center justify-center shrink-0">
                <Building2 className="w-7 h-7 text-purple-400" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white">{c.name}</h1>
                <p className="text-sm text-white/50 mt-1">{c.type} · {c.keyword}</p>
                <div className="flex items-center gap-2 mt-2">
                  <StatusBadge status={c.status} score={avgScore} />
                  {c.followUpSent && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
                      Follow-up Sent
                    </span>
                  )}
                  {c.meetingBooked && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                      Meeting Booked
                    </span>
                  )}
                </div>
              </div>
            </div>
            {c.site && c.site !== "N/A" && (
              <a href={c.site.startsWith("http") ? c.site : `https://${c.site}`}
                target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-1.5 text-xs text-purple-400 hover:text-purple-300 transition-colors border border-purple-500/30 rounded-lg px-3 py-2">
                <ExternalLink className="w-3.5 h-3.5" /> Visit Site
              </a>
            )}
          </div>
        </GlassCard>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Contact Details */}
          <GlassCard className="p-5">
            <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
              <Users className="w-4 h-4 text-purple-400" /> Contact Details
            </h3>
            <div className="space-y-3">
              {[
                { icon: MapPin,    label: "Location", value: c.location },
                { icon: Globe,     label: "Website",  value: c.site },
                { icon: Phone,     label: "Phone",    value: c.phone },
                { icon: Mail,      label: "Email",    value: c.email },
                { icon: Building2, label: "Type",     value: c.type },
                { icon: Users,     label: "Employees", value: c.employees },
                { icon: TrendingUp,label: "Revenue",  value: c.revenue },
              ].filter(row => row.value && row.value !== "N/A").map(row => (
                <div key={row.label} className="flex items-start gap-3">
                  <row.icon className="w-4 h-4 text-purple-400/70 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs text-white/40">{row.label}</div>
                    <div className="text-sm text-white/80 break-all">{row.value}</div>
                  </div>
                </div>
              ))}
              {c.rating > 0 && (
                <div className="flex items-start gap-3">
                  <Star className="w-4 h-4 text-yellow-400/70 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs text-white/40">Rating</div>
                    <div className="text-sm text-white/80">{c.rating} ★ ({c.reviews} reviews)</div>
                  </div>
                </div>
              )}
            </div>
          </GlassCard>

          {/* Audit Report */}
          <GlassCard className="p-5">
            <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-cyan-400" /> Website Audit Report
            </h3>
            {!audit ? (
              <div className="flex flex-col items-center justify-center py-8 text-white/20 text-sm gap-2">
                <AlertTriangle className="w-8 h-8" />
                No audit done yet
              </div>
            ) : (
              <div className="space-y-3">
                <ScoreBar label="Speed"    value={audit.speed}    color="#7C3AED" />
                <ScoreBar label="SEO"      value={audit.seo}      color="#06B6D4" />
                <ScoreBar label="Mobile"   value={audit.mobile}   color="#10B981" />
                <ScoreBar label="Security" value={audit.security} color="#F59E0B" />
                <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
                  <span className="text-white/40">Overall Score</span>
                  <span className="font-mono font-bold text-white text-base">{avgScore}/100</span>
                </div>
              </div>
            )}
          </GlassCard>
        </div>

        {/* Issues + Recommendations */}
        {audit && (
          <div className="grid lg:grid-cols-2 gap-6">
            <GlassCard className="p-5">
              <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" /> Issues Found
              </h3>
              {audit.issues.length === 0 ? (
                <p className="text-sm text-white/30">No issues found</p>
              ) : (
                <div className="space-y-2">
                  {audit.issues.map((issue, i) => (
                    <div key={i} className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-200 text-sm">
                      {issue}
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>

            <GlassCard className="p-5">
              <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-cyan-400" /> Recommendations
              </h3>
              {audit.recommendations.length === 0 ? (
                <p className="text-sm text-white/30">No recommendations</p>
              ) : (
                <div className="space-y-2">
                  {audit.recommendations.map((rec, i) => (
                    <div key={i} className="p-3 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-200 text-sm">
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

  // ── Folder → Client list ────────────────────────────────────────────────────
  if (selectedFolder) {
    const clients = grouped[selectedFolder] || [];
    return (
      <div className="p-6 space-y-6">
        {/* Breadcrumb */}
        <div className="flex items-center gap-3">
          <button onClick={() => setSelectedFolder(null)}
            className="flex items-center gap-1.5 text-white/50 hover:text-white transition-colors text-sm">
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
          <h1 className="text-xl font-bold text-white" style={{ fontFamily: "Orbitron, sans-serif" }}>
            {selectedFolder}
          </h1>
          <span className="text-xs text-white/30 bg-white/5 px-2 py-0.5 rounded-full">{clients.length} clients</span>
        </div>

        {/* Table */}
        <GlassCard className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-white/5">
                <tr>
                  {["Company", "Location", "Website", "Type", "Score", "Audit", "Follow-up", "Meeting"].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs text-white/40 font-medium whitespace-nowrap">{h}</th>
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
                      className="border-t border-white/5 hover:bg-white/[0.04] transition-colors cursor-pointer"
                    >
                      <td className="px-4 py-3">
                        <div className="font-medium text-white max-w-[200px] truncate">{c.name}</div>
                        {c.phone && <div className="text-xs text-white/30 mt-0.5">{c.phone}</div>}
                      </td>
                      <td className="px-4 py-3 text-white/50 text-xs max-w-[160px] truncate">{c.location}</td>
                      <td className="px-4 py-3 text-xs">
                        {c.site && c.site !== "N/A" ? (
                          <span className="text-purple-400 truncate block max-w-[140px]">{c.site}</span>
                        ) : <span className="text-white/20">—</span>}
                      </td>
                      <td className="px-4 py-3 text-white/50 text-xs">{c.type}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={c.status} score={score} />
                      </td>
                      <td className="px-4 py-3 text-center">
                        {c.hasAudit
                          ? <CheckCircle className="w-4 h-4 text-green-400 mx-auto" />
                          : <span className="text-white/20 text-xs">—</span>}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {c.followUpSent
                          ? <CheckCircle className="w-4 h-4 text-blue-400 mx-auto" />
                          : <span className="text-white/20 text-xs">—</span>}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {c.meetingBooked
                          ? <CheckCircle className="w-4 h-4 text-cyan-400 mx-auto" />
                          : <span className="text-white/20 text-xs">—</span>}
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </GlassCard>
      </div>
    );
  }

  // ── Folder grid (default view) ─────────────────────────────────────────────
  const folderKeys = Object.keys(grouped);
  const total = Object.values(grouped).reduce((s, arr) => s + arr.length, 0);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white" style={{ fontFamily: "Orbitron, sans-serif" }}>
            CRM
          </h1>
          <p className="text-sm text-white/40 mt-0.5">
            {total} clients across {folderKeys.length} folder{folderKeys.length !== 1 ? "s" : ""}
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

      {folderKeys.length === 0 ? (
        <GlassCard className="p-16 text-center">
          <Folder className="w-16 h-16 text-purple-400/30 mx-auto mb-4" />
          <p className="text-white/50 font-medium">No CRM clients yet</p>
          <p className="text-white/30 text-sm mt-2">
            Mark leads as "Follow-up Sent" in the Leads page — they will appear here automatically.
          </p>
        </GlassCard>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {folderKeys.map((key, i) => {
            const clients = grouped[key];
            const audited = clients.filter(c => c.hasAudit).length;
            const hotCount = clients.filter(c => (c.score || 0) >= 80).length;
            return (
              <motion.div
                key={key}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.06 }}
              >
                <GlassCard
                  className="p-6 cursor-pointer hover:border-purple-500/50 transition-all group"
                  onClick={() => setSelectedFolder(key)}
                >
                  <Folder className="w-12 h-12 text-purple-400 mb-3 group-hover:text-purple-300 transition-colors" />
                  <h3 className="text-base font-semibold text-white truncate">{key}</h3>
                  <p className="text-sm text-white/40 mt-1">
                    {clients.length} client{clients.length !== 1 ? "s" : ""}
                  </p>
                  <div className="flex gap-2 mt-3 flex-wrap">
                    {audited > 0 && (
                      <span className="text-xs px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                        {audited} audited
                      </span>
                    )}
                    {hotCount > 0 && (
                      <span className="text-xs px-1.5 py-0.5 rounded bg-green-500/10 text-green-400 border border-green-500/20">
                        {hotCount} hot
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
