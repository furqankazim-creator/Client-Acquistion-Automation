import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Search, CheckCircle, Globe, Calendar, Clock, Mail, MessageCircle,
  X, MapPin, Phone, Building2, Star, ChevronDown, Loader2,
  RefreshCw, Send, Sparkles, ExternalLink, Activity,
} from "lucide-react";
import { cn, GlowButton, GlassCard, ScoreBadge } from "../../utils/helpers";
import { leadsAPI } from "../../services/api";

const PIPELINE_STAGES = [
  'New Lead', 'Contacted', 'Meeting Booked', 'Discovery',
  'Proposal Sent', 'Negotiation', 'Closed Won', 'Closed Lost',
];

const OUTREACH_STAGES = [
  'First touch — cold, never contacted',
  'Follow-up #1 — no reply yet',
  'Follow-up #2 — adding value',
  'Re-engagement — went cold',
];

function StageColor(stage) {
  const map = {
    'New Lead':      'bg-blue-500/20 text-blue-400 border-blue-500/30',
    'Contacted':     'bg-purple-500/20 text-purple-400 border-purple-500/30',
    'Meeting Booked':'bg-cyan-500/20 text-cyan-400 border-cyan-500/30',
    'Discovery':     'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
    'Proposal Sent': 'bg-orange-500/20 text-orange-400 border-orange-500/30',
    'Negotiation':   'bg-pink-500/20 text-pink-400 border-pink-500/30',
    'Closed Won':    'bg-green-500/20 text-green-400 border-green-500/30',
    'Closed Lost':   'bg-red-500/20 text-red-400 border-red-500/30',
  };
  return map[stage] || 'bg-white/10 text-white/50 border-white/20';
}

// ── Lead Detail Panel ─────────────────────────────────────────────────────────
function LeadDetailPanel({ lead, onClose, onUpdate }) {
  const [tab, setTab] = useState('overview'); // overview | email | activity
  const [stage, setStage] = useState(lead.pipelineStage || 'New Lead');
  const [nextAction, setNextAction] = useState(lead.nextAction || '');
  const [lossReason, setLossReason] = useState(lead.lossReason || '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // Email compose
  const [outreachStage, setOutreachStage] = useState(OUTREACH_STAGES[0]);
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [composing, setComposing] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await leadsAPI.updateLead(lead._id, { pipelineStage: stage, nextAction, lossReason });
      await leadsAPI.addActivity(lead._id, 'stage_change', `Moved to ${stage}`);
      onUpdate(updated.data.lead);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) { console.error(e); }
    setSaving(false);
  };

  const handleCompose = async () => {
    setComposing(true);
    setEmailBody(''); setEmailSubject('');
    try {
      const res = await leadsAPI.composeEmail(lead._id, outreachStage);
      setEmailSubject(res.data.subject);
      setEmailBody(res.data.body);
    } catch (e) { setEmailBody('Failed to generate email. Please try again.'); }
    setComposing(false);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(`Subject: ${emailSubject}\n\n${emailBody}`);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };

  const score = lead.score || 0;
  const scoreColor = score >= 80 ? 'text-green-400' : score >= 60 ? 'text-yellow-400' : 'text-red-400';

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
        transition={{ type: 'spring', damping: 28, stiffness: 280 }}
        className="relative w-full max-w-lg bg-[#0D1235] border-l border-white/10 flex flex-col h-full overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="p-5 border-b border-white/8 flex items-start justify-between shrink-0">
          <div>
            <h2 className="text-base font-bold text-white truncate max-w-xs">{lead.name}</h2>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <span className={cn('text-xs px-2 py-0.5 rounded-full border font-mono', StageColor(stage))}>{stage}</span>
              <ScoreBadge score={score} hasAudit={lead.hasAudit} />
              {lead.site && lead.site !== 'N/A' && (
                <a href={lead.site.startsWith('http') ? lead.site : `https://${lead.site}`}
                  target="_blank" rel="noopener noreferrer"
                  className="text-purple-400 hover:text-purple-300 transition-colors">
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
          <button onClick={onClose} className="text-white/30 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-white/8 shrink-0">
          {[['overview','Overview'],['email','Compose Email'],['activity','Activity']].map(([id, label]) => (
            <button key={id} onClick={() => setTab(id)}
              className={cn('flex-1 py-2.5 text-xs font-medium transition-colors',
                tab === id ? 'text-purple-400 border-b-2 border-purple-500' : 'text-white/40 hover:text-white/70')}>
              {label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">

          {/* ── Overview tab ── */}
          {tab === 'overview' && (
            <>
              {/* Source */}
              <div className="text-xs text-white/30 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5" />
                Source: Google Maps · {lead.keyword || lead.type}
                {lead.site && lead.site !== 'N/A' && (
                  <a href={lead.site.startsWith('http') ? lead.site : `https://${lead.site}`}
                    target="_blank" rel="noopener noreferrer"
                    className="text-purple-400 hover:underline ml-1">view ↗</a>
                )}
              </div>

              {/* Contact info */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  [MapPin, lead.location],
                  [Phone, lead.phone],
                  [Mail, lead.email],
                  [Building2, lead.type],
                ].filter(([,v]) => v && v !== 'N/A').map(([Icon, val], i) => (
                  <div key={i} className="flex items-start gap-2 text-white/60">
                    <Icon className="w-3.5 h-3.5 text-purple-400/60 mt-0.5 shrink-0" />
                    <span className="truncate">{val}</span>
                  </div>
                ))}
                {lead.rating > 0 && (
                  <div className="flex items-center gap-1.5 text-white/60">
                    <Star className="w-3.5 h-3.5 text-yellow-400/60 shrink-0" />
                    <span>{lead.rating} ★ ({lead.reviews} reviews)</span>
                  </div>
                )}
              </div>

              {/* Pipeline stage */}
              <div>
                <label className="text-xs text-white/40 block mb-1.5">Pipeline Stage</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {PIPELINE_STAGES.map(s => (
                    <button key={s} onClick={() => setStage(s)}
                      className={cn('text-xs px-3 py-2 rounded-lg border text-left transition-all',
                        stage === s ? StageColor(s) + ' border-opacity-60' : 'bg-white/[0.03] border-white/8 text-white/50 hover:bg-white/[0.06]')}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              {/* Next action + loss reason */}
              <div>
                <label className="text-xs text-white/40 block mb-1">Next Action</label>
                <input value={nextAction} onChange={e => setNextAction(e.target.value)}
                  placeholder="e.g. Follow up on Thursday..."
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white text-xs outline-none focus:border-purple-500/50" />
              </div>
              {(stage === 'Closed Lost') && (
                <div>
                  <label className="text-xs text-white/40 block mb-1">Loss Reason</label>
                  <input value={lossReason} onChange={e => setLossReason(e.target.value)}
                    placeholder="Why was this deal lost?"
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white text-xs outline-none focus:border-purple-500/50" />
                </div>
              )}

              {/* Status badges */}
              <div className="flex flex-wrap gap-2 pt-1">
                {lead.followUpSent && <span className="text-xs px-2 py-1 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 flex items-center gap-1"><Clock className="w-3 h-3" />Follow-up Sent</span>}
                {lead.meetingBooked && <span className="text-xs px-2 py-1 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 flex items-center gap-1"><Calendar className="w-3 h-3" />Meeting Booked</span>}
                {lead.response && <span className="text-xs px-2 py-1 rounded-full bg-green-500/10 text-green-400 border border-green-500/20 flex items-center gap-1"><MessageCircle className="w-3 h-3" />Responded</span>}
              </div>

              {/* Save */}
              <GlowButton onClick={handleSave} disabled={saving} className="w-full justify-center text-xs py-2">
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : saved ? <CheckCircle className="w-3.5 h-3.5 text-green-400" /> : null}
                {saving ? 'Saving…' : saved ? 'Saved!' : 'Save Changes'}
              </GlowButton>
            </>
          )}

          {/* ── Email compose tab ── */}
          {tab === 'email' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs text-white/40">
                <Mail className="w-3.5 h-3.5" />
                To: <span className="text-white/70">{lead.email || 'No email on record'}</span>
              </div>

              <div>
                <label className="text-xs text-white/40 block mb-1.5">Outreach Stage</label>
                <div className="space-y-1">
                  {OUTREACH_STAGES.map(s => (
                    <button key={s} onClick={() => setOutreachStage(s)}
                      className={cn('w-full text-left text-xs px-3 py-2 rounded-lg border transition-all',
                        outreachStage === s
                          ? 'bg-purple-500/20 border-purple-500/40 text-purple-300'
                          : 'bg-white/[0.03] border-white/8 text-white/50 hover:bg-white/[0.06]')}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <GlowButton onClick={handleCompose} disabled={composing} className="w-full justify-center text-xs py-2">
                {composing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                {composing ? 'Generating…' : 'Generate Email with AI'}
              </GlowButton>

              {(emailBody || composing) && (
                <div className="space-y-3">
                  {emailSubject && (
                    <div>
                      <label className="text-xs text-white/40 block mb-1">Subject</label>
                      <input value={emailSubject} onChange={e => setEmailSubject(e.target.value)}
                        className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white text-xs outline-none focus:border-purple-500/50" />
                    </div>
                  )}
                  <div>
                    <label className="text-xs text-white/40 block mb-1">Body</label>
                    <textarea value={emailBody} onChange={e => setEmailBody(e.target.value)} rows={10}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white text-xs outline-none focus:border-purple-500/50 resize-none leading-relaxed" />
                  </div>
                  <div className="flex gap-2">
                    <GlowButton onClick={handleCopy} variant="secondary" className="flex-1 justify-center text-xs py-2">
                      {copied ? <CheckCircle className="w-3.5 h-3.5 text-green-400" /> : <Send className="w-3.5 h-3.5" />}
                      {copied ? 'Copied!' : 'Copy Email'}
                    </GlowButton>
                    <GlowButton onClick={handleCompose} variant="ghost" disabled={composing} className="flex-1 justify-center text-xs py-2">
                      <RefreshCw className="w-3.5 h-3.5" /> Regenerate
                    </GlowButton>
                  </div>
                  <p className="text-xs text-white/20 text-center">A compliance footer is recommended when sending cold emails.</p>
                </div>
              )}
            </div>
          )}

          {/* ── Activity tab ── */}
          {tab === 'activity' && (
            <div className="space-y-2">
              {(!lead.activityLog || lead.activityLog.length === 0) ? (
                <p className="text-xs text-white/30 text-center py-8">No activity yet</p>
              ) : (
                [...(lead.activityLog || [])].reverse().map((a, i) => (
                  <div key={i} className="flex items-start gap-3 pb-3 border-b border-white/5 last:border-0">
                    <div className="w-1.5 h-1.5 rounded-full bg-purple-400 mt-1.5 shrink-0" />
                    <div className="flex-1">
                      <div className="text-xs text-white/70 font-medium">{a.action?.replace(/_/g, ' ')}</div>
                      {a.note && <div className="text-xs text-white/40 mt-0.5">{a.note}</div>}
                      <div className="text-xs text-white/20 mt-0.5 font-mono">
                        {new Date(a.at).toLocaleString()} · {a.by}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

// ── Main LeadsView ────────────────────────────────────────────────────────────
export default function LeadsView({ setView }) {
  const [allLeads, setAllLeads] = useState([]);
  const [showAll,  setShowAll]  = useState(false);
  const [loading,  setLoading]  = useState(true);
  const [finding,  setFinding]  = useState(false);
  const [found,    setFound]    = useState(false);
  const [filter,   setFilter]   = useState('All');
  const [search,   setSearch]   = useState('');
  const [selectedLead, setSelectedLead] = useState(null);
  const [minScore, setMinScore] = useState(0);

  const filteredLeads = allLeads
    .filter(l => {
      if (filter === 'Pending') return !l.hasAudit || l.score === 0;
      if (filter === 'Hot' || filter === 'Warm' || filter === 'Cold') return l.hasAudit && l.status === filter;
      return true;
    })
    .filter(l => l.score >= minScore)
    .filter(l => {
      if (!search) return true;
      const q = search.toLowerCase();
      return (l.name||'').toLowerCase().includes(q) ||
             (l.email||'').toLowerCase().includes(q) ||
             (l.location||'').toLowerCase().includes(q);
    });

  const leads = showAll ? filteredLeads : filteredLeads.slice(0, 20);

  const fetchLeads = async () => {
    setLoading(true);
    try {
      const res = await leadsAPI.getLeads();
      setAllLeads(res.data.leads);
    } catch (err) { console.error(err); }
    setLoading(false);
  };

  useEffect(() => { fetchLeads(); }, []);

  const handleFind = async () => {
    setFinding(true); setFound(false); setShowAll(false);
    try {
      const { data } = await leadsAPI.getScrapedLeads();
      const scraped = data.leads;
      if (!scraped.length) { alert('No scraped leads! Use Scraper first.'); setFinding(false); return; }
      await leadsAPI.moveToLeads(scraped.slice(0, 10).map(l => l._id));
      await fetchLeads();
      setFound(true); setTimeout(() => setFound(false), 3000);
    } catch (e) { console.error(e); }
    setFinding(false);
  };

  const handleLeadUpdate = (updated) => {
    setAllLeads(prev => prev.map(l => l._id === updated._id ? { ...l, ...updated } : l));
    setSelectedLead(prev => prev ? { ...prev, ...updated } : prev);
  };

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white" style={{ fontFamily: 'Orbitron, sans-serif' }}>Leads</h1>
          <p className="text-sm text-white/40 mt-0.5">{allLeads.length} total · {filteredLeads.length} shown</p>
        </div>
        <GlowButton onClick={handleFind} disabled={finding}>
          {finding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          {finding ? 'Loading…' : 'Find New Leads'}
        </GlowButton>
      </div>

      <AnimatePresence>
        {found && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="flex items-center gap-3 p-3 rounded-xl bg-green-500/10 border border-green-500/30 text-green-400 text-sm">
            <CheckCircle className="w-4 h-4" /> New leads added!
          </motion.div>
        )}
      </AnimatePresence>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="name, email, location…"
            className="pl-8 pr-3 py-1.5 text-xs bg-white/5 border border-white/10 rounded-lg text-white outline-none focus:border-purple-500/50 w-48" />
        </div>
        <div className="flex items-center gap-1.5 text-xs text-white/40">
          <span>Min score:</span>
          <input type="number" min={0} max={100} value={minScore} onChange={e => setMinScore(Number(e.target.value))}
            className="w-14 px-2 py-1.5 bg-white/5 border border-white/10 rounded-lg text-white outline-none focus:border-purple-500/50" />
        </div>
        <div className="flex gap-1.5 ml-auto">
          {['All','Pending','Hot','Warm','Cold'].map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={cn('px-3 py-1.5 rounded-lg text-xs font-medium transition-all',
                filter === f ? 'bg-purple-500/20 text-purple-400 border border-purple-500/40'
                             : 'bg-white/5 text-white/40 hover:bg-white/10 hover:text-white/70')}>
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <GlassCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-white/5">
              <tr>
                <th className="px-4 py-3 text-left text-xs text-white/40 font-medium">SCORE</th>
                <th className="px-4 py-3 text-left text-xs text-white/40 font-medium">COMPANY</th>
                <th className="px-4 py-3 text-left text-xs text-white/40 font-medium">STAGE</th>
                <th className="px-4 py-3 text-left text-xs text-white/40 font-medium">SOURCE</th>
                <th className="px-4 py-3 text-left text-xs text-white/40 font-medium">STATUS</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} className="py-12 text-center text-white/30 text-sm"><Loader2 className="w-5 h-5 animate-spin mx-auto" /></td></tr>
              ) : leads.length === 0 ? (
                <tr><td colSpan={5} className="py-12 text-center text-white/30 text-sm">No leads found</td></tr>
              ) : leads.map((lead, i) => (
                <motion.tr key={lead._id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.03 }}
                  onClick={() => setSelectedLead(lead)}
                  className="border-t border-white/5 hover:bg-white/[0.04] transition-colors cursor-pointer">
                  <td className="px-4 py-3"><ScoreBadge score={lead.score} hasAudit={lead.hasAudit} /></td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-white max-w-[200px] truncate">{lead.name}</div>
                    <div className="text-xs text-white/30 mt-0.5 truncate">{lead.location}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={cn('text-xs px-2 py-0.5 rounded-full border font-mono', StageColor(lead.pipelineStage || 'New Lead'))}>
                      {lead.pipelineStage || 'New Lead'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-white/40">Google Maps</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      {lead.followUpSent && <span className="text-xs text-blue-400">Follow-up</span>}
                      {lead.meetingBooked && <span className="text-xs text-cyan-400">Meeting</span>}
                      {lead.response && <span className="text-xs text-green-400">Replied</span>}
                      {!lead.followUpSent && !lead.meetingBooked && !lead.response && <span className="text-xs text-white/20">—</span>}
                    </div>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
        {!showAll && filteredLeads.length > 20 && (
          <div className="text-center py-4">
            <GlowButton variant="secondary" onClick={() => setShowAll(true)} className="text-xs">View All {filteredLeads.length}</GlowButton>
          </div>
        )}
        {showAll && filteredLeads.length > 20 && (
          <div className="text-center py-4">
            <GlowButton variant="ghost" onClick={() => setShowAll(false)} className="text-xs">Show Less</GlowButton>
          </div>
        )}
      </GlassCard>

      {/* Lead detail panel */}
      <AnimatePresence>
        {selectedLead && (
          <LeadDetailPanel
            lead={selectedLead}
            onClose={() => setSelectedLead(null)}
            onUpdate={handleLeadUpdate}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
