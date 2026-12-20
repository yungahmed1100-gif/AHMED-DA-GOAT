import type { LinkItem } from './site.config';

export interface Role {
  period: string;
  title: string;
  organisation: string;
  points: readonly string[];
}

export interface SkillGroup {
  name: string;
  skills: string;
}

export interface Study {
  period: string;
  title: string;
  organisation: string;
}

export interface Certificate {
  /** public/profile/<id>.webp */
  id: string;
  title: string;
  issuer: string;
  issued: string;
  /** What kind of course it was, where the certificate says so. */
  note?: string;
  /** Left out when the issuer has no page that confirms it. */
  verifyUrl?: string;
}

export interface Quote {
  /** Word for word as the client approved it. Any change needs their approval again. */
  words: string;
  business: string;
  place: string;
}

export interface Commitment {
  title: string;
  text: string;
}

export interface Proof extends LinkItem {
  text: string;
}

interface Profile {
  title: string;
  name: string;
  role: string;
  location: string;
  summary: string;
  ambition: string;
  quotes: { title: string; note: string; items: readonly Quote[] };
  commitments: { title: string; items: readonly Commitment[] };
  proofs: { title: string; items: readonly Proof[] };
  links: readonly LinkItem[];
  experience: readonly Role[];
  skills: readonly SkillGroup[];
  education: readonly Study[];
  certificates: readonly Certificate[];
}

export const CERTIFICATE_SIZE = { width: 960, height: 658 } as const;

export const profile: Profile = {
  title: 'Profile',
  name: 'Ahmed Darwish',
  role: 'AI engineer and founder of BznsFlow',
  location: 'Muscat, Oman',
  summary:
    'I build for owners who answer customers between meetings. My systems reply for them in Arabic and English and keep the records. The owner still decides.',
  ambition: 'I want a small business in the Gulf to have systems as good as a large company’s, and I am starting in Oman.',
  quotes: {
    title: 'In my clients’ words',
    note: 'Each business approved its quote in August 2026. The figures are BizBay’s own, from June to August 2026.',
    items: [
      { words: '242 enquiries in two months, one missed. I used to answer between meetings. Now every one gets a reply in two seconds and I read the summary at 9pm.', business: 'BizBay', place: 'Business brokerage, Bahrain' },
      { words: 'Enquiries reach me already qualified, in the same sheet we already worked from. I stopped asking about budget on the first call — it’s there before I dial.', business: 'Mawa Real Estate', place: 'Property developer, Muscat' },
      { words: 'Years of WhatsApp became one file per client. I stopped digging through threads to remember what we agreed.', business: 'Five Gates', place: 'Professional services, Bahrain' },
    ],
  },
  commitments: {
    title: 'What you can count on',
    items: [
      { title: 'Straight numbers', text: 'When I quote a result, I give the dates and the sample. If I don’t know, I say so.' },
      { title: 'You stay in charge', text: 'The system sends facts by itself. Prices, refunds and promises wait for your yes.' },
      { title: 'Bad news first', text: 'If something isn’t working, I tell you before you have to ask.' },
    ],
  },
  proofs: {
    title: 'Check it yourself',
    items: [
      { label: 'BznsFlow', href: 'https://www.bznsflowai.com/en', text: 'My company, with the client quotes on its front page' },
      { label: 'Supply Flow', href: 'https://supply-flow-three.vercel.app', text: 'Ordering software for food distributors' },
      { label: 'Mekka Hijama', href: 'https://hijamamekka.com', text: 'A clinic’s site in Arabic, English and Urdu' },
      { label: 'GitHub', href: 'https://github.com/yungahmed1100-gif', text: 'My public code, including this site' },
    ],
  },
  links: [
    { label: 'ahmed@bznsflowai.com', href: 'mailto:ahmed@bznsflowai.com' },
    { label: '+968 7113 4025', href: 'tel:+96871134025' },
    { label: 'bznsflowai.com', href: 'https://www.bznsflowai.com/en' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/ahmed-darwish-723822230' },
    { label: 'Instagram', href: 'https://www.instagram.com/yungahmed21/' },
    { label: 'GitHub', href: 'https://github.com/yungahmed1100-gif' },
  ],
  experience: [
    {
      period: '2026 to present',
      title: 'Founder',
      organisation: 'BznsFlow, Muscat',
      points: [
        'Run a company that builds AI and technology systems for small and mid-sized businesses in the Gulf, and own its product direction, pricing and client delivery.',
        'Built a WhatsApp assistant for BizBay, a business brokerage in Bahrain. It replied to 241 of 242 inbound messages between June and August 2026, with a median reply time of 2 seconds.',
        'Built a WhatsApp assistant for Mawa Real Estate in Muscat that answers from live property listings and logs each completed lead for the sales team.',
        'Developed a Python tool for Five Gates, a professional services firm in Bahrain, that turns exported WhatsApp chats into organised client records.',
      ],
    },
    {
      period: '2022 to 2026',
      title: 'Artificial intelligence engineer',
      organisation: 'Freelance',
      points: [
        'Developed conversational agents connected to CRM systems and databases.',
        'Built REST APIs that connect to large language models, and deployed them to production.',
        'Delivered full-stack projects from architecture and design to deployment.',
      ],
    },
    {
      period: '2020 to 2022',
      title: 'Application developer',
      organisation: 'Breda University of Applied Sciences',
      points: [
        'Developed interactive web applications with modern frontend and backend frameworks.',
        'Took part in applied research on AI and machine learning, working in cross-functional Agile and Scrum teams.',
      ],
    },
    { period: 'February to December 2021', title: 'Marketing assistant', organisation: '24 IT Labs, Muscat', points: [] },
  ],
  skills: [
    { name: 'AI and automation', skills: 'Claude API and LLM integration, conversational agents, WhatsApp automation, evaluation, and judging where AI belongs' },
    { name: 'Analytical thinking', skills: 'Breaking messy problems down, testing assumptions, making calls I can defend' },
    { name: 'Software engineering', skills: 'TypeScript, JavaScript, Python, React, Next.js, FastAPI, REST APIs, CRM and database integration, debugging, systems thinking' },
    { name: 'Data and SQL', skills: 'Querying, analysis, data quality, data science, applied AI and machine learning research' },
    { name: 'Cloud and security', skills: 'Production deployment, access control, risk and compliance, incident response' },
    { name: 'Project and product', skills: 'Scoping, setting priorities, Agile and Scrum, keeping work on schedule' },
    { name: 'Leadership', skills: 'Teamwork, aligning stakeholders, getting buy-in, coaching teams through new AI tools' },
    { name: 'Communication', skills: 'Main point first, trade-offs in plain words, decisions on paper' },
    { name: 'UX and content', skills: 'Interface design, content strategy, storytelling checked against analytics, social media marketing' },
    { name: 'Adaptability', skills: 'Changing tools or priorities without dropping delivery' },
  ],
  education: [
    { period: 'May 2021 to present', title: 'Bachelor’s degree in AI Engineering and Data Sciences, in progress', organisation: 'Breda University of Applied Sciences' },
  ],
  certificates: [
    { id: 'ai-fluency', title: 'AI Fluency: Framework and foundations', issuer: 'Claude Academy', issued: '18 December 2026', verifyUrl: 'https://academy.claude.com/verify/afeaa86db0702003250eb37093a2889f' },
    { id: 'claude-101', title: 'Claude 101', issuer: 'Claude Academy', issued: '18 December 2026', verifyUrl: 'https://academy.claude.com/verify/344a1f7d18c0e7862fea8c6b9b8e36b7' },
    { id: 'modern-project-management', title: 'Modern Project Management & AI Application', issuer: 'Lrnrs Academy', issued: '5 September 2026', note: '3-hour webinar, certificate of participation' },
  ],
};
