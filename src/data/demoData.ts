import type {
  AudioBriefing,
  LearningResource,
  LibraryCollection,
  NewsStory,
  TopicItem,
} from '../types/elio.ts';

export const SEARCH_SUGGESTIONS: string[] = [
  'Quantum computing',
  'Spaced repetition',
  'Grid energy storage',
  'Machine learning',
  'Climate science',
  'Ocean currents',
];

export const TRENDING_TOPICS: TopicItem[] = [
  {
    id: 'topic-quantum',
    name: 'Quantum Computing',
    subtitle: 'Qubits, error correction, and fault-tolerant architectures',
    resourceCount: 18,
    category: 'Physics & Computing',
  },
  {
    id: 'topic-energy',
    name: 'Long-Duration Energy Storage',
    subtitle: 'Iron-air batteries, thermal grids, and renewable balancing',
    resourceCount: 14,
    category: 'Environment & Energy',
  },
  {
    id: 'topic-memory',
    name: 'Memory & Spaced Retrieval',
    subtitle: 'Cognitive science of active recall and durable learning',
    resourceCount: 12,
    category: 'Learning Science',
  },
  {
    id: 'topic-ai',
    name: 'Machine Learning & Voice AI',
    subtitle: 'Transformers, speech interfaces, and grounded discovery',
    resourceCount: 22,
    category: 'Artificial Intelligence',
  },
  {
    id: 'topic-ocean',
    name: 'Oceanography & Climate',
    subtitle: 'Mesoscale ocean eddies, carbon sinks, and coastal resilience',
    resourceCount: 15,
    category: 'Earth Science',
  },
  {
    id: 'topic-india-science',
    name: 'Science & Education in India',
    subtitle: 'Space missions, rural broadband learning, and clean transit',
    resourceCount: 11,
    category: 'India & Society',
  },
];

export const DEMO_RESOURCES: LearningResource[] = [
  {
    id: 'res-spaced-retrieval',
    title: 'Spaced Retrieval & Memory Consolidation',
    description:
      'How expanding review intervals strengthens long-term recall without increasing total study hours.',
    summary:
      'Cognitive psychology research shows that retrieving an idea just before it fades forces the brain to reconstruct neural pathways, strengthening retention far more effectively than passive rereading. Combining spaced intervals with varied examples builds transferable understanding across science, languages, and engineering.',
    keyTakeaways: [
      'Active recall creates stronger memory traces than repeated highlighting or passive review.',
      'Spacing practice across days allows partial forgetting, which makes subsequent retrieval deeper.',
      'Interleaving related problem types improves discrimination and real-world transfer.',
    ],
    source: 'ELIO Learning Archive',
    author: 'Dr. Meera Krishnan',
    type: 'Course',
    difficulty: 'Beginner',
    topic: 'Learning Science',
    durationLabel: '14 min guide',
    publishedLabel: 'Sample Guide',
    isDemo: true,
    isLive: false,
    featured: true,
    visualMotif: 'botanical',
  },
  {
    id: 'res-iron-air-storage',
    title: 'Iron-Air Batteries for Multi-Day Grid Storage',
    description:
      'Reversible rusting chemistry offers low-cost, 100-hour energy storage to stabilize wind and solar grids.',
    summary:
      'Unlike lithium-ion cells optimized for short bursts and electric vehicles, iron-air batteries use abundant iron pellets, water, and ambient oxygen to discharge electricity over four days at a fraction of the capital cost per kilowatt-hour. Reversible oxidation and reduction cycles let utilities bridge multi-day cloudy or calm weather windows.',
    keyTakeaways: [
      'Iron-air systems trade lower round-trip efficiency for dramatically lower storage material cost.',
      'Multi-day duration complements 4-hour lithium-ion batteries rather than replacing them.',
      'Abundant domestic iron avoids supply bottlenecks tied to cobalt or nickel.',
    ],
    source: 'ELIO Energy Review',
    author: 'Arjun Deshmukh',
    type: 'Research',
    difficulty: 'Intermediate',
    topic: 'Energy Storage',
    durationLabel: '11 min brief',
    publishedLabel: 'Sample Research',
    isDemo: true,
    isLive: false,
    featured: true,
    visualMotif: 'prism',
  },
  {
    id: 'res-ocean-eddies',
    title: 'Mesoscale Ocean Eddies & Heat Transport',
    description:
      'Swirling 100-kilometer ocean vortices move heat, nutrients, and carbon between coastal shelves and the deep sea.',
    summary:
      'Satellite altimetry reveals that the ocean is filled with swirling mesoscale eddies—marine equivalents of atmospheric weather systems. Warm-core and cold-core eddies redistribute thermal energy, stir phytoplankton blooms into sunlit surface layers, and shape regional monsoon and storm patterns.',
    keyTakeaways: [
      'Mesoscale eddies store more kinetic energy than the mean large-scale ocean currents.',
      'Upwelling inside cold-core eddies lifts deep nitrates to sustain marine food webs.',
      'High-resolution satellite radar now tracks eddy lifecycles across entire ocean basins.',
    ],
    source: 'ELIO Earth Atlas',
    author: 'Dr. Elena Rostova',
    type: 'Article',
    difficulty: 'Intermediate',
    topic: 'Oceanography',
    durationLabel: '9 min read',
    publishedLabel: 'Sample Article',
    isDemo: true,
    isLive: false,
    visualMotif: 'wave',
  },
  {
    id: 'res-ml-foundations-video',
    title: 'Foundations of Machine Learning & Gradient Descent',
    description:
      'Visual introduction to loss landscapes, optimization, and generalization in modern neural networks.',
    summary:
      'A structured video primer walking from linear regression and loss surfaces to stochastic gradient descent and regularization. Learners see why model capacity must match data structure and how validation curves reveal overfitting early.',
    keyTakeaways: [
      'Gradient descent iteratively steps opposite the steepest slope of the loss function.',
      'Learning rate schedules balance rapid early progress against stable convergence.',
      'Generalization depends on separating training signal from dataset noise.',
    ],
    source: 'ELIO Video Lectures',
    author: 'Prof. Hannah Lin',
    type: 'Video',
    difficulty: 'Beginner',
    topic: 'Machine Learning',
    durationLabel: '24 min lecture',
    publishedLabel: 'Sample Lecture',
    isDemo: true,
    isLive: false,
    visualMotif: 'orbit',
  },
  {
    id: 'res-quantum-error-video',
    title: 'Quantum Error Correction Without the Mystery',
    description:
      'How logical qubits spread fragile quantum states across physical qubits to survive environmental noise.',
    summary:
      'Physical qubits lose coherence in microseconds, making large calculations impossible without redundancy. This lecture explains parity checks, surface codes, and syndrome measurements without requiring advanced functional analysis.',
    keyTakeaways: [
      'Syndrome measurements detect bit-flip and phase-flip errors without collapsing logical data.',
      'Surface codes arrange qubits on a 2D lattice with nearest-neighbor stabilizer checks.',
      'Fault tolerance requires physical gate errors to stay below a strict threshold.',
    ],
    source: 'ELIO Physics Series',
    author: 'Dr. Vikram Sethi',
    type: 'Video',
    difficulty: 'Advanced',
    topic: 'Quantum Computing',
    durationLabel: '28 min lecture',
    publishedLabel: 'Sample Lecture',
    isDemo: true,
    isLive: false,
    visualMotif: 'grid',
  },
  {
    id: 'res-voice-interfaces-podcast',
    title: 'Designing Calm Voice Companions for Deep Reading',
    description:
      'Conversation on conversational pacing, interruption handling, and audio-first knowledge navigation.',
    summary:
      'Voice interfaces succeed when they respect human working memory. This audio discussion explores concise spoken sentences, natural pause-and-resume cues, and switching smoothly between listening and visual deep dives.',
    keyTakeaways: [
      'Spoken explanations require shorter clauses and clear signposting than print essays.',
      'Seamless interruption lets curious learners steer the conversation at any moment.',
      'Pairing audio summaries with grounded source links builds user trust.',
    ],
    source: 'ELIO Audio Essays',
    author: 'Nadia Alvarez & Karthik Rao',
    type: 'Podcast',
    difficulty: 'Beginner',
    topic: 'Human-Computer Interaction',
    durationLabel: '18 min episode',
    publishedLabel: 'Sample Podcast',
    isDemo: true,
    isLive: false,
    visualMotif: 'arch',
  },
];

export const DEMO_NEWS: NewsStory[] = [
  {
    id: 'sample-news-india-microgrids',
    headline: 'Sample story: Kerala Coastal Schools Pilot Solar Microgrids & Science Labs',
    description:
      'Sample reference briefing exploring how hybrid solar-battery microgrids keep rural digital classrooms online during monsoon grid outages.',
    briefingText:
      'Sample reference story: Coastal secondary schools in Kerala have paired rooftop solar arrays with community battery banks to keep science labs and fiber-connected learning terminals running reliably through heavy monsoon storms.',
    source: 'ELIO Editorial Desk',
    author: 'Sample Archive Staff',
    publishedDate: 'Sample Archive',
    category: 'India',
    topic: 'Clean Energy & Education',
    readTime: '3 min brief',
    isSample: true,
    isLive: false,
    lead: true,
  },
  {
    id: 'sample-news-science-perovskite',
    headline: 'Sample story: Tandem Solar Cells Clear Multi-Month Humidity Stress Tests',
    description:
      'Sample reference briefing summarizing encapsulation techniques that protect next-generation silicon-perovskite solar panels.',
    briefingText:
      'Sample reference story: Materials researchers demonstrated barrier films that seal perovskite-silicon tandem cells against moisture and thermal cycling, addressing a key durability hurdle for commercial rooftops.',
    source: 'ELIO Editorial Desk',
    author: 'Sample Archive Staff',
    publishedDate: 'Sample Archive',
    category: 'Science',
    topic: 'Materials Science',
    readTime: '3 min brief',
    isSample: true,
    isLive: false,
  },
  {
    id: 'sample-news-tech-open-speech',
    headline: 'Sample story: Open Multilingual Speech Benchmarks Expand Regional Coverage',
    description:
      'Sample reference briefing covering community-curated voice datasets across South Asian and European languages.',
    briefingText:
      'Sample reference story: Academic consortia released new evaluation suites covering Malayalam, Hindi, Tamil, and Spanish conversational speech to improve accuracy for bilingual and code-switched queries.',
    source: 'ELIO Editorial Desk',
    author: 'Sample Archive Staff',
    publishedDate: 'Sample Archive',
    category: 'Technology',
    topic: 'Speech Technology',
    readTime: '4 min brief',
    isSample: true,
    isLive: false,
  },
  {
    id: 'sample-news-env-kelp',
    headline: 'Sample story: Autonomous Floats Map Deep Ocean Carbon Export',
    description:
      'Sample reference briefing on robotic biogeochemical floats measuring seasonal carbon sinking in temperate seas.',
    briefingText:
      'Sample reference story: Fleets of profiling floats equipped with optical backscatter sensors are tracking how winter storms carry organic carbon below the twilight zone.',
    source: 'ELIO Editorial Desk',
    author: 'Sample Archive Staff',
    publishedDate: 'Sample Archive',
    category: 'Environment',
    topic: 'Ocean Science',
    readTime: '3 min brief',
    isSample: true,
    isLive: false,
  },
];

export const DEMO_AUDIO_BRIEFINGS: AudioBriefing[] = [
  {
    id: 'audio-daily-briefing',
    title: 'ELIO Morning Curiosity Briefing',
    subtitle: 'Long-duration storage, spaced retrieval, and calm ocean science in three minutes',
    narrator: 'ELIO Browser Voice',
    durationSeconds: 185,
    durationLabel: '3:05',
    topic: 'Daily Synthesis',
    kind: 'Daily Briefing',
    transcriptPreview:
      'Welcome to your ELIO briefing. Today we connect three big ideas. First, iron-air grid batteries use reversible oxidation to store renewable electricity for up to one hundred hours. Second, spaced retrieval shows that testing yourself shortly before forgetting doubles durable recall. Finally, satellite oceanography reveals how swirling mesoscale eddies nourish coastal ecosystems.',
    isDemo: true,
    spokenTextKind: 'Sample Briefing',
  },
  {
    id: 'audio-spaced-repetition',
    title: 'Why Active Recall Beats Rereading',
    subtitle: 'A concise audio essay on desirable difficulty and durable memory',
    narrator: 'ELIO Browser Voice',
    durationSeconds: 150,
    durationLabel: '2:30',
    topic: 'Learning Science',
    kind: 'Audio Essay',
    transcriptPreview:
      'When you reread a familiar page, fluency feels like mastery. Yet cognitive science shows that effortful retrieval—pausing to explain an idea in your own words across spaced intervals—is what actually remodels long-term memory.',
    isDemo: true,
    spokenTextKind: 'Sample Audio Essay',
  },
  {
    id: 'audio-quantum-qubits',
    title: 'Qubits, Superposition, and Error Correction',
    subtitle: 'Plain-language audio walkthrough of why quantum computers need redundancy',
    narrator: 'ELIO Browser Voice',
    durationSeconds: 210,
    durationLabel: '3:30',
    topic: 'Quantum Computing',
    kind: 'Podcast',
    transcriptPreview:
      'A classical bit sits cleanly at zero or one. A qubit can exist in a coherent superposition of states, allowing interference to amplify right answers and cancel wrong ones—provided error-correcting codes protect it from thermal noise.',
    isDemo: true,
    spokenTextKind: 'Sample Podcast',
  },
];

export const INITIAL_SAVED_IDS: string[] = [
  'res-spaced-retrieval',
  'res-iron-air-storage',
];

export const INITIAL_COLLECTIONS: LibraryCollection[] = [
  {
    id: 'col-foundations',
    name: 'Learning Foundations',
    description: 'Core guides on memory, active recall, and calm study systems.',
    itemIds: ['res-spaced-retrieval'],
    createdAt: '2026-11-01T09:00:00.000Z',
  },
  {
    id: 'col-climate-systems',
    name: 'Climate & Energy Systems',
    description: 'Grid storage breakthroughs, oceanography, and sustainability briefs.',
    itemIds: ['res-iron-air-storage', 'res-ocean-eddies'],
    createdAt: '2026-11-02T09:00:00.000Z',
  },
];
