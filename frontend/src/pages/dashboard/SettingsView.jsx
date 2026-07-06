import { useState, useEffect } from "react";
import { User, Shield, CheckCircle, AlertCircle, Mail } from "lucide-react";
import { GlassCard, GlowButton } from "../../utils/helpers";
import { useAuth } from "../../contexts/AuthContext";
import { authAPI, settingsAPI } from "../../services/api";

export default function SettingsView() {
  const { user, updateUser } = useAuth();

  // ── Profile form ────────────────────────────────────────────────
  const [name,  setName]  = useState(user?.name  || "");
  const [email, setEmail] = useState(user?.email || "");
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileMsg, setProfileMsg] = useState(null); // { type: 'success'|'error', text }

  const handleSaveProfile = async () => {
    if (!name.trim() || !email.trim()) {
      setProfileMsg({ type: "error", text: "Name and email are required." });
      return;
    }
    try {
      setProfileLoading(true);
      setProfileMsg(null);
      const res = await authAPI.updateProfile({ name: name.trim(), email: email.trim() });
      updateUser(res.data.user); // update sidebar name instantly
      setProfileMsg({ type: "success", text: "Profile updated successfully!" });
    } catch (err) {
      setProfileMsg({ type: "error", text: err.message || "Failed to update profile." });
    } finally {
      setProfileLoading(false);
    }
  };

  // ── Password form ────────────────────────────────────────────────
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword,     setNewPassword]     = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passLoading, setPassLoading] = useState(false);
  const [passMsg, setPassMsg] = useState(null);

  const handleUpdatePassword = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPassMsg({ type: "error", text: "All password fields are required." });
      return;
    }
    if (newPassword.length < 6) {
      setPassMsg({ type: "error", text: "New password must be at least 6 characters." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassMsg({ type: "error", text: "New passwords do not match." });
      return;
    }
    try {
      setPassLoading(true);
      setPassMsg(null);
      await authAPI.updatePassword({ currentPassword, newPassword });
      setPassMsg({ type: "success", text: "Password updated successfully!" });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setPassMsg({ type: "error", text: err.message || "Failed to update password." });
    } finally {
      setPassLoading(false);
    }
  };

  // ── Email template / signature structure ───────────────────────────
  const [template, setTemplate] = useState({
    companyName: "", senderName: "", senderTitle: "", phone: "", website: "", signOff: "Best regards", footerNote: "",
  });
  const [templateLoading, setTemplateLoading] = useState(true);
  const [templateSaving, setTemplateSaving] = useState(false);
  const [templateMsg, setTemplateMsg] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await settingsAPI.getEmailTemplate();
        setTemplate((prev) => ({ ...prev, ...res.data.template }));
      } catch (err) {
        console.error("Failed to load email template:", err);
      } finally {
        setTemplateLoading(false);
      }
    })();
  }, []);

  const setField = (key) => (e) => setTemplate((prev) => ({ ...prev, [key]: e.target.value }));

  const handleSaveTemplate = async () => {
    try {
      setTemplateSaving(true);
      setTemplateMsg(null);
      const res = await settingsAPI.updateEmailTemplate(template);
      setTemplate((prev) => ({ ...prev, ...res.data.template }));
      setTemplateMsg({ type: "success", text: "Email structure saved — every email the app sends will use this from now on." });
    } catch (err) {
      setTemplateMsg({ type: "error", text: err.message || "Failed to save email structure." });
    } finally {
      setTemplateSaving(false);
    }
  };

  const inputClass = "w-full bg-input-background border border-border rounded-xl px-3 py-2 text-foreground text-sm outline-none focus:border-primary/50 transition-colors";

  const Msg = ({ msg }) => {
    if (!msg) return null;
    return (
      <div className={`flex items-center gap-2 text-xs px-3 py-2 rounded-lg border ${
        msg.type === "success"
          ? "bg-green-500/10 border-green-500/30 text-green-700 dark:text-green-400"
          : "bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-400"
      }`}>
        {msg.type === "success"
          ? <CheckCircle className="w-3.5 h-3.5 shrink-0" />
          : <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
        {msg.text}
      </div>
    );
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-xl font-bold text-foreground" style={{ fontFamily: "Orbitron, sans-serif" }}>Settings</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Manage your account details</p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">

        {/* ── Profile ─────────────────────────────────────────────── */}
        <GlassCard className="p-5">
          <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
            <User className="w-4 h-4 text-primary" /> Profile
          </h3>
          <div className="space-y-4">
            <div>
              <label className="text-xs text-muted-foreground block mb-1">Full Name</label>
              <input
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Your name"
                className={inputClass}
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground block mb-1">Email</label>
              <input
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="your@email.com"
                type="email"
                className={inputClass}
              />
            </div>
            <Msg msg={profileMsg} />
            <GlowButton
              className="w-full justify-center"
              onClick={handleSaveProfile}
              disabled={profileLoading}
            >
              {profileLoading ? "Saving…" : "Save Changes"}
            </GlowButton>
          </div>
        </GlassCard>

        {/* ── Password ─────────────────────────────────────────────── */}
        <GlassCard className="p-5">
          <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
            <Shield className="w-4 h-4 text-cyan-600 dark:text-cyan-400" /> Security
          </h3>
          <div className="space-y-4">
            <div>
              <label className="text-xs text-muted-foreground block mb-1">Current Password</label>
              <input
                type="password"
                value={currentPassword}
                onChange={e => setCurrentPassword(e.target.value)}
                placeholder="••••••••"
                className={inputClass}
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground block mb-1">New Password</label>
              <input
                type="password"
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                placeholder="Min 6 characters"
                className={inputClass}
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground block mb-1">Confirm New Password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
                className={inputClass}
              />
            </div>
            <Msg msg={passMsg} />
            <GlowButton
              variant="cyan"
              className="w-full justify-center"
              onClick={handleUpdatePassword}
              disabled={passLoading}
            >
              {passLoading ? "Updating…" : "Update Password"}
            </GlowButton>
          </div>
        </GlassCard>

        {/* ── Email template / structure ──────────────────────────── */}
        <GlassCard className="p-5 md:col-span-2">
          <h3 className="font-semibold text-foreground mb-1 flex items-center gap-2">
            <Mail className="w-4 h-4 text-purple-600 dark:text-purple-400" /> Email Template
          </h3>
          <p className="text-xs text-muted-foreground mb-4">
            This professional structure is applied to every email the app sends — auto-send after scraping,
            AI-generated outreach, and anything you type manually. Save once and it stays until you change it.
          </p>
          {templateLoading ? (
            <div className="text-sm text-muted-foreground py-6 text-center">Loading…</div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Your Name</label>
                <input value={template.senderName} onChange={setField("senderName")} placeholder="Jane Doe" className={inputClass} />
              </div>
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Your Title</label>
                <input value={template.senderTitle} onChange={setField("senderTitle")} placeholder="Founder" className={inputClass} />
              </div>
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Company Name</label>
                <input value={template.companyName} onChange={setField("companyName")} placeholder="Acme Growth Agency" className={inputClass} />
              </div>
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Sign-off Phrase</label>
                <input value={template.signOff} onChange={setField("signOff")} placeholder="Best regards" className={inputClass} />
              </div>
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Phone (optional)</label>
                <input value={template.phone} onChange={setField("phone")} placeholder="+1 555 123 4567" className={inputClass} />
              </div>
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Website (optional)</label>
                <input value={template.website} onChange={setField("website")} placeholder="acmeagency.com" className={inputClass} />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs text-muted-foreground block mb-1">Footer Note (optional)</label>
                <input value={template.footerNote} onChange={setField("footerNote")} placeholder="e.g. You're receiving this because you're listed as a public business contact." className={inputClass} />
              </div>

              {/* Preview */}
              <div className="sm:col-span-2 bg-input-background border border-border rounded-xl p-4">
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-2">Signature preview</p>
                <p className="text-sm text-foreground/70 italic">…email body goes here…</p>
                <div className="mt-3 pt-3 border-t border-border">
                  <p className="text-sm text-foreground">{template.signOff || "Best regards"},</p>
                  {template.senderName && <p className="text-sm font-semibold text-foreground">{template.senderName}</p>}
                  {(template.senderTitle || template.companyName) && (
                    <p className="text-xs text-muted-foreground">{[template.senderTitle, template.companyName].filter(Boolean).join(" · ")}</p>
                  )}
                  {(template.phone || template.website) && (
                    <p className="text-xs text-muted-foreground mt-0.5">{[template.phone, template.website].filter(Boolean).join("  |  ")}</p>
                  )}
                </div>
                {template.footerNote && <p className="text-[11px] text-muted-foreground/70 mt-3">{template.footerNote}</p>}
              </div>

              <div className="sm:col-span-2"><Msg msg={templateMsg} /></div>
              <GlowButton
                variant="secondary"
                className="w-full justify-center sm:col-span-2"
                onClick={handleSaveTemplate}
                disabled={templateSaving}
              >
                {templateSaving ? "Saving…" : "Save Email Structure"}
              </GlowButton>
            </div>
          )}
        </GlassCard>

      </div>
    </div>
  );
}
