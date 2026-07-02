const Lead  = require('../models/Lead');
const Audit = require('../models/Audit');

// @desc  Get all follow-up leads grouped by business type, each with audit
// @route GET /api/crm/clients
// @access Private
exports.getClients = async (req, res) => {
  try {
    const userId = req.user._id;

    // All active leads that had a follow-up sent
    const leads = await Lead.find({
      user:        userId,
      isInLeads:   true,
      followUpSent: true,
    }).sort({ createdAt: -1 });

    // Fetch all audits for this user once
    const audits = await Audit.find({ user: userId });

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

    // Group by business type (keyword → type fallback)
    const grouped = {};
    clients.forEach(c => {
      const key = c.keyword || c.type || 'Other';
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(c);
    });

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
