import type { LinkItem } from './site.config';

interface Step {
  title: string;
  text: string;
}

interface Figure {
  value: string;
  text: string;
}

interface About {
  title: string;
  statement: string;
  curve: { title: string; text: string; inputs: readonly [string, string, string]; result: string };
  method: { title: string; steps: readonly Step[] };
  proof: { title: string; text: string; figures: readonly Figure[] };
  next: { title: string; text: string; link: LinkItem };
}

export const about: About = {
  title: 'ABOUT ME',
  statement:
    'Every sector leaks money somewhere. To find it, I start from what has to be true and throw out the rest. Then I build the system that closes the leak.',
  curve: {
    title: 'It compounds.',
    text: 'You put in patience, effort and knowledge, and for a long time nothing seems to move. Most people quit there, right before the line turns. I keep going and check the inputs.',
    inputs: ['Patience', 'Effort', 'Knowledge'],
    result: 'Results',
  },
  method: {
    title: 'How I find the leak',
    steps: [
      { title: 'Follow the money', text: 'Who pays, who waits, and what does each delay cost? The answer shows which problem is worth solving and who would pay for it.' },
      { title: 'Test what everyone accepts', text: 'Every sector has habits nobody checks any more. I write them down and test them one at a time before I build on them.' },
      { title: 'Cut first, then automate', text: 'First I remove the steps nobody needs. What is left runs on fixed rules, with AI for the conversations. A person still decides prices, discounts and refunds.' },
      { title: 'Set the stop number early', text: 'I write down the result that would prove me wrong before I build anything. If it comes up, I stop, and no more money goes in.' },
    ],
  },
  proof: {
    title: 'What came out of it',
    text: 'I have built assistants that answer customers on WhatsApp and Instagram in Arabic and English, and dashboards for real estate, construction, retail, dental clinics, car workshops and air conditioning. Supply Flow turns a food distributor’s WhatsApp messages into confirmed orders.',
    figures: [
      { value: '241/242', text: 'enquiries answered by the assistant I built for BizBay, June to August 2026, with a median reply time of 2 seconds' },
      { value: '840', text: 'automated tests guarding Supply Flow' },
      { value: '71', text: 'business decisions written down since July 2026, so I can check my own judgement' },
    ],
  },
  next: {
    title: 'Backing a sector, or running one?',
    text: 'Tell me how it works today and I will show you where I would look first.',
    link: { label: 'Get in touch', href: '#contact' },
  },
};
