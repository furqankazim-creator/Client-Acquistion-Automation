# Scraper Table Testing Instructions

## Problem
User reports: "Scraper table me hardcoded/dummy data aa raha hai instead of real scraped data"

## What Was Fixed
1. ✅ Removed database loading on page mount
2. ✅ Using sessionStorage for current scrape session only
3. ✅ Added detailed console logging for debugging
4. ✅ Backend returns real SerpAPI data (SERP_API_KEY is configured)

## How to Test

### Step 1: Start Backend Server
```bash
cd backend
npm start
```
Backend should show: `Server running on port 5000`

### Step 2: Start Frontend
```bash
cd frontend
npm run dev
```
Frontend should open at `http://localhost:5173`

### Step 3: Test Scraping
1. Login to your account
2. Go to **Scraper** page
3. Open browser console (F12 → Console tab)
4. Enter search query: `restaurant`
5. Enter location: `New York`
6. Click **"Start Scraping"**

### Step 4: Check Console Logs
You should see these logs in console:
```
🔍 Starting scrape with query: restaurant location: New York
✅ Scrape response received: {data: {…}}
📊 Leads data: Array(20)
💾 Updated state - allResults: 20 leads
📋 First lead sample: {name: "...", type: "..."}
```

### Step 5: Verify Table Data
- Table should show **REAL** restaurant data from Google Maps
- Business names should be actual NY restaurants
- Phone numbers should be real
- Ratings should be accurate
- **NO hardcoded/dummy data like "Marco's Italian Kitchen", "FitZone Gym", etc.**

### Step 6: Test Session Behavior
1. **Scrape again** with different query: `gym` + `Austin`
   - Table should clear
   - Show ONLY gym data (restaurants replaced)
   
2. **Refresh page** (F5)
   - Table should show last scraped data (gyms)
   - Console: `📦 Found saved session` + `📋 Loading X leads from session`

3. **Clear Table** button
   - Table becomes empty
   - Console: sessionStorage cleared

4. **Logout → Login**
   - Scraper table should be EMPTY
   - No data loaded from database

## If Still Showing Dummy Data

### Check 1: Is backend actually being called?
In browser console → Network tab:
- Look for `POST /api/scraper/scrape` request
- Check Response → Should show real lead data
- If 400 error → SERP_API_KEY issue

### Check 2: Check backend .env file
```env
SERP_API_KEY=77df52640216bd2215717ba9dfe150d3cbd964759ef54b5901737f957480a331
```
Should be a valid key (not "your_serpapi_key_here")

### Check 3: Check MongoDB connection
Backend console should show:
```
MongoDB Connected: ...
```

### Check 4: Clear browser cache
1. F12 → Application tab
2. Clear storage → sessionStorage
3. Hard refresh: Ctrl+Shift+R

## Expected Backend Response Format
```json
{
  "status": "success",
  "message": "10 leads scraped & saved. AI audits running in background…",
  "data": {
    "leads": [
      {
        "_id": "...",
        "name": "Real Business Name",
        "type": "Restaurant",
        "keyword": "restaurant",
        "location": "123 Street, New York, NY",
        "phone": "+1 212 555 0123",
        "email": "info@realbusiness.com",
        "site": "www.realbusiness.com",
        "rating": 4.5,
        "reviews": 234,
        "score": 85,
        "status": "Hot",
        "isInLeads": true,
        "followUpSent": true,
        "pipelineStage": "New Lead",
        "user": "..."
      }
    ],
    "source": "SerpApi (real data)"
  }
}
```

## Common Issues

### Issue 1: "Valid SERP_API_KEY required"
- Solution: Get free API key from https://serpapi.com
- Add to `backend/.env`: `SERP_API_KEY=your_actual_key`

### Issue 2: "No results found for this query"
- Solution: Try different search terms
- Use generic terms: "restaurant", "gym", "cafe"
- Add location: "New York", "Los Angeles"

### Issue 3: Table is empty after scraping
- Check console logs for errors
- Check Network tab for API response
- Verify state update: `allResults.length` should be > 0

### Issue 4: Old data persists
- Click "Clear Table" button
- Or logout and login again
- Or manually clear sessionStorage in browser

## What NOT to Expect
- ❌ Table should NOT load database leads on mount
- ❌ Table should NOT show demo data (Marco's, FitZone, etc.)
- ❌ Table should NOT persist after logout

## Files Modified
- `frontend/src/pages/dashboard/ScraperView.jsx`
  - Removed: loadSavedLeads(), clearSavedLeads()
  - Added: sessionStorage for current session only
  - Added: detailed console logging
  - Added: clearTable() function
