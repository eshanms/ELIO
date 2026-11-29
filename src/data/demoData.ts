import type {
  AudioBriefing,
  LibraryCollection,
  NewsStory,
  LearningResource,
  TopicItem,
} from '../types/elio.ts';

export const TRENDING_TOPICS: TopicItem[] = [
  {
    id: 'topic-voice-computing',
    name: 'Voice-First Computing',
    subtitle: 'How natural speech is replacing keyboard friction in everyday software.',
    resourceCount: 6,
    category: 'Technology',
  },
  {
    id: 'topic-grid-storage',
    name: 'Long-Duration Energy Storage',
    subtitle: 'Iron-air batteries, thermal bricks, and balancing renewable grids.',
    resourceCount: 5,
    category: 'Environment',
  },
  {
    id: 'topic-memory-science',
    name: 'Cognitive Science & Memory',
    subtitle: 'Spaced retrieval, active recall, and how humans build mental models.',
    resourceCount: 7,
    category: 'Education',
  },
  {
    id: 'topic-india-semiconductors',
    name: 'India’s Semiconductor Ecosystem',
    subtitle: 'Packaging fabs, RISC-V talent, and hardware design hubs.',
    resourceCount: 4,
    category: 'India',
  },
  {
    id: 'topic-urban-cooling',
    name: 'Passive Urban Cooling',
    subtitle: 'Vernacular architecture, tree canopies, and heat-resilient cities.',
    resourceCount: 5,
    category: 'Science',
  },
  {
    id: 'topic-systems-thinking',
    name: 'Systems Thinking',
    subtitle: 'Feedback loops, second-order effects, and complex adaptive systems.',
    resourceCount: 8,
    category: 'Philosophy',
  },
];

export const SEARCH_SUGGESTIONS: string[] = [
  'How do iron-air batteries store grid energy?',
  'Explain spaced repetition for deep learning',
  'Voice interfaces and low-latency speech recognition',
  'Passive cooling in tropical architecture',
  'Why is RISC-V gaining momentum in India?',
];

export const DEMO_RESOURCES: LearningResource[] = [
  {
    id: 'res-voice-interfaces',
    title: 'Designing Calm Voice-First Interfaces Beyond Chatbots',
    description:
      'Why dictation and ambient speech work best when paired with crisp visual structure rather than endless chat transcripts.',
    summary:
      'Sample guide exploring how modern productivity tools combine spoken intent with structured visual surfaces. Instead of forcing users into turn-based text threads, voice-first layouts treat speech as fast, natural input into search, synthesis, and navigation.',
    keyTakeaways: [
      'Speech excels at capturing unstructured curiosity quickly (3x faster than mobile typing).',
      'Visual hierarchy and scannable cards remain essential for comprehension and verification.',
      'Good voice interfaces support direct dictation into any focused query bar without modal lock-in.',
    ],
    source: 'ELIO Editorial Lab (Demo)',
    author: 'Maya Krishnan',
    type: 'Article',
    difficulty: 'Beginner',
    topic: 'Voice-First Computing',
    durationLabel: '7 min read',
    publishedLabel: 'Sample Edition',
    isDemo: true,
    featured: true,
    visualMotif: 'wave',
  },
  {
    id: 'res-iron-air-storage',
    title: 'Reversible Rust: Inside 100-Hour Iron-Air Grid Batteries',
    description:
      'A clear visual breakdown of how oxidizing and reducing iron pellets can store multi-day renewable electricity at low cost.',
    summary:
      'Sample technical explainer examining multi-day energy storage. While lithium-ion excels at 2–4 hour peaks, seasonal and weather-driven renewable lulls require ultra-cheap chemistry using abundant iron, water, and ambient air.',
    keyTakeaways: [
      'Iron-air cells trade round-trip efficiency (~45%) for dramatically lower capital cost per kWh.',
      'Combining short-duration lithium with 100-hour iron-air systems reduces grid overbuilding.',
      'Thermal management and electrode durability remain active engineering frontiers.',
    ],
    source: 'Clean Grid Review (Demo)',
    author: 'Dr. Aravind Nair',
    type: 'Research',
    difficulty: 'Intermediate',
    topic: 'Long-Duration Energy Storage',
    durationLabel: '14 min paper brief',
    publishedLabel: 'Sample Edition',
    isDemo: true,
    featured: true,
    visualMotif: 'prism',
  },
  {
    id: 'res-spaced-retrieval',
    title: 'Why Retrieval Practice Beats Re-Reading Every Time',
    description:
      'Cognitive psychology findings on effortful recall, desirable difficulty, and retaining complex concepts for years.',
    summary:
      'Sample lecture series synthesizing decades of memory research. Passive highlighting creates an illusion of competence, whereas actively reconstructing an idea in your own words strengthens synaptic pathways.',
    keyTakeaways: [
      'Explaining a concept aloud (the Feynman technique) exposes hidden gaps immediately.',
      'Spacing reviews across 1, 3, 7, and 21 days flattens the forgetting curve.',
      'Audio summaries reinforce recall during commutes when paired with earlier visual reading.',
    ],
    source: 'Open Learning Studio (Demo)',
    author: 'Prof. Elena Vance',
    type: 'Video',
    difficulty: 'Beginner',
    topic: 'Cognitive Science & Memory',
    durationLabel: '18 min talk',
    publishedLabel: 'Sample Edition',
    isDemo: true,
    featured: true,
    visualMotif: 'orbit',
  },
  {
    id: 'res-passive-cooling',
    title: 'Stepwells, Jali Screens, and Heat-Resilient Cities',
    description:
      'How vernacular South Asian architectural geometry cools indoor spaces by up to 6°C without mechanical compressors.',
    summary:
      'Sample architectural documentary investigating evaporative cooling, thermal mass, and Venturi airflow patterns in historic and contemporary tropical buildings.',
    keyTakeaways: [
      'Perforated lattice screens accelerate airflow while shading interiors from direct solar gain.',
      'High-albedo lime plasters and shaded courtyards cut peak afternoon cooling loads significantly.',
      'Modern urban planners are adapting these principles into dense civic transit hubs.',
    ],
    source: 'Habitat & Climate Archive (Demo)',
    author: 'Rohan Deshmukh',
    type: 'Article',
    difficulty: 'Beginner',
    topic: 'Passive Urban Cooling',
    durationLabel: '9 min read',
    publishedLabel: 'Sample Edition',
    isDemo: true,
    visualMotif: 'arch',
  },
  {
    id: 'res-riscv-foundations',
    title: 'Open Silicon: Understanding the RISC-V Instruction Set',
    description:
      'A practical course on modular processor design, open hardware toolchains, and why universities and startups adopt RISC-V.',
    summary:
      'Sample structured course walking through base integer instructions, vector extensions, and real-world microcontroller deployments in edge AI and academic labs.',
    keyTakeaways: [
      'Royalty-free instruction sets lower barriers for custom domain-specific accelerators.',
      'Modular extensions let teams ship minimal cores for sensors or wide vector units for ML.',
      'Ecosystem tooling (compilers, QEMU, open verification) now rivals proprietary stacks.',
    ],
    source: 'Systems Academy (Demo)',
    author: 'Kenji Takahashi',
    type: 'Course',
    difficulty: 'Advanced',
    topic: 'India’s Semiconductor Ecosystem',
    durationLabel: '4-part module',
    publishedLabel: 'Sample Edition',
    isDemo: true,
    visualMotif: 'grid',
  },
  {
    id: 'res-systems-loops',
    title: 'Thinking in Feedback Loops: Stocks, Flows, and Delays',
    description:
      'An audio conversation on why well-meaning interventions backfire when system delays are misunderstood.',
    summary:
      'Sample podcast episode unpacking Donella Meadows’ systems principles through everyday examples—from supply chains and city traffic to personal study habits.',
    keyTakeaways: [
      'Reinforcing loops amplify change; balancing loops stabilize or resist sudden shifts.',
      'Delays between action and feedback often trigger over-correction and oscillation.',
      'Changing information flows is often a higher-leverage fix than tweaking parameters.',
    ],
    source: 'Curiosity Commons Podcast (Demo)',
    author: 'Nadia Okafor & Sam Patel',
    type: 'Podcast',
    difficulty: 'Intermediate',
    topic: 'Systems Thinking',
    durationLabel: '26 min listen',
    publishedLabel: 'Sample Edition',
    isDemo: true,
    visualMotif: 'botanical',
  },
  {
    id: 'res-ocean-eddies',
    title: 'Mesoscale Ocean Eddies and Global Carbon Transport',
    description:
      'Satellite altimetry research revealing how swirling 100 km ocean currents pull heat and carbon into deep water.',
    summary:
      'Sample research digest highlighting how high-resolution satellite oceanography is improving climate models by resolving swirling eddies previously smoothed out as noise.',
    keyTakeaways: [
      'Eddies act as vertical elevators connecting sunlit surface plankton to the deep ocean.',
      'New wide-swath radar altimetry captures currents 10x sharper than legacy nadir sensors.',
      'Better eddy parameterization reduces uncertainty in regional sea-level projections.',
    ],
    source: 'Earth Observation Digest (Demo)',
    author: 'Dr. Clara Lindqvist',
    type: 'Research',
    difficulty: 'Advanced',
    topic: 'Passive Urban Cooling',
    durationLabel: '12 min brief',
    publishedLabel: 'Sample Edition',
    isDemo: true,
    visualMotif: 'wave',
  },
  {
    id: 'res-bilingual-reading',
    title: 'Learning Complex Subjects Across Two Languages',
    description:
      'How side-by-side conceptual summaries help students bridge regional fluency and global technical literature.',
    summary:
      'Sample education study exploring bilingual scaffolding for STEM learners. When learners grasp core intuition in their strongest spoken language before mapping English terminology, comprehension rises sharply.',
    keyTakeaways: [
      'Conceptual understanding transfers across languages faster than rote vocabulary drills.',
      'Spoken voice queries lower hesitation for learners uncomfortable typing technical spelling.',
      'Bilingual glossaries anchored to real examples double retention in first-year engineering.',
    ],
    source: 'Pedagogy Quarterly (Demo)',
    author: 'Ananya Sen',
    type: 'Article',
    difficulty: 'Intermediate',
    topic: 'Cognitive Science & Memory',
    durationLabel: '8 min read',
    publishedLabel: 'Sample Edition',
    isDemo: true,
    visualMotif: 'botanical',
  },
  {
    id: 'res-soil-microbiome',
    title: 'The Hidden Economics of Regenerative Soil Microbiomes',
    description:
      'Field video examining how fungal mycorrhizal networks reduce synthetic fertilizer reliance while stabilizing yields.',
    summary:
      'Sample video field report visiting pilot farms testing cover cropping, reduced tillage, and soil carbon measurement over five harvest cycles.',
    keyTakeaways: [
      'Fungal networks exchange phosphorus and water for plant root sugars.',
      'Soil organic matter increases water-holding capacity during mid-season dry spells.',
      'Transition economics require 2–3 seasons of support before input savings peak.',
    ],
    source: 'Field Notes Media (Demo)',
    author: 'Lucas Meyer',
    type: 'Video',
    difficulty: 'Beginner',
    topic: 'Long-Duration Energy Storage',
    durationLabel: '15 min film',
    publishedLabel: 'Sample Edition',
    isDemo: true,
    visualMotif: 'arch',
  },
];

export const DEMO_NEWS: NewsStory[] = [
  {
    id: 'news-voice-os-shift',
    headline: 'Sample story: Ambient Dictation Tools Reshape How Researchers Take Field Notes',
    description:
      'Demo story examining the shift from manual transcription to low-latency voice capture in academic and editorial workflows.',
    briefingText:
      'This sample briefing illustrates how ELIO summarizes technology stories in Phase 1. Researchers across design studios and field labs increasingly dictate observations aloud before organizing them into structured knowledge libraries. In Phase 2, live feeds and real-time Gemini synthesis will power this workflow.',
    source: 'ELIO Demo Desk',
    publishedDate: 'Sample · Demo Archive',
    category: 'Technology',
    readTime: '3 min brief',
    isSample: true,
    lead: true,
  },
  {
    id: 'news-india-microgrid',
    headline: 'Sample story: Community Solar Microgrids Expand Cold-Storage Access for Rural Farms',
    description:
      'Demo story highlighting modular clean-energy co-ops cutting post-harvest spoilage in agricultural corridors.',
    briefingText:
      'This clearly labelled sample story demonstrates regional coverage in ELIO. Decentralized solar-plus-battery units allow small farmer collectives to run modular cold rooms without waiting for heavy transmission upgrades.',
    source: 'ELIO Demo Desk',
    publishedDate: 'Sample · Demo Archive',
    category: 'India',
    readTime: '4 min brief',
    isSample: true,
  },
  {
    id: 'news-deep-sea-mapping',
    headline: 'Sample story: Autonomous Acoustic Gliders Map Underwater Thermal Vents at Scale',
    description:
      'Demo story covering endurance ocean robotics designed to study deep-sea ecosystems with minimal disturbance.',
    briefingText:
      'This sample science story demonstrates how ELIO pairs concise news briefs with deeper research links. Low-power buoyancy gliders drift silently for months while recording temperature and chemical gradients.',
    source: 'ELIO Demo Desk',
    publishedDate: 'Sample · Demo Archive',
    category: 'Science',
    readTime: '3 min brief',
    isSample: true,
  },
  {
    id: 'news-open-textbooks',
    headline: 'Sample story: Universities Pilot Audio-First Companions for Open-Access Textbooks',
    description:
      'Demo story on pairing open educational resources with spoken chapter summaries for commuting learners.',
    briefingText:
      'This sample education story showcases how audio briefings complement dense reading lists, helping first-generation and working students preview dense material before seminar discussions.',
    source: 'ELIO Demo Desk',
    publishedDate: 'Sample · Demo Archive',
    category: 'Education',
    readTime: '3 min brief',
    isSample: true,
  },
  {
    id: 'news-wetland-sponges',
    headline: 'Sample story: Coastal Cities Restore Urban Wetlands as Living Flood Buffers',
    description:
      'Demo story exploring how restored marshes absorb storm surges while creating shaded public parks.',
    briefingText:
      'This sample environment story illustrates nature-based infrastructure. Restored tidal wetlands dissipate wave energy before it reaches seawalls and filter stormwater runoff naturally.',
    source: 'ELIO Demo Desk',
    publishedDate: 'Sample · Demo Archive',
    category: 'Environment',
    readTime: '4 min brief',
    isSample: true,
  },
  {
    id: 'news-global-fusion-materials',
    headline: 'Sample story: International Materials Consortium Shares Open Superconductor Benchmarks',
    description:
      'Demo story on collaborative testing standards accelerating high-field magnet reliability across research labs.',
    briefingText:
      'This sample world story demonstrates cross-border scientific reporting in ELIO. Open benchmark datasets allow labs in different countries to compare tape durability under identical thermal stress.',
    source: 'ELIO Demo Desk',
    publishedDate: 'Sample · Demo Archive',
    category: 'World',
    readTime: '3 min brief',
    isSample: true,
  },
];

export const DEMO_AUDIO_BRIEFINGS: AudioBriefing[] = [
  {
    id: 'audio-daily-briefing',
    title: 'Morning Curiosity Briefing: Voice Computing, Grid Storage & Memory',
    subtitle: 'Your 6-minute daily synthesis connecting three big ideas across technology, climate, and learning.',
    narrator: 'ELIO Demo Briefing',
    durationSeconds: 360,
    durationLabel: '6:00',
    topic: 'Daily Synthesis',
    kind: 'Daily Briefing',
    transcriptPreview:
      'Good morning. Today’s sample briefing connects three threads: why natural voice dictation removes friction at the moment curiosity strikes, how 100-hour iron-air batteries complement solar peaks, and why speaking an idea aloud helps lock it into long-term memory.',
    isDemo: true,
  },
  {
    id: 'audio-systems-pod',
    title: 'Thinking in Feedback Loops: Stocks, Flows, and Delays',
    subtitle: 'Curiosity Commons Podcast · Sample audio chapter on complex systems.',
    narrator: 'Nadia Okafor & Sam Patel (Demo)',
    durationSeconds: 480,
    durationLabel: '8:00',
    topic: 'Systems Thinking',
    kind: 'Podcast',
    transcriptPreview:
      'When we observe a city traffic bottleneck or a shifting habit, our instinct is to push one lever harder. Yet systems with long delays reward patience and structural feedback changes instead.',
    isDemo: true,
  },
  {
    id: 'audio-passive-cooling',
    title: 'Architecture Without Compressors: Lessons from Tropical Design',
    subtitle: 'Audio Essay · How shade, courtyards, and thermal mass cool modern neighborhoods.',
    narrator: 'Rohan Deshmukh (Demo)',
    durationSeconds: 300,
    durationLabel: '5:00',
    topic: 'Passive Urban Cooling',
    kind: 'Audio Essay',
    transcriptPreview:
      'Long before mechanical air conditioning, builders across arid and tropical regions sculpted airflow using shaded courtyards, water channels, and porous stone screens.',
    isDemo: true,
  },
  {
    id: 'audio-india-semiconductors',
    title: 'Open Silicon & Design Hubs: Inside India’s Chip Talent Wave',
    subtitle: 'Curiosity Commons · Sample briefing on RISC-V education and packaging fabs.',
    narrator: 'ELIO Demo Briefing',
    durationSeconds: 420,
    durationLabel: '7:00',
    topic: 'India’s Semiconductor Ecosystem',
    kind: 'Podcast',
    transcriptPreview:
      'From Bengaluru verification teams to university RISC-V labs in Chennai and Hyderabad, open instruction sets are giving a new wave of engineers hands-on silicon design experience.',
    isDemo: true,
  },
];

export const INITIAL_COLLECTIONS: LibraryCollection[] = [
  {
    id: 'col-systems-thinking',
    name: 'Systems & Mental Models',
    description: 'Core essays and podcasts on feedback loops, memory, and clear thinking.',
    itemIds: ['res-spaced-retrieval', 'res-systems-loops'],
    createdAt: '2026-11-28T09:00:00.000Z',
  },
  {
    id: 'col-climate-design',
    name: 'Climate & Resilient Cities',
    description: 'Grid storage research and vernacular passive cooling studies.',
    itemIds: ['res-iron-air-storage', 'res-passive-cooling'],
    createdAt: '2026-11-28T09:15:00.000Z',
  },
];

export const INITIAL_SAVED_IDS: string[] = [
  'res-voice-interfaces',
  'res-iron-air-storage',
  'res-spaced-retrieval',
  'res-systems-loops',
];
