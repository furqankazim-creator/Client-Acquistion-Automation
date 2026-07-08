const Lead  = require('../models/Lead');
const Audit = require('../models/Audit');
const ScrapeHistory = require('../models/ScrapeHistory');

// Helper function to normalize country names
function normalizeCountry(country) {
  if (!country) return 'Unknown';
  let normalized = country.trim().toLowerCase();
  // Capitalize first letter of each word
  normalized = normalized.replace(/\b\w/g, l => l.toUpperCase());
  return normalized || 'Unknown';
}

// @desc  Get all leads grouped by date, each with audit
// @route GET /api/crm/clients
// @access Private
exports.getClients = async (req, res) => {
  try {
    const userId = req.user._id;
    console.log('Fetching CRM data for user:', userId);

    // All active leads — newest first
    const leads = await Lead.find({
      user:        userId,
      isInLeads:   true,
    }).sort({ createdAt: -1 });
    console.log('Found leads:', leads.length);

    // Fetch all audits for this user once
    const audits = await Audit.find({ user: userId });
    console.log('Found audits:', audits.length);

    // Fetch all scrape history (batch metadata), newest first
    const scrapeHistories = await ScrapeHistory.find({ user: userId }).sort({ createdAt: -1 });
    console.log('Found scrape histories:', scrapeHistories.length);

    // Build a map: leadId → latest audit
    const auditMap = new Map();
    audits.forEach(a => {
      const key = String(a.lead);
      const ex  = auditMap.get(key);
      if (!ex || new Date(a.createdAt) > new Date(ex.createdAt)) {
        auditMap.set(key, a);
      }
    });

    // Attach audit to each lead
    const clients = leads.map(l => {
      const obj   = l.toObject();
      const audit = auditMap.get(String(l._id)) || null;
      obj.audit   = audit;
      obj.hasAudit = !!audit;
      return obj;
    });

    // Group by date first, then each scrape session as a separate item
    // Structure: { "2025-07-06": [ { scrapeHistory, country, city, category, batchNumber, clients: [] }, ... ] }
    const dateGrouped = {};

    // 1. First, process ALL scrape histories (even those with no leads)
    scrapeHistories.forEach(history => {
      // Handle case where scrapeDate might be missing
      const dateKey = history.scrapeDate || 'Unknown Date';
      if (!dateGrouped[dateKey]) {
        dateGrouped[dateKey] = [];
      }

      // Create a session object (no need for the whole scrapeHistory document)
      const session = {
        scrapeHistoryId: history._id,
        country: normalizeCountry(history.country),
        city: normalizeCountry(history.city),
        category: history.keyword || 'Other',
        batchNumber: history.batchNumber,
        scrapeDate: history.scrapeDate,
        scrapeTime: history.scrapeTime,
        clients: [],
      };

      dateGrouped[dateKey].push(session);
    });

    // 2. Then, assign each lead to the correct session
    clients.forEach(c => {
      const country = normalizeCountry(c.country);
      const city = normalizeCountry(c.city);
      const category = c.keyword || c.type || 'Other';
      const batchNumber = c.batchNumber || 1;
      const dateKey = c.scrapeDate || 'Unknown Date';

      // Find the matching session
      if (dateGrouped[dateKey]) {
        const session = dateGrouped[dateKey].find(s =>
          s.country === country &&
          s.city === city &&
          s.category === category &&
          s.batchNumber === batchNumber
        );

        if (session) {
          session.clients.push(c);
        } else {
          // If no matching session found, create one
          const newSession = {
            country,
            city,
            category,
            batchNumber,
            scrapeDate: c.scrapeDate,
            scrapeTime: c.scrapeTime,
            clients: [c],
          };
          dateGrouped[dateKey].push(newSession);
        }
      } else {
        // Create new date key and session
        dateGrouped[dateKey] = [{
          country,
          city,
          category,
          batchNumber,
          scrapeDate: c.scrapeDate,
          scrapeTime: c.scrapeTime,
          clients: [c],
        }];
      }
    });

    // 3. Sort the date keys in descending order (newest first), handling "Unknown Date"
    const sortedDateKeys = Object.keys(dateGrouped).sort((a, b) => {
      if (a === 'Unknown Date') return 1;
      if (b === 'Unknown Date') return -1;
      return new Date(b) - new Date(a);
    });

    // 4. Sort clients inside each session newest first
    sortedDateKeys.forEach(dateKey => {
      dateGrouped[dateKey].forEach(session => {
        session.clients.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      });
    });

    // 5. Build final data structure with sorted dates
    const finalData = {};
    sortedDateKeys.forEach(dateKey => {
      finalData[dateKey] = dateGrouped[dateKey];
    });

    // Also keep the original grouped structure for backward compatibility
    const originalGrouped = {};
    const getBatchBucket = (countryKey, cityKey, folderKey, batchKey) => {
      if (!originalGrouped[countryKey]) originalGrouped[countryKey] = {};
      if (!originalGrouped[countryKey][cityKey]) originalGrouped[countryKey][cityKey] = {};
      if (!originalGrouped[countryKey][cityKey][folderKey]) originalGrouped[countryKey][cityKey][folderKey] = {};
      if (!originalGrouped[countryKey][cityKey][folderKey][batchKey]) {
        originalGrouped[countryKey][cityKey][folderKey][batchKey] = {
          clients: [],
          batchNumber: batchKey,
          scrapeDate: null,
          scrapeTime: null,
          scrapeHistory: null,
        };
      }
      return originalGrouped[countryKey][cityKey][folderKey][batchKey];
    };
    scrapeHistories.forEach(history => {
      const countryKey = normalizeCountry(history.country);
      const cityKey     = normalizeCountry(history.city);
      const folderKey   = history.keyword || 'Other';
      const batchKey    = history.batchNumber;
      const bucket = getBatchBucket(countryKey, cityKey, folderKey, batchKey);
      bucket.scrapeDate    = history.scrapeDate;
      bucket.scrapeTime    = history.scrapeTime;
      bucket.scrapeHistory = history;
    });
    clients.forEach(c => {
      const countryKey = normalizeCountry(c.country);
      const cityKey     = normalizeCountry(c.city);
      const folderKey   = c.keyword || c.type || 'Other';
      const batchKey    = c.batchNumber || 1;
      const bucket = getBatchBucket(countryKey, cityKey, folderKey, batchKey);
      if (!bucket.scrapeHistory) {
        bucket.scrapeDate = bucket.scrapeDate || c.scrapeDate;
        bucket.scrapeTime = bucket.scrapeTime || c.scrapeTime;
      }
      bucket.clients.push(c);
    });
    Object.values(originalGrouped).forEach(cityMap =>
      Object.values(cityMap).forEach(categoryMap =>
        Object.values(categoryMap).forEach(batchMap =>
          Object.values(batchMap).forEach(bucket => {
            bucket.clients.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
          })
        )
      )
    );

    console.log('Returning CRM data:', { dateGrouped: Object.keys(finalData).length, totalClients: clients.length });
    res.status(200).json({
      status: 'success',
      data: { 
        dateGrouped: finalData, 
        grouped: originalGrouped, 
        total: clients.length 
      },
    });
  } catch (err) {
    console.error('CRM getClients error:', err);
    res.status(500).json({ status: 'error', message: err.message || 'Failed to load CRM data' });
  }
};

// @desc  Get single client detail (lead + audit)
// @route GET /api/crm/clients/:id
// @access Private
exports.getClient = async (req, res) => {
  try {
    const lead = await Lead.findOne({ _id: req.params.id, user: req.user._id });
    if (!lead) return res.status(404).json({ status: 'fail', message: 'Client not found' });

    const audit = await Audit.findOne({ user: req.user._id, lead: lead._id }).sort({ createdAt: -1 });

    res.status(200).json({
      status: 'success',
      data: { client: { ...lead.toObject(), audit: audit || null, hasAudit: !!audit } },
    });
  } catch (err) {
    console.error('CRM getClient error:', err);
    res.status(500).json({ status: 'error', message: 'Failed to load client' });
  }
};
