
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { Sparkles, Send, RefreshCw, CheckCircle, Mail, Clock, Users, AlertTriangle, ArrowLeft, Inbox, Reply, X, Trash2, Search } from 'lucide-react';
import { cn, GlowButton, GlassCard } from '../../utils/helpers';
import { leadsAPI, emailAPI } from '../../services/api';
import LoadingScreen from '../../components/LoadingScreen';

// ── Gmail-style email detail modal ─────────────────────────────────────────
function EmailDetailModal({ email, onClose, onReply, onDelete, onDeleteAll, deleting }) {
  if (!email) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        transition={{ type: 'spring', damping: 28, stiffness: 300 }}
        className="relative w-full max-w-2xl bg-card border border-border rounded-2xl shadow-2xl max-h-[85vh] flex flex-col overflow-hidden"
      >
        <div className="p-5 border-b border-border flex items-start justify-between shrink-0">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-foreground truncate">{email.subject}</h2>
            <div className="flex flex-col gap-0.5 mt-2 text-xs text-muted-foreground">
              <span><span className="font-semibold text-foreground/80">From:</span> {email.from}</span>
              <span><span className="font-semibold text-foreground/80">To:</span> {email.to}</span>
              <span>{new Date(email.timestamp).toLocaleString()}</span>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0 ml-3">
            <button
              onClick={() => onDelete(email)}
              title="Delete this email"
              className="text-xs px-3 py-1.5 rounded-lg bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
            {onDeleteAll && (
              <button
                onClick={onDeleteAll}
                disabled={deleting}
                title="Delete all emails in this conversation"
                className="text-xs px-3 py-1.5 rounded-lg bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20 transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete all
              </button>
            )}
            <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-5">
          <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">{email.body}</p>
        </div>
        {email.type === 'received' && onReply && (
          <div className="p-4 border-t border-border shrink-0">
            <GlowButton onClick={() => onReply(email)} className="w-full justify-center">
              <Reply className="w-4 h-4" />
              Reply to this email
            </GlowButton>
          </div>
        )}
      </motion.div>
    </div>
  );
}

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

  // Email detail modal + reply state
  const [openEmail, setOpenEmail] = useState(null);
  const [replyTarget, setReplyTarget] = useState(null);
  const [replyBody, setReplyBody] = useState('');
  const [replying, setReplying] = useState(false);
  const [generatingReply, setGeneratingReply] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // Select-multiple / delete-all state for the conversation thread
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  // Select-multiple / delete-all state for the conversations list (inbox)
  const [inboxSelectMode, setInboxSelectMode] = useState(false);
  const [inboxSelectedLeadIds, setInboxSelectedLeadIds] = useState([]);

  // Select-multiple / delete-all state for the Send Emails lead picker
  const [leadSelectMode, setLeadSelectMode] = useState(false);
  const [leadSelectedIds, setLeadSelectedIds] = useState([]);
  const [leadBulkDeleting, setLeadBulkDeleting] = useState(false);

  // Search
  const [leadSearch, setLeadSearch] = useState('');
  const [inboxSearch, setInboxSearch] = useState('');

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
      setReplyTarget(null);
      setReplyBody('');
      setSelectMode(false);
      setSelectedIds([]);
    } catch (err) {
      toast.error('Failed to load conversation');
    } finally {
      setConversationLoading(false);
    }
  };

  const handleReply = async () => {
    const target = replyTarget || [...conversation].reverse().find((e) => e.type === 'received');
    if (!target || !replyBody.trim()) return;
    setReplying(true);
    try {
      await emailAPI.replyToEmail(target._id, replyBody);
      toast.success('Reply sent');
      setReplyBody('');
      setReplyTarget(null);
      await loadConversation(selectedConversationLead);
      await loadAllEmails();
    } catch (err) {
      toast.error(err.message || 'Failed to send reply');
    } finally {
      setReplying(false);
    }
  };

  const handleGenerateReply = async (targetOverride) => {
    const target = targetOverride || replyTarget || [...conversation].reverse().find((e) => e.type === 'received');
    if (!target) return;
    setGeneratingReply(true);
    try {
      const res = await emailAPI.composeReply(target._id);
      setReplyBody(res.data.body || '');
    } catch (err) {
      toast.error(err.message || 'Failed to generate reply');
    } finally {
      setGeneratingReply(false);
    }
  };

  const handleDeleteEmail = async (email) => {
    if (!window.confirm('Delete this email? This removes it permanently, including from the database.')) return;
    try {
      await emailAPI.deleteEmail(email._id);
      toast.success('Email deleted');
      setOpenEmail(null);
      setConversation((prev) => prev.filter((e) => e._id !== email._id));
      setEmails((prev) => prev.filter((e) => e._id !== email._id));
      setSelectedIds((prev) => prev.filter((id) => id !== email._id));
    } catch (err) {
      toast.error(err.message || 'Failed to delete email');
    }
  };

  const toggleSelectMode = () => {
    setSelectMode((v) => !v);
    setSelectedIds([]);
  };

  const toggleSelectAllInConversation = () => {
    const allSelected = conversation.length > 0 && conversation.every((e) => selectedIds.includes(e._id));
    setSelectedIds(allSelected ? [] : conversation.map((e) => e._id));
  };

  const toggleSelectEmail = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkDelete = async (ids, { onSuccess } = {}) => {
    if (!ids.length) return;
    if (!window.confirm(`Delete ${ids.length} email${ids.length > 1 ? 's' : ''}? This removes them permanently, including from the database.`)) return;
    setBulkDeleting(true);
    try {
      await emailAPI.deleteEmails(ids);
      toast.success(`${ids.length} email${ids.length > 1 ? 's' : ''} deleted`);
      setConversation((prev) => prev.filter((e) => !ids.includes(e._id)));
      setEmails((prev) => prev.filter((e) => !ids.includes(e._id)));
      setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
      onSuccess?.();
    } catch (err) {
      toast.error(err.message || 'Failed to delete emails');
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleDeleteAllInConversation = () => {
    handleBulkDelete(conversation.map((e) => e._id), { onSuccess: () => setSelectMode(false) });
  };

  // Inbox / conversations-list level select + delete (delete whole conversations
  // without opening them)
  const toggleInboxSelectMode = () => {
    setInboxSelectMode((v) => !v);
    setInboxSelectedLeadIds([]);
  };

  const toggleInboxSelectLead = (leadId) => {
    setInboxSelectedLeadIds((prev) => (prev.includes(leadId) ? prev.filter((x) => x !== leadId) : [...prev, leadId]));
  };

  const toggleSelectAllInbox = () => {
    const allSelected = filteredConversations.length > 0 &&
      filteredConversations.every((c) => inboxSelectedLeadIds.includes(c.lead._id));
    setInboxSelectedLeadIds(allSelected ? [] : filteredConversations.map((c) => c.lead._id));
  };

  const handleDeleteConversation = (conv) => {
    handleBulkDelete(conv.emails.map((e) => e._id));
  };

  const handleDeleteSelectedConversations = () => {
    const ids = conversations
      .filter((c) => inboxSelectedLeadIds.includes(c.lead._id))
      .flatMap((c) => c.emails.map((e) => e._id));
    handleBulkDelete(ids, {
      onSuccess: () => { setInboxSelectMode(false); setInboxSelectedLeadIds([]); }
    });
  };

  const handleDeleteAllConversations = () => {
    handleBulkDelete(emails.map((e) => e._id), {
      onSuccess: () => { setInboxSelectMode(false); setInboxSelectedLeadIds([]); }
    });
  };

  // Select-multiple / delete-all for the Send Emails lead picker
  const toggleLeadSelectMode = () => {
    setLeadSelectMode((v) => !v);
    setLeadSelectedIds([]);
  };

  const toggleSelectAllLeads = () => {
    const allSelected = filteredLeads.length > 0 &&
      filteredLeads.every((l) => leadSelectedIds.includes(l._id));
    setLeadSelectedIds(allSelected ? [] : filteredLeads.map((l) => l._id));
  };

  const toggleLeadSelect = (id) => {
    setLeadSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const clearSelectedLeadIfDeleted = (ids) => {
    if (selectedLeadId && ids.includes(selectedLeadId)) {
      setSelectedLeadId(null);
      setSelectedLead(null);
    }
  };

  const handleDeleteLead = async (lead) => {
    if (!window.confirm(`Delete lead "${lead.name}"? This removes the lead permanently, including from CRM and Leads.`)) return;
    try {
      await leadsAPI.deleteLead(lead._id);
      toast.success('Lead deleted');
      setLeads((prev) => prev.filter((l) => l._id !== lead._id));
      clearSelectedLeadIfDeleted([lead._id]);
    } catch (err) {
      toast.error(err.message || 'Failed to delete lead');
    }
  };

  const handleBulkDeleteLeads = async (ids) => {
    if (!ids.length) return;
    if (!window.confirm(`Delete ${ids.length} lead${ids.length > 1 ? 's' : ''}? This removes them permanently, including from CRM and Leads.`)) return;
    setLeadBulkDeleting(true);
    try {
      await leadsAPI.deleteLeads(ids);
      toast.success(`${ids.length} lead${ids.length > 1 ? 's' : ''} deleted`);
      setLeads((prev) => prev.filter((l) => !ids.includes(l._id)));
      clearSelectedLeadIfDeleted(ids);
      setLeadSelectedIds([]);
      setLeadSelectMode(false);
    } catch (err) {
      toast.error(err.message || 'Failed to delete leads');
    } finally {
      setLeadBulkDeleting(false);
    }
  };

  const handleDeleteSelectedLeads = () => handleBulkDeleteLeads(leadSelectedIds);
  const handleDeleteAllLeads = () => handleBulkDeleteLeads(filteredLeads.map((l) => l._id));

  const handleSyncInbox = async () => {
    setSyncing(true);
    try {
      const res = await emailAPI.syncInbox();
      toast.success(res.message || 'Inbox synced');
      await loadAllEmails();
      if (selectedConversationLead) await loadConversation(selectedConversationLead);
    } catch (err) {
      toast.error(err.message || 'Failed to sync inbox');
    } finally {
      setSyncing(false);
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

  // Sort conversations by last email timestamp (latest first)
  conversations.sort((a, b) => {
    const aTime = a.lastEmail ? new Date(a.lastEmail.timestamp) : 0;
    const bTime = b.lastEmail ? new Date(b.lastEmail.timestamp) : 0;
    return bTime - aTime;
  });

  // Search filters
  // Leads that have replied move into Inbox & Conversations for ongoing
  // back-and-forth — the Send Emails picker stays focused on outreach that
  // hasn't gotten a reply yet.
  const filteredLeads = leads.filter((lead) => {
    if (lead.emailStatus === 'replied') return false;
    const q = leadSearch.trim().toLowerCase();
    if (!q) return true;
    return (lead.name || '').toLowerCase().includes(q) || (lead.email || '').toLowerCase().includes(q);
  });

  const filteredConversations = conversations.filter((conv) => {
    const q = inboxSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (conv.lead.name || '').toLowerCase().includes(q) ||
      (conv.lead.email || '').toLowerCase().includes(q) ||
      (conv.lastEmail?.subject || '').toLowerCase().includes(q) ||
      (conv.lastEmail?.body || '').toLowerCase().includes(q)
    );
  });

  if (loading) {
    return <LoadingScreen fullScreen={false} />;
  }

  // Conversation detail view
  if (activeTab === 'receive' && selectedConversationLead) {
    const lastReceivedEmail = [...conversation].reverse().find((e) => e.type === 'received');
    const effectiveReplyTarget = replyTarget || lastReceivedEmail;
    return (
      <div className="p-6 space-y-6">
        <div className="flex items-center gap-3">
          <GlowButton variant="ghost" onClick={() => {
            setSelectedConversationLead(null);
            setConversation([]);
            setSelectMode(false);
            setSelectedIds([]);
          }} className="flex items-center gap-2">
            <ArrowLeft className="w-4 h-4" />
            Back
          </GlowButton>
          <h1 className="text-xl font-bold text-foreground" style={{ fontFamily: 'Orbitron, sans-serif' }}>
            Conversation with {selectedConversationLead.name}
          </h1>
          <div className="flex items-center gap-2 ml-auto flex-wrap">
            {selectMode && (
              <button
                onClick={toggleSelectAllInConversation}
                className="text-xs px-3 py-1.5 rounded-lg bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 transition-colors whitespace-nowrap"
              >
                {conversation.length > 0 && conversation.every((e) => selectedIds.includes(e._id)) ? 'Deselect All' : 'Select All'}
              </button>
            )}
            {selectMode && selectedIds.length > 0 && (
              <button
                onClick={() => handleBulkDelete(selectedIds, { onSuccess: () => setSelectMode(false) })}
                disabled={bulkDeleting}
                className="text-xs px-3 py-1.5 rounded-lg bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20 transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete ({selectedIds.length})
              </button>
            )}
            {conversation.length > 0 && (
              <button
                onClick={toggleSelectMode}
                className="text-xs px-3 py-1.5 rounded-lg bg-secondary/50 text-muted-foreground border border-border hover:bg-secondary transition-colors whitespace-nowrap"
              >
                {selectMode ? 'Cancel' : 'Select'}
              </button>
            )}
            {conversation.length > 0 && (
              <button
                onClick={handleDeleteAllInConversation}
                disabled={bulkDeleting}
                className="text-xs px-3 py-1.5 rounded-lg bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20 transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete All
              </button>
            )}
            <GlowButton variant="ghost" onClick={handleSyncInbox} disabled={syncing} className="flex items-center gap-2">
              <RefreshCw className={cn("w-4 h-4", syncing && "animate-spin")} />
              {syncing ? 'Syncing...' : 'Sync Inbox'}
            </GlowButton>
          </div>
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
                  {conversation.map((email) => {
                    const preview = email.body.length > 160 ? `${email.body.slice(0, 160)}…` : email.body;
                    return (
                      <motion.div
                        key={email._id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        onClick={() => (selectMode ? toggleSelectEmail(email._id) : setOpenEmail(email))}
                        className={cn(
                          "p-4 rounded-xl border max-w-[80%] cursor-pointer transition hover:brightness-110",
                          selectedIds.includes(email._id) && "ring-2 ring-primary",
                          email.type === 'sent'
                            ? "bg-primary/10 border-primary/20 ml-auto text-right"
                            : "bg-secondary/50 border-secondary/50"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2">
                            {selectMode && (
                              <input
                                type="checkbox"
                                checked={selectedIds.includes(email._id)}
                                onChange={() => toggleSelectEmail(email._id)}
                                onClick={(e) => e.stopPropagation()}
                                className="w-3.5 h-3.5 accent-primary shrink-0"
                              />
                            )}
                            <span className="text-sm font-semibold text-foreground">
                              {email.type === 'sent' ? 'You' : email.lead?.name || email.from}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs text-muted-foreground">
                              {new Date(email.timestamp).toLocaleString()}
                            </span>
                            <button
                              onClick={(e) => { e.stopPropagation(); handleDeleteEmail(email); }}
                              title="Delete email"
                              className="text-xs px-3 py-1.5 rounded-lg bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20 transition-colors inline-flex items-center gap-1.5"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Delete
                            </button>
                          </div>
                        </div>
                        <p className="text-lg font-medium mb-1">{email.subject}</p>
                        <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                          {preview}
                        </p>
                        <p className="text-[11px] text-primary/80 mt-1">{selectMode ? 'Click to select' : 'Click to open'}</p>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </GlassCard>
          </div>
          <div className="w-80">
            <GlassCard className="p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-foreground">Quick Reply</h3>
                <GlowButton
                  variant="secondary"
                  className="px-3"
                  onClick={() => handleGenerateReply()}
                  disabled={!effectiveReplyTarget || generatingReply}
                >
                  {generatingReply ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Generate
                    </>
                  )}
                </GlowButton>
              </div>
              <div className="space-y-3">
                <input
                  value={`Re: ${effectiveReplyTarget?.subject || conversation[conversation.length - 1]?.subject || ''}`}
                  readOnly
                  className="w-full bg-input-background border border-border rounded-xl px-4 py-2 text-sm text-foreground"
                />
                <textarea
                  value={replyBody}
                  onChange={(e) => setReplyBody(e.target.value)}
                  placeholder="Write your reply..."
                  className="w-full h-48 bg-input-background border border-border rounded-xl px-4 py-3 text-sm text-foreground resize-none focus:outline-none focus:border-primary/50"
                />
                <GlowButton className="w-full" onClick={handleReply} disabled={!effectiveReplyTarget || !replyBody.trim() || replying}>
                  {replying ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Reply className="w-4 h-4 mr-2" />
                      Send Reply
                    </>
                  )}
                </GlowButton>
                {!effectiveReplyTarget && (
                  <p className="text-xs text-muted-foreground text-center">
                    Waiting for a reply from this lead before you can respond here.
                  </p>
                )}
              </div>
            </GlassCard>
          </div>
        </div>
        <AnimatePresence>
          {openEmail && (
            <EmailDetailModal
              email={openEmail}
              onClose={() => setOpenEmail(null)}
              onReply={(email) => {
                setReplyTarget(email);
                setOpenEmail(null);
              }}
              onDelete={handleDeleteEmail}
              onDeleteAll={() => {
                setOpenEmail(null);
                handleDeleteAllInConversation();
              }}
              deleting={bulkDeleting}
            />
          )}
        </AnimatePresence>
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
              <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                <h3 className="font-semibold text-foreground flex items-center gap-2">
                  <Users className="w-4 h-4 text-primary" />
                  Leads
                </h3>
                <div className="flex items-center gap-3 flex-wrap">
                  {leadSelectMode && (
                    <button
                      onClick={toggleSelectAllLeads}
                      className="text-xs px-3 py-1.5 rounded-lg bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 transition-colors whitespace-nowrap"
                    >
                      {filteredLeads.length > 0 && filteredLeads.every((l) => leadSelectedIds.includes(l._id))
                        ? 'Deselect All'
                        : 'Select All'}
                    </button>
                  )}
                  {leadSelectMode && leadSelectedIds.length > 0 && (
                    <button
                      onClick={handleDeleteSelectedLeads}
                      disabled={leadBulkDeleting}
                      className="text-xs px-3 py-1.5 rounded-lg bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20 transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete ({leadSelectedIds.length})
                    </button>
                  )}
                  {filteredLeads.length > 0 && (
                    <button
                      onClick={toggleLeadSelectMode}
                      className="text-xs px-3 py-1.5 rounded-lg bg-secondary/50 text-muted-foreground border border-border hover:bg-secondary transition-colors whitespace-nowrap"
                    >
                      {leadSelectMode ? 'Cancel' : 'Select'}
                    </button>
                  )}
                  {filteredLeads.length > 0 && (
                    <button
                      onClick={handleDeleteAllLeads}
                      disabled={leadBulkDeleting}
                      className="text-xs px-3 py-1.5 rounded-lg bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20 transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete All
                    </button>
                  )}
                </div>
              </div>
              <div className="relative mb-3">
                <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={leadSearch}
                  onChange={(e) => setLeadSearch(e.target.value)}
                  placeholder="Search leads by name or email..."
                  className="w-full bg-input-background border border-border rounded-xl pl-9 pr-3 py-2 text-sm text-foreground outline-none focus:border-primary/50 placeholder:text-muted-foreground"
                />
              </div>
              <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                {leads.length === 0 && (
                  <div className="text-sm text-muted-foreground text-center py-6">No leads yet. Scrape some leads first.</div>
                )}
                {leads.length > 0 && filteredLeads.length === 0 && (
                  <div className="text-sm text-muted-foreground text-center py-6">
                    {leadSearch
                      ? `No leads match "${leadSearch}".`
                      : 'All leads have replied — continue those in Inbox & Conversations.'}
                  </div>
                )}
                {filteredLeads.map((lead) => {
                  const meta = statusMeta(lead.emailStatus);
                  const isSelected = leadSelectedIds.includes(lead._id);
                  return (
                    <div
                      key={lead._id}
                      onClick={() => (leadSelectMode ? toggleLeadSelect(lead._id) : selectLead(lead))}
                      className={cn(
                        "w-full text-left px-3 py-2.5 rounded-xl border transition cursor-pointer",
                        isSelected && "ring-2 ring-primary",
                        selectedLeadId === lead._id
                          ? "bg-primary/10 border-primary/40"
                          : "bg-card/50 border-border hover:border-border"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {leadSelectMode && (
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleLeadSelect(lead._id)}
                              onClick={(e) => e.stopPropagation()}
                              className="w-3.5 h-3.5 accent-primary shrink-0"
                            />
                          )}
                          <span className="text-sm text-foreground font-medium truncate">{lead.name}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={cn("text-[10px] px-2 py-0.5 rounded-full border", meta.cls)}>
                            {meta.label}
                          </span>
                          <button
                            onClick={(e) => { e.stopPropagation(); handleDeleteLead(lead); }}
                            title="Delete this lead"
                            className="text-xs px-3 py-1.5 rounded-lg bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20 transition-colors inline-flex items-center gap-1.5"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete
                          </button>
                        </div>
                      </div>
                      <div className="text-xs text-muted-foreground truncate mt-0.5">{lead.email || 'no email'}</div>
                    </div>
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
        <div className="grid lg:grid-cols-5 gap-6">
          {/* Conversation list */}
          <div className="lg:col-span-2 space-y-4">
            <GlassCard className="p-5">
              <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                <h3 className="font-semibold text-foreground flex items-center gap-2">
                  <Inbox className="w-4 h-4 text-primary" />
                  Conversations
                </h3>
                <div className="flex items-center gap-3 flex-wrap justify-end">
                  <button
                    onClick={handleSyncInbox}
                    disabled={syncing}
                    className="text-xs text-primary hover:text-primary/80 flex items-center gap-1 disabled:opacity-50 shrink-0"
                  >
                    <RefreshCw className={cn("w-3.5 h-3.5", syncing && "animate-spin")} />
                    Sync
                  </button>
                  {conversations.length > 0 && (
                    <button
                      onClick={toggleInboxSelectMode}
                      className="text-xs px-3 py-1.5 rounded-lg bg-secondary/50 text-muted-foreground border border-border hover:bg-secondary transition-colors whitespace-nowrap"
                    >
                      {inboxSelectMode ? 'Cancel' : 'Select'}
                    </button>
                  )}
                  {conversations.length > 0 && (
                    <button
                      onClick={handleDeleteAllConversations}
                      disabled={bulkDeleting}
                      className="text-xs px-3 py-1.5 rounded-lg bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20 transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete All
                    </button>
                  )}
                  {inboxSelectMode && (
                    <button
                      onClick={toggleSelectAllInbox}
                      className="text-xs px-3 py-1.5 rounded-lg bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 transition-colors whitespace-nowrap"
                    >
                      {filteredConversations.length > 0 && filteredConversations.every((c) => inboxSelectedLeadIds.includes(c.lead._id))
                        ? 'Deselect All'
                        : 'Select All'}
                    </button>
                  )}
                  {inboxSelectMode && inboxSelectedLeadIds.length > 0 && (
                    <button
                      onClick={handleDeleteSelectedConversations}
                      disabled={bulkDeleting}
                      className="text-xs px-3 py-1.5 rounded-lg bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20 transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete ({inboxSelectedLeadIds.length})
                    </button>
                  )}
                </div>
              </div>
              <div className="relative mb-3">
                <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={inboxSearch}
                  onChange={(e) => setInboxSearch(e.target.value)}
                  placeholder="Search by name, email, or subject..."
                  className="w-full bg-input-background border border-border rounded-xl pl-9 pr-3 py-2 text-sm text-foreground outline-none focus:border-primary/50 placeholder:text-muted-foreground"
                />
              </div>
              <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                {conversations.length === 0 ? (
                  <div className="text-sm text-muted-foreground text-center py-6">No conversations yet. Send an email first!</div>
                ) : filteredConversations.length === 0 ? (
                  <div className="text-sm text-muted-foreground text-center py-6">No conversations match "{inboxSearch}".</div>
                ) : (
                  filteredConversations.map((conv) => {
                    const lastEmail = conv.lastEmail;
                    const isSelected = inboxSelectedLeadIds.includes(conv.lead._id);
                    return (
                      <div
                        key={conv.lead._id}
                        onClick={() => (inboxSelectMode ? toggleInboxSelectLead(conv.lead._id) : loadConversation(conv.lead))}
                        className={cn(
                          "w-full text-left px-3 py-3 rounded-xl border transition cursor-pointer",
                          isSelected && "ring-2 ring-primary",
                          selectedConversationLead?._id === conv.lead._id
                            ? "bg-primary/10 border-primary/40"
                            : "bg-card/50 border-border hover:border-border"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {inboxSelectMode && (
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => toggleInboxSelectLead(conv.lead._id)}
                                onClick={(e) => e.stopPropagation()}
                                className="w-3.5 h-3.5 accent-primary shrink-0"
                              />
                            )}
                            <span className="text-sm text-foreground font-medium truncate">{conv.lead.name}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {conv.hasReplied && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-green-500/20 text-green-700 dark:text-green-400 border border-green-500/30">
                                New Reply
                              </span>
                            )}
                            <button
                              onClick={(e) => { e.stopPropagation(); handleDeleteConversation(conv); }}
                              title="Delete this conversation"
                              className="text-xs px-3 py-1.5 rounded-lg bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20 transition-colors inline-flex items-center gap-1.5"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Delete
                            </button>
                          </div>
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
                      </div>
                    );
                  })
                )}
              </div>
            </GlassCard>
          </div>

          {/* Placeholder for conversation */}
          <div className="lg:col-span-3">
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
