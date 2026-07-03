import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { Sparkles, Send, RefreshCw, CheckCircle, Mail, Clock, Check, Users, AlertTriangle } from "lucide-react";
import { cn, GlowButton, GlassCard } from "../../utils/helpers";
import { leadsAPI } from "../../services/api";

export default function OutreachView() {
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(null);

  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");

  const [composing, setComposing] = useState(false);
  const [sending, setSending] = useState(false);

  const selected = leads.find((l) => l._id === selectedId) || null;

  const fetchLeads = async () => {
    setLoading(true);
    try {
      const res = await leadsAPI.getLeads();
      const list = res.data.leads || [];
      setLeads(list);
      if (!selectedId && list.length) selectLead(list[0]);
    } catch (e) {
      toast.error("Failed to load leads");
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchLeads();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectLead = (lead) => {
    setSelectedId(lead._id);
    setTo(lead.email || "");
    setSubject("");
    setEmailBody("");
  };

  const handleCompose = async () => {
    if (!selected) return;
    setComposing(true);
    try {
      const res = await leadsAPI.composeEmail(selected._id, "First touch — cold, never contacted");
      setSubject(res.data.subject || "");
      setEmailBody(res.data.body || "");
      if (res.data.to) setTo(res.data.to);
    } catch (e) {
      toast.error("Failed to generate email");
    }
    setComposing(false);
  };

  const handleSend = async () => {
    if (!selected) return;
    if (!to) {
      toast.error("This lead has no email — nothing to send");
      return;
    }
    if (!subject || !emailBody) {
      toast.error("Fill in subject and body first");
      return;
    }
    setSending(true);
    try {
      const isFollowUp = selected.emailStatus === "sent" || selected.emailStatus === "followed_up";
      const res = await leadsAPI.sendEmail(selected._id, { to, subject, body: emailBody, isFollowUp });
      toast.success(`Email sent to ${to}`);
      // Update local lead state from response
      setLeads((prev) => prev.map((l) => (l._id === selected._id ? { ...l, ...res.data.lead } : l)));
    } catch (e) {
      toast.error(e.message || "Failed to send email");
    }
    setSending(false);
  };

  const statusMeta = (status) => {
    switch (status) {
      case "sent": return { label: "Contacted", cls: "bg-blue-500/10 text-blue-400" };
      case "followed_up": return { label: "Followed up", cls: "bg-purple-500/10 text-purple-400" };
      case "replied": return { label: "Replied", cls: "bg-green-500/10 text-green-400" };
      default: return { label: "Not contacted", cls: "bg-white/5 text-white/40" };
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white" style={{ fontFamily: "Orbitron, sans-serif" }}>Email Outreach</h1>
        <p className="text-sm text-white/40 mt-0.5">AI-crafted personalized emails, sent for real via Gmail</p>
      </div>

      <div className="grid lg:grid-cols-5 gap-6">
        {/* Lead picker */}
        <div className="lg:col-span-2 space-y-4">
          <GlassCard className="p-5">
            <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
              <Users className="w-4 h-4 text-purple-400" /> Leads
            </h3>
            <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
              {loading && <div className="text-sm text-white/40">Loading leads…</div>}
              {!loading && leads.length === 0 && (
                <div className="text-sm text-white/40">No leads yet. Scrape some leads first.</div>
              )}
              {leads.map((lead) => {
                const meta = statusMeta(lead.emailStatus);
                return (
                  <button
                    key={lead._id}
                    onClick={() => selectLead(lead)}
                    className={cn(
                      "w-full text-left px-3 py-2.5 rounded-xl border transition",
                      selectedId === lead._id
                        ? "bg-purple-500/10 border-purple-500/40"
                        : "bg-white/[0.03] border-white/8 hover:border-white/20"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm text-white font-medium truncate">{lead.name}</span>
                      <span className={cn("text-[10px] px-2 py-0.5 rounded-full shrink-0", meta.cls)}>{meta.label}</span>
                    </div>
                    <div className="text-xs text-white/40 truncate mt-0.5">{lead.email || "no email"}</div>
                  </button>
                );
              })}
            </div>
          </GlassCard>
        </div>

        {/* Composer */}
        <div className="lg:col-span-3 space-y-4">
          <GlassCard className="p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-purple-400" /> AI Email Composer
              </h3>
              <GlowButton variant="secondary" className="px-3" onClick={handleCompose} disabled={!selected || composing}>
                {composing ? (
                  <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full" style={{ animation: "spin 0.8s linear infinite" }} /> Generating…</>
                ) : (
                  <><RefreshCw className="w-4 h-4" /> {emailBody ? "Regenerate" : "Generate with AI"}</>
                )}
              </GlowButton>
            </div>

            {!selected ? (
              <div className="text-sm text-white/40 py-10 text-center">Select a lead to compose an email.</div>
            ) : (
              <>
                <div className="space-y-3 mb-4">
                  <div className="flex items-center gap-3 border-b border-white/8 pb-2">
                    <span className="text-xs text-white/40 w-14 shrink-0">To:</span>
                    <input value={to} onChange={(e) => setTo(e.target.value)}
                      className="flex-1 bg-transparent text-sm text-white outline-none" placeholder="recipient@email.com" />
                  </div>
                  <div className="flex items-center gap-3 border-b border-white/8 pb-2">
                    <span className="text-xs text-white/40 w-14 shrink-0">Subject:</span>
                    <input value={subject} onChange={(e) => setSubject(e.target.value)}
                      className="flex-1 bg-transparent text-sm text-white outline-none" placeholder="Subject line" />
                  </div>
                </div>

                <textarea
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  placeholder="Write your email, or click “Generate with AI”…"
                  className="w-full h-72 bg-white/[0.03] border border-white/8 rounded-xl px-4 py-3 text-sm text-white/80 outline-none resize-none focus:border-purple-500/40 leading-relaxed"
                  style={{ fontFamily: "Inter, sans-serif" }}
                />

                {!to && (
                  <div className="mt-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-400 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    This lead has no real email — it was scraped but no address was found, so it can’t be emailed.
                  </div>
                )}

                <div className="flex gap-3 mt-4">
                  <GlowButton onClick={handleSend} disabled={sending || !emailBody || !to} className="flex-1 justify-center">
                    {sending ? (
                      <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full" style={{ animation: "spin 0.8s linear infinite" }} /> Sending…</>
                    ) : !to ? (
                      <><Send className="w-4 h-4" /> No email to send to</>
                    ) : (
                      <><Send className="w-4 h-4" /> Send Email</>
                    )}
                  </GlowButton>
                </div>

                <AnimatePresence>
                  {selected.emailStatus && selected.emailStatus !== "not_sent" && (
                    <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                      className="mt-3 p-3 rounded-xl bg-green-500/10 border border-green-500/30 text-xs text-green-400 flex items-center gap-2">
                      <CheckCircle className="w-4 h-4" />
                      {selected.emailStatus === "followed_up"
                        ? "Follow-up sent. This lead is in the sequence."
                        : `Initial email sent. AI follow-up auto-scheduled if no reply.`}
                    </motion.div>
                  )}
                </AnimatePresence>
              </>
            )}
          </GlassCard>

          {/* Follow-up status for selected lead */}
          {selected && (
            <GlassCard className="p-5">
              <h3 className="font-semibold text-white mb-4 text-sm">Follow-Up Sequence</h3>
              <div className="space-y-3">
                {[
                  { label: "Initial Outreach", done: !!selected.initialEmailSentAt, icon: Mail, at: selected.initialEmailSentAt },
                  { label: "Auto Follow-Up", done: !!selected.followUpSentAt, icon: Clock, at: selected.followUpSentAt },
                ].map((step, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className={cn("w-8 h-8 rounded-full flex items-center justify-center shrink-0",
                      step.done ? "bg-green-500/20 text-green-400" : "bg-white/5 text-white/30")}>
                      {step.done ? <Check className="w-3.5 h-3.5" /> : <step.icon className="w-3.5 h-3.5" />}
                    </div>
                    <div>
                      <div className="text-xs text-white/80 font-semibold">{step.label}</div>
                      <div className="text-xs text-white/40 font-mono">
                        {step.at ? new Date(step.at).toLocaleString() : "pending"}
                      </div>
                    </div>
                    <div className="ml-auto">
                      <span className={cn("text-xs px-2 py-0.5 rounded-full",
                        step.done ? "bg-green-500/10 text-green-400" : "bg-white/5 text-white/30")}>
                        {step.done ? "sent" : "scheduled"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </GlassCard>
          )}
        </div>
      </div>
    </div>
  );
}
