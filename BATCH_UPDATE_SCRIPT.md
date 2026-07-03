# 🚀 Batch Theme Update Script

## Remaining Files Ki Quick Fix

### **Pattern Replacements Needed:**

Run these find-replace operations in VS Code for each remaining file:

#### **1. Text Colors:**
```
Find: text-white/40
Replace: text-muted-foreground

Find: text-white/60
Replace: text-foreground/80

Find: text-white/50
Replace: text-muted-foreground

Find: text-white"
Replace: text-foreground"

Find: text-white 
Replace: text-foreground 
```

#### **2. Backgrounds:**
```
Find: bg-white/5 
Replace: bg-input-background 

Find: bg-white/10 
Replace: bg-secondary 

Find: bg-white/\[0\.03\]
Replace: bg-card/50

Find: bg-\[#0A0E27\]
Replace: bg-background

Find: bg-\[#0D1235\]
Replace: bg-card
```

#### **3. Borders:**
```
Find: border-white/10
Replace: border-border

Find: border-white/8
Replace: border-border

Find: border-white/5
Replace: border-border
```

#### **4. Purple -> Primary:**
```
Find: text-purple-400
Replace: text-primary

Find: text-purple-500
Replace: text-primary

Find: bg-purple-500/20
Replace: bg-primary/20

Find: border-purple-500/
Replace: border-primary/

Find: focus:border-purple-500/50
Replace: focus:border-primary/50
```

## Files Remaining:

1. ✅ ScraperView.jsx - STARTED
2. ⏳ AuditView.jsx
3. ⏳ OutreachView.jsx
4. ⏳ CopilotView.jsx
5. ⏳ CalendarView.jsx
6. ⏳ CRMView.jsx
7. ⏳ SettingsView.jsx

## VS Code Multi-File Replace:

1. Press `Ctrl + Shift + H` (Find and Replace in Files)
2. Add file filter: `**\/pages/dashboard/*.jsx`
3. Use patterns above one by one
4. Click "Replace All" for each pattern

## ✅ Testing After Update:

1. Light mode test:
   - Check all text is readable
   - Score badges visible
   - Stage badges clear
   - Forms and inputs have contrast

2. Dark mode test:
   - Text still visible
   - Badges show properly
   - No pure white/black conflicts
