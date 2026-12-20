export interface Project {
  id: string;
  name: string;
  kind: string;
  description: string;
  /** Size of the logo image. Leave out when the project has no logo. */
  logo?: { width: number; height: number; needsPlate?: boolean };
  film?: boolean;
  url: string;
}

/** Images in public/work: <id>.webp, -720.webp, -phone.webp and -logo.webp. A film uses .mp4 and -poster.webp. */
export const featuredProjects: readonly Project[] = [
  {
    id: 'bznsflow',
    name: 'BznsFlow',
    kind: 'My company',
    description: 'AI and automation for businesses in Oman and across the Gulf, set up and run for them in Arabic and English. Layla, its assistant, answers WhatsApp and Instagram, then hands the conversation to the owner.',
    film: true,
    logo: { width: 226, height: 200, needsPlate: true },
    url: 'https://www.bznsflowai.com/en',
  },
  {
    id: 'parametric-tower',
    name: 'Parametric Tower',
    kind: '3D film and viewer',
    description: 'A 130-metre residential tower, built in Blender from an architectural drawing. Watch the film, or explore it floor by floor.',
    film: true,
    url: 'https://3d-models-brown.vercel.app',
  },
  {
    id: 'madrasaty',
    name: 'Madrasaty',
    kind: 'Learning platform',
    description: 'The Omani curriculum for grades 5 to 12, in Arabic first. Students learn, practise, test, and watch their mastery grow skill by skill.',
    logo: { width: 190, height: 200 },
    url: 'https://madrasaty-zeta.vercel.app',
  },
  {
    id: 'ayn',
    name: 'Ayn',
    kind: 'Learning platform',
    description: 'Arabic for adults, from first words to real conversation. Short lessons, dialects and a map of the culture.',
    film: true,
    logo: { width: 95, height: 200 },
    url: 'https://ayn-platform-lovat.vercel.app',
  },
  {
    id: 'wild-muscat',
    name: 'Wild Muscat',
    kind: 'Brand website',
    description: 'An Omani perfume house. Its scents come from the dunes, the mountains and the sea.',
    film: true,
    logo: { width: 268, height: 200, needsPlate: true },
    url: 'https://wild-mct-website.vercel.app',
  },
  {
    id: 'royal-fish',
    name: 'Royal Fish',
    kind: 'Restaurant website',
    description: 'A seafood stall in Rotterdam’s Markthal, in English and Dutch. The page dives underwater, then surfaces at the menu.',
    film: true,
    logo: { width: 210, height: 200, needsPlate: true },
    url: 'https://royalfish-web.vercel.app',
  },
  {
    id: 'muscat-heights',
    name: 'Muscat Heights',
    kind: 'Concept website',
    description: 'A fictional real estate agency. Its doors open onto 102 Muscat listings, a 3D tower and an AI assistant.',
    film: true,
    logo: { width: 200, height: 200 },
    url: 'https://demo-reaestate-website.vercel.app',
  },
  {
    id: 'muscat-residence',
    name: 'Muscat Residence',
    kind: 'Interactive 3D tour',
    description: 'The tower from Muscat Heights. Turn it, light it for golden hour, then open any floor to see its apartments and prices.',
    film: true,
    url: 'https://demo-reaestate-website.vercel.app/tower',
  },
  {
    id: 'saltline',
    name: 'Saltline Builders',
    kind: 'Concept website',
    description: 'A fictional builder of coastal homes. Scroll, and a cliff house grows from a sketch into the finished building.',
    film: true,
    url: 'https://3d-models-brown.vercel.app/saltline/',
  },
  {
    id: 'supply-flow',
    name: 'Supply Flow',
    kind: 'Business software',
    description: 'For food distributors. WhatsApp messages, voice notes and photos become confirmed orders, proven deliveries and matched payments.',
    film: true,
    logo: { width: 202, height: 200, needsPlate: true },
    url: 'https://supply-flow-three.vercel.app',
  },
];

/** The list only needs <id>-720.webp. */
export const moreProjects: readonly Project[] = [
  { id: 'bznsbay', name: 'BznsBay', kind: 'Marketplace', description: 'Confidential buying and selling of established businesses in Oman.', url: 'https://bznsbay.vercel.app' },
  { id: 'readingjeel', name: 'ReadingJeel', kind: 'Online store', description: 'Digital children’s books in Arabic and English for families in Oman.', url: 'https://readingjeel.com' },
  { id: 'tarsheed', name: 'Tarsheed', kind: 'App prototype', description: 'Shows a household what its electricity costs and one change to try.', url: 'https://tarsheed-mvp.vercel.app' },
  { id: 'mekka-hijama', name: 'Mekka Hijama', kind: 'Clinic website', description: 'Arabic, English and Urdu for a clinic with 12 branches across Oman.', url: 'https://hijamamekka.com' },
  { id: 'eyadati-plus', name: 'Eyadati Plus', kind: 'Concept website', description: 'A dental clinic site with a demo of a smart reception assistant.', url: 'https://eyadati-plus.vercel.app' },
];
