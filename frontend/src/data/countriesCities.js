// Country → major cities, used to drive the Scraper's cascading
// Country then City selects (SerpApi searches work best with a real city).
export const COUNTRIES_CITIES = {
  "United States": [
    "New York", "Los Angeles", "Chicago", "Houston", "Phoenix",
    "Philadelphia", "San Antonio", "San Diego", "Dallas", "Austin",
    "San Francisco", "Seattle", "Miami", "Boston", "Atlanta", "Denver",
  ],
  "United Kingdom": [
    "London", "Manchester", "Birmingham", "Leeds", "Glasgow",
    "Liverpool", "Edinburgh", "Bristol", "Sheffield", "Newcastle",
  ],
  "Canada": [
    "Toronto", "Vancouver", "Montreal", "Calgary", "Ottawa",
    "Edmonton", "Winnipeg", "Quebec City", "Hamilton", "Victoria",
  ],
  "Australia": [
    "Sydney", "Melbourne", "Brisbane", "Perth", "Adelaide",
    "Gold Coast", "Canberra", "Newcastle", "Hobart", "Darwin",
  ],
  "Pakistan": [
    "Karachi", "Lahore", "Islamabad", "Rawalpindi", "Faisalabad",
    "Multan", "Peshawar", "Quetta", "Sialkot", "Gujranwala",
  ],
  "India": [
    "Mumbai", "Delhi", "Bengaluru", "Hyderabad", "Chennai",
    "Kolkata", "Pune", "Ahmedabad", "Jaipur", "Surat",
  ],
  "United Arab Emirates": [
    "Dubai", "Abu Dhabi", "Sharjah", "Ajman", "Ras Al Khaimah", "Fujairah",
  ],
  "Saudi Arabia": [
    "Riyadh", "Jeddah", "Mecca", "Medina", "Dammam", "Khobar",
  ],
  "Germany": [
    "Berlin", "Munich", "Hamburg", "Frankfurt", "Cologne",
    "Stuttgart", "Dusseldorf", "Leipzig",
  ],
  "France": [
    "Paris", "Marseille", "Lyon", "Toulouse", "Nice", "Nantes", "Strasbourg",
  ],
  "Spain": [
    "Madrid", "Barcelona", "Valencia", "Seville", "Bilbao", "Malaga",
  ],
  "Italy": [
    "Rome", "Milan", "Naples", "Turin", "Florence", "Bologna",
  ],
  "Netherlands": [
    "Amsterdam", "Rotterdam", "The Hague", "Utrecht", "Eindhoven",
  ],
  "Bangladesh": [
    "Dhaka", "Chittagong", "Khulna", "Rajshahi", "Sylhet",
  ],
  "Singapore": ["Singapore"],
  "Malaysia": [
    "Kuala Lumpur", "George Town", "Johor Bahru", "Ipoh", "Shah Alam",
  ],
  "South Africa": [
    "Johannesburg", "Cape Town", "Durban", "Pretoria", "Port Elizabeth",
  ],
  "Nigeria": [
    "Lagos", "Abuja", "Kano", "Ibadan", "Port Harcourt",
  ],
  "Egypt": [
    "Cairo", "Alexandria", "Giza", "Sharm El Sheikh", "Luxor",
  ],
  "Turkey": [
    "Istanbul", "Ankara", "Izmir", "Bursa", "Antalya",
  ],
  "New Zealand": [
    "Auckland", "Wellington", "Christchurch", "Hamilton", "Dunedin",
  ],
  "Ireland": [
    "Dublin", "Cork", "Limerick", "Galway",
  ],
  "Philippines": [
    "Manila", "Quezon City", "Cebu City", "Davao City",
  ],
  "Indonesia": [
    "Jakarta", "Surabaya", "Bandung", "Medan", "Bali (Denpasar)",
  ],
};

export const COUNTRY_LIST = Object.keys(COUNTRIES_CITIES).sort();
