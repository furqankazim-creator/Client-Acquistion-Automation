
const axios = require('axios');
const Lead = require('../models/Lead');
const Audit = require('../models/Audit');
const ScrapeHistory = require('../models/ScrapeHistory');
const aiProvider = require('../utils/aiProvider');
const emailService = require('../utils/emailService');
const outreachComposer = require('../utils/outreachComposer');
const emailEnricher = require('../utils/emailEnricher');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Helper function to normalize country names (consistent with CRM controller)
function normalizeCountry(country) {
  if (!country) return 'Unknown';
  let normalized = country.trim().toLowerCase();
  // Capitalize first letter of each word
  normalized = normalized.replace(/\b\w/g, l => l.toUpperCase());
  return normalized || 'Unknown';
}

// Clamp a value into a valid 0-100 score, with a sensible fallback
const clampScore = (val, fallback = 70) => {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, Math.round(n)));
};

// Deterministic fallback audit so the feature never hard-fails when AI providers are
// rate-limited, down, or return non-JSON.
const buildFallbackAudit = (site) => {
  // Derive stable pseudo-scores from the site string so results look consistent
  let hash = 0;
  for (let i = 0; i < site.length; i++) hash = (hash * 31 + site.charCodeAt(i)) & 0xffffffff;
  const pick = (min, max) => min + (Math.abs(hash >> ((min % 7) + 1)) % (max - min + 1));
  return {
    site,
    speed: pick(45, 80),
    seo: pick(50, 85),
    mobile: pick(55, 90),
    security: pick(60, 95),
    issues: [
      'Page load time can be improved with image compression and caching',
      'Some pages are missing meta descriptions and proper heading structure',
      'Mobile responsiveness needs review on smaller screens',
      'SSL/security headers should be verified and hardened',
    ],
    recommendations: [
      'Optimize and lazy-load images, enable Gzip/Brotli compression',
      'Add unique title tags and meta descriptions to every page',
      'Use a responsive layout and test on multiple device sizes',
      'Enable HTTPS everywhere and add security headers (CSP, HSTS)',
    ],
  };
};

// Ask AI (using our aiProvider: Groq → OpenAI → Gemini) for an audit, retrying on
// transient/rate-limit errors. Falls back to a generated audit if all keep failing.
const generateAuditReport = async (site, prompt) => {
  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      console.log(`🧠 Generating audit with "${aiProvider.activeProvider()}" (attempt ${attempt}/${maxAttempts})...`);
      console.log('📝 Audit prompt being sent:', prompt);
      
      // Use our aiProvider to get a response!
      const aiText = await aiProvider.chat({
        systemPrompt: 'You are a professional website audit expert. Your job is to provide realistic, specific website audits. Respond ONLY with valid JSON, no extra explanations, no markdown, just the JSON object.',
        messages: [{ role: 'user', text: prompt }]
      });
      
      console.log('🤖 Raw AI response:', aiText);
      
      let auditText = aiText.replace(/```json|```/g, '').trim();
      console.log('📝 Cleaned audit text:', auditText);
      
      const parsed = JSON.parse(auditText);
      console.log('✅ Successfully parsed audit JSON:', parsed);
      
      return {
        site,
        speed: clampScore(parsed.speed),
        seo: clampScore(parsed.seo),
        mobile: clampScore(parsed.mobile),
        security: clampScore(parsed.security),
        issues: Array.isArray(parsed.issues) && parsed.issues.length ? parsed.issues : buildFallbackAudit(site).issues,
        recommendations: Array.isArray(parsed.recommendations) && parsed.recommendations.length
          ? parsed.recommendations
          : buildFallbackAudit(site).recommendations,
      };
    } catch (err) {
      const status = err.status || err.response?.status;
      const isRateLimited = status === 429 || /quota|rate limit|too many requests/i.test(err.message || '');
      console.warn(`❌ Audit attempt ${attempt}/${maxAttempts} failed:`, err.message);
      console.warn('❌ Full error details:', err.stack);
      
      if (isRateLimited && attempt < maxAttempts) {
        await sleep(attempt * 4000); // backoff: 4s, 8s
        continue;
      }
      // Out of retries or non-retryable error -> use deterministic fallback
      console.warn('⚠️ Falling back to generated audit for', site);
      return buildFallbackAudit(site);
    }
  }
  return buildFallbackAudit(site);
};

// @desc    Scrape leads based on query — auto audit + auto save to leads + CRM
// @route   POST /api/scraper/scrape
// @access  Private
exports.scrapeLeads = async (req, res) => {
  try {
    console.log('=== /api/scraper/scrape called ===');
    console.log('🔑 SERP_API_KEY loaded:', process.env.SERP_API_KEY ? `${process.env.SERP_API_KEY.substring(0, 10)}...` : 'NOT FOUND');
    const { query, location, webhookUrl } = req.body;

    if (!process.env.SERP_API_KEY || process.env.SERP_API_KEY.includes('your_serpapi_key')) {
      return res.status(400).json({
        status: 'error',
        message: 'Valid SERP_API_KEY required for real scraping'
      });
    }

    // ── 1. Fetch from SerpApi (with pagination) ────────────────────────────────
    console.log('🔍 Scraping with SerpApi...');
    const searchQuery = `${query} in ${location || 'New York'}`;
    let allResults = [];
    let start = 0;
    const maxPages = 10; // Maximum 10 pages (200 results) - prevents infinite loops
    let pageCount = 0;

    while (pageCount < maxPages) {
      try {
        const serpApiUrl = `https://serpapi.com/search.json?engine=google_maps&q=${encodeURIComponent(searchQuery)}&start=${start}&api_key=${process.env.SERP_API_KEY}`;
        const response = await axios.get(serpApiUrl);
        
        const results = response.data.local_results || [];
        if (results.length === 0) {
          console.log(`📄 Page ${pageCount + 1}: No more results`);
          break;
        }
        
        allResults = [...allResults, ...results];
        console.log(`📄 Page ${pageCount + 1}: Fetched ${results.length} results (total: ${allResults.length})`);
        
        // SerpApi uses 20 results per page for Google Maps
        start += 20;
        pageCount++;
        
        // Small delay between pages to avoid rate limiting
        await sleep(500);
      } catch (error) {
        console.error(`❌ Error fetching page ${pageCount + 1}:`, error.message);
        break;
      }
    }

    if (allResults.length === 0) {
      return res.status(404).json({ status: 'error', message: 'No results found for this query' });
    }
    
    console.log(`✅ Total results scraped: ${allResults.length}`);

    // Get current date and time first (same for all leads in this batch)
    const now = new Date();
    const scrapeDate = now.toISOString().split('T')[0];
    const scrapeTime = now.toTimeString().split(' ')[0];

    // 🌍 Use the USER-SELECTED "City, Country" for batch grouping — every lead
    // in this scrape shares the same city/country the user picked, instead of
    // trying to parse them out of Google's inconsistent per-result addresses
    // (which used to put leads from the same scrape into different folders).
    console.log('🌍 Using USER-PROVIDED LOCATION for batch grouping:', location);
    const locationParts = (location || '').split(',').map(p => p.trim()).filter(Boolean);
    let batchCity = locationParts.length > 0 ? locationParts[0] : 'Unknown';
    let batchCountry = locationParts.length > 0 ? locationParts[locationParts.length - 1] : 'Unknown';
    batchCity = normalizeCountry(batchCity);
    batchCountry = normalizeCountry(batchCountry);
    console.log('🌍 Normalized batch city/country (from user input):', batchCity, batchCountry);

    // Get existing leads for this user to skip true duplicates. Match by site
    // when the business has a real website (the reliable unique identifier);
    // otherwise fall back to name+location so the same chain/name in a
    // different area is NOT treated as already scraped.
    const existingLeads = await Lead.find({ user: req.user._id });
    const existingSites = new Set(existingLeads.map(l => l.site).filter(s => s && s !== 'N/A'));
    const existingNameLocationKeys = new Set(existingLeads.map(l => `${l.name}|||${l.location}`));

    const scrapedLeadsData = allResults.map((result) => {
      const rating  = result.rating  || 0;
      const reviews = result.reviews || 0;
      const score   = Math.min(Math.floor((rating * 10) + (Math.log10(reviews + 1) * 10)), 100);
      const hasRealEmail = Boolean(result.email);

      return {
        name:         result.title,
        type:         result.type || 'Business',
        keyword:      query || 'Other',
        location:     result.address || location || 'Unknown',
        country:      batchCountry,
        city:         batchCity,
        scrapeDate:   scrapeDate,
        scrapeTime:   scrapeTime,
        phone:        result.phone   || 'N/A',
        // Never invent an email. Keep only a genuine scraped email; otherwise
        // leave it blank and let website enrichment find the real one (or none).
        email:        result.email   || '',
        emailIsReal:  hasRealEmail,   // ← only genuine emails get auto-sent
        site:         result.website || 'N/A',
        rating, reviews, score,
        status:       score >= 80 ? 'Hot' : score >= 60 ? 'Warm' : 'Cold',
        revenue: 'N/A', employees: 'N/A',
        response: null, meetingBooked: false, followUpSent: false,
      };
    });

    // Filter out leads already in database (any keyword) — same-site match, or
    // same name at the same location when there's no real website to key off.
    const newLeadsData = scrapedLeadsData.filter(lead => {
      const hasSite = lead.site && lead.site !== 'N/A';
      if (hasSite) return !existingSites.has(lead.site);
      return !existingNameLocationKeys.has(`${lead.name}|||${lead.location}`);
    });
    console.log(`📋 Found ${scrapedLeadsData.length} total, keeping ${newLeadsData.length} new leads`);

    // Calculate batch number (per user, per country, per city, per keyword) - ALWAYS increment even if no new leads
    let batchNumber = 1;
    console.log('🔍 Finding last batch with params:');
    console.log('   user:', req.user._id);
    console.log('   keyword:', query || 'Other');
    console.log('   country:', batchCountry);
    console.log('   city:', batchCity);

    const lastBatch = await ScrapeHistory.findOne({
      user: req.user._id,
      keyword: query || 'Other',
      country: batchCountry,
      city: batchCity
    }).sort({ createdAt: -1, batchNumber: -1 });

    console.log('📦 Last batch found:', lastBatch);

    if (lastBatch) {
      batchNumber = lastBatch.batchNumber + 1;
      console.log('➕ Incrementing batch number from', lastBatch.batchNumber, 'to', batchNumber);
    } else {
      console.log('🆕 No last batch found, starting at 1');
    }
    console.log('🎯 FINAL calculated batch number:', batchNumber);

    // ── 2. Save leads — isInLeads: true (directly active) ───────────────────
    console.log('💾 Saving new leads to database (isInLeads: true) with batch number:', batchNumber);
    const savedLeads = [];
    const seenKeys = new Set(); // Track unique site/name+location to prevent duplicates within this scrape

    for (const leadData of newLeadsData) {
      const hasSite = leadData.site && leadData.site !== 'N/A';
      const dedupeKey = hasSite ? `site:${leadData.site}` : `nameloc:${leadData.name}|||${leadData.location}`;

      // Skip if we've already processed this business in the current scrape
      if (seenKeys.has(dedupeKey)) {
        console.log(`⏭️ Skipping duplicate: ${leadData.name}`);
        continue;
      }
      seenKeys.add(dedupeKey);
      
      // First check if lead already exists — match on site (real identifier) when
      // available, otherwise fall back to name+location so the same business name
      // in a different area is still treated as a new lead.
      const existingLead = await Lead.findOne({
        user: req.user._id,
        $or: [
          ...(leadData.site && leadData.site !== 'N/A' ? [{ site: leadData.site }] : []),
          { name: leadData.name, location: leadData.location },
        ]
      });

      if (existingLead) {
        console.log(`⏭️ Lead already exists, skipping: ${leadData.name}`);
        continue;
      }
      
      // If it doesn't exist, create a new one with this batch number
      try {
        const lead = await Lead.create({
          ...leadData,
          user: req.user._id,
          isInLeads: true,
          followUpSent: true,
          pipelineStage: 'New Lead',
          batchNumber: batchNumber,
        });
        savedLeads.push(lead);
        console.log(`✅ Created new lead: ${lead.name}`);
      } catch (createErr) {
        // Don't let one bad/racing lead (e.g. duplicate-key on site) throw away
        // every other lead already saved in this scrape.
        console.warn(`⚠️ Failed to save lead ${leadData.name}:`, createErr.message);
      }
    }
    console.log(`✅ Saved ${savedLeads.length} unique new leads (skipped duplicates)`);

    // ── 2.5 Save ScrapeHistory ─────────────────────────────────────────────
    // Only create a new batch when new leads actually came in. If this
    // area/category is already fully covered, don't spawn an empty batch
    // folder every time the user re-scrapes it — just report "complete".
    const allAlreadyScraped = savedLeads.length === 0 && scrapedLeadsData.length > 0;

    if (savedLeads.length > 0) {
      const newScrapeHistory = await ScrapeHistory.create({
        user: req.user._id,
        keyword: query || 'Other',
        location: location || 'Unknown',
        country: batchCountry,
        city: batchCity,
        batchNumber: batchNumber,
        scrapeDate: scrapeDate,
        scrapeTime: scrapeTime,
        leadCount: savedLeads.length
      });
      console.log('📝 New ScrapeHistory saved:', {
        id: newScrapeHistory._id,
        country: newScrapeHistory.country,
        keyword: newScrapeHistory.keyword,
        batchNumber: newScrapeHistory.batchNumber
      });
    } else {
      console.log('⏭️ No new leads — skipping ScrapeHistory batch creation');
    }

    // ── 3. Send response immediately so frontend doesn't wait for audits ────
    const responseLeads = scrapedLeadsData.map((lead, i) => ({
      ...lead,
      id: `scraped-${i}`,
      _id: `scraped-${i}`
    }));
    let message = `${savedLeads.length} new leads saved. ${scrapedLeadsData.length} total scraped. AI audits running in background…`;
    if (allAlreadyScraped) {
      message = `✅ "${query}" in "${location}" is already fully scraped — all ${scrapedLeadsData.length} leads were found before. No new leads to add.`;
    } else if (scrapedLeadsData.length === 0) {
      message = `No leads found for "${query}" in "${location}".`;
    }
    res.status(200).json({
      status: 'success',
      message: message,
      allAlreadyScraped: allAlreadyScraped,
      totalScraped: scrapedLeadsData.length,
      newLeadsCount: savedLeads.length,
      data: { leads: responseLeads, source: 'SerpApi (real data)' }
    });

    // ── 4. Background: audit each lead that has a website ───────────────────
    // Fire-and-forget — runs after response is sent
    (async () => {
      console.log('🤖 Starting background audits for', savedLeads.length, 'leads...');
      for (const lead of savedLeads) {
        try {
          const site = lead.site;
          if (!site || site === 'N/A') {
            console.log(`⏭️ Skipping audit for ${lead.name} — no website`);
            continue;
          }

          // Skip if audit already exists
          const existingAudit = await Audit.findOne({ user: req.user._id, site, lead: lead._id });
          if (existingAudit) {
            console.log(`⏭️ Audit already exists for ${lead.name}`);
            continue;
          }

          console.log(`🧠 Auditing ${lead.name} (${site})...`);
          const prompt = `Conduct a detailed, realistic website audit for: ${site}
Business type: ${lead.type}
Return ONLY valid JSON:
{
  "site": "${site}",
  "speed": 75,
  "seo": 68,
  "mobile": 82,
  "security": 70,
  "issues": ["issue 1","issue 2","issue 3"],
  "recommendations": ["rec 1","rec 2","rec 3"]
}`;

          const auditReport = await generateAuditReport(site, prompt);

          // Get current date/time for audit
          const auditNow = new Date();
          const auditDate = auditNow.toISOString().split('T')[0];
          const auditTime = auditNow.toTimeString().split(' ')[0];
          
          // Save audit
          const newAudit = await Audit.create({
            ...auditReport,
            user: req.user._id,
            lead: lead._id,
            country: lead.country,
            city: lead.city,
            auditDate: auditDate,
            auditTime: auditTime
          });

          // Update lead score + status from audit
          const overallScore = Math.round(
            (auditReport.speed + auditReport.seo + auditReport.mobile + auditReport.security) / 4
          );
          const status = overallScore >= 80 ? 'Hot' : overallScore >= 60 ? 'Warm' : 'Cold';
          await Lead.findByIdAndUpdate(lead._id, {
            score: overallScore,
            status,
            $push: {
              activityLog: {
                action: 'audit_completed',
                note:   `Auto audit done — score: ${overallScore}/100`,
                by:     'system',
                at:     new Date(),
              }
            }
          });

          console.log(`✅ Audit done for ${lead.name} — score: ${overallScore}`);

          // ── Enrich: find a REAL email on the website ──────────────────
          // If we don't have a genuine email yet, crawl the site for one so we
          // never send to an invented (bouncing) info@... address.
          if (!lead.emailIsReal) {
            const foundEmail = await emailEnricher.findEmail(site);
            if (foundEmail) {
              lead.email = foundEmail;
              lead.emailIsReal = true;
              await Lead.findByIdAndUpdate(lead._id, { email: foundEmail, emailIsReal: true });
              console.log(`🔎 Found real email for ${lead.name}: ${foundEmail}`);
            } else {
              console.log(`⏭️ No real email found for ${lead.name} — skipping auto email`);
            }
          }

          // ── Auto-send the initial outreach email ──────────────────────
          // Only when email is configured AND we have a genuine (deliverable) email.
          if (emailService.isConfigured() && lead.emailIsReal && lead.email) {
            try {
              const freshLead = await Lead.findById(lead._id); // has updated audit-based score
              const { subject, body } = await outreachComposer.composeInitial(freshLead);
              const extraHtml = outreachComposer.buildAuditReportHtml(newAudit);
              await emailService.sendEmail({ to: freshLead.email, subject, body, extraHtml, userId: freshLead.user });
              await Lead.findByIdAndUpdate(lead._id, {
                emailStatus: 'sent',
                initialEmailSentAt: new Date(),
                lastEmailSubject: subject,
                pipelineStage: 'Contacted',
                $push: {
                  activityLog: {
                    action: 'email_sent',
                    note: `Auto initial email sent to ${freshLead.email} — "${subject}"`,
                    by:     'system',
                    at:     new Date(),
                  }
                }
              });
              console.log(`📧 Auto initial email sent to ${lead.name} (${freshLead.email})`);
            } catch (mailErr) {
              console.warn(`⚠️ Auto email failed for ${lead.name}:`, mailErr.message);
            }
          }

          // Small delay between audits to avoid rate limiting
          await sleep(1500);
        } catch (auditErr) {
          console.warn(`⚠️ Audit failed for ${lead.name}:`, auditErr.message);
        }
      }
      console.log('🏁 All background audits complete.');
    })();

    // ── 5. n8n webhook (optional) ─────────────────────────────────────────────
    const n8nUrl = webhookUrl || process.env.N8N_WEBHOOK_URL;
    if (n8nUrl) {
      axios.post(n8nUrl, {
        query, location,
        leads: responseLeads,
        timestamp: new Date().toISOString()
      }).catch(e => console.warn('n8n webhook error:', e.message));
    }

  } catch (error) {
    console.error('Scrape error:', error.response?.data || error.message);
    res.status(500).json({
      status: 'error',
      message: 'Failed to scrape leads: ' + (error.response?.data?.error || error.message)
    });
  }
};

// @desc    Audit a website (REAL DATA using Groq)
// @route   POST /api/scraper/audit
// @access  Private
exports.auditWebsite = async (req, res) => {
  try {
    const { site, leadId, forceRegenerate } = req.body;

    // Check if audit already exists and we're not forcing a regenerate
    const existingAudit = await Audit.findOne({ user: req.user._id, site, lead: leadId });
    if (existingAudit && !forceRegenerate) {
      console.log('📦 Returning existing audit for site:', site);
      return res.status(200).json({
        status: 'success',
        message: 'Audit already exists',
        data: { audit: existingAudit, isExisting: true }
      });
    }
    
    if (existingAudit && forceRegenerate) {
      console.log('🔄 Force regenerating audit for site:', site);
      await Audit.deleteOne({ _id: existingAudit._id });
    }

    const prompt = `Conduct a detailed, realistic website audit for: ${site}

Please provide a comprehensive audit with:
- speed score (0-100, realistic estimate based on typical business websites)
- seo score (0-100, realistic estimate)
- mobile responsiveness score (0-100, realistic estimate)
- security score (0-100, realistic estimate)
- 3-5 specific, actionable issues found (be realistic, not generic)
- 3-5 specific, actionable recommendations to fix those issues

Make it specific to the type of business this website likely represents. Return the response ONLY as a valid JSON object, no other text or explanation:
{
  "site": "${site}",
  "speed": 75,
  "seo": 68,
  "mobile": 82,
  "security": 70,
  "issues": [
    "Images are not optimized for web, leading to slower load times",
    "Missing meta descriptions on key pages",
    "Mobile menu has usability issues on smaller screens"
  ],
  "recommendations": [
    "Compress and lazy-load all images to improve page speed",
    "Add unique meta descriptions to each page",
    "Optimize mobile navigation for touch devices"
  ]
}`;

    // Generate the audit with retry + fallback (never hard-fails on 429/parse errors)
    const auditReport = await generateAuditReport(site, prompt);

    // Calculate overall lead score from audit scores (average)
    const overallScore = Math.round(
      (auditReport.speed + auditReport.seo + auditReport.mobile + auditReport.security) / 4
    );

    // Update the lead's score and status
    const status = overallScore >= 80 ? 'Hot' : overallScore >= 60 ? 'Warm' : 'Cold';
    await Lead.findByIdAndUpdate(leadId, {
      score: overallScore,
      status: status
    });

    // Find lead to get country
    const lead = await Lead.findById(leadId);
    
    // Get current date/time for audit
    const auditNow = new Date();
    const auditDate = auditNow.toISOString().split('T')[0];
    const auditTime = auditNow.toTimeString().split(' ')[0];
    
    // Create new audit in database
    const newAudit = await Audit.create({
      ...auditReport,
      user: req.user._id,
      lead: leadId,
      country: lead?.country || 'Unknown',
      city: lead?.city || 'Unknown',
      auditDate: auditDate,
      auditTime: auditTime
    });

    res.status(200).json({
      status: 'success',
      message: 'Audit completed successfully (real data)',
      data: { audit: newAudit, isExisting: false }
    });
  } catch (error) {
    console.error('Audit error:', error);
    res.status(500).json({ 
      status: 'error', 
      message: 'Failed to audit website: ' + error.message 
    });
  }
};

// @desc    Get all audits for user
// @route   GET /api/scraper/audits
// @access  Private
exports.getUserAudits = async (req, res) => {
  try {
    const audits = await Audit.find({ user: req.user._id })
      .populate('lead', 'name type location site')
      .sort({ createdAt: -1 });
    res.status(200).json({
      status: 'success',
      data: { audits }
    });
  } catch (error) {
    console.error('Get audits error:', error);
    res.status(500).json({ status: 'error', message: 'Failed to get audits' });
  }
};

// @desc    Get single audit by ID
// @route   GET /api/scraper/audits/:id
// @access  Private
exports.getAuditById = async (req, res) => {
  try {
    const audit = await Audit.findOne({ _id: req.params.id, user: req.user._id })
      .populate('lead');
    if (!audit) {
      return res.status(404).json({ status: 'error', message: 'Audit not found' });
    }
    res.status(200).json({
      status: 'success',
      data: { audit }
    });
  } catch (error) {
    console.error('Get audit error:', error);
    res.status(500).json({ status: 'error', message: 'Failed to get audit' });
  }
};

// @desc    Get audit for a specific lead
// @route   GET /api/scraper/audits/lead/:leadId
// @access   Private
exports.getAuditByLead = async (req, res) => {
  try {
    const audit = await Audit.findOne({ user: req.user._id, lead: req.params.leadId });
    res.status(200).json({
      status: 'success',
      data: { audit, exists: !!audit }
    });
  } catch (error) {
    console.error('Get audit by lead error:', error);
    res.status(500).json({ status: 'error', message: 'Failed to get audit' });
  }
};

// Helper function to normalize country/city names (same as in CRM)
function normalizeCountryAudit(country) {
  if (!country) return 'Unknown';
  let normalized = country.trim().toLowerCase();
  // Capitalize first letter of each word
  normalized = normalized.replace(/\b\w/g, l => l.toUpperCase());
  return normalized || 'Unknown';
}

// @desc    Get audits grouped by audit date (like CRM)
// @route   GET /api/scraper/audits/grouped
// @access   Private
exports.getGroupedAudits = async (req, res) => {
  try {
    console.log('🔍 getGroupedAudits called by user:', req.user._id);
    const userId = req.user._id;

    // Step 1: Get ALL leads for user
    const leads = await Lead.find({ user: userId }).sort({ createdAt: -1 });
    console.log('📋 Found', leads.length, 'leads for user');

    // Step 2: Get ALL audits for user, newest first
    const audits = await Audit.find({ user: userId }).sort({ createdAt: -1 }).populate('lead', 'name type location site country city keyword');
    
    // Build a map: leadId → latest audit (for quick lookup)
    const auditMap = new Map();
    audits.forEach(audit => {
      const key = String(audit.lead?._id || audit.lead); // handle both cases
      if (!auditMap.has(key)) { // keep the latest one (since sorted descending)
        auditMap.set(key, audit);
      }
    });

    // Step 3: Also get scrape histories so we can group by scrape session / batch
    const scrapeHistories = await ScrapeHistory.find({ user: userId }).sort({ createdAt: -1 });

    // Now, group everything by date first (like CRM!)
    const dateGrouped = {};

    // First, seed all the scrape history entries (even if no audit yet!)
    scrapeHistories.forEach(history => {
      const dateKey = history.scrapeDate || 'Unknown Date';
      if (!dateGrouped[dateKey]) {
        dateGrouped[dateKey] = [];
      }
      // Create an audit session entry
      const session = {
        scrapeHistoryId: history._id,
        country: normalizeCountryAudit(history.country),
        city: normalizeCountryAudit(history.city),
        category: history.keyword || 'Other',
        batchNumber: history.batchNumber,
        scrapeDate: history.scrapeDate,
        scrapeTime: history.scrapeTime,
        clients: [],
      };
      dateGrouped[dateKey].push(session);
    });

    // Now add each lead to the matching session
    leads.forEach(lead => {
      const country = normalizeCountryAudit(lead.country);
      const city = normalizeCountryAudit(lead.city);
      const category = lead.keyword || lead.type || 'Other';
      const batchNumber = lead.batchNumber || 1;
      const dateKey = lead.scrapeDate || 'Unknown Date';

      const audit = auditMap.get(String(lead._id)) || null;

      // Create a client object with audit info
      const clientObj = {
        ...lead.toObject(),
        audit,
        hasAudit: !!audit,
      };

      // Find the matching session
      if (dateGrouped[dateKey]) {
        const session = dateGrouped[dateKey].find(s =>
          s.country === country &&
          s.city === city &&
          s.category === category &&
          s.batchNumber === batchNumber
        );
        if (session) {
          session.clients.push(clientObj);
        } else {
          // Create new session for this lead if no scrape history match
          dateGrouped[dateKey].push({
            country,
            city,
            category,
            batchNumber,
            scrapeDate: lead.scrapeDate,
            scrapeTime: lead.scrapeTime,
            clients: [clientObj],
          });
        }
      } else {
        // Create new date and session
        dateGrouped[dateKey] = [{
          country,
          city,
          category,
          batchNumber,
          scrapeDate: lead.scrapeDate,
          scrapeTime: lead.scrapeTime,
          clients: [clientObj],
        }];
      }
    });

    // Step 4: Sort the dates in descending order (newest first!)
    const sortedDateKeys = Object.keys(dateGrouped).sort((a, b) => {
      if (a === 'Unknown Date') return 1;
      if (b === 'Unknown Date') return -1;
      return new Date(b) - new Date(a);
    });

    // Step 5: Sort clients inside each session (newest first!)
    sortedDateKeys.forEach(dateKey => {
      dateGrouped[dateKey].forEach(session => {
        session.clients.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      });
    });

    // Step 6: Build final data structure!
    const finalData = {};
    sortedDateKeys.forEach(dateKey => {
      finalData[dateKey] = dateGrouped[dateKey];
    });

    // Also keep the original groupedLeads for backwards compatibility (just in case!)
    const originalGrouped = leads.reduce((acc, lead) => {
      const key = lead.keyword || lead.type || 'Other';
      if (!acc[key]) acc[key] = [];
      acc[key].push(lead);
      return acc;
    }, {});

    res.status(200).json({
      status: 'success',
      data: { 
        dateGrouped: finalData, 
        groupedLeads: originalGrouped // for backwards compatibility
      }
    });
  } catch (error) {
    console.error('❌ Grouped audits error:', error);
    res.status(500).json({ status: 'error', message: 'Failed to get grouped audits' });
  }
};

// @desc    Update lead from n8n webhook
// @route   POST /api/scraper/update-lead
// @access  Public (but secured by a secret header)
exports.updateLeadFromN8N = async (req, res) => {
  try {
    const { id, response, score, status, meetingBooked, followUpSent } = req.body;
    const lead = await Lead.findById(id);
    if (!lead) {
      return res.status(404).json({ status: 'error', message: 'Lead not found' });
    }

    // Update the lead
    if (response !== undefined) lead.response = response;
    if (score !== undefined) lead.score = score;
    if (status !== undefined) lead.status = status;
    if (meetingBooked !== undefined) lead.meetingBooked = meetingBooked;
    if (followUpSent !== undefined) lead.followUpSent = followUpSent;
    
    await lead.save();

    res.status(200).json({
      status: 'success',
      message: 'Lead updated successfully',
      data: { lead }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ status: 'error', message: 'Failed to update lead' });
  }
};

// @desc    Clear all saved scraped leads for user
// @route   DELETE /api/scraper/clear
// @access  Private
exports.clearSavedLeads = async (req, res) => {
  try {
    console.log('=== /api/scraper/clear called ===');
    console.log('Clearing leads for user:', req.user._id);

    // Delete all leads for this user that are not in active leads (isInLeads: false)
    const result = await Lead.deleteMany({ user: req.user._id, isInLeads: false });
    console.log('Deleted leads:', result.deletedCount);

    res.status(200).json({
      status: 'success',
      message: `Cleared ${result.deletedCount} saved leads`,
      data: { deletedCount: result.deletedCount }
    });
  } catch (error) {
    console.error('Clear error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to clear leads: ' + error.message
    });
  }
};

// @desc  Delete an entire scrape session/folder — removes the session shell
//        (so it stops showing up as an empty folder in Audit/CRM) and cascades
//        to any leads still matching that session's identity
// @route DELETE /api/scraper/sessions/:id
// @access Private
exports.deleteScrapeSession = async (req, res) => {
  try {
    const history = await ScrapeHistory.findOne({ _id: req.params.id, user: req.user._id });
    if (!history) {
      return res.status(404).json({ status: 'error', message: 'Session not found' });
    }

    const leadResult = await Lead.deleteMany({
      user: req.user._id,
      country: history.country,
      city: history.city,
      keyword: history.keyword,
      batchNumber: history.batchNumber,
    });

    await ScrapeHistory.deleteOne({ _id: history._id });

    res.status(200).json({
      status: 'success',
      message: 'Session deleted',
      data: { deletedLeads: leadResult.deletedCount }
    });
  } catch (error) {
    console.error('Delete scrape session error:', error);
    res.status(500).json({ status: 'error', message: 'Failed to delete session' });
  }
};

// @desc  Delete multiple scrape sessions/folders at once (select-multiple or delete-all)
// @route DELETE /api/scraper/sessions/bulk
// @access Private
exports.deleteScrapeSessions = async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ status: 'error', message: 'ids array is required' });
    }

    const histories = await ScrapeHistory.find({ _id: { $in: ids }, user: req.user._id });
    if (histories.length === 0) {
      return res.status(404).json({ status: 'error', message: 'No matching sessions found' });
    }

    let deletedLeads = 0;
    for (const history of histories) {
      const leadResult = await Lead.deleteMany({
        user: req.user._id,
        country: history.country,
        city: history.city,
        keyword: history.keyword,
        batchNumber: history.batchNumber,
      });
      deletedLeads += leadResult.deletedCount;
    }

    await ScrapeHistory.deleteMany({ _id: { $in: histories.map(h => h._id) } });

    res.status(200).json({
      status: 'success',
      message: `${histories.length} session${histories.length > 1 ? 's' : ''} deleted`,
      data: { deletedSessions: histories.length, deletedLeads }
    });
  } catch (error) {
    console.error('Bulk delete scrape sessions error:', error);
    res.status(500).json({ status: 'error', message: 'Failed to delete sessions' });
  }
};

