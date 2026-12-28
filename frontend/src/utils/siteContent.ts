export type GuideCategory = "All" | "Workflow" | "Dashboards" | "Copilot" | "Safety";

export interface GuideSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface ProductGuide {
  slug: string;
  number: string;
  category: Exclude<GuideCategory, "All">;
  title: string;
  subtitle: string;
  date: string;
  readTime: string;
  coverImage: string;
  coverAlt: string;
  excerpt: string;
  takeaways: string[];
  sections: GuideSection[];
}

export interface CopilotShowcaseItem {
  id: "agent" | "qa";
  modeLabel: string;
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  caption: string;
  highlights: string[];
}

export interface SimpleStep {
  step: string;
  title: string;
  summary: string;
}

export interface NavItem {
  href: string;
  label: string;
}

export const LANDING_NAV_ITEMS: NavItem[] = [
  { href: "#why", label: "Why KeloStats" },
  { href: "#copilot", label: "Copilot" },
  { href: "#how-it-works", label: "How It Works" },
  { href: "#guides", label: "Guides" },
  { href: "#performance", label: "Performance" },
];

export const GUIDE_CATEGORIES: GuideCategory[] = [
  "All",
  "Workflow",
  "Dashboards",
  "Copilot",
  "Safety",
];

export const PROBLEM_MATRIX: Array<{
  criterion: string;
  otherTools: string;
  manualWork: string;
  kelostats: string;
}> = [
  {
    criterion: "How slides are built",
    otherTools: "Generates a whole generic deck at once",
    manualWork: "Built one slide by hand from screenshots",
    kelostats: "Slide-by-slide control — craft exactly the slide you need",
  },
  {
    criterion: "Live database connection",
    otherTools: "No direct connection to your real tables",
    manualWork: "Manual CSV exports and copy-pasting",
    kelostats: "Connects directly to PostgreSQL, MySQL, and Oracle",
  },
  {
    criterion: "Dashboard visuals",
    otherTools: "Generic placeholder charts and filler text",
    manualWork: "Re-drawn manually every time data changes",
    kelostats: "Real KPI cards, charts, and ranked tables from your data",
  },
  {
    criterion: "Questions & revisions",
    otherTools: "Regenerates everything from scratch",
    manualWork: "Switch back and forth between tools",
    kelostats: "Copilot beside your slide with Agent mode and Q&A mode",
  },
  {
    criterion: "Editing & sharing",
    otherTools: "Rigid slides that are hard to tweak",
    manualWork: "Hours spent fixing alignment and fonts",
    kelostats: "Edit directly on the slide and export to PowerPoint or PDF",
  },
];

export const COPILOT_SHOWCASE: CopilotShowcaseItem[] = [
  {
    id: "agent",
    modeLabel: "Agent Mode",
    title: "Build dashboard slides directly from your database",
    description:
      "Describe the slide you want — like monthly sales revenue over time — and Copilot pulls the exact figures from your connected database, places charts and KPI cards onto the slide, and leaves everything ready for your meeting.",
    image: "/images/copilot-sales-trend.webp",
    imageAlt:
      "KeloStats workspace showing Slide 10 Monthly Sales Revenue Over Time with trend chart, KPI cards, and Copilot Agent building the slide",
    caption: "Slide 10 — Monthly sales trend and KPI cards generated directly from live business tables.",
    highlights: [
      "Builds or updates one specific slide at a time",
      "Shows live progress steps beside the canvas",
      "Keeps every chart, number, and label editable",
    ],
  },
  {
    id: "qa",
    modeLabel: "Q&A Mode",
    title: "Ask questions about your data right next to your deck",
    description:
      "Need to double-check which tables exist, compare categories, or verify a figure before presenting? Switch to normal Q&A mode and get clear answers instantly without changing your current slide.",
    image: "/images/copilot-stock-overview.png",
    imageAlt:
      "KeloStats workspace showing Slide 14 Stock Overview by Category with bar chart, breakdown table, and Copilot answering a database question",
    caption: "Slide 14 — Category breakdown dashboard paired with instant Copilot Q&A answers.",
    highlights: [
      "Explore tables and business metrics before building a slide",
      "Ask follow-up questions about databases or uploaded reports",
      "Never overwrites slides when you just want an answer",
    ],
  },
];

export const SIMPLE_STEPS: SimpleStep[] = [
  {
    step: "01",
    title: "Connect your source",
    summary: "Link a PostgreSQL, MySQL, or Oracle database, upload PDF documents, or pick web research.",
  },
  {
    step: "02",
    title: "Build slide by slide",
    summary: "Use Agent mode to design one focused dashboard slide at a time, or Q&A mode to check numbers.",
  },
  {
    step: "03",
    title: "Edit directly on canvas",
    summary: "Double-click any heading, list, or table cell to update text, fonts, colors, sizes, and positions.",
  },
  {
    step: "04",
    title: "Export & present",
    summary: "Download an editable PowerPoint file (.pptx) or a crisp widescreen PDF in one click.",
  },
];

export const PRODUCT_GUIDES: ProductGuide[] = [
  {
    slug: "slide-by-slide-control",
    number: "01",
    category: "Workflow",
    title: "Why slide-by-slide creation beats generating an entire deck at once",
    subtitle:
      "Full-deck generators look fast for ten seconds — until you spend an hour deleting filler slides and replacing wrong charts.",
    date: "December 2026",
    readTime: "4 min read",
    coverImage: "/images/hero-editorial-deck.jpg",
    coverAlt: "Clean printed presentation layouts with bar charts and minimalist typography on a white studio desk",
    excerpt:
      "Real business reviews are built one clear point at a time. KeloStats lets you pick the exact slide, ask for the exact data, and refine it without losing work on the rest of your deck.",
    takeaways: [
      "Every slide answers one real question using your actual numbers.",
      "Updating Slide 10 never disturbs Slides 1 through 9.",
      "You stay in control of the story, order, and layout from start to finish.",
    ],
    sections: [
      {
        heading: "The Problem With All-at-Once Deck Tools",
        paragraphs: [
          "Most presentation tools ask for one sentence and dump twelve generic slides on your screen. Half the slides repeat the same talking points, the charts hold placeholder values, and changing one metric forces you to regenerate everything.",
          "With KeloStats, you work the way teams actually prepare board decks: add a slide, pick the story it should tell, bring in live numbers from your database or reports, and move on to the next slide only when you are happy.",
        ],
      },
      {
        heading: "Edit Like You Already Know PowerPoint",
        paragraphs: [
          "After Copilot creates a slide, nothing is locked. Double-click any heading, bullet list, KPI value, or table cell to rewrite it right on the slide. Drag elements to reposition them, resize cards, switch fonts or colors, and your changes save automatically.",
        ],
      },
    ],
  },
  {
    slug: "databases-to-dashboards",
    number: "02",
    category: "Dashboards",
    title: "From live business databases to ready-to-present dashboards",
    subtitle:
      "Skip the spreadsheet export, screenshot cropping, and manual chart formatting before every weekly or monthly review.",
    date: "December 2026",
    readTime: "4 min read",
    coverImage: "/images/copilot-sales-trend.webp",
    coverAlt: "KeloStats monthly sales revenue trend dashboard slide generated alongside Copilot",
    excerpt:
      "Connect PostgreSQL, MySQL, or Oracle once. Turn sales trends, inventory breakdowns, customer rankings, and return reports straight into clean presentation slides.",
    takeaways: [
      "Charts, KPI cards, and breakdown tables pull directly from your connected data.",
      "Results stay focused and readable — built for executives, not raw spreadsheet dumps.",
      "Export editable PowerPoint files or clean PDFs whenever your deck is ready.",
    ],
    sections: [
      {
        heading: "Built for Real Business Tables",
        paragraphs: [
          "Whether you are tracking monthly revenue, top accounts, category stock counts, or product returns, KeloStats summarizes the right numbers into crisp visual layouts — bar charts, line trends, donut charts, KPI cards, and clean ranked tables.",
        ],
      },
      {
        heading: "No Manual Re-formatting",
        paragraphs: [
          "Every deck follows one cohesive professional theme with balanced spacing, readable typography, and consistent alignment — so Slide 14 looks just as polished as Slide 1.",
        ],
      },
    ],
  },
  {
    slug: "copilot-agent-and-qa",
    number: "03",
    category: "Copilot",
    title: "One Copilot, two simple modes: Ask and Agent",
    subtitle:
      "Explore your data in normal Q&A mode, then switch to Agent mode whenever you want a polished slide created or revised.",
    date: "December 2026",
    readTime: "3 min read",
    coverImage: "/images/copilot-stock-overview.png",
    coverAlt: "KeloStats inventory category breakdown slide with Copilot answering a database question",
    excerpt:
      "Sometimes you want a quick answer; sometimes you want a finished slide. Keeping both modes inside the same sidebar makes deck preparation effortless.",
    takeaways: [
      "Q&A mode answers questions about tables, metrics, and uploaded documents in seconds.",
      "Agent mode creates new slides or updates existing ones using your active source.",
      "Choose your data source explicitly on new projects so every reply stays focused.",
    ],
    sections: [
      {
        heading: "Check First, Present Second",
        paragraphs: [
          "Before building a dashboard slide, teams often need a quick sanity check: which tables are available, what date range does the data cover, or which category leads in volume? Q&A mode answers those questions right next to your canvas in about 6 seconds on average.",
        ],
      },
      {
        heading: "Turn Answers Into Slides Instantly",
        paragraphs: [
          "Once you know the story you want to highlight, switch to Agent mode, pick your target slide, and describe what you want shown. Copilot gathers the figures, arranges the visual layout, and streams the finished slide straight onto your screen.",
        ],
      },
    ],
  },
  {
    slug: "read-only-database-safety",
    number: "04",
    category: "Safety",
    title: "Safe by design: your business data stays strictly read-only",
    subtitle:
      "Teams need confidence that connecting a live database will never edit records, delete rows, or touch sensitive data unexpectedly.",
    date: "December 2026",
    readTime: "3 min read",
    coverImage: "/images/blog-layered-json.jpg",
    coverAlt: "Minimal stacked architectural layers representing clean separation and safety",
    excerpt:
      "Every question run against your connected database is checked automatically to allow reading only — never updating, deleting, or altering your tables.",
    takeaways: [
      "100% read-only checks run before any database query is executed.",
      "Connections and workspaces stay isolated to each signed-in account.",
      "Exports run right in your browser so your slides download quickly and privately.",
    ],
    sections: [
      {
        heading: "Read-Only Protection on Every Request",
        paragraphs: [
          "Business teams should never have to worry about a presentation tool accidentally modifying live records. Every single request to your database is automatically verified as read-only before it ever runs — blocking updates, deletions, or structural changes.",
        ],
      },
      {
        heading: "Stay Logged In, Control Your Own Workspace",
        paragraphs: [
          "Each project stores its own source, slide deck, and chat history privately. Work seamlessly across sessions until you choose to log out, and delete any database connection, document collection, or chat history whenever you wish.",
        ],
      },
    ],
  },
];

export const PLATFORM_METRICS: Array<{
  value: string;
  label: string;
  note: string;
}> = [
  {
    value: "6.0s",
    label: "Avg Q&A Response",
    note: "Fastest 3.2s across recent workspace runs",
  },
  {
    value: "32.9s",
    label: "Avg Slide Build",
    note: "Fastest 22.8s from data question to dashboard slide",
  },
  {
    value: "16.8s",
    label: "Avg Overall Speed",
    note: "Measured across the latest 15 live logged runs",
  },
  {
    value: "100%",
    label: "Read-Only Safety",
    note: "Blocks edits and deletions on every connected database",
  },
  {
    value: "192+",
    label: "Logged Runs",
    note: "Recorded across live database, document & slide sessions",
  },
  {
    value: "1-Click",
    label: "PPTX & PDF Export",
    note: "Downloads directly in your browser with zero wait queue",
  },
];
