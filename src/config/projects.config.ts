export interface Project {
  id: string;
  name: string;
  kind: string;
  description: string;
  /** Size of the logo image. Leave out when the project has no logo. */
  logo?: { width: number; height: number; needsPlate?: boolean };
  film?: boolean;
  url?: string;
}

/** Images in public/work: <id>.webp, -720.webp, -phone.webp and -logo.webp. A film uses .mp4 and -poster.webp. */
export const featuredProjects: readonly Project[] = [
  {
    id: 'bznsflow',
    name: 'BznsFlow',
    kind: 'My company',
    description: 'AI and automation, set up and run for businesses in Oman and across the Gulf, in Arabic and English. Its assistant, Layla, answers WhatsApp and Instagram inquiries and hands each conversation to the owner.',
    logo: { width: 226, height: 200, needsPlate: true },
    url: 'https://www.bznsflowai.com/en',
  },
  {
    id: 'parametric-tower',
    name: 'Parametric Tower',
    kind: '3D film and viewer',
    description: 'A 130-metre residential tower, modelled in Blender from an architectural drawing. Watch the film, or explore it floor by floor.',
    film: true,
    url: 'https://3d-models-brown.vercel.app',
  },
  {
    id: 'madrasaty',
    name: 'Madrasaty',
    kind: 'Learning platform',
    description: 'The Omani curriculum for grades 5 to 12, in Arabic first. Students learn, practise and test, and see their mastery skill by skill.',
    logo: { width: 190, height: 200 },
  },
  {
    id: 'ayn',
    name: 'Ayn',
    kind: 'Learning platform',
    description: 'Arabic for adults, from first words to real conversation, taught through short lessons, dialects and a map of the culture.',
    logo: { width: 95, height: 200 },
  },
  {
    id: 'wild-muscat',
    name: 'Wild Muscat',
    kind: 'Brand website',
    description: 'An Omani perfume house whose scents come from the dunes, the mountains and the sea.',
    logo: { width: 268, height: 200, needsPlate: true },
  },
  {
    id: 'muscat-heights',
    name: 'Muscat Heights',
    kind: 'Concept website',
    description: 'A cinematic site for a fictional real estate agency, with 102 Muscat listings, a 3D tower tour and an AI assistant.',
    logo: { width: 200, height: 200 },
  },
  {
    id: 'supply-flow',
    name: 'Supply Flow',
    kind: 'Business software',
    description: 'Turns WhatsApp messages, voice notes and photos into confirmed orders, proven deliveries and matched payments for food distributors.',
    logo: { width: 202, height: 200, needsPlate: true },
    url: 'https://supply-flow-three.vercel.app',
  },
];

/** The list only needs <id>-720.webp. */
export const moreProjects: readonly Project[] = [
  { id: 'bznsbay', name: 'BznsBay', kind: 'Marketplace', description: 'Confidential buying and selling of established businesses in Oman.' },
  { id: 'saltline', name: 'Saltline Builders', kind: 'Concept website', description: 'A cliff house takes shape out of a sketch as you scroll, for a fictional builder.', url: 'https://3d-models-brown.vercel.app/saltline/' },
  { id: 'readingjeel', name: 'ReadingJeel', kind: 'Online store', description: 'Digital children’s books in Arabic and English for families in Oman.', url: 'https://readingjeel.com' },
  { id: 'tarsheed', name: 'Tarsheed', kind: 'App prototype', description: 'Shows a household what its electricity costs and one change to try.', url: 'https://tarsheed-mvp.vercel.app' },
  { id: 'mekka-hijama', name: 'Mekka Hijama', kind: 'Clinic website', description: 'Arabic, English and Urdu for a clinic with 12 branches across Oman.', url: 'https://hijamamekka.com' },
  { id: 'royal-fish', name: 'Royal Fish', kind: 'Restaurant website', description: 'An underwater welcome for a seafood stall in Rotterdam’s Markthal.', url: 'https://royalfish-web.vercel.app' },
  { id: 'eyadati-plus', name: 'Eyadati Plus', kind: 'Concept website', description: 'A dental clinic site with a demo of a smart reception assistant.' },
];
