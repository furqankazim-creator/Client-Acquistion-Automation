
const mongoose = require('mongoose');
const Lead = require('../src/models/Lead');
const ScrapeHistory = require('../src/models/ScrapeHistory');
require('dotenv').config({ path: '.env' });

function normalizeCountry(country) {
  if (!country) return 'Unknown';
  let normalized = country.trim().toLowerCase();
  normalized = normalized.replace(/\b\w/g, l => l.toUpperCase());
  return normalized || 'Unknown';
}

const fixCountryNames = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/client-automation');
    console.log('✅ Connected to MongoDB');

    // Fix ScrapeHistory
    console.log('🔨 Fixing ScrapeHistory country names...');
    const scrapeHistories = await ScrapeHistory.find({});
    let shUpdated = 0;
    for (const sh of scrapeHistories) {
      const normalizedCountry = normalizeCountry(sh.country);
      if (normalizedCountry !== sh.country) {
        await ScrapeHistory.findByIdAndUpdate(sh._id, { country: normalizedCountry });
        shUpdated++;
        console.log(`  ✅ Updated ScrapeHistory ${sh._id}: "${sh.country}" → "${normalizedCountry}"`);
      }
    }
    console.log(`✅ Fixed ${shUpdated} ScrapeHistory entries`);

    // Fix Leads
    console.log('🔨 Fixing Lead country names...');
    const leads = await Lead.find({});
    let leadsUpdated = 0;
    for (const lead of leads) {
      const normalizedCountry = normalizeCountry(lead.country);
      if (normalizedCountry !== lead.country) {
        await Lead.findByIdAndUpdate(lead._id, { country: normalizedCountry });
        leadsUpdated++;
        console.log(`  ✅ Updated Lead ${lead._id}: "${lead.country}" → "${normalizedCountry}"`);
      }
    }
    console.log(`✅ Fixed ${leadsUpdated} Lead entries`);

    console.log('🎉 All country names normalized!');
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err);
    process.exit(1);
  }
};

fixCountryNames();
