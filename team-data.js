// Published team information and optional public Google Sheets feeds.
const LOCAL_MEET_RESULTS = [{
  id: 'interlake-inglemoor-2026-12-16', local: true, published: 'TRUE', date: '2026-12-16',
  title: 'Interlake vs. Inglemoor (12/16)', category: 'Meet results',
  body: 'Final team score: Interlake 78, Inglemoor 75. Individual swim times are available in Best Times under WIAA meets. The full report includes relays and diving.',
  link: 'https://streamline.hajos.app/meets/205',
  link_label: 'View official meet results'
}, {
  id: 'interlake-bellevue-2026-12-01', local: true, published: 'TRUE', date: '2026-12-01',
  title: 'Interlake vs. Bellevue (12/1)', category: 'Meet results',
  body: 'Final team score: Bellevue 114, Interlake 54. Individual Interlake swim times from this report are available in Best Times under Interlake dual meets.',
  link: 'https://ihsswim.vercel.app/assets/results/interlake-vs-bellevue-2026-12-01.pdf',
  link_label: 'View meet results PDF'
}];

const LOCAL_UPDATES = [
  {
    "published": "TRUE",
    "date": "2026-11-22",
    "title": "Weekly Update #3",
    "category": "Coach update",
    "pinned": "TRUE",
    "body": "Coach Eberth’s Nov. 22 update: WIAA requires seven recorded practice days before a swimmer can compete. Sign up for the Dec. 1 meet by Friday, Nov. 27. Arrange your own ride to Mary Wayte Pool and arrive no later than 8:00 PM for warm-ups. If you need a ride, let him know promptly so a carpool can be arranged. There is no practice on meet day.",
    "link": "",
    "link_label": ""
  },
  {
    "published": "TRUE",
    "date": "2026-11-07",
    "title": "Meet Coach Eberth",
    "category": "Coach introduction",
    "pinned": "FALSE",
    "body": "Coach Eberth Rivera worked alongside the previous head coach for multiple seasons, supporting Interlake swimmers as they competed at the state championships. This season, he serves as head coach. He brings more than 30 years of coaching and competitive-sports experience, including coaching and competing in Colombia.\n\nOriginally from Bogotá, Coach Eberth enjoys swimming, soccer, camping, and spending time outdoors with his family. His coaching philosophy centers on each swimmer’s individual growth, open communication, mutual respect, confidence, and a supportive team where every swimmer matters."
  }
];

const LOCAL_EVENTS = [
{
  "published": "TRUE",
  "date": "2027-02-05",
  "time": "",
  "end_time": "",
  "type": "KingCo",
  "title": "KingCo prelims · Estimated",
  "location": "Venue to be confirmed",
  "notes": "Estimated planning date for the 2026–27 boys postseason; not yet confirmed for Interlake. Dates, session times, venue, and qualification details must be confirmed with Coach Eberth. Based on the expected KingCo / Sea-King postseason weekends before State on February 19–20.",
  "link": ""
},
{
  "published": "TRUE",
  "date": "2027-02-06",
  "time": "",
  "end_time": "",
  "type": "KingCo",
  "title": "KingCo finals · Estimated",
  "location": "Venue to be confirmed",
  "notes": "Estimated planning date for the 2026–27 boys postseason; not yet confirmed for Interlake. Dates, session times, venue, and qualification details must be confirmed with Coach Eberth. Based on the expected KingCo / Sea-King postseason weekends before State on February 19–20.",
  "link": ""
},
{
  "published": "TRUE",
  "date": "2027-02-12",
  "time": "",
  "end_time": "",
  "type": "District",
  "title": "District prelims · Estimated",
  "location": "Venue to be confirmed",
  "notes": "Estimated planning date for the 2026–27 boys postseason; not yet confirmed for Interlake. Dates, session times, venue, and qualification details must be confirmed with Coach Eberth. Based on the expected KingCo / Sea-King postseason weekends before State on February 19–20.",
  "link": ""
},
{
  "published": "TRUE",
  "date": "2027-02-13",
  "time": "",
  "end_time": "",
  "type": "District",
  "title": "District finals · Estimated",
  "location": "Venue to be confirmed",
  "notes": "Estimated planning date for the 2026–27 boys postseason; not yet confirmed for Interlake. Dates, session times, venue, and qualification details must be confirmed with Coach Eberth. Based on the expected KingCo / Sea-King postseason weekends before State on February 19–20.",
  "link": ""
},
  {
    "published": "TRUE",
    "date": "2026-11-23",
    "time": "17:30",
    "end_time": "19:00",
    "type": "Practice",
    "title": "Swim practice",
    "location": "Edgebrook",
    "notes": "Monday · 5:30–7:00 PM",
    "link": ""
  },
  {
    "published": "TRUE",
    "date": "2026-11-23",
    "time": "15:30",
    "end_time": "17:00",
    "type": "Practice",
    "title": "Diving practice",
    "location": "Bellevue Aquatic Center",
    "notes": "Monday · 3:30–5:00 PM",
    "link": ""
  },
  {
    "published": "TRUE",
    "date": "2026-11-24",
    "time": "17:30",
    "end_time": "19:00",
    "type": "Practice",
    "title": "Swim practice",
    "location": "Edgebrook",
    "notes": "Tuesday · 5:30–7:00 PM",
    "link": ""
  },
  {
    "published": "TRUE",
    "date": "2026-11-24",
    "time": "15:30",
    "end_time": "17:00",
    "type": "Practice",
    "title": "Diving practice",
    "location": "Bellevue Aquatic Center",
    "notes": "Tuesday · 3:30–5:00 PM",
    "link": ""
  },
  {
    "published": "TRUE",
    "date": "2026-11-25",
    "time": "17:30",
    "end_time": "19:00",
    "type": "Practice",
    "title": "Swim practice",
    "location": "Edgebrook",
    "notes": "Wednesday · 5:30–7:00 PM",
    "link": ""
  },
  {
    "published": "TRUE",
    "date": "2026-11-25",
    "time": "15:30",
    "end_time": "17:00",
    "type": "Practice",
    "title": "Diving practice",
    "location": "Bellevue Aquatic Center",
    "notes": "Wednesday · 3:30–5:00 PM",
    "link": ""
  },
  {
    "published": "TRUE",
    "date": "2026-11-30",
    "time": "19:30",
    "end_time": "21:00",
    "type": "Practice",
    "title": "Swim practice",
    "location": "Edgebrook",
    "notes": "Monday · 7:30–9:00 PM. Date interpreted from the update’s weekday sequence.",
    "link": ""
  },
  {
    "published": "TRUE",
    "date": "2026-11-30",
    "time": "15:30",
    "end_time": "17:00",
    "type": "Practice",
    "title": "Diving practice",
    "location": "Bellevue Aquatic Center",
    "notes": "Monday · 3:30–5:00 PM.",
    "link": ""
  },
  {
    "published": "TRUE",
    "date": "2026-12-01",
    "time": "20:30",
    "end_time": "22:30",
    "type": "Dual meet",
    "title": "Interlake vs. Bellevue",
    "location": "Mary Wayte Pool",
    "signup_deadline": "2026-11-27",
    "notes": "WIAA requires at least 7 recorded practice days before a swimmer can compete. Confirm your practice count with Coach Eberth.\nNo school bus transportation; arrange your own ride to Mary Wayte Pool. If you need a ride, contact Coach Eberth promptly so a carpool can be arranged.\nNo practice on Tuesday, Dec. 1.\nArrive at Mary Wayte Pool no later than 8:00 PM for warm-ups. The meet starts at 8:30 PM.\nMeet sign-up deadline: Friday, Nov. 27.",
    "link": "https://forms.cloud.microsoft/Pages/ResponsePage.aspx?id=OUFKmQZ8HkmAmHkAbVdd4NW0wze9h95Ivctw9NN0cZVURENKNTJBQTZNTEcyUUlMTldWSDJRN1hPSi4u"
  },
  {
    "published": "TRUE",
    "date": "2026-12-02",
    "time": "19:30",
    "end_time": "21:00",
    "type": "Practice",
    "title": "Swim practice",
    "location": "Edgebrook",
    "notes": "Wednesday · 7:30–9:00 PM",
    "link": ""
  },
  {
    "published": "TRUE",
    "date": "2026-12-02",
    "time": "15:30",
    "end_time": "17:00",
    "type": "Practice",
    "title": "Diving practice",
    "location": "Bellevue Aquatic Center",
    "notes": "Wednesday · 3:30–5:00 PM.",
    "link": ""
  },
  {
    "published": "TRUE",
    "date": "2026-12-03",
    "time": "17:30",
    "end_time": "19:00",
    "type": "Practice",
    "title": "Swim practice",
    "location": "Edgebrook",
    "notes": "Thursday · 5:30–7:00 PM",
    "link": ""
  },
  {
    "published": "TRUE",
    "date": "2026-12-03",
    "time": "15:30",
    "end_time": "17:00",
    "type": "Practice",
    "title": "Diving practice",
    "location": "Bellevue Aquatic Center",
    "notes": "Thursday · 3:30–5:00 PM.",
    "link": ""
  },
  {
    "published": "TRUE",
    "date": "2026-12-04",
    "time": "19:30",
    "end_time": "21:00",
    "type": "Practice",
    "title": "Swim practice",
    "location": "Edgebrook",
    "notes": "Friday · 7:30–9:00 PM",
    "link": ""
  },
  {
    "published": "TRUE",
    "date": "2026-12-04",
    "time": "15:30",
    "end_time": "17:00",
    "type": "Practice",
    "title": "Diving practice",
    "location": "Bellevue Aquatic Center",
    "notes": "Friday · 3:30–5:00 PM.",
    "link": ""
  },
  {
    "published": "TRUE",
    "date": "2026-12-07",
    "time": "19:30",
    "end_time": "21:00",
    "type": "Practice",
    "title": "Swim practice",
    "location": "Edgebrook",
    "notes": "Monday · 7:30–9:00 PM",
    "link": ""
  },
  {
    "published": "TRUE",
    "date": "2026-12-08",
    "time": "19:30",
    "end_time": "21:00",
    "type": "Practice",
    "title": "Swim practice",
    "location": "Edgebrook",
    "notes": "Tuesday · 7:30–9:00 PM",
    "link": ""
  },
  {
    "published": "TRUE",
    "date": "2026-12-09",
    "time": "19:30",
    "end_time": "21:00",
    "type": "Practice",
    "title": "Swim practice",
    "location": "Edgebrook",
    "notes": "Wednesday · 7:30–9:00 PM",
    "link": ""
  },
  {
    "published": "TRUE",
    "date": "2026-12-10",
    "time": "15:00",
    "end_time": "17:00",
    "type": "Dual meet",
    "title": "Interlake vs. Renton",
    "location": "Hazen Pool",
    "notes": "Thursday · 3:00–5:00 PM meet at Hazen Pool in Renton. No swim practice at Edgebrook that day.\nEarly Dismissal: Leave class at 1:45 PM.\nBus Departure: The bus leaves Interlake promptly at 1:50 PM—be ready on time.\nTransportation: All athletes are required to ride the bus both to and from the competition.\nMandatory Practice: Attendance at practice the day before the meet is required in order to compete.",
    "meet_day_details": [
      ["Location", "Hazen Pool"],
      ["Meet Start Time", "3:00 PM"],
      ["Early Dismissal", "Leave class at 1:45 PM"],
      ["Bus Departure", "The bus leaves Interlake promptly at 1:50 PM—be ready on time."],
      ["Transportation", "All athletes are required to ride the bus both to and from the competition."],
      ["Mandatory Practice", "Attendance at practice the day before the meet is required in order to compete."]
    ],
    "link": "https://forms.cloud.microsoft/Pages/ResponsePage.aspx?id=OUFKmQZ8HkmAmHkAbVdd4NW0wze9h95Ivctw9NN0cZVUMVk2MjlVUkNLM01QUFBNRFVRS0ZWMlIwWi4u",
    "reminder_title": "Sign-up for the Renton Meet",
    "signup_deadline": "2026-12-04"
  },
  {
    "published": "TRUE",
    "date": "2026-12-11",
    "time": "19:30",
    "end_time": "21:00",
    "type": "Practice",
    "title": "Swim practice",
    "location": "Edgebrook",
    "notes": "Friday · 7:30–9:00 PM",
    "link": ""
  },
  {
    "published": "TRUE",
    "date": "2026-12-14",
    "time": "17:30",
    "end_time": "19:00",
    "type": "Practice",
    "title": "Swim practice",
    "location": "Edgebrook",
    "notes": "Monday · 5:30–7:00 PM",
    "link": ""
  },
  {
    "published": "TRUE",
    "date": "2026-12-15",
    "time": "17:30",
    "end_time": "19:00",
    "type": "Practice",
    "title": "Swim practice",
    "location": "Edgebrook",
    "notes": "Tuesday · 5:30–7:00 PM",
    "link": ""
  },
  {
    "published": "TRUE",
    "date": "2026-12-16",
    "time": "15:00",
    "end_time": "17:00",
    "type": "Dual meet",
    "title": "Interlake vs. Inglemoor",
    "location": "Juan Pool",
    "notes": "Wednesday · 3:00–5:00 PM meet at Juanita Pool.\nBus departure: 1:50 PM.\nNo swim practice at Edgebrook that day.",
    "link": "",
    "meet_day_details": [
      ["Bus Departure", "1:50 PM"]
    ]
  },
  {
    "published": "TRUE",
    "date": "2026-12-17",
    "time": "17:30",
    "end_time": "19:00",
    "type": "Practice",
    "title": "Swim practice",
    "location": "Edgebrook",
    "notes": "Thursday · 5:30–7:00 PM",
    "link": ""
  },
  {
    "published": "TRUE",
    "date": "2026-12-18",
    "time": "17:30",
    "end_time": "19:00",
    "type": "Practice",
    "title": "Swim practice",
    "location": "Edgebrook",
    "notes": "Friday · 5:30–7:00 PM",
    "link": ""
  },
  {
    "published": "TRUE",
    "date": "2027-01-04",
    "time": "17:30",
    "end_time": "19:00",
    "type": "Practice",
    "title": "Swim practice",
    "location": "Edgebrook",
    "notes": "Monday · 5:30–7:00 PM",
    "link": ""
  },
  {
    "published": "TRUE",
    "date": "2027-01-05",
    "time": "17:30",
    "end_time": "19:00",
    "type": "Practice",
    "title": "Swim practice",
    "location": "Edgebrook",
    "notes": "Tuesday · 5:30–7:00 PM",
    "link": ""
  },
  {
    "published": "TRUE",
    "date": "2027-01-06",
    "time": "17:30",
    "end_time": "19:00",
    "type": "Practice",
    "title": "Swim practice",
    "location": "Edgebrook",
    "notes": "Wednesday · 5:30–7:00 PM",
    "link": ""
  },
  {
    "published": "TRUE",
    "date": "2027-01-07",
    "time": "16:00",
    "end_time": "18:00",
    "type": "Dual meet",
    "title": "Interlake vs. Liberty",
    "location": "Boehm Pool",
    "notes": "Thursday · 4:00–6:00 PM meet at Boehm Pool.\nBus departure: 3:00 PM.\nNo swim practice at Edgebrook that day.",
    "link": "https://forms.cloud.microsoft/Pages/ResponsePage.aspx?id=OUFKmQZ8HkmAmHkAbVdd4NW0wze9h95Ivctw9NN0cZVUNUs1QksxNk1KVVIzUFVDMFcyUEtSMFdQTC4u",
    "meet_day_details": [
      ["Bus Departure", "3:00 PM"]
    ]
  },
  {
    "published": "TRUE",
    "date": "2027-01-08",
    "time": "17:30",
    "end_time": "19:00",
    "type": "Practice",
    "title": "Swim practice",
    "location": "Edgebrook",
    "notes": "Friday · 5:30–7:00 PM",
    "link": ""
  },
  {
    "published": "TRUE",
    "date": "2027-01-14",
    "time": "15:30",
    "end_time": "",
    "type": "Dual meet",
    "title": "Interlake vs. Lindbergh",
    "location": "Lind Pool",
    "notes": "Thursday · 3:30 PM.",
    "link": ""
  },
  {
    "published": "TRUE",
    "date": "2027-01-21",
    "time": "15:00",
    "end_time": "",
    "type": "Dual meet",
    "title": "Interlake vs. Hazen",
    "location": "Hazen Pool",
    "notes": "Thursday · 3:00 PM.",
    "link": ""
  },
  {
    "published": "TRUE",
    "date": "2027-01-28",
    "time": "20:30",
    "end_time": "",
    "type": "Home meet",
    "title": "Senior Night · Interlake vs. THE",
    "location": "Mary Wayte Pool",
    "notes": "Our final dual meet and only home meet of the season. Senior Night includes a small celebration of our seniors. We need 12 parent timers and several meet officials; contact parent coordinator Yingde Tang to help. Opponent is listed as “THE” in Coach Eberth’s update.",
    "volunteer_note": "Volunteers needed: 12 timers and several officials",
    "link": "",
    "senior_night": "TRUE"
  },
  {
    "published": "TRUE",
    "date": "2027-02-19",
    "time": "09:00",
    "end_time": "",
    "type": "WA State",
    "title": "State prelims · 3A boys swim & dive",
    "location": "King County Aquatic Center",
    "notes": "Friday · 3A session. Facility opens 7:30 AM; warm-up begins 8:00 AM. 650 SW Campus Dr, Federal Way, WA 98023. Confirm team arrival with Coach Eberth.",
    "link": "https://www.wiaa.com/tournament-bsw/?sportid=5"
  },
  {
    "published": "TRUE",
    "date": "2027-02-20",
    "time": "08:30",
    "end_time": "",
    "type": "WA State",
    "title": "State finals · 3A boys swim & dive",
    "location": "King County Aquatic Center",
    "notes": "Saturday · 3A session. Facility opens 7:00 AM; warm-up begins 7:30 AM. 650 SW Campus Dr, Federal Way, WA 98023. Confirm team arrival with Coach Eberth.",
    "link": "https://www.wiaa.com/tournament-bsw/?sportid=5"
  },
  {
    "published": "TRUE",
    "date": "",
    "time": "",
    "end_time": "",
    "type": "Team event",
    "title": "Final Banquet",
    "location": "Interlake High School",
    "notes": "Potluck at Interlake High School, tentatively in the second week of February 2027. Exact date and time to be announced. Coach Eberth expects all swimmers and parents to attend. A SignUpGenius link will be added once the date is finalized.",
    "link": ""
  }
];

// PNS club meets are shown for planning only; they are not Interlake team meets.
const PNS_MEETS = [
  { start: '2026-12-10', end: '2026-12-13', title: 'PN 14&U Short Course Championships' },
  { start: '2026-12-17', end: '2026-12-20', title: 'Washington State Senior Short Course Championships', note: 'Host was not assigned in the published PNS calendar; confirm details with your club.' },
  { start: '2027-01-14', end: '2027-01-17', title: '50th Annual Washington Open' }
];
const PNS_CALENDAR_URL = 'https://www.pns.org/pnws2/UserFiles/File/BODMinutes/2026-27-pns-meet-calendar_026536.pdf';

const POOL_DIRECTORY = {
  "Edgebrook": {
    "name": "Edgebrook",
    "address": "13454 SE Newport Way, Bellevue, WA 98006"
  },
  "Interlake High School": {
    "name": "Interlake High School",
    "address": "16245 NE 24th Street, Bellevue, WA 98008"
  },
  "King County Aquatic Center": {
    "name": "King County Aquatic Center",
    "address": "650 SW Campus Dr, Federal Way, WA 98023"
  },
  "Mary Wayte Pool": {
    "name": "Mary Wayte Pool",
    "address": "8815 SE 40th St, Mercer Island, WA 98040"
  },
  "Hazen Pool": {
    "name": "Hazen Pool",
    "address": "1101 Hoquiam Ave NE, Renton, WA 98059"
  },
  "Juan Pool": {
    "name": "Juanita Aquatics Center",
    "address": "10601 NE 132nd St, Kirkland, WA 98034"
  },
  "Boehm Pool": {
    "name": "Julius Boehm Pool",
    "address": "50 SE Clark St, Issaquah, WA 98027"
  },
  "Lind Pool": {
    "name": "Lindbergh Pool",
    "address": "16740 128th Ave SE, Renton, WA 98058"
  }
};

const TEAM_CONFIG = {
  "updatesCsvUrl": "",
  "scheduleCsvUrl": "",
  "coachSheetUrl": ""
};

const SCHOOL_BREAKS = [
  {
    "start": "2026-11-11",
    "end": "2026-11-11",
    "title": "Veterans Day"
  },
  {
    "start": "2026-11-26",
    "end": "2026-11-27",
    "title": "Thanksgiving break"
  },
  {
    "start": "2026-12-21",
    "end": "2027-01-01",
    "title": "Winter break"
  },
  {
    "start": "2027-01-18",
    "end": "2027-01-18",
    "title": "Martin Luther King Jr. Day"
  },
  {
    "start": "2027-01-29",
    "end": "2027-01-29",
    "title": "Staff workday"
  },
  {
    "start": "2027-02-15",
    "end": "2027-02-19",
    "title": "Midwinter break"
  }
];
