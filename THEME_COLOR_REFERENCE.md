# Theme Color Reference Guide

## Quick Reference for Light/Dark Mode Colors

### Status & Alert Colors

| Component Type | Light Mode | Dark Mode | Usage |
|---------------|------------|-----------|-------|
| **Success Messages** | `text-green-700` | `text-green-400` | Confirmations, completed actions |
| **Error Messages** | `text-red-700` | `text-red-400` | Errors, failures |
| **Warning/Info** | `text-amber-800` | `text-amber-200` | Warnings, important info |
| **Info (Blue)** | `text-blue-700` | `text-blue-400` | General information |
| **Primary Action** | `text-purple-700` | `text-purple-400` | Primary UI elements |

### Badge Pattern
```jsx
// Success Badge
className="bg-green-500/10 border border-green-500/20 text-green-700 dark:text-green-400"

// Error/Danger Badge  
className="bg-red-500/10 border border-red-500/20 text-red-700 dark:text-red-400"

// Warning Badge
className="bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200"

// Info Badge
className="bg-blue-500/10 border border-blue-500/20 text-blue-700 dark:text-blue-400"
```

### Icon Colors

| Icon Purpose | Light Mode | Dark Mode |
|-------------|------------|-----------|
| Success Icon | `text-green-600` | `text-green-400` |
| Error Icon | `text-red-600` | `text-red-400` |
| Warning Icon | `text-amber-600` | `text-amber-400` |
| Info Icon | `text-cyan-600` | `text-cyan-400` |
| Primary Icon | `text-primary` | `text-primary` |

### Status Indicators

| Status | Background | Text (Light) | Text (Dark) |
|--------|-----------|--------------|-------------|
| Active/Confirmed | `bg-green-500/10` | `text-green-700` | `text-green-400` |
| Pending/Warning | `bg-yellow-500/10` | `text-yellow-700` | `text-yellow-400` |
| Inactive/Error | `bg-red-500/10` | `text-red-700` | `text-red-400` |
| In Progress | `bg-blue-500/10` | `text-blue-700` | `text-blue-400` |

### Background Pattern
```jsx
// Card/Container
bg-card border border-border

// Input Fields
bg-input-background border border-border text-foreground

// Hover States (for lists/buttons)
hover:bg-primary/5 hover:border-primary/30
```

### Text Hierarchy
```jsx
// Main headings
text-foreground font-bold

// Subheadings  
text-foreground font-semibold

// Body text
text-foreground

// Secondary text
text-muted-foreground

// Placeholder text
placeholder:text-muted-foreground
```

## Common Patterns Used

### Alert Box
```jsx
<div className="p-3 rounded-xl bg-{color}-500/10 border border-{color}-500/30 text-{color}-800 dark:text-{color}-200">
  <Icon className="w-4 h-4" />
  Alert message here
</div>
```

### Status Badge
```jsx
<span className="px-2 py-0.5 rounded-full border bg-{color}-500/10 border-{color}-500/20 text-{color}-700 dark:text-{color}-400">
  Status
</span>
```

### Button States
```jsx
// Primary Button
className="bg-gradient-to-r from-purple-600 to-violet-600 text-white"

// Secondary Button  
className="bg-input-background border border-border text-foreground hover:bg-secondary"

// Danger Button
className="bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-400"
```

### Chat Message Bubbles (Special Case)
```jsx
// AI Message
className="bg-primary/10 border border-primary/20 text-slate-800 dark:text-slate-100"

// User Message (always on gradient)
className="bg-gradient-to-br from-purple-600 to-violet-600 text-white"
```

## CSS Variables Available

From `theme.css`:

### Light Mode Values
- `--foreground: #1e293b` (dark gray)
- `--background: #e8e4f3` (lavender)
- `--muted-foreground: #64748b` (gray)
- `--input-background: rgba(255, 255, 255, 0.5)` (white translucent)

### Dark Mode Values  
- `--foreground: #f5f5f5` (light gray)
- `--background: #1a1a1a` (dark)
- `--muted-foreground: #a3a3a3` (light gray)
- `--input-background: rgba(255, 255, 255, 0.05)` (white very translucent)

## Quick Tips

1. **Always use dark: variant** for colored text (green, red, amber, etc.)
2. **Add borders to badges** for better definition in light mode
3. **Use semantic variables** (`text-foreground`, `bg-card`) for main UI
4. **Use specific colors** (`text-green-700 dark:text-green-400`) for status/alerts
5. **Test both modes** - what looks good in dark may be invisible in light!

## Examples from Fixed Pages

### CopilotView - Chat Messages
```jsx
// AI message bubble
<div className="bg-primary/10 border border-primary/20 text-slate-800 dark:text-slate-100 rounded-2xl">
  {message}
</div>
```

### OutreachView - Status Badges
```jsx
case "sent": 
  return { cls: "bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/20" }
```

### CalendarView - Meeting Status
```jsx
<span className="bg-green-500/10 text-green-700 dark:text-green-400 border border-green-500/20">
  Confirmed
</span>
```

### ScraperView - Success Message
```jsx
<div className="bg-green-500/10 border border-green-500/30 text-green-700 dark:text-green-400">
  ✓ {results.length} leads scraped successfully!
</div>
```

---
**Remember:** The pattern is consistent across all pages for maintainability!
