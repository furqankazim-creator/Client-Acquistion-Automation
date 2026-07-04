
const mongoose = require('mongoose');
const Lead = require('../src/models/Lead');
const ScrapeHistory = require('../src/models/ScrapeHistory');
require('dotenv').config({ path: '.env' });

// Helper function to normalize country names (same as in controllers)
function normalizeCountry(country) {
  if (!country) return 'Unknown';
  let normalized = country.trim().toLowerCase();
  // Capitalize first letter of each word
  normalized = normalized.replace(/\b\w/g, l => l.toUpperCase());
  return normalized || 'Unknown';
}

const backfillData = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/client-automation');
    console.log('✅ Connected to MongoDB');

    // Backfill Leads
    console.log('🔍 Finding leads without scrapeDate or scrapeTime...');
    const leadsToUpdate = await Lead.find({
      $or: [
        { scrapeDate: { $exists: false } },
        { scrapeDate: null },
        { scrapeDate: '' },
        { scrapeTime: { $exists: false } },
        { scrapeTime: null },
        { scrapeTime: '' },
        { country: { $exists: false } },
        { country: null },
        { country: '' }
      ]
    });

    console.log(`📋 Found ${leadsToUpdate.length} leads to update`);

    let updatedLeads = 0;
    for (const lead of leadsToUpdate) {
      const updateData = {};
      
      const createdAt = new Date(lead.createdAt);
      if (!lead.scrapeDate || !lead.scrapeTime) {
        updateData.scrapeDate = createdAt.toISOString().split('T')[0];
        updateData.scrapeTime = createdAt.toTimeString().split(' ')[0];
      }
      
      if (!lead.country) {
        updateData.country = 'Unknown';
      } else {
        updateData.country = normalizeCountry(lead.country);
      }
      
      await Lead.findByIdAndUpdate(lead._id, updateData);

      updatedLeads++;
      if (updatedLeads % 10 === 0) {
        console.log(`⏳ Updated ${updatedLeads}/${leadsToUpdate.length} leads`);
      }
    }

    console.log(`✅ Successfully updated ${updatedLeads} leads`);

    // Backfill ScrapeHistory
    console.log('🔍 Finding ScrapeHistory records without scrapeDate or scrapeTime...');
    const historyToUpdate = await ScrapeHistory.find({
      $or: [
        { scrapeDate: { $exists: false } },
        { scrapeDate: null },
        { scrapeDate: '' },
        { scrapeTime: { $exists: false } },
        { scrapeTime: null },
        { scrapeTime: '' },
        { country: { $exists: false } },
        { country: null },
        { country: '' }
      ]
    });

    console.log(`📋 Found ${historyToUpdate.length} ScrapeHistory records to update`);

    let updatedHistory = 0;
    for (const history of historyToUpdate) {
      const updateData = {};
      
      const createdAt = new Date(history.createdAt);
      if (!history.scrapeDate || !history.scrapeTime) {
        updateData.scrapeDate = createdAt.toISOString().split('T')[0];
        updateData.scrapeTime = createdAt.toTimeString().split(' ')[0];
      }
      
      if (!history.country) {
        updateData.country = 'Unknown';
      } else {
        updateData.country = normalizeCountry(history.country);
      }
      
      await ScrapeHistory.findByIdAndUpdate(history._id, updateData);

      updatedHistory++;
      if (updatedHistory % 10 === 0) {
        console.log(`⏳ Updated ${updatedHistory}/${historyToUpdate.length} ScrapeHistory records`);
      }
    }

    console.log(`✅ Successfully updated ${updatedHistory} ScrapeHistory records`);

    console.log('🎉 Backfill complete!');
    process.exit(0);

  } catch (error) {
    console.error('❌ Backfill error:', error);
    process.exit(1);
  }
};

backfillData();

