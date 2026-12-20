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
  issued: string;
  verifyUrl: string;
}

interface Profile {
  title: string;
  name: string;
  role: string;
  location: string;
  summary: string;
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
    'I build AI systems for sales, operations and customer support, from architecture to production. My WhatsApp assistants work for businesses in Oman and Bahrain.',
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
        'Run a company that provides AI and technology systems to small and mid-sized businesses in the Gulf, with responsibility for product direction, pricing and client delivery.',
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
    { name: 'AI development', skills: 'LLM integration with the Claude API, conversational agents, WhatsApp automation' },
    { name: 'Software engineering', skills: 'TypeScript, JavaScript, Python, React, Next.js, FastAPI, REST APIs, CRM and database integration, production deployment' },
    { name: 'Data', skills: 'Data science, applied AI and machine learning research' },
    { name: 'Delivery and marketing', skills: 'Project management, Agile and Scrum, teamwork, social media marketing' },
  ],
  education: [
    { period: 'May 2021 to present', title: 'Bachelor’s degree in AI Engineering and Data Sciences, in progress', organisation: 'Breda University of Applied Sciences' },
    { period: 'September 2026', title: 'Modern Project Management & AI Application', organisation: 'Lrnrs Academy, 3-hour webinar, certificate of participation' },
  ],
  certificates: [
    { id: 'ai-fluency', title: 'AI Fluency: Framework and foundations', issued: '18 December 2026', verifyUrl: 'https://academy.claude.com/verify/afeaa86db0702003250eb37093a2889f' },
    { id: 'claude-101', title: 'Claude 101', issued: '18 December 2026', verifyUrl: 'https://academy.claude.com/verify/344a1f7d18c0e7862fea8c6b9b8e36b7' },
  ],
};
