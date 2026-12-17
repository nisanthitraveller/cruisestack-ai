// ─── Podcast episodes ───────────────────────────────────────────────────────
// Everything on the Podcast pages comes from this list. Add an episode with its
// YouTube link; the thumbnail is taken from YouTube automatically. The Topic,
// Destination and Language filters are built from the values used here, so a
// new tag appears in the filters as soon as an episode uses it.
// Channel: https://www.youtube.com/@cruiseroundtable

export interface PodcastEpisode {
  slug: string;
  title: string;
  description: string; // short, for the episode cards
  about?: string; // longer, for the episode page; falls back to `description`
  videoUrl: string; // YouTube link
  date: string; // publish date, "2026-10-21"
  duration?: string; // "32:15"
  topics: string[]; // e.g. "Industry Insights", "Agent Stories", "Sales & Marketing"
  destinations: string[]; // e.g. "Alaska", "Mediterranean"; empty if not destination-specific
  language: string; // e.g. "English"
}

export const podcastEpisodes: PodcastEpisode[] = [
  {
    slug: "untapped-potential-of-b2c-cruises-nikhil-thakurdas",
    title: "The untapped potential of B2C cruises: Nikhil Thakurdas, CruiseBay",
    description:
      "Nikhil Thakurdas of CruiseBay on selling cruises directly to consumers: customer acquisition, building trust and the opportunities in India's growing cruise market.",
    about:
      "What does it take to build and grow a B2C cruise business? We sit down with Nikhil Thakurdas of CruiseBay to talk about selling cruises directly to consumers: the opportunities and challenges in the B2C cruise market, customer acquisition and building consumer trust, changing customer expectations, the role of technology in the cruise buying journey, and what's next for B2C cruise businesses in India.",
    videoUrl: "https://www.youtube.com/watch?v=AB1gXXzYSTY",
    date: "2026-12-14",
    duration: "28:39",
    topics: ["Business Growth", "Sales & Marketing"],
    destinations: [],
    language: "English",
  },
  {
    slug: "how-networking-built-jalesh-cruises-rajiv-duggal",
    title: "How networking built Jalesh Cruises: Rajiv Duggal on opportunities in the cruise industry",
    description:
      "Rajiv Duggal of Travel Specialist on the power of networking, the story behind Jalesh Cruises and the opportunities for PSAs in the cruise industry.",
    about:
      "How do industry connections turn into real business opportunities, and how did Jalesh Cruises come into existence? Siju Radhakrishnan sits down with Rajiv Duggal of Travel Specialist to talk about the power of networking in travel and cruise, how Jalesh Cruises was conceptualised and formed, the role of relationships and partnerships in building a business, and the opportunities for PSAs (Passenger Sales Agents) in the cruise industry.",
    videoUrl: "https://www.youtube.com/watch?v=vh5cIJ6Cm0A",
    date: "2026-12-08",
    duration: "38:35",
    topics: ["Industry Insights", "Business Growth"],
    destinations: [],
    language: "English",
  },
  {
    slug: "building-indias-cruise-industry-tirun-varun-chadha",
    title: "Building India's cruise industry: the TIRUN story with Varun Chadha",
    description:
      "Varun Chadha, CEO of TIRUN, on bringing international cruising to India, what's holding back cruise adoption and the role of travel agents in growing the market.",
    about:
      "What does it take to build a cruise market in a country where cruising is still relatively unexplored? Varun Chadha, CEO of TIRUN Travel Marketing, the exclusive India representative of Royal Caribbean International and Celebrity Cruises, shares the TIRUN journey, the business behind the global cruise industry, India's cruise tourism potential, what is holding back cruise adoption, the role of travel agents in growing the market, and the opportunities ahead.",
    videoUrl: "https://www.youtube.com/watch?v=WYQ9MVHOYK4",
    date: "2026-11-23",
    duration: "27:50",
    topics: ["Industry Insights", "Business Growth"],
    destinations: [],
    language: "English",
  },
  {
    slug: "how-to-sell-what-people-never-knew-they-wanted-isha-goyal",
    title: "How to sell what people never knew they wanted: Isha Goyal, STIC Travel Group",
    description:
      "Isha Goyal, CEO of STIC Travel Group, on spotting new opportunities, creating demand for unconventional travel and selling high-value experiences like expedition cruises.",
    about:
      "What does it take to sell an experience most people have never considered? Siju Radhakrishnan sits down with Isha Goyal, CEO of STIC Travel Group, to talk about building a travel business that thinks differently: identifying emerging opportunities, why thinking beyond conventional travel creates new markets, the growing interest in unique and luxury experiences such as expeditions to Antarctica, and what it takes to sell high-value, unconventional travel.",
    videoUrl: "https://www.youtube.com/watch?v=oWIxnNLNY1Q",
    date: "2026-11-16",
    duration: "29:52",
    topics: ["Sales & Marketing", "Business Growth"],
    destinations: [],
    language: "English",
  },
  {
    slug: "30-years-in-the-cruise-industry-nishit-saxena",
    title: "30 years in the cruise industry: lessons, experiences & building Cruise Professional",
    description:
      "Nishit Saxena, founder of Cruise Professional, on three decades in the cruise industry: how it has changed, building Cruise Professional and what lies ahead.",
    about:
      "What does three decades in the cruise industry teach you? We sit down with Nishit Saxena, founder of Cruise Professional, to talk about his 30-year journey: how the industry has evolved, building Cruise Professional and navigating the changing cruise landscape, and the people, challenges and opportunities that have shaped the business.",
    videoUrl: "https://www.youtube.com/watch?v=9P1wI9KufAg",
    date: "2026-11-11",
    duration: "29:55",
    topics: ["Industry Insights", "Agent Stories"],
    destinations: [],
    language: "English",
  },
  {
    slug: "psa-business-is-changing-vasundhara-gupta",
    title: "PSA business is changing: margins, challenges & the future of cruising in India",
    description:
      "Vasundhara Gupta, Director at ClickMyCruise, on shrinking PSA margins, how PSAs are adapting and what needs to change for cruising to grow in India.",
    about:
      "How has the cruise business changed, and what does it take to survive as margins get tighter? Vasundhara Gupta, Director at ClickMyCruise, talks about the changing dynamics of the cruise industry and the challenges facing PSAs: margins shrinking to as low as 1-2%, how businesses are adapting and competing, and what needs to change for cruising to grow in India.",
    videoUrl: "https://www.youtube.com/watch?v=OhnwvIvOKzY",
    date: "2026-11-02",
    duration: "29:39",
    topics: ["Industry Insights", "Business Growth"],
    destinations: [],
    language: "English",
  },
  {
    slug: "how-to-make-money-as-a-psa-jagsons",
    title: "How to make money as a PSA? Harmandeep Singh Anand of Jagsons",
    description:
      "Harmandeep Singh Anand of Jagsons on starting out as a Passenger Sales Agent, how the PSA model works and how agents can grow in cruise.",
    about:
      "What does it take to build a successful Passenger Sales Agent (PSA) business in the travel industry? We sit down with Harmandeep Singh Anand from Jagsons to discuss his journey, what a PSA does, how PSAs connect travel agents with cruise lines and cruise inventory, and the opportunities and challenges of running a PSA business.",
    videoUrl: "https://www.youtube.com/watch?v=1ReKGiF-4cQ",
    date: "2026-10-26",
    duration: "26:45",
    topics: ["Agent Stories", "Industry Insights"],
    destinations: [],
    language: "English",
  },
  {
    slug: "how-aerticket-built-its-business-in-india",
    title: "How AERTiCKET built its business in India: growth, scale & profitability",
    description:
      "Vijay Kesavan on AERTiCKET's journey in India: entering a new market, scaling a B2B travel business and balancing growth with profitability.",
    about:
      "Vijay Kesavan joins us to talk about AERTiCKET's journey in India, the realities of growing a travel business and the decisions that shape long-term success: entering a new market, building and scaling a B2B travel business, revenue and gross margins, and why scale can take priority in the early years.",
    videoUrl: "https://www.youtube.com/watch?v=GE9Lh3n5-fc",
    date: "2026-10-19",
    duration: "29:58",
    topics: ["Industry Insights", "Business Growth"],
    destinations: [],
    language: "English",
  },
];

// Newest first
export const sortedEpisodes = [...podcastEpisodes].sort((a, b) => b.date.localeCompare(a.date));

export const episodeHref = (e: PodcastEpisode) => `/podcast/${e.slug}`;

export const getEpisode = (slug: string) => podcastEpisodes.find((e) => e.slug === slug) ?? null;

export const formatEpisodeDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  });

// ─── Short clips ────────────────────────────────────────────────────────────
// The "Short clips" carousel on the Podcast page, in this order (newest first).
// Add a Short with its YouTube link and its title as on YouTube (hashtags left out). `thumbnail` is the cover image YouTube shows for it
// on the channel's Shorts tab (the file name varies: oar1/oar2/oar3/sardefault), so it
// matches YouTube exactly.
// All Shorts: https://www.youtube.com/@cruiseroundtable/shorts

export const SHORTS_CHANNEL_URL = "https://www.youtube.com/@cruiseroundtable/shorts";

export interface PodcastShort {
  title: string;
  videoUrl: string; // YouTube Shorts link
  duration: string; // "0:58"
  thumbnail: string; // https://i.ytimg.com/vi/<id>/<file>.jpg
}

export const podcastShorts: PodcastShort[] = [
  { title: "1,000+ Cruise Passengers a Year: The Real Numbers | Cruisebay CEO", videoUrl: "https://www.youtube.com/shorts/SX1z_RwXWQI", duration: "1:28", thumbnail: "https://i.ytimg.com/vi/SX1z_RwXWQI/hq720.jpg" },
  { title: "One Cruise Line You'd Sail on If Someone Else Was Paying! 👀 | Nikhil Thakurdas", videoUrl: "https://www.youtube.com/shorts/c3RtDkQ3Enw", duration: "0:35", thumbnail: "https://i.ytimg.com/vi/c3RtDkQ3Enw/oar2.jpg" },
  { title: "How Did Jalesh Get Its Name? The Story Behind India's First Homegrown Cruise Line | Rajiv Duggal", videoUrl: "https://www.youtube.com/shorts/44WgJkKhnAA", duration: "1:16", thumbnail: "https://i.ytimg.com/vi/44WgJkKhnAA/oar2.jpg" },
  { title: "The Power of Networking in B2B: Are We Losing the Human Connection? | Rajiv Duggal", videoUrl: "https://www.youtube.com/shorts/c9e6x-YFSIA", duration: "1:25", thumbnail: "https://i.ytimg.com/vi/c9e6x-YFSIA/oar3.jpg" },
  { title: "How AI Is Changing Cruise Sales | Cruise Technology & The Future of Travel", videoUrl: "https://www.youtube.com/shorts/o5uGXerBv4k", duration: "1:05", thumbnail: "https://i.ytimg.com/vi/o5uGXerBv4k/oar1.jpg" },
  { title: "What Qualities Did Varun Chadda Inherit From His Father? | Cruise Roundtable", videoUrl: "https://www.youtube.com/shorts/6B6M3Vp2N6k", duration: "0:37", thumbnail: "https://i.ytimg.com/vi/6B6M3Vp2N6k/oar1.jpg" },
  { title: "What Will the Cruise Industry Look Like in 2030? | AI in Travel", videoUrl: "https://www.youtube.com/shorts/B7bDUNP1MRc", duration: "1:08", thumbnail: "https://i.ytimg.com/vi/B7bDUNP1MRc/oar1.jpg" },
  { title: "₹300 Cr Sales | Varun Chadha, TIRUN", videoUrl: "https://www.youtube.com/shorts/sgXn3vaHvp0", duration: "0:40", thumbnail: "https://i.ytimg.com/vi/sgXn3vaHvp0/oar2.jpg" },
  { title: "Expedition Cruises: The ₹10 Lakh+ Cruise Segment | Isha Goyal", videoUrl: "https://www.youtube.com/shorts/kKe7psajABs", duration: "1:00", thumbnail: "https://i.ytimg.com/vi/kKe7psajABs/oar2.jpg" },
  { title: "Eastern India Could Be India's Next Big Cruise Market?", videoUrl: "https://www.youtube.com/shorts/kzuw70hdeRU", duration: "0:30", thumbnail: "https://i.ytimg.com/vi/kzuw70hdeRU/oar2.jpg" },
  { title: "What is the percentage margin a GSA PSA can expect?", videoUrl: "https://www.youtube.com/shorts/vzySqFnz7V0", duration: "0:43", thumbnail: "https://i.ytimg.com/vi/vzySqFnz7V0/oar2.jpg" },
  { title: "What has changed in the way people look at cruises?", videoUrl: "https://www.youtube.com/shorts/oSPS-5lGcSQ", duration: "0:56", thumbnail: "https://i.ytimg.com/vi/oSPS-5lGcSQ/oar3.jpg" },
  { title: "How to Become a PSA & Earn from Cruise Sales? 🚢 | cruisestack.ai", videoUrl: "https://www.youtube.com/shorts/P019sSKVo0I", duration: "1:32", thumbnail: "https://i.ytimg.com/vi/P019sSKVo0I/sardefault.jpg" },
  { title: "Why Aren’t More Indians Going on Cruises? | Harmandeep Singh Anand", videoUrl: "https://www.youtube.com/shorts/z6B0IKqjpyg", duration: "0:45", thumbnail: "https://i.ytimg.com/vi/z6B0IKqjpyg/sardefault.jpg" },
  { title: "From $0 to $6 million per month in two years. 🚀", videoUrl: "https://www.youtube.com/shorts/LGiRaSLrMqU", duration: "0:45", thumbnail: "https://i.ytimg.com/vi/LGiRaSLrMqU/hq720.jpg" },
  { title: "Revenue vs Profit: Why Scale Comes First in Business", videoUrl: "https://www.youtube.com/shorts/nosH9opxe40", duration: "0:58", thumbnail: "https://i.ytimg.com/vi/nosH9opxe40/sardefault.jpg" },
];
