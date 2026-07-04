
const mongoose = require('mongoose');
const Lead = require('../src/models/Lead');
const Audit = require('../src/models/Audit');
const ScrapeHistory = require('../src/models/ScrapeHistory');
require('dotenv').config({ path: '.env' });

function normalizeCountry(country) {
  if (!country) return 'Unknown';
  let normalized = country.trim().toLowerCase();
  normalized = normalized.replace(/\b\w/g, l => l.toUpperCase());
  return normalized || 'Unknown';
}

const backfillAll = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/client-automation');
    console.log('✅ Connected to MongoDB');

    // 1. Fix all country names in Lead and ScrapeHistory
    console.log('🔨 1/4: Fixing country names...');
    const allLeads = await Lead.find();
    for (const lead of allLeads) {
      const normCountry = normalizeCountry(lead.country);
      if (normCountry !== lead.country) {
        lead.country = normCountry;
        await lead.save();
      }
    }
    console.log(`   ✅ Fixed ${allLeads.length} leads' countries`);

    const allHistories = await ScrapeHistory.find();
    for (const hist of allHistories) {
      const normCountry = normalizeCountry(hist.country);
      if (normCountry !== hist.country) {
        hist.country = normCountry;
        await hist.save();
      }
    }
    console.log(`   ✅ Fixed ${allHistories.length} ScrapeHistory countries`);

    // 2. Backfill scrapeDate/scrapeTime for leads without
    console.log('🔨 2/4: Backfilling lead scrape dates...');
    let leadsUpdated = 0;
    for (const lead of allLeads) {
      if (!lead.scrapeDate && lead.createdAt) {
        const createdDate = new Date(lead.createdAt);
        lead.scrapeDate = createdDate.toISOString().split('T')[0];
        lead.scrapeTime = createdDate.toTimeString().split(' ')[0];
        if (!lead.batchNumber) lead.batchNumber = 1;
        await lead.save();
        leadsUpdated++;
      }
    }
    console.log(`   ✅ Backfilled ${leadsUpdated} leads`);

    // 3. Fix batch numbers in ScrapeHistory (sequential per user+keyword+country)
    console.log('🔨 3/4: Fixing ScrapeHistory batch numbers...');
    const userGroups = {};
    for (const hist of allHistories) {
      const groupKey = `${hist.user.toString()}|${hist.keyword}|${hist.country}`;
      if (!userGroups[groupKey]) userGroups[groupKey] = [];
      userGroups[groupKey].push(hist);
    }
    let historyUpdated = 0;
    for (const groupKey of Object.keys(userGroups)) {
      userGroups[groupKey].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      for (let i = 0; i < userGroups[groupKey].length; i++) {
        const hist = userGroups[groupKey][i];
        const newBatchNum = i + 1;
        if (hist.batchNumber !== newBatchNum) {
          hist.batchNumber = newBatchNum;
          await hist.save();
          historyUpdated++;
        }
      }
    }
    console.log(`   ✅ Fixed ${historyUpdated} ScrapeHistory batch numbers`);

    // 4. Backfill auditDate/auditTime/country for existing Audits
    console.log('🔨 4/4: Backfilling audit dates and countries...');
    const allAudits = await Audit.find();
    let auditsUpdated = 0;
    for (const audit of allAudits) {
      const lead = await Lead.findById(audit.lead);
      const needsUpdate = !audit.auditDate || !audit.auditTime || !audit.country;
      if (needsUpdate && audit.createdAt) {
        const auditDate = new Date(audit.createdAt);
        audit.auditDate = auditDate.toISOString().split('T')[0];
        audit.auditTime = auditDate.toTimeString().split(' ')[0];
        if (lead && lead.country) audit.country = lead.country;
        await audit.save();
        auditsUpdated++;
      }
    }
    console.log(`   ✅ Backfilled ${auditsUpdated} audits`);

    console.log('\n🎉 All backfilling completed successfully!');
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err);
    process.exit(1);
  }
};

backfillAll();
