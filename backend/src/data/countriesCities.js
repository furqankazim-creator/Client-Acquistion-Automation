// Country → major cities data (sorted alphabetically A-Z)
const COUNTRIES_CITIES = {
  "United States": [
    "Albuquerque", "Atlanta", "Austin", "Baltimore", "Boston",
    "Charlotte", "Chicago", "Colorado Springs", "Columbus", "Dallas",
    "Denver", "Detroit", "Fort Worth", "Fresno", "Houston",
    "Indianapolis", "Jacksonville", "Kansas City", "Las Vegas", "Long Beach",
    "Los Angeles", "Louisville", "Memphis", "Miami", "Minneapolis",
    "Nashville", "New Orleans", "New York", "Oakland", "Oklahoma City",
    "Orlando", "Phoenix", "Portland", "Raleigh", "Sacramento",
    "San Antonio", "San Diego", "San Francisco", "San Jose", "Seattle",
    "St. Louis", "Tampa", "Tucson", "Virginia Beach", "Washington",
    "Wichita"
  ],
  "United Kingdom": [
    "Aberdeen", "Belfast", "Birmingham", "Blackpool", "Bradford",
    "Brighton", "Bristol", "Cambridge", "Cardiff", "Coventry",
    "Derby", "Edinburgh", "Glasgow", "Leeds", "Leicester",
    "Liverpool", "London", "Manchester", "Newcastle", "Norwich",
    "Nottingham", "Oxford", "Peterborough", "Plymouth", "Portsmouth",
    "Sheffield", "Southampton", "Stoke-on-Trent", "Swansea", "Wolverhampton",
    "York"
  ],
  "Canada": [
    "Calgary", "Charlottetown", "Edmonton", "Fredericton", "Gatineau",
    "Halifax", "Hamilton", "London", "Markham", "Mississauga",
    "Montreal", "Ottawa", "Quebec City", "Regina", "Saskatoon",
    "St. John's", "Surrey", "Toronto", "Vancouver", "Vaughan",
    "Victoria", "Windsor", "Winnipeg"
  ],
  "Australia": [
    "Adelaide", "Albury", "Bendigo", "Brisbane", "Cairns",
    "Canberra", "Central Coast", "Darwin", "Geelong", "Gold Coast",
    "Hobart", "Launceston", "Melbourne", "Newcastle", "Perth",
    "Sunshine Coast", "Sydney", "Townsville", "Toowoomba", "Wollongong"
  ],
  "Pakistan": [
    "Abbottabad", "Attock", "Badin", "Bahawalpur", "Bhimber",
    "Chiniot", "Dadu", "Daska", "Dera Ghazi Khan", "Faisalabad",
    "Gujranwala", "Gujrat", "Hyderabad", "Islamabad", "Jacobabad",
    "Jhang", "Karachi", "Kashmore", "Khairpur", "Kotli",
    "Lahore", "Larkana", "Mandi Bahauddin", "Mingora", "Mirpur",
    "Multan", "Muzaffarabad", "Nawabshah", "Nowshera", "Okara",
    "Peshawar", "Quetta", "Rahim Yar Khan", "Rawalpindi", "Sahiwal",
    "Sanghar", "Sargodha", "Sialkot", "Sukkur", "Thatta",
    "Umerkot"
  ],
  "India": [
    "Agra", "Ahmedabad", "Aligarh", "Amritsar", "Aurangabad",
    "Bareilly", "Bhopal", "Bhubaneswar", "Chandigarh", "Chennai",
    "Coimbatore", "Delhi", "Dhanbad", "Faridabad", "Ghaziabad",
    "Gwalior", "Hubli-Dharwad", "Hyderabad", "Indore", "Jabalpur",
    "Jaipur", "Jamshedpur", "Kanpur", "Kochi", "Kolkata",
    "Lucknow", "Ludhiana", "Madurai", "Meerut", "Mumbai",
    "Nagpur", "Nashik", "Navi Mumbai", "Patna", "Pune",
    "Raipur", "Rajkot", "Ranchi", "Srinagar", "Surat",
    "Thane", "Tiruchirappalli", "Varanasi", "Vijayawada", "Visakhapatnam"
  ],
  "United Arab Emirates": [
    "Abu Dhabi", "Ajman", "Al Ain", "Dubai", "Fujairah",
    "Khor Fakkan", "Kalba", "Madinat Zayed", "Ras Al Khaimah", "Sharjah",
    "Umm Al-Quwain", "Delma", "Ruwais", "Ghayathi"
  ],
  "Saudi Arabia": [
    "Abha", "Al-Hofuf", "Al-Madinah", "Al-Qassim", "Bisha",
    "Buraydah", "Dammam", "Gizan", "Hail", "Jeddah",
    "Jizan", "Khamis Mushait", "Khobar", "Makkah", "Medina",
    "Najran", "Riyadh", "Taif", "Tabuk"
  ],
  "Germany": [
    "Augsburg", "Berlin", "Bielefeld", "Bochum", "Bonn",
    "Bremen", "Cologne", "Darmstadt", "Dortmund", "Dresden",
    "Duisburg", "Dusseldorf", "Essen", "Erfurt", "Frankfurt",
    "Freiburg", "Hamburg", "Hannover", "Heidelberg", "Karlsruhe",
    "Kiel", "Leipzig", "Lübeck", "Mainz", "Mannheim",
    "München", "Munich", "Münster", "Nuremberg", "Potsdam",
    "Stuttgart", "Wiesbaden", "Wuppertal"
  ],
  "France": [
    "Angers", "Bordeaux", "Brest", "Caen", "Cannes",
    "Dijon", "Grenoble", "Le Havre", "Le Mans", "Lille",
    "Limoges", "Lyon", "Marseille", "Montpellier", "Nancy",
    "Nantes", "Nice", "Orléans", "Paris", "Rennes",
    "Reims", "Rouen", "Saint-Étienne", "Strasbourg", "Toulon",
    "Toulouse", "Valenciennes"
  ],
  "Spain": [
    "Alicante", "Barcelona", "Bilbao", "Córdoba", "Granada",
    "Hospitalet de Llobregat", "Las Palmas de Gran Canaria", "Málaga",
    "Madrid", "Murcia", "Oviedo", "Palma de Mallorca", "Pamplona",
    "San Sebastián", "Sevilla", "Seville", "Santa Cruz de Tenerife",
    "Tarragona", "Valencia", "Valladolid", "Vigo", "Vitoria-Gasteiz",
    "Zaragoza"
  ],
  "Italy": [
    "Bari", "Bergamo", "Bologna", "Brescia", "Catania",
    "Florence", "Genoa", "Milan", "Modena", "Naples",
    "Padua", "Palermo", "Parma", "Perugia", "Ravenna",
    "Reggio Calabria", "Reggio Emilia", "Rome", "Salerno", "Turin",
    "Trieste", "Venice", "Verona"
  ],
  "Netherlands": [
    "Almere", "Amsterdam", "Arnhem", "Breda", "Dordrecht",
    "Eindhoven", "Enschede", "Groningen", "Haarlem", "Hague",
    "Leiden", "Maastricht", "Nijmegen", "Rotterdam", "The Hague",
    "Tilburg", "Utrecht", "Zaanstad"
  ],
  "Bangladesh": [
    "Barisal", "Bogra", "Chittagong", "Comilla", "Cox's Bazar",
    "Dhaka", "Faridpur", "Gazipur", "Jessore", "Khulna",
    "Kushtia", "Mymensingh", "Narayanganj", "Pabna", "Rajshahi",
    "Rangpur", "Sylhet", "Tangail"
  ],
  "Singapore": [
    "Bedok", "Punggol", "Sengkang", "Singapore", "Tampines",
    "Woodlands", "Yishun", "Bukit Batok", "Choa Chu Kang", "Hougang",
    "Ang Mo Kio", "Tampines", "Toa Payoh", "Kallang", "Queenstown"
  ],
  "Malaysia": [
    "Alor Setar", "Ipoh", "Johor Bahru", "Klang", "Kota Kinabalu",
    "Kuala Lumpur", "Kuala Terengganu", "Malacca", "Malacca City",
    "Miri", "Petaling Jaya", "Penang", "Shah Alam", "Sibu",
    "Seremban", "Kuantan", "Sandakan", "Tawau"
  ],
  "South Africa": [
    "Benoni", "Bloemfontein", "Cape Town", "Durban", "East London",
    "Germiston", "Johannesburg", "Polokwane", "Port Elizabeth",
    "Pretoria", "Soweto", "Vereeniging", "Welkom"
  ],
  "Nigeria": [
    "Abeokuta", "Abuja", "Benin City", "Calabar", "Enugu",
    "Ibadan", "Jos", "Kaduna", "Kano", "Lagos",
    "Maiduguri", "Mushin", "Onitsha", "Ogbomosho", "Owerri",
    "Port Harcourt", "Sokoto", "Umuahia", "Uyo", "Warri",
    "Yola", "Zaria"
  ],
  "Egypt": [
    "Alexandria", "Aswan", "Assiut", "Cairo", "Damanhur",
    "El-Mahalla El-Kubra", "Giza", "Hurghada", "Ismailia",
    "Luxor", "Mansoura", "Port Said", "Suez", "Tanta",
    "Qena", "Sharm El Sheikh", "Sohag"
  ],
  "Turkey": [
    "Adana", "Ankara", "Antalya", "Balikesir", "Batman",
    "Bursa", "Denizli", "Diyarbakır", "Erzurum", "Eskişehir",
    "Gaziantep", "Istanbul", "Izmir", "Kayseri", "Konya",
    "Malatya", "Mersin", "Samsun", "Sivas", "Şanlıurfa",
    "Trabzon", "Van"
  ],
  "New Zealand": [
    "Auckland", "Christchurch", "Dunedin", "Hamilton", "Hastings",
    "Invercargill", "Lower Hutt", "Napier", "Nelson", "New Plymouth",
    "Palmerston North", "Queenstown", "Rotorua", "Tauranga", "Upper Hutt",
    "Wellington", "Whangarei"
  ],
  "Ireland": [
    "Bray", "Cork", "Drogheda", "Dublin", "Dundalk",
    "Galway", "Kilkenny", "Limerick", "Navan", "Swords",
    "Waterford"
  ],
  "Philippines": [
    "Antipolo", "Cagayan de Oro", "Caloocan", "Cebu City",
    "Davao City", "General Santos", "Manila", "Pasig", "Quezon City",
    "Taguig", "Zamboanga City"
  ],
  "Indonesia": [
    "Balikpapan", "Banda Aceh", "Bandung", "Banjarmasin",
    "Batam", "Bekasi", "Bogor", "Cirebon", "Denpasar",
    "Depok", "Jakarta", "Jambi", "Kendari", "Makassar",
    "Malang", "Medan", "Palembang", "Pekanbaru", "Pontianak",
    "Semarang", "Solo", "Surabaya", "Tangerang", "Tasikmalaya",
    "Yogyakarta"
  ]
};

const COUNTRY_LIST = Object.keys(COUNTRIES_CITIES).sort();

module.exports = { COUNTRIES_CITIES, COUNTRY_LIST };
