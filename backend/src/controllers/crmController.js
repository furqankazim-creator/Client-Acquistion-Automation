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

// @desc  Get all follow-up leads grouped by business type, each with audit
// @route GET /api/crm/clients
// @access Private
exports.getClients = async (req, res) => {
  try {
    const userId = req.user._id;

    // All active leads that had a follow-up sent — newest first
    const leads = await Lead.find({
      user:        userId,
      isInLeads:   true,
      followUpSent: true,
    }).sort({ createdAt: -1 });

    // Fetch all audits for this user once
    const audits = await Audit.find({ user: userId });

    // Fetch all scrape history (batch metadata)
    const scrapeHistories = await ScrapeHistory.find({ user: userId });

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

    // Group: country → city → category (keyword → type fallback) → batch ("folder")
    const grouped = {};

    const getBatchBucket = (countryKey, cityKey, folderKey, batchKey) => {
      if (!grouped[countryKey]) grouped[countryKey] = {};
      if (!grouped[countryKey][cityKey]) grouped[countryKey][cityKey] = {};
      if (!grouped[countryKey][cityKey][folderKey]) grouped[countryKey][cityKey][folderKey] = {};
      if (!grouped[countryKey][cityKey][folderKey][batchKey]) {
        grouped[countryKey][cityKey][folderKey][batchKey] = {
          clients: [],
          batchNumber: batchKey,
          scrapeDate: null,
          scrapeTime: null,
          scrapeHistory: null,
        };
      }
      return grouped[countryKey][cityKey][folderKey][batchKey];
    };

    // Seed every known batch from ScrapeHistory first, so a batch that found
    // zero new leads still shows up (with its date) instead of disappearing.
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

    // Then drop each lead into its (country, city, category, batch) bucket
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

    // Newest lead first inside every batch
    Object.values(grouped).forEach(cityMap =>
      Object.values(cityMap).forEach(categoryMap =>
        Object.values(categoryMap).forEach(batchMap =>
          Object.values(batchMap).forEach(bucket => {
            bucket.clients.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
          })
        )
      )
    );

    res.status(200).json({
      status: 'success',
      data: { grouped, total: clients.length },
    });
  } catch (err) {
    console.error('CRM getClients error:', err);
    res.status(500).json({ status: 'error', message: 'Failed to load CRM data' });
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
