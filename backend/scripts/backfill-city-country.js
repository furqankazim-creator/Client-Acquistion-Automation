
const mongoose = require('mongoose');
const Lead = require('../src/models/Lead');
const Audit = require('../src/models/Audit');
const ScrapeHistory = require('../src/models/ScrapeHistory');
require('dotenv').config({ path: '.env' });

// Same normalization the controllers use, so old data groups correctly
// alongside anything scraped after this fix.
function normalizeText(value) {
  if (!value) return 'Unknown';
  let normalized = value.trim().toLowerCase();
  normalized = normalized.replace(/\b\w/g, l => l.toUpperCase());
  return normalized || 'Unknown';
}

// Old free-text location strings look like "City, Country" or just "City".
function splitLocation(raw) {
  const parts = (raw || '').split(',').map(p => p.trim()).filter(Boolean);
  if (parts.length === 0) return { city: 'Unknown', country: 'Unknown' };
  return {
    city: normalizeText(parts[0]),
    country: normalizeText(parts[parts.length - 1]),
  };
}

const run = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/client-automation');
    console.log('✅ Connected to MongoDB');

    // ── 1. Fix ScrapeHistory first — it holds the original user-typed
    // location for the batch, which is the most trustworthy source. ────────
    const histories = await ScrapeHistory.find({});
    console.log(`📜 Found ${histories.length} ScrapeHistory records`);

    let historiesFixed = 0;
    for (const h of histories) {
      const needsCity = !h.city || h.city === 'Unknown';
      const parsed = splitLocation(h.location);

      const newCity = needsCity ? parsed.city : normalizeText(h.city);
      const newCountry = normalizeText(h.country) === 'Unknown' ? parsed.country : normalizeText(h.country);

      if (newCity !== h.city || newCountry !== h.country) {
        console.log(`  🔧 ScrapeHistory ${h._id} (${h.keyword}): city "${h.city}" → "${newCity}", country "${h.country}" → "${newCountry}"`);
        h.city = newCity;
        h.country = newCountry;
        await h.save();
        historiesFixed++;
      }
    }
    console.log(`✅ Fixed ${historiesFixed} ScrapeHistory records\n`);

    // ── 2. Fix Leads — match each lead back to the ScrapeHistory batch it
    // was created from (same user + keyword + exact scrape timestamp, since
    // both records are written from the same request) and inherit its
    // correct city/country. Falls back to parsing the lead's own address
    // when no matching batch exists (e.g. very old leads). ─────────────────
    const leads = await Lead.find({});
    console.log(`📋 Found ${leads.length} Lead records`);

    let leadsFixed = 0;
    let leadsMatchedToBatch = 0;
    let leadsFellBackToParsing = 0;

    for (const lead of leads) {
      let newCity = lead.city;
      let newCountry = lead.country;

      const match = lead.scrapeDate && lead.scrapeTime
        ? await ScrapeHistory.findOne({
            user: lead.user,
            keyword: lead.keyword,
            scrapeDate: lead.scrapeDate,
            scrapeTime: lead.scrapeTime,
          })
        : null;

      if (match) {
        newCity = match.city;
        newCountry = match.country;
        leadsMatchedToBatch++;
      } else {
        const parsed = splitLocation(lead.location);
        newCity = (!lead.city || lead.city === 'Unknown') ? parsed.city : normalizeText(lead.city);
        newCountry = (!lead.country || lead.country === 'Unknown') ? parsed.country : normalizeText(lead.country);
        leadsFellBackToParsing++;
      }

      if (newCity !== lead.city || newCountry !== lead.country) {
        lead.city = newCity;
        lead.country = newCountry;
        await lead.save();
        leadsFixed++;
      }
    }
    console.log(`✅ Fixed ${leadsFixed} Lead records (${leadsMatchedToBatch} matched to a batch, ${leadsFellBackToParsing} parsed from address)\n`);

    // ── 3. Sync each Audit's country/city from its linked Lead ─────────────
    const audits = await Audit.find({});
    console.log(`🧾 Found ${audits.length} Audit records`);

    let auditsFixed = 0;
    for (const audit of audits) {
      const lead = await Lead.findById(audit.lead);
      if (!lead) continue;
      if (audit.country !== lead.country || audit.city !== lead.city) {
        audit.country = lead.country;
        audit.city = lead.city;
        await audit.save();
        auditsFixed++;
      }
    }
    console.log(`✅ Fixed ${auditsFixed} Audit records\n`);

    console.log('🎉 Backfill complete!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Backfill error:', error);
    process.exit(1);
  }
};

run();
