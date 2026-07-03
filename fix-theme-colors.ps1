# PowerShell script to batch update theme colors in all dashboard views

$files = @(
    "frontend\src\pages\dashboard\ScraperView.jsx",
    "frontend\src\pages\dashboard\AuditView.jsx",
    "frontend\src\pages\dashboard\OutreachView.jsx",
    "frontend\src\pages\dashboard\CopilotView.jsx",
    "frontend\src\pages\dashboard\CalendarView.jsx",
    "frontend\src\pages\dashboard\CRMView.jsx",
    "frontend\src\pages\dashboard\SettingsView.jsx"
)

$replacements = @{
    # Text colors
    'text-white/40' = 'text-muted-foreground'
    'text-white/60' = 'text-foreground/80'
    'text-white/50' = 'text-muted-foreground'
    'text-white/30' = 'text-muted-foreground/70'
    'text-white/20' = 'text-muted-foreground/50'
    'text-white"' = 'text-foreground"'
    
    # Backgrounds
    'bg-white/5 ' = 'bg-input-background '
    'bg-white/10 ' = 'bg-secondary '
    'bg-white/\[0\.03\]' = 'bg-card/50'
    
    # Borders  
    'border-white/10' = 'border-border'
    'border-white/8' = 'border-border'
    'border-white/5' = 'border-border'
    
    # Purple to Primary
    'text-purple-400' = 'text-primary'
    'text-purple-500' = 'text-primary'
    'bg-purple-500/20' = 'bg-primary/20'
    'border-purple-500/30' = 'border-primary/30'
    'border-purple-500/40' = 'border-primary/40'
    'border-purple-500/50' = 'border-primary/50'
    'focus:border-purple-500/50' = 'focus:border-primary/50'
}

Write-Host "🎨 Starting Theme Color Updates..." -ForegroundColor Cyan

foreach ($file in $files) {
    $fullPath = Join-Path $PSScriptRoot $file
    
    if (Test-Path $fullPath) {
        Write-Host "`n📄 Updating: $file" -ForegroundColor Yellow
        
        $content = Get-Content $fullPath -Raw
        $originalContent = $content
        
        foreach ($old in $replacements.Keys) {
            $new = $replacements[$old]
            if ($content -match [regex]::Escape($old)) {
                $content = $content -replace [regex]::Escape($old), $new
                Write-Host "  ✓ Replaced: $old → $new" -ForegroundColor Green
            }
        }
        
        if ($content -ne $originalContent) {
            Set-Content $fullPath -Value $content -NoNewline
            Write-Host "  ✅ File updated successfully!" -ForegroundColor Green
        } else {
            Write-Host "  ℹ️  No changes needed" -ForegroundColor Gray
        }
    } else {
        Write-Host "  ❌ File not found: $fullPath" -ForegroundColor Red
    }
}

Write-Host "`n✨ Theme update complete!" -ForegroundColor Cyan
Write-Host "📝 Next: Test light/dark mode in your app" -ForegroundColor Yellow
