
import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { Sparkles, Send, RefreshCw, CheckCircle, Mail, Clock, Users, AlertTriangle, ArrowLeft, Inbox, Reply } from 'lucide-react';
import { cn, GlowButton, GlassCard } from '../../utils/helpers';
import { leadsAPI, emailAPI } from '../../services/api';

export default function OutreachView() {
  const [activeTab, setActiveTab] = useState('send');
  const [leads, setLeads] = useState([]);
  const [emails, setEmails] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedLead, setSelectedLead] = useState(null);
  const [selectedLeadId, setSelectedLeadId] = useState(null);

  // Composer state
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [composing, setComposing] = useState(false);
  const [sending, setSending] = useState(false);

  // Conversation view state
  const [selectedConversationLead, setSelectedConversationLead] = useState(null);
  const [conversation, setConversation] = useState([]);
  const [conversationLoading, setConversationLoading] = useState(false);

  // Helper functions
  const loadLeads = async () => {
    try {
      const res = await leadsAPI.getLeads();
      setLeads(res.data.leads || []);
    } catch (err) {
      toast.error('Failed to load leads');
    } finally {
      setLoading(false);
    }
  };

  const loadAllEmails = async () => {
    try {
      const res = await emailAPI.getEmails();
      setEmails(res.data.emails || []);
    } catch (err) {
      console.error('Failed to load emails:', err);
    }
  };

  const loadConversation = async (lead) => {
    setConversationLoading(true);
    try {
      const res = await emailAPI.getEmailsForLead(lead._id);
      setConversation(res.data.emails || []);
      setSelectedConversationLead(lead);
    } catch (err) {
      toast.error('Failed to load conversation');
    } finally {
      setConversationLoading(false);
    }
  };

  useEffect(() => {
    loadLeads();
    loadAllEmails();
  }, []);

  const selectLead = (lead) => {
    setSelectedLeadId(lead._id);
    setSelectedLead(lead);
    setTo(lead.email || '');
    setSubject('');
    setEmailBody('');
  };

  const handleCompose = async () => {
    if (!selectedLead) return;
    setComposing(true);
    try {
      const res = await leadsAPI.composeEmail(selectedLead._id, 'First touch — cold, never contacted');
      setSubject(res.data.subject || '');
      setEmailBody(res.data.body || '');
      if (res.data.to) setTo(res.data.to);
    } catch (err) {
      toast.error('Failed to generate email');
    } finally {
      setComposing(false);
    }
  };

  const handleSend = async () => {
    if (!selectedLead) return;
    if (!to) {
      toast.error('This lead has no email — nothing to send');
      return;
    }
    if (!subject || !emailBody) {
      toast.error('Fill in subject and body first');
      return;
    }
    setSending(true);
    try {
      const isFollowUp = selectedLead.emailStatus === 'sent' || selectedLead.emailStatus === 'followed_up';
      const res = await leadsAPI.sendEmail(selectedLead._id, { to, subject, body: emailBody, isFollowUp });
      toast.success(`Email sent to ${to}`);
      setLeads((prev) => prev.map((l) => (l._id === selectedLead._id ? { ...l, ...res.data.lead } : l)));
      // Refresh emails list
      await loadAllEmails();
      // If we were on receive tab and had this conversation open, refresh conversation
      if (selectedConversationLead && selectedConversationLead._id === selectedLead._id) {
        await loadConversation(selectedConversationLead);
      }
    } catch (err) {
      toast.error(err.message || 'Failed to send email');
    } finally {
      setSending(false);
    }
  };

  const statusMeta = (status) => {
    switch (status) {
      case 'sent':
        return { label: 'Contacted', cls: 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/20' };
      case 'followed_up':
        return { label: 'Followed up', cls: 'bg-purple-500/10 text-purple-700 dark:text-purple-400 border border-purple-500/20' };
      case 'replied':
        return { label: 'Replied', cls: 'bg-green-500/10 text-green-700 dark:text-green-400 border border-green-500/20' };
      default:
        return { label: 'Not contacted', cls: 'bg-slate-500/10 text-slate-700 dark:text-slate-400 border border-slate-500/20' };
    }
  };

  // Build unique conversations (group emails by lead)
  const conversations = leads.map(lead => {
    const leadEmails = emails.filter(e => e.lead._id === lead._id || e.lead === lead._id);
    const lastEmail = leadEmails[0]; // since emails sorted desc
    return {
      lead,
      emails: leadEmails,
      lastEmail,
      hasReplied: leadEmails.some(e => e.type === 'received')
    };
  }).filter(c => c.emails.length > 0);

  // Sort conversations by last email timestamp
  conversations.sort((a, b) => {
    const aTime = a.lastEmail ? new Date(a.lastEmail.timestamp) : 0;
    const bTime = b.lastEmail ? new Date(b.lastEmail.timestamp) : 0;
    return bTime - aTime;
  });

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[calc(100vh-64px)]">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <RefreshCw className="w-8 h-8 animate-spin text-primary" />
          <span className="text-sm">Loading outreach data...</span>
        </div>
      </div>
    );
  }

  // Conversation detail view
  if (activeTab === 'receive' && selectedConversationLead) {
    return (
      <div className="p-6 space-y-6">
        <div className="flex items-center gap-3">
          <GlowButton variant="ghost" onClick={() => {
            setSelectedConversationLead(null);
            setConversation([]);
          }} className="flex items-center gap-2">
            <ArrowLeft className="w-4 h-4" />
            Back
          </GlowButton>
          <h1 className="text-xl font-bold text-foreground" style={{ fontFamily: 'Orbitron, sans-serif' }}>
            Conversation with {selectedConversationLead.name}
          </h1>
        </div>
        <div className="flex gap-4">
          <div className="flex-1">
            <GlassCard className="p-6">
              {conversationLoading ? (
                <div className="flex flex-col items-center justify-center py-12 gap-3 text-muted-foreground">
                  <RefreshCw className="w-6 h-6 animate-spin" />
                  <span className="text-sm">Loading conversation...</span>
                </div>
              ) : conversation.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 gap-3 text-muted-foreground">
                  <Mail className="w-8 h-8 opacity-50" />
                  <p className="text-sm">No messages yet</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {conversation.map((email) => (
                    <motion.div
                      key={email._id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={cn(
                        "p-4 rounded-xl border max-w-[80%]",
                        email.type === 'sent'
                          ? "bg-primary/10 border-primary/20 ml-auto text-right"
                          : "bg-secondary/50 border-secondary/50"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-sm font-semibold text-foreground">
                          {email.type === 'sent' ? 'You' : email.lead?.name || email.from}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {new Date(email.timestamp).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-lg font-medium mb-1">{email.subject}</p>
                      <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                        {email.body}
                      </p>
                    </motion.div>
                  ))}
                </div>
              )}
            </GlassCard>
          </div>
          <div className="w-80">
            <GlassCard className="p-5">
              <h3 className="font-semibold text-foreground mb-4">Quick Reply</h3>
              <div className="space-y-3">
                <input
                  value={`Re: ${conversation[conversation.length - 1]?.subject || ''}`}
                  readOnly
                  className="w-full bg-input-background border border-border rounded-xl px-4 py-2 text-sm text-foreground"
                />
                <textarea
                  placeholder="Write your reply..."
                  className="w-full h-48 bg-input-background border border-border rounded-xl px-4 py-3 text-sm text-foreground resize-none focus:outline-none focus:border-primary/50"
                />
                <GlowButton className="w-full" disabled>
                  <Reply className="w-4 h-4 mr-2" />
                  Send Reply (Coming Soon)
                </GlowButton>
              </div>
            </GlassCard>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-xl font-bold text-foreground" style={{ fontFamily: 'Orbitron, sans-serif' }}>Email Outreach</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Send personalized emails and manage conversations</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2">
        <button
          onClick={() => {
            setActiveTab('send');
            setSelectedConversationLead(null);
          }}
          className={cn(
            "px-4 py-2 rounded-xl text-sm font-medium transition-all",
            activeTab === 'send'
              ? "bg-primary/20 text-primary border border-primary/30"
              : "bg-secondary/50 text-muted-foreground hover:bg-secondary border border-transparent"
          )}
        >
          <Send className="w-4 h-4 inline mr-2" />
          Send Emails
        </button>
        <button
          onClick={() => {
            setActiveTab('receive');
            setSelectedLeadId(null);
            setSelectedLead(null);
          }}
          className={cn(
            "px-4 py-2 rounded-xl text-sm font-medium transition-all",
            activeTab === 'receive'
              ? "bg-primary/20 text-primary border border-primary/30"
              : "bg-secondary/50 text-muted-foreground hover:bg-secondary border border-transparent"
          )}
        >
          <Inbox className="w-4 h-4 inline mr-2" />
          Inbox & Conversations
          {conversations.some(c => c.hasReplied) && (
            <span className="ml-2 inline-flex items-center justify-center w-5 h-5 bg-green-500 text-white text-[10px] rounded-full">
              {conversations.filter(c => c.hasReplied).length}
            </span>
          )}
        </button>
      </div>

      {activeTab === 'send' ? (
        // Send Emails tab
        <div className="grid lg:grid-cols-5 gap-6">
          {/* Lead picker */}
          <div className="lg:col-span-2 space-y-4">
            <GlassCard className="p-5">
              <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
                <Users className="w-4 h-4 text-primary" />
                Leads
              </h3>
              <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                {leads.length === 0 && (
                  <div className="text-sm text-muted-foreground text-center py-6">No leads yet. Scrape some leads first.</div>
                )}
                {leads.map((lead) => {
                  const meta = statusMeta(lead.emailStatus);
                  return (
                    <button
                      key={lead._id}
                      onClick={() => selectLead(lead)}
                      className={cn(
                        "w-full text-left px-3 py-2.5 rounded-xl border transition",
                        selectedLeadId === lead._id
                          ? "bg-primary/10 border-primary/40"
                          : "bg-card/50 border-border hover:border-border"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm text-foreground font-medium truncate">{lead.name}</span>
                        <span className={cn("text-[10px] px-2 py-0.5 rounded-full shrink-0 border", meta.cls)}>
                          {meta.label}
                        </span>
                      </div>
                      <div className="text-xs text-muted-foreground truncate mt-0.5">{lead.email || 'no email'}</div>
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
                <h3 className="font-semibold text-foreground flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-primary" />
                  AI Email Composer
                </h3>
                <GlowButton variant="secondary" className="px-3" onClick={handleCompose} disabled={!selectedLead || composing}>
                  {composing ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-4 h-4" />
                      {emailBody ? 'Regenerate' : 'Generate with AI'}
                    </>
                  )}
                </GlowButton>
              </div>

              {!selectedLead ? (
                <div className="text-sm text-muted-foreground py-10 text-center">Select a lead to compose an email.</div>
              ) : (
                <>
                  <div className="space-y-3 mb-4">
                    <div className="flex items-center gap-3 border-b border-border pb-2">
                      <span className="text-xs text-muted-foreground w-14 shrink-0">To:</span>
                      <input
                        value={to}
                        onChange={(e) => setTo(e.target.value)}
                        className="flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                        placeholder="recipient@email.com"
                      />
                    </div>
                    <div className="flex items-center gap-3 border-b border-border pb-2">
                      <span className="text-xs text-muted-foreground w-14 shrink-0">Subject:</span>
                      <input
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        className="flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                        placeholder="Subject line"
                      />
                    </div>
                  </div>

                  <textarea
                    value={emailBody}
                    onChange={(e) => setEmailBody(e.target.value)}
                    placeholder="Write your email, or click “Generate with AI”..."
                    className="w-full h-72 bg-input-background border border-border rounded-xl px-4 py-3 text-sm text-foreground outline-none resize-none focus:border-primary/50 leading-relaxed placeholder:text-muted-foreground"
                    style={{ fontFamily: 'Inter, sans-serif' }}
                  />

                  {!to && (
                    <div className="mt-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      This lead has no real email — it was scraped but no address was found, so it can’t be emailed.
                    </div>
                  )}

                  <div className="flex gap-3 mt-4">
                    <GlowButton onClick={handleSend} disabled={sending || !emailBody || !to} className="flex-1 justify-center">
                      {sending ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          Sending...
                        </>
                      ) : !to ? (
                        <>
                          <Send className="w-4 h-4" />
                          No email to send to
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          Send Email
                        </>
                      )}
                    </GlowButton>
                  </div>

                  <motion.div
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-3 p-3 rounded-xl bg-green-500/10 border border-green-500/30 text-xs text-green-700 dark:text-green-400 flex items-center gap-2"
                  >
                    <CheckCircle className="w-4 h-4" />
                    {selectedLead.emailStatus === 'followed_up' ? (
                      'Follow-up sent. This lead is in the sequence.'
                    ) : selectedLead.emailStatus === 'sent' || selectedLead.emailStatus === 'replied' ? (
                      'Initial email sent. AI follow-up auto-scheduled if no reply.'
                    ) : null}
                  </motion.div>
                </>
              )}
            </GlassCard>

            {/* Follow-up status for selected lead */}
            {selectedLead && (
              <GlassCard className="p-5">
                <h3 className="font-semibold text-foreground mb-4 text-sm">Follow-up Sequence</h3>
                <div className="space-y-3">
                  {[
                    { label: 'Initial Outreach', done: !!selectedLead.initialEmailSentAt, icon: Mail, at: selectedLead.initialEmailSentAt },
                    { label: 'Auto Follow-Up', done: !!selectedLead.followUpSentAt, icon: Clock, at: selectedLead.followUpSentAt }
                  ].map((step, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <div className={cn(
                        "w-8 h-8 rounded-full flex items-center justify-center shrink-0",
                        step.done ? "bg-green-500/20 text-green-700 dark:text-green-400" : "bg-slate-500/20 text-slate-700 dark:text-slate-400"
                      )}>
                        {step.done ? <CheckCircle className="w-3.5 h-3.5" /> : <step.icon className="w-3.5 h-3.5" />}
                      </div>
                      <div>
                        <div className="text-xs text-foreground font-semibold">{step.label}</div>
                        <div className="text-xs text-muted-foreground font-mono">
                          {step.at ? new Date(step.at).toLocaleString() : 'pending'}
                        </div>
                      </div>
                      <div className="ml-auto">
                        <span className={cn(
                          "text-xs px-2 py-0.5 rounded-full",
                          step.done
                            ? "bg-green-500/10 text-green-700 dark:text-green-400 border border-green-500/20"
                            : "bg-slate-500/10 text-slate-700 dark:text-slate-400 border border-slate-500/20"
                        )}>
                          {step.done ? 'sent' : 'scheduled'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </GlassCard>
            )}
          </div>
        </div>
      ) : (
        // Receive tab - conversation list
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Conversation list */}
          <div className="lg:col-span-1 space-y-4">
            <GlassCard className="p-5">
              <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
                <Inbox className="w-4 h-4 text-primary" />
                Conversations
              </h3>
              <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
                {conversations.length === 0 ? (
                  <div className="text-sm text-muted-foreground text-center py-6">No conversations yet. Send an email first!</div>
                ) : (
                  conversations.map((conv) => {
                    const lastEmail = conv.lastEmail;
                    return (
                      <button
                        key={conv.lead._id}
                        onClick={() => loadConversation(conv.lead)}
                        className={cn(
                          "w-full text-left px-3 py-3 rounded-xl border transition",
                          selectedConversationLead?._id === conv.lead._id
                            ? "bg-primary/10 border-primary/40"
                            : "bg-card/50 border-border hover:border-border"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm text-foreground font-medium truncate">{conv.lead.name}</span>
                          {conv.hasReplied && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-green-500/20 text-green-700 dark:text-green-400 border border-green-500/30">
                              New Reply
                            </span>
                          )}
                        </div>
                        {lastEmail && (
                          <>
                            <p className="text-xs text-muted-foreground truncate mt-0.5">{lastEmail.subject}</p>
                            <p className="text-[11px] text-muted-foreground mt-1 truncate">
                              {lastEmail.type === 'sent' ? 'You: ' : ''}
                              {lastEmail.body.substring(0, 60)}...
                            </p>
                          </>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </GlassCard>
          </div>

          {/* Placeholder for conversation */}
          <div className="lg:col-span-2">
            <GlassCard className="p-12 flex flex-col items-center justify-center text-center h-full">
              <Mail className="w-12 h-12 text-primary/50 mb-4" />
              <h3 className="text-lg font-semibold text-foreground mb-2">Select a conversation</h3>
              <p className="text-sm text-muted-foreground max-w-md">
                Choose a conversation from the left to view your email history with that lead
              </p>
            </GlassCard>
          </div>
        </div>
      )}
    </div>
  );
}
