
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Helper function to get auth token
const getAuthToken = () => {
  return localStorage.getItem('token');
};

// Generic fetch wrapper
const apiRequest = async (endpoint, options = {}) => {
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Something went wrong');
  }

  return data;
};

// Auth API
export const authAPI = {
  register: (userData) => apiRequest('/auth/register', {
    method: 'POST',
    body: JSON.stringify(userData),
  }),
  login: (credentials) => apiRequest('/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials),
  }),
  getMe: () => apiRequest('/auth/me'),
  updateProfile: (data) => apiRequest('/auth/update-profile', {
    method: 'PUT',
    body: JSON.stringify(data),
  }),
  updatePassword: (data) => apiRequest('/auth/update-password', {
    method: 'PUT',
    body: JSON.stringify(data),
  }),
};

// Leads API
export const leadsAPI = {
  getLeads: () => apiRequest('/leads'),
  getScrapedLeads: () => apiRequest('/leads/scraped'),
  moveToLeads: (leadIds) => apiRequest('/leads/move', {
    method: 'POST',
    body: JSON.stringify({ leadIds }),
  }),
  createLead: (leadData) => apiRequest('/leads', {
    method: 'POST',
    body: JSON.stringify(leadData),
  }),
  updateLead: (id, leadData) => apiRequest(`/leads/${id}`, {
    method: 'PUT',
    body: JSON.stringify(leadData),
  }),
  deleteLead: (id) => apiRequest(`/leads/${id}`, {
    method: 'DELETE',
  }),
  deleteLeads: (ids) => apiRequest('/leads/bulk', {
    method: 'DELETE',
    body: JSON.stringify({ ids }),
  }),
  composeEmail: (id, stage) => apiRequest(`/leads/${id}/compose-email`, {
    method: 'POST',
    body: JSON.stringify({ stage }),
  }),
  sendEmail: (id, { to, subject, body, isFollowUp = false }) => apiRequest(`/leads/${id}/send-email`, {
    method: 'POST',
    body: JSON.stringify({ to, subject, body, isFollowUp }),
  }),
  addActivity: (id, action, note) => apiRequest(`/leads/${id}/activity`, {
    method: 'POST',
    body: JSON.stringify({ action, note }),
  }),
};

// Scraper API
export const scraperAPI = {
  scrapeLeads: (query, location, webhookUrl) => apiRequest('/scraper/scrape', {
    method: 'POST',
    body: JSON.stringify({ query, location, webhookUrl }),
  }),
  auditWebsite: (site, leadId, forceRegenerate = false) => apiRequest('/scraper/audit', {
    method: 'POST',
    body: JSON.stringify({ site, leadId, forceRegenerate }),
  }),
  getUserAudits: () => apiRequest('/scraper/audits'),
  getAuditById: (id) => apiRequest(`/scraper/audits/${id}`),
  getGroupedAudits: () => apiRequest('/scraper/audits/grouped'),
  getAuditByLead: (leadId) => apiRequest(`/scraper/audits/lead/${leadId}`),
  clearSavedLeads: () => apiRequest('/scraper/clear', {
    method: 'DELETE',
  }),
  deleteSession: (id) => apiRequest(`/scraper/sessions/${id}`, {
    method: 'DELETE',
  }),
  deleteSessions: (ids) => apiRequest('/scraper/sessions/bulk', {
    method: 'DELETE',
    body: JSON.stringify({ ids }),
  }),
};

// CRM API
export const crmAPI = {
  getClients: () => apiRequest('/crm/clients'),
  getClient:  (id) => apiRequest(`/crm/clients/${id}`),
};

// Meetings API
export const meetingsAPI = {
  getMeetings: () => apiRequest('/meetings'),
  createMeeting: (data) => apiRequest('/meetings', {
    method: 'POST',
    body: JSON.stringify(data),
  }),
  updateMeeting: (id, data) => apiRequest(`/meetings/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  }),
  deleteMeeting: (id) => apiRequest(`/meetings/${id}`, {
    method: 'DELETE',
  }),
};

// Analytics API
export const analyticsAPI = {
  getStats: () => apiRequest('/analytics/stats'),
};

// AI API
export const aiAPI = {
  chatWithAI: (messages) => apiRequest('/ai/chat', {
    method: 'POST',
    body: JSON.stringify({ messages }),
  }),
  getChats: () => apiRequest('/ai/chats'),
  createChat: (chatData) => apiRequest('/ai/chats', {
    method: 'POST',
    body: JSON.stringify(chatData),
  }),
  updateChat: (id, chatData) => apiRequest(`/ai/chats/${id}`, {
    method: 'PUT',
    body: JSON.stringify(chatData),
  }),
  deleteChat: (id) => apiRequest(`/ai/chats/${id}`, {
    method: 'DELETE',
  }),
};

// Location API
export const locationAPI = {
  getCountries: () => apiRequest('/locations/countries'),
  getCitiesByCountry: (country) => apiRequest(`/locations/cities/${encodeURIComponent(country)}`),
};

// Email API
export const emailAPI = {
  getEmails: () => apiRequest('/emails'),
  getEmailsForLead: (leadId) => apiRequest(`/emails/lead/${leadId}`),
  saveSentEmail: (leadId, subject, body, to) => apiRequest('/emails', {
    method: 'POST',
    body: JSON.stringify({ leadId, subject, body, to })
  }),
  saveReceivedEmail: (data) => apiRequest('/emails/received', {
    method: 'POST',
    body: JSON.stringify(data)
  }),
  syncInbox: () => apiRequest('/emails/sync-inbox', { method: 'POST' }),
  replyToEmail: (emailId, body) => apiRequest(`/emails/${emailId}/reply`, {
    method: 'POST',
    body: JSON.stringify({ body })
  }),
  composeReply: (emailId) => apiRequest(`/emails/${emailId}/compose-reply`, { method: 'POST' }),
  deleteEmail: (id) => apiRequest(`/emails/${id}`, { method: 'DELETE' }),
  deleteEmails: (ids) => apiRequest('/emails/bulk', {
    method: 'DELETE',
    body: JSON.stringify({ ids })
  })
};

// Notifications API
export const notificationsAPI = {
  getNotifications: () => apiRequest('/notifications'),
  markAllRead: () => apiRequest('/notifications/mark-all-read', { method: 'POST' }),
};

// Settings API
export const settingsAPI = {
  getEmailTemplate: () => apiRequest('/settings/email-template'),
  updateEmailTemplate: (data) => apiRequest('/settings/email-template', {
    method: 'PUT',
    body: JSON.stringify(data)
  }),
};

export default apiRequest;
