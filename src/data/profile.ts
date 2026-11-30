export const site = {
  name: 'Keyur Hirpara',
  title: 'Senior Generative AI Engineer',
  tagline: 'Agentic AI & LLM Systems',
  location: 'Bengaluru, India',
  email: 'keyurhirpara66@gmail.com',
  linkedin: 'https://www.linkedin.com/in/keyur-hirpara-37852519b/',
  github: 'https://github.com/keyurhirpara',
  description:
    'Senior Generative AI Engineer. I build production agentic AI: multi-agent systems, agentic memory, LLM evaluation and sovereign, on-prem deployment.',
} as const;

export const nav = [
  { href: '/#projects', id: 'projects', label: 'Work' },
  { href: '/#results', id: 'results', label: 'Results' },
  { href: '/#experience', id: 'experience', label: 'Experience' },
  { href: '/#skills', id: 'skills', label: 'Skills' },
  { href: '/#research', id: 'research', label: 'Research' },
  { href: '/#contact', id: 'contact', label: 'Contact' },
  { href: '/explorer/', id: 'explorer', label: 'AI Explorer' },
] as const;

export const proof = [
  { value: '4+ yrs', label: 'shipping GenAI at Capgemini Engineering' },
  { value: 'RASSE 2025', label: 'peer-reviewed paper on agentic reasoning for surgical robotics' },
  { value: '91.0%', label: 'of 3,551 known attacks blocked live by an air-gappable agentic WAF on one GPU' },
  { value: '45 → 6 min', label: '672-test LLM regression suite in CI, 83% less memory' },
  { value: '4× GEM', label: '+ 2× WOW awards; rank 56 of 10,000+ in a global DS challenge' },
] as const;

export type IconName =
  | 'bot'
  | 'database'
  | 'check'
  | 'cpu'
  | 'shield'
  | 'layers';

export const capabilities: { icon: IconName; title: string; body: string }[] = [
  {
    icon: 'bot',
    title: 'Agentic systems & copilots',
    body: 'Multi-agent workflows in LangGraph, with tools called over MCP, human approval gates, structured outputs and verification hooks.',
  },
  {
    icon: 'database',
    title: 'RAG & agentic memory',
    body: 'Hybrid retrieval (dense + BM25) with re-ranking, knowledge graphs, and linked A-MEM memory that agents read and update over time.',
  },
  {
    icon: 'check',
    title: 'LLM evaluation & guardrails',
    body: 'Promptfoo regression suites in CI, LLM-as-a-judge rubrics, NeMo Guardrails and deterministic checks that keep invented citations and unsafe output out.',
  },
  {
    icon: 'cpu',
    title: 'Fine-tuning & local serving',
    body: 'LoRA / QLoRA, INT4 / INT8 quantisation and QAT; vLLM and Ollama serving on a single GPU or a fully air-gapped cluster.',
  },
  {
    icon: 'shield',
    title: 'AI security',
    body: 'Defence against prompt, jailbreak and tool injection, LLM app security, and licence-clean SBOM / model-BOM release gates.',
  },
  {
    icon: 'layers',
    title: 'Simulation, XR & digital twins',
    body: 'Geospatial and IoT digital twins, plus Unreal and Unity simulation platforms with an AI layer for scoring, tutoring and scenario generation.',
  },
];

export const experience = [
  {
    company: 'Capgemini Engineering',
    role: 'Senior Generative AI Engineer (Professional I)',
    location: 'Bengaluru, India',
    start: 'Jan 2023',
    end: 'Present',
    summary:
      'I build and ship agentic AI systems for automotive, healthcare and telecom clients, and I lead an internal agentic-AI R&D team and its internship programme.',
    highlights: [
      { slug: 'mop-agent-llm-evaluation', name: 'MOP Agent', text: 'I took LLM testing from POC to a 672-test Promptfoo suite in GitLab CI: peak memory 3.7 GB to ~650 MB, full run ~45 to ~6 min per shard.' },
      { slug: 'a-mem-vehicle-climate-agents', name: 'A-MEM', text: 'I built four cooperating LLM agents on A-MEM agentic memory for hands-free cabin climate control on Qualcomm SA8255P, with a Rust embedded layer.' },
      { slug: 'medical-device-log-rca', name: 'Medical Device Log Intelligence & RCA', text: 'I built a 5-agent LangGraph pipeline that cut surgical-device fault diagnosis from 3–4 days to ~10 minutes. Published at RASSE 2025.' },
      { slug: 'persona-prediction-dynamic-qos', name: 'User Persona Prediction & Dynamic QoS', text: 'I built a real-time 3-layer LSTM persona classifier driving DSCP-based bandwidth allocation across 120+ apps.' },
      { slug: 'genai-unit-test-generation', name: 'GenAI Automated Unit Testing', text: 'I built a four-stage LangGraph loop that writes, compiles, runs and fixes unit tests for Go, Python and Java.' },
    ],
  },
] as const;

export const awards = [
  { title: 'RASSE 2025 publication', detail: '“Stateful Chain-of-Reasoning: Agentic LLMs Pipeline for State Transition Analysis and Redundancy Pruning in Surgical Robotics”' },
  { title: '4× GEM Award', detail: 'Capgemini, 2025–26: AI delivery' },
  { title: '2× WOW Award', detail: 'Capgemini, 2024–25: GenAI innovation' },
  { title: 'Global Data Science Challenge 2023', detail: 'Rank 56 of 10,000+ participants in Capgemini’s international competition' },
] as const;

export const certifications = [
  'AWS Machine Learning — Data Science Capstone',
  'IBM Data Science Professional',
] as const;

export const education = {
  degree: 'Bachelor of Engineering in Information Technology',
  school: 'Gujarat Technological University — Sigma Institute of Engineering',
  location: 'Vadodara, Gujarat, India',
  period: 'Jul 2018 – Jun 2022',
  grade: 'CGPA 8.05 / 10',
} as const;

export const skills: { group: string; items: string[] }[] = [
  { group: 'Core strengths', items: ['Agentic AI', 'Multi-agent systems', 'Agentic RAG', 'Agentic memory', 'Prompt engineering', 'LLM evals'] },
  { group: 'Languages', items: ['Python (advanced)', 'Rust', 'Node.js', 'TypeScript'] },
  { group: 'Agent frameworks', items: ['LangGraph', 'LangChain', 'LangSmith', 'CrewAI', 'AutoGen', 'AWS Strands Agents', 'MCP'] },
  { group: 'Models', items: ['Qwen 3', 'Llama 3', 'Phi 3.5 Vision', 'SDXL', 'ESM-2', 'OpenAI', 'Claude', 'Gemini', 'Azure OpenAI'] },
  { group: 'Fine-tuning & training', items: ['LoRA', 'QLoRA', 'PEFT', 'Pre-training', 'INT4 / INT8 quantisation', 'QAT', 'Multi-GPU'] },
  { group: 'RAG & vector stores', items: ['A-MEM', 'Qdrant', 'ChromaDB', 'PageIndex', 'Hybrid search (dense + BM25)', 'Re-ranking'] },
  { group: 'Evaluation & safety', items: ['Promptfoo', 'LLM-as-a-judge', 'Regression & security tests', 'NeMo Guardrails', 'Langfuse', 'LangSmith'] },
  { group: 'ML / DL', items: ['PyTorch', 'Hugging Face Transformers', 'spaCy', 'Biopython', 'Tree-sitter', 'pandas', 'NumPy'] },
  { group: 'Serving & DevOps', items: ['vLLM', 'Ollama', 'FastAPI', 'Docker', 'Kubernetes', 'GitLab CI/CD', 'MLflow', 'Kafka', 'Azure'] },
  { group: 'Databases', items: ['PostgreSQL', 'Redis', 'Qdrant', 'ChromaDB', 'Neo4j', 'OpenSearch'] },
];

export const homeStack = [
  'LangGraph', 'MCP', 'LangChain', 'vLLM', 'Qwen 3', 'Llama 3', 'Promptfoo', 'Langfuse',
  'Qdrant', 'ChromaDB', 'Neo4j', 'PostgreSQL', 'Redis', 'Kafka', 'FastAPI', 'PyTorch',
  'Hugging Face', 'Docker', 'Kubernetes', 'Rust', 'Python',
];

export type Status = 'ci' | 'measured' | 'published' | 'built' | 'core' | 'design';

export const STATUS: Record<Status, { label: string; tone: 'ok' | 'accent' | 'warn'; meaning: string }> = {
  ci: { label: 'Running in CI', tone: 'ok', meaning: 'Used by a real team today' },
  measured: { label: 'Built & measured', tone: 'ok', meaning: 'Implemented, with measured numbers on stated hardware' },
  published: { label: 'Built · Published', tone: 'ok', meaning: 'Implemented and published in a peer-reviewed venue' },
  built: { label: 'Built', tone: 'accent', meaning: 'Implemented and delivered' },
  core: { label: 'Core built', tone: 'accent', meaning: 'Main engines exist; product layer designed, not finished' },
  design: { label: 'System design', tone: 'warn', meaning: 'Architecture and specification; not built' },
};

export const CATEGORIES = [
  'Agentic AI',
  'LLMOps & Eval',
  'AI Security',
  'Climate & Geo',
  'Bio & Health',
  'Simulation & XR',
  'ML Systems',
] as const;
