import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { Search, Filter, Download, CheckCircle, Globe, MapPin, Phone, Mail, Link2, X, ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { GlowButton, GlassCard } from "../../utils/helpers";
import { scraperAPI, locationAPI, leadsAPI } from "../../services/api";

export default function ScraperView() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCountry, setSelectedCountry] = useState("");
  const [selectedCity, setSelectedCity] = useState("");
  const [countries, setCountries] = useState([]);
  const [availableCities, setAvailableCities] = useState([]);
  const [allCities, setAllCities] = useState([]);
  const [citySearchQuery, setCitySearchQuery] = useState("");
  const [countrySearchQuery, setCountrySearchQuery] = useState("");
  const [loadingCountries, setLoadingCountries] = useState(true);
  const [loadingCities, setLoadingCities] = useState(false);
  const [isCityDropdownOpen, setIsCityDropdownOpen] = useState(false);
  const [isCountryDropdownOpen, setIsCountryDropdownOpen] = useState(false);
  const cityDropdownRef = useRef(null);
  const countryDropdownRef = useRef(null);
  
  // "City, Country" — built from the two selects, kept as `location` since
  // that's the string the backend/SerpApi search and country-grouping expect.
  const location = selectedCity && selectedCountry ? `${selectedCity}, ${selectedCountry}` : "";

  // Filter cities based on search query
  const filteredCities = allCities.filter(city => 
    city.toLowerCase().includes(citySearchQuery.toLowerCase())
  );
  // Filter countries based on search query
  const filteredCountries = countries.filter(country => 
    country.toLowerCase().includes(countrySearchQuery.toLowerCase())
  );

  // Fetch countries on component mount
  useEffect(() => {
    const fetchCountries = async () => {
      try {
        const response = await locationAPI.getCountries();
        setCountries(response.data.countries);
      } catch (error) {
        console.error("Failed to fetch countries:", error);
      } finally {
        setLoadingCountries(false);
      }
    };
    fetchCountries();
  }, []);

  // Fetch cities when country is selected
  const handleCountrySelect = async (country) => {
    setSelectedCountry(country);
    setSelectedCity(""); // reset city when country changes
    setCitySearchQuery("");
    setCountrySearchQuery("");
    setIsCountryDropdownOpen(false);
    setAllCities([]);
    setAvailableCities([]);
    
    if (country) {
      setLoadingCities(true);
      try {
        const response = await locationAPI.getCitiesByCountry(country);
        setAllCities(response.data.cities);
        setAvailableCities(response.data.cities);
      } catch (error) {
        console.error("Failed to fetch cities:", error);
      } finally {
        setLoadingCities(false);
      }
    }
  };

  // Update available cities when search query changes
  useEffect(() => {
    setAvailableCities(filteredCities);
  }, [citySearchQuery, allCities]);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (cityDropdownRef.current && !cityDropdownRef.current.contains(event.target)) {
        setIsCityDropdownOpen(false);
      }
      if (countryDropdownRef.current && !countryDropdownRef.current.contains(event.target)) {
        setIsCountryDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);
  
  const [isScraping, setIsScraping] = useState(false);
  // const [isSendingToN8n, setIsSendingToN8n] = useState(false); // n8n - commented out
  const [allResults, setAllResults] = useState([]);
  const [filteredResults, setFilteredResults] = useState([]);
  const [showAll, setShowAll] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [dataSource, setDataSource] = useState('');
  const [notificationType, setNotificationType] = useState('success'); 
  const [notificationMessage, setNotificationMessage] = useState('');
  // const [webhookUrl, setWebhookUrl] = useState(() => {  // n8n - commented out
  //   return localStorage.getItem('n8n_webhook_url') || '';
  // });
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [filterType, setFilterType] = useState('');
  const [minRating, setMinRating] = useState(0);
  const [minReviews, setMinReviews] = useState(0);

  // Select-multiple / delete-all state for the results table
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  // Visible results: first 20 or all
  const results = showAll ? filteredResults : filteredResults.slice(0, 20);

  // Apply filters
  const applyFilters = () => {
    let filtered = [...allResults];
    if (filterType) {
      filtered = filtered.filter(lead => {
        const name = (lead.name || '').toLowerCase();
        const type = (lead.type || '').toLowerCase();
        const keyword = (lead.keyword || '').toLowerCase();
        const searchTerm = filterType.toLowerCase();
        return name.includes(searchTerm) || type.includes(searchTerm) || keyword.includes(searchTerm);
      });
    }
    if (minRating > 0) {
      filtered = filtered.filter(lead => (lead.rating || 0) >= minRating);
    }
    if (minReviews > 0) {
      filtered = filtered.filter(lead => (lead.reviews || 0) >= minReviews);
    }
    setFilteredResults(filtered);
    setShowFilterModal(false);
  };

  // Reset filters
  const resetFilters = () => {
    setFilterType('');
    setMinRating(0);
    setMinReviews(0);
    setFilteredResults(allResults);
    setShowFilterModal(false);
  };

  // Export to CSV
  const exportToCSV = () => {
    if (filteredResults.length === 0) {
      alert('No leads to export!');
      return;
    }
    const headers = ['Business Name', 'Type', 'Location', 'Phone', 'Email', 'Rating', 'Reviews', 'Website'];
    const csvContent = [
      headers.join(','),
      ...filteredResults.map(lead => [
        `"${(lead.name || '').replace(/"/g, '""')}"`,
        `"${(lead.type || '').replace(/"/g, '""')}"`,
        `"${(lead.location || '').replace(/"/g, '""')}"`,
        `"${(lead.phone || '').replace(/"/g, '""')}"`,
        `"${(lead.email || '').replace(/"/g, '""')}"`,
        lead.rating || 0,
        lead.reviews || 0,
        `"${(lead.website || lead.site || '').replace(/"/g, '""')}"`
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `leads-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Clear current scraper table (NOT database)
  const clearTable = () => {
    setAllResults([]);
    setFilteredResults([]);
    sessionStorage.removeItem('current_scrape_session');
  };

  // Remove deleted leads from the in-memory table + cached session so a
  // refresh doesn't bring them back
  const removeLeadsFromResults = (ids) => {
    setAllResults(prev => prev.filter(l => !ids.includes(l._id)));
    setFilteredResults(prev => prev.filter(l => !ids.includes(l._id)));
    const savedSession = sessionStorage.getItem('current_scrape_session');
    if (savedSession) {
      try {
        const session = JSON.parse(savedSession);
        session.leads = (session.leads || []).filter(l => !ids.includes(l._id));
        sessionStorage.setItem('current_scrape_session', JSON.stringify(session));
      } catch (err) {
        console.error('Failed to update cached session:', err);
      }
    }
  };

  const toggleSelectMode = () => {
    setSelectMode(v => !v);
    setSelectedIds([]);
  };

  const toggleSelect = (id) => {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    const allSelected = results.length > 0 && results.every(l => selectedIds.includes(l._id));
    setSelectedIds(allSelected ? [] : results.map(l => l._id));
  };

  const handleDeleteLead = async (lead) => {
    if (!lead._id) return;
    if (!window.confirm(`Delete "${lead.name}"? This removes it permanently, including from Leads, CRM, and Audit.`)) return;
    try {
      await leadsAPI.deleteLead(lead._id);
      toast.success('Lead deleted');
      removeLeadsFromResults([lead._id]);
      setSelectedIds(prev => prev.filter(id => id !== lead._id));
    } catch (err) {
      toast.error(err.message || 'Failed to delete lead');
    }
  };

  const handleBulkDeleteLeads = async (ids) => {
    const validIds = ids.filter(Boolean);
    if (!validIds.length) return;
    if (!window.confirm(`Delete ${validIds.length} lead${validIds.length > 1 ? 's' : ''}? This removes them permanently, including from Leads, CRM, and Audit.`)) return;
    setBulkDeleting(true);
    try {
      await leadsAPI.deleteLeads(validIds);
      toast.success(`${validIds.length} lead${validIds.length > 1 ? 's' : ''} deleted`);
      removeLeadsFromResults(validIds);
      setSelectedIds([]);
      setSelectMode(false);
    } catch (err) {
      toast.error(err.message || 'Failed to delete leads');
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleDeleteSelected = () => handleBulkDeleteLeads(selectedIds);
  const handleDeleteAllResults = () => handleBulkDeleteLeads(results.map(l => l._id));

  // Load CURRENT scrape session from sessionStorage on mount
  useEffect(() => {
    console.log('🔄 Component mounted - checking sessionStorage...');
    const savedSession = sessionStorage.getItem('current_scrape_session');
    if (savedSession) {
      try {
        const session = JSON.parse(savedSession);
        console.log('📦 Found saved session:', session);
        console.log('📋 Loading', session.leads?.length || 0, 'leads from session');
        setAllResults(session.leads || []);
        setFilteredResults(session.leads || []);
        setDataSource(session.source || '');
        setSearchQuery(session.query || '');
        if (session.country) {
          const fetchSavedCities = async () => {
            try {
              const response = await locationAPI.getCitiesByCountry(session.country);
              setAllCities(response.data.cities);
              setAvailableCities(response.data.cities);
              setSelectedCountry(session.country);
              setSelectedCity(session.city || '');
            } catch (error) {
              console.error("Failed to fetch cities for saved session:", error);
            }
          };
          fetchSavedCities();
        } else {
          setSelectedCountry('');
          setSelectedCity('');
        }
      } catch (err) {
        console.error('❌ Error loading session:', err);
      }
    } else {
      console.log('ℹ️ No saved session found - starting fresh');
    }
  }, []);

  // Save webhook URL to localStorage when it changes - n8n commented out
  // useEffect(() => {
  //   localStorage.setItem('n8n_webhook_url', webhookUrl);
  // }, [webhookUrl]);

  const handleScrape = async () => {
    if (!searchQuery.trim()) {
      alert('Please enter a category to search (e.g., restaurant, gym, agency).');
      return;
    }
    if (!selectedCountry) {
      alert('Please select a country first.');
      return;
    }
    if (!selectedCity) {
      alert('Please select a city.');
      return;
    }
    setIsScraping(true);
    setShowSuccess(false);
    setShowAll(false);
    try {
      console.log('🔍 Starting scrape with query:', searchQuery, 'location:', location);
      const response = await scraperAPI.scrapeLeads(searchQuery, location); 
      console.log('✅ Scrape response received:', response);
      console.log('📊 Response data:', response);
      
      const rawLeads = response.data?.leads || [];
      
      // Check flags from backend
      const allAlreadyScraped = response.allAlreadyScraped || false;
      const newLeadsCount = response.newLeadsCount || 0;
      const totalScraped = response.totalScraped || 0;
      
      // Remove duplicates by name
      const uniqueLeads = [];
      const seenNames = new Set();
      for (const lead of rawLeads) {
        if (!seenNames.has(lead.name)) {
          uniqueLeads.push(lead);
          seenNames.add(lead.name);
        }
      }
      
      console.log(`✅ Filtered: ${rawLeads.length} → ${uniqueLeads.length} unique leads`);
      
      setAllResults(uniqueLeads);
      setFilteredResults(uniqueLeads);
      setDataSource(response.data?.source || '');
      
      // Set notification message and type
      setNotificationMessage(response.message);
      if (allAlreadyScraped) {
        setNotificationType('complete');
      } else if (newLeadsCount > 0) {
        setNotificationType('success');
      } else if (totalScraped === 0) {
        setNotificationType('info');
      }
      
      console.log('💾 Updated state - allResults:', uniqueLeads.length, 'leads');
      console.log('📋 First lead sample:', uniqueLeads[0]);
      
      // Save current scrape session to sessionStorage
      sessionStorage.setItem('current_scrape_session', JSON.stringify({
        leads: uniqueLeads,
        source: response.data?.source,
        query: searchQuery,
        country: selectedCountry,
        city: selectedCity,
        timestamp: new Date().toISOString()
      }));
      
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 8000); // Show longer for info notifications
    } catch (error) {
      console.error("❌ Error scraping:", error);
      console.error("❌ Error details:", error.response?.data || error.message);
      alert("Scraping failed: " + (error.response?.data?.message || error.message || "Unknown error"));
    } finally {
      setIsScraping(false);
    }
  };

  /* ========== n8n SEND FUNCTION - COMMENTED OUT ==========
  const sendToN8n = async () => {
    if (!webhookUrl) {
      alert('Please enter an n8n webhook URL first!');
      return;
    }

    if (allResults.length === 0) {
      alert('No leads to send! Please scrape some leads first.');
      return;
    }

    setIsSendingToN8n(true);
    try {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: searchQuery,
          location: location,
          leads: allResults,
          timestamp: new Date().toISOString()
        })
      });

      if (response.ok) {
        alert('Leads sent to n8n successfully!');
      } else {
        alert('Failed to send leads to n8n!');
      }
    } catch (error) {
      console.error("Error sending to n8n:", error);
      alert('Error sending leads to n8n: ' + error.message);
    } finally {
      setIsSendingToN8n(false);
    }
  };
  ========== END n8n SEND FUNCTION ========== */

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-foreground" style={{ fontFamily: "Orbitron, sans-serif" }}>
            Scraper Dashboard
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Scrape leads from Google Maps, LinkedIn, and directories
          </p>
        </div>
      </div>

      {/* Info Box for Real Data Setup */}
      

      <AnimatePresence>
        {showSuccess && (
          <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className={`flex items-center gap-3 p-4 rounded-xl border ${
              notificationType === 'success'
                ? 'bg-green-500/10 border-green-500/30 text-green-700 dark:text-green-400'
                : notificationType === 'complete'
                ? 'bg-purple-500/10 border-purple-500/30 text-purple-700 dark:text-purple-400'
                : 'bg-blue-500/10 border-blue-500/30 text-blue-700 dark:text-blue-400'
            }`}>
            {notificationType === 'success'
              ? <CheckCircle className="w-5 h-5" />
              : notificationType === 'complete'
              ? <CheckCircle className="w-5 h-5" />
              : <Globe className="w-5 h-5" />
            }
            <div>
              <span className="text-sm font-semibold">{notificationMessage || `${allResults.length} leads scraped!`}</span>
              <p className="text-xs mt-0.5" style={{
                color: notificationType === 'success'
                  ? 'rgba(34,197,94,0.8)'
                  : notificationType === 'complete'
                  ? 'rgba(168,85,247,0.8)'
                  : 'rgba(59,130,246,0.8)'
              }}>
                {notificationType === 'success'
                  ? '🤖 AI audits running in background — scores will update automatically.'
                  : notificationType === 'complete'
                  ? '✅ Is category/area ki koi nayi lead nahi mili — pehle se mukammal scan ho chuka hai.'
                  : '📂 A new batch folder has been created in CRM for this scrape attempt.'
                }
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <GlassCard className="p-6">
        <div className="grid md:grid-cols-5 gap-4 mb-4">
          <div className="md:col-span-2">
            <label className="text-xs text-muted-foreground mb-2 block">Search Category (e.g., restaurant, gym, agency)</label>
            <div className="flex items-center gap-2 bg-input-background border border-border rounded-xl px-4 py-3 focus-within:border-primary/50">
              <Search className="w-4 h-4 text-muted-foreground" />
              <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="e.g., restaurants"
                className="bg-transparent w-full text-foreground text-sm outline-none" />
            </div>
          </div>
          <div className="md:col-span-1" ref={countryDropdownRef}>
            <label className="text-xs text-muted-foreground mb-2 block">Country</label>
            <div className="relative">
              <div 
                className="flex items-center gap-2 bg-input-background border border-border rounded-xl px-4 py-3 cursor-pointer hover:border-primary/50 transition-colors"
                onClick={() => !loadingCountries && setIsCountryDropdownOpen(!isCountryDropdownOpen)}
              >
                <Globe className="w-4 h-4 text-muted-foreground shrink-0" />
                <span className={`text-sm flex-1 ${selectedCountry ? 'text-foreground' : 'text-muted-foreground'}`}>
                  {loadingCountries ? 'Loading countries...' : (selectedCountry || 'Select country')}
                </span>
                {!loadingCountries && (
                  isCountryDropdownOpen ? 
                  <ChevronUp className="w-4 h-4 text-muted-foreground" /> : 
                  <ChevronDown className="w-4 h-4 text-muted-foreground" />
                )}
              </div>
              <AnimatePresence>
                {isCountryDropdownOpen && !loadingCountries && (
                  <motion.div 
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="absolute z-50 w-full mt-2 bg-background border border-border rounded-xl shadow-xl overflow-hidden"
                  >
                    <div className="p-2 border-b border-border">
                      <div className="flex items-center gap-2 bg-input-background rounded-lg px-3 py-2">
                        <Search className="w-4 h-4 text-muted-foreground" />
                        <input 
                          type="text" 
                          placeholder="Search country..."
                          value={countrySearchQuery}
                          onChange={(e) => setCountrySearchQuery(e.target.value)}
                          className="bg-transparent w-full text-sm text-foreground outline-none"
                          autoFocus
                        />
                        {countrySearchQuery && (
                          <button onClick={() => setCountrySearchQuery("")} className="text-muted-foreground hover:text-foreground">
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="max-h-60 overflow-y-auto">
                      {filteredCountries.length > 0 ? (
                        filteredCountries.map(country => (
                          <div 
                            key={country}
                            className={`px-4 py-2 text-sm cursor-pointer hover:bg-primary/10 transition-colors ${selectedCountry === country ? 'bg-primary/10 text-primary' : 'text-foreground'}`}
                            onClick={() => handleCountrySelect(country)}
                          >
                            {country}
                          </div>
                        ))
                      ) : (
                        <div className="px-4 py-3 text-sm text-muted-foreground text-center">
                          {countrySearchQuery ? 'No countries found' : 'No countries available'}
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
          <div className="md:col-span-1" ref={cityDropdownRef}>
            <label className="text-xs text-muted-foreground mb-2 block">City</label>
            <div className="relative">
              <div 
                className="flex items-center gap-2 bg-input-background border border-border rounded-xl px-4 py-3 cursor-pointer hover:border-primary/50 transition-colors"
                onClick={() => selectedCountry && !loadingCities && setIsCityDropdownOpen(!isCityDropdownOpen)}
              >
                <MapPin className="w-4 h-4 text-muted-foreground shrink-0" />
                <span className={`text-sm flex-1 ${selectedCity ? 'text-foreground' : 'text-muted-foreground'}`}>
                  {loadingCities ? 'Loading cities...' : (selectedCity || (selectedCountry ? 'Select city' : 'Pick a country first'))}
                </span>
                {selectedCountry && !loadingCities && (
                  isCityDropdownOpen ? 
                  <ChevronUp className="w-4 h-4 text-muted-foreground" /> : 
                  <ChevronDown className="w-4 h-4 text-muted-foreground" />
                )}
              </div>
              <AnimatePresence>
                {isCityDropdownOpen && selectedCountry && !loadingCities && (
                  <motion.div 
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="absolute z-50 w-full mt-2 bg-background border border-border rounded-xl shadow-xl overflow-hidden"
                  >
                    <div className="p-2 border-b border-border">
                      <div className="flex items-center gap-2 bg-input-background rounded-lg px-3 py-2">
                        <Search className="w-4 h-4 text-muted-foreground" />
                        <input 
                          type="text" 
                          placeholder="Search city..."
                          value={citySearchQuery}
                          onChange={(e) => setCitySearchQuery(e.target.value)}
                          className="bg-transparent w-full text-sm text-foreground outline-none"
                          autoFocus
                        />
                        {citySearchQuery && (
                          <button onClick={() => setCitySearchQuery("")} className="text-muted-foreground hover:text-foreground">
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="max-h-60 overflow-y-auto">
                      {availableCities.length > 0 ? (
                        availableCities.map(city => (
                          <div 
                            key={city}
                            className={`px-4 py-2 text-sm cursor-pointer hover:bg-primary/10 transition-colors ${selectedCity === city ? 'bg-primary/10 text-primary' : 'text-foreground'}`}
                            onClick={() => {
                              setSelectedCity(city);
                              setIsCityDropdownOpen(false);
                              setCitySearchQuery("");
                            }}
                          >
                            {city}
                          </div>
                        ))
                      ) : (
                        <div className="px-4 py-3 text-sm text-muted-foreground text-center">
                          {citySearchQuery ? 'No cities found' : 'No cities available'}
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
          <div className="flex items-end">
            <GlowButton onClick={handleScrape} disabled={isScraping || !searchQuery.trim() || !selectedCountry || !selectedCity} className="w-full justify-center">
              {isScraping ? (
                <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Scraping...</>
              ) : (
                <><Search className="w-4 h-4" /> Start Scraping</>
              )}
            </GlowButton>
          </div>
        </div>

        {/* ========== n8n INTEGRATION SECTION - COMMENTED OUT ==========
        <div className="mb-6 bg-gradient-to-br from-pink-500/10 to-purple-500/10 border border-pink-500/30 rounded-xl p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-pink-500 to-purple-500 flex items-center justify-center">
              <svg className="w-5 h-5 text-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M18 3v4m-4-4v4M6 21v-4m4 4v-4M6 7h12a2 2 0 012 2v8a2 2 0 01-2 2H6a2 2 0 01-2-2V9a2 2 0 012-2z" />
              </svg>
            </div>
            <div>
              <h3 className="text-lg font-bold text-foreground" style={{ fontFamily: 'Orbitron, sans-serif' }}>n8n INTEGRATION</h3>
              <p className="text-xs text-pink-300/80">Automate your lead outreach workflows</p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-xs text-muted-foreground mb-2 block flex items-center gap-2">
                <Globe className="w-3.5 h-3.5" /> Webhook URL
              </label>
              <div className="flex items-center gap-2 bg-input-background border border-border rounded-xl px-4 py-3 focus-within:border-pink-500/50">
                <Link2 className="w-4 h-4 text-pink-400/70" />
                <input type="url" value={webhookUrl} onChange={(e) => setWebhookUrl(e.target.value)}
                  placeholder="https://your-n8n-domain.com/webhook-test/"
                  className="bg-transparent w-full text-foreground text-sm outline-none placeholder:text-muted-foreground/50" />
              </div>
            </div>

            <button
              onClick={sendToN8n}
              disabled={isSendingToN8n || !webhookUrl || allResults.length === 0}
              className="w-full flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-pink-500/90 to-purple-500/90 hover:from-pink-500 hover:to-purple-500 disabled:from-gray-600 disabled:to-gray-700 disabled:cursor-not-allowed transition-all duration-300 border border-pink-500/50"
            >
              {isSendingToN8n ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Sending to n8n...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
                  </svg>
                  Send All to n8n
                </>
              )}
            </button>
          </div>
        </div>
        ========== END n8n INTEGRATION SECTION ========== */}

        <div className="flex gap-3 mb-6 flex-wrap">
          {/* <GlowButton variant="ghost" className="text-xs py-1.5 px-3" onClick={() => setShowFilterModal(true)}>
            <Filter className="w-3.5 h-3.5 mr-1.5" /> Filter Results
          </GlowButton> */}
          <GlowButton variant="ghost" className="text-xs py-1.5 px-3" onClick={exportToCSV}>
            <Download className="w-3.5 h-3.5 mr-1.5" /> Export to CSV
          </GlowButton>
          <GlowButton
            variant="ghost"
            className="text-xs py-1.5 px-3 text-red-400 border-red-500/20 hover:bg-red-500/10"
            onClick={clearTable}
          >
            <X className="w-3.5 h-3.5 mr-1.5" />
            Clear Table
          </GlowButton>
          {selectMode && (
            <button
              onClick={toggleSelectAll}
              className="text-xs px-3 py-1.5 rounded-lg bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 transition-colors whitespace-nowrap"
            >
              {results.length > 0 && results.every(l => selectedIds.includes(l._id)) ? 'Deselect All' : 'Select All'}
            </button>
          )}
          {selectMode && selectedIds.length > 0 && (
            <button
              onClick={handleDeleteSelected}
              disabled={bulkDeleting}
              className="text-xs px-3 py-1.5 rounded-lg bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20 transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete ({selectedIds.length})
            </button>
          )}
          {results.length > 0 && (
            <button
              onClick={toggleSelectMode}
              className="text-xs px-3 py-1.5 rounded-lg bg-secondary/50 text-muted-foreground border border-border hover:bg-secondary transition-colors whitespace-nowrap"
            >
              {selectMode ? 'Cancel' : 'Select'}
            </button>
          )}
          {results.length > 0 && (
            <button
              onClick={handleDeleteAllResults}
              disabled={bulkDeleting}
              className="text-xs px-3 py-1.5 rounded-lg bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20 transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete All
            </button>
          )}
        </div>

        {/* Filter Modal */}
        <AnimatePresence>
          {showFilterModal && (
            <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 dark:bg-black/60 backdrop-blur-md">
              <motion.div
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 20 }}
                className="w-full max-w-md mx-4"
              >
                <GlassCard className="p-6">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-semibold text-foreground">Filter Leads</h3>
                    <button onClick={() => setShowFilterModal(false)} className="text-muted-foreground hover:text-foreground transition-colors">
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  <div className="space-y-4">
                    <div>
                      <label className="text-xs text-muted-foreground mb-2 block font-medium">Type / Keyword</label>
                      <input
                        type="text"
                        value={filterType}
                        onChange={(e) => setFilterType(e.target.value)}
                        className="w-full bg-input-background border border-border rounded-xl px-4 py-2.5 text-foreground text-sm outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all placeholder:text-muted-foreground"
                        placeholder="e.g., gym, restaurant"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground mb-2 block font-medium">Minimum Rating (0-5)</label>
                      <input
                        type="number"
                        min="0"
                        max="5"
                        step="0.1"
                        value={minRating}
                        onChange={(e) => setMinRating(parseFloat(e.target.value) || 0)}
                        className="w-full bg-input-background border border-border rounded-xl px-4 py-2.5 text-foreground text-sm outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all placeholder:text-muted-foreground"
                        placeholder="0"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground mb-2 block font-medium">Minimum Reviews</label>
                      <input
                        type="number"
                        min="0"
                        value={minReviews}
                        onChange={(e) => setMinReviews(parseInt(e.target.value) || 0)}
                        className="w-full bg-input-background border border-border rounded-xl px-4 py-2.5 text-foreground text-sm outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all placeholder:text-muted-foreground"
                        placeholder="0"
                      />
                    </div>
                    <div className="flex gap-3 pt-4 border-t border-border mt-2">
                      <GlowButton variant="ghost" onClick={resetFilters} className="flex-1 justify-center text-sm">
                        Reset
                      </GlowButton>
                      <GlowButton onClick={applyFilters} className="flex-1 justify-center text-sm">
                        <Filter className="w-4 h-4 mr-1.5" />
                        Apply Filters
                      </GlowButton>
                    </div>
                  </div>
                </GlassCard>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        <div className="overflow-x-auto">
          <table className="w-full text-sm table-fixed">
            <thead>
              <tr className="border-b border-border bg-secondary/30">
                {selectMode && <th className="px-2 py-3 w-8"></th>}
                <th className="px-4 py-3 text-left text-xs text-muted-foreground font-medium w-1/3">Business Name</th>
                <th className="px-4 py-3 text-left text-xs text-muted-foreground font-medium w-1/6">Type</th>
                <th className="px-4 py-3 text-left text-xs text-muted-foreground font-medium w-1/6">Location</th>
                <th className="px-4 py-3 text-left text-xs text-muted-foreground font-medium w-1/6">Phone</th>
                <th className="px-4 py-3 text-left text-xs text-muted-foreground font-medium w-1/6">Email</th>
                <th className="px-4 py-3 text-left text-xs text-muted-foreground font-medium w-1/12">Rating</th>
                <th className="px-4 py-3 text-left text-xs text-muted-foreground font-medium w-1/6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {results.length > 0 ? (
                results.map((lead, i) => {
                  const isSelected = selectedIds.includes(lead._id);
                  return (
                  <motion.tr
                    key={lead._id || lead.id || `lead-${i}`}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05 }}
                    onClick={() => selectMode && toggleSelect(lead._id)}
                    className={`border-b border-border hover:bg-secondary/50 transition-colors group ${selectMode ? 'cursor-pointer' : ''} ${isSelected ? 'bg-primary/5' : ''}`}
                  >
                    {selectMode && (
                      <td className="px-2 py-3 align-top" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelect(lead._id)}
                          className="w-3.5 h-3.5 accent-primary"
                        />
                      </td>
                    )}
                    <td className="px-4 py-3 font-semibold text-foreground align-top">
                      <div className="flex items-start gap-2">
                        <Globe className="w-3.5 h-3.5 text-primary flex-shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <span className="break-words whitespace-pre-wrap">{lead.name}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground align-top break-words whitespace-pre-wrap">{lead.type}</td>
                    <td className="px-4 py-3 text-muted-foreground text-sm align-top break-words whitespace-pre-wrap">{lead.location}</td>
                    <td className="px-4 py-3 text-foreground/90 text-sm align-top">
                      <div className="flex items-start gap-1.5">
                        <Phone className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <span className="break-words whitespace-pre-wrap">{lead.phone}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-foreground/90 text-sm align-top">
                      <div className="flex items-start gap-1.5">
                        <Mail className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <span className="break-words whitespace-pre-wrap">{lead.email}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-yellow-700 dark:text-yellow-400 font-semibold">★ {lead.rating} ({lead.reviews})</span>
                    </td>
                    <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex gap-2 justify-end">
                        <button
                          onClick={() => handleDeleteLead(lead)}
                          title="Delete this lead"
                          className="text-xs px-4 py-1.5 rounded-lg bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20 transition-colors flex items-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Delete
                        </button>
                      </div>
                    </td>
                  </motion.tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={selectMode ? 8 : 7} className="py-12 text-center text-muted-foreground text-sm">
                    No scraped leads yet. Enter a search query above and click "Start Scraping"!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* View All Button */}
        {!showAll && allResults.length > 20 && (
          <div className="text-center mt-6">
            <GlowButton onClick={() => setShowAll(true)} className="justify-center">
              View All {allResults.length} Leads
            </GlowButton>
          </div>
        )}

        {/* Show Less Button */}
        {showAll && allResults.length > 20 && (
          <div className="text-center mt-6">
            <GlowButton variant="ghost" onClick={() => setShowAll(false)} className="justify-center">
              Show Less
            </GlowButton>
          </div>
        )}
      </GlassCard>
    </div>
  );
}
