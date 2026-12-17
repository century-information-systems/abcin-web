/**
 * ABCIN's governing-body affiliations, shared by the landing page summary
 * cards and the About Us page so both stay factually and visually in sync.
 */
export interface Affiliation {
  short: string;
  name: string;
  role: string;
  description: string;
  website: string;
  /** Bundled logo under /public/images/affiliations. */
  logo: string;
}

export const AFFILIATIONS: Affiliation[] = [
  {
    short: 'BFN',
    name: 'Badminton Federation of Nigeria',
    role: 'National governing body',
    description:
      'The national body overseeing badminton in Nigeria, sanctioning championships, developing coaches and selecting national teams. ABCIN works with the BFN to align club competition with national standards and player pathways.',
    website: 'https://badmintonnigeria.org/',
    logo: '/images/affiliations/bfn.jpg',
  },
  {
    short: 'BWF',
    name: 'Badminton World Federation',
    role: 'World governing body',
    description:
      'The international federation that sets the Laws of Badminton, publishes world rankings and stages the BWF World Tour and Olympic badminton. ABCIN follows BWF competition and ranking standards across its events.',
    website: 'https://bwfbadminton.com/',
    logo: '/images/affiliations/bwf.svg',
  },
  {
    short: 'BCA',
    name: 'Badminton Confederation of Africa',
    role: 'Continental governing body',
    description:
      'The continental body uniting Africa’s national badminton federations through the African Championships, continental circuit and regional development programmes that open pathways for Nigerian clubs and players.',
    website: 'https://badmintonafrica.com/',
    logo: '/images/affiliations/bca.svg',
  },
];
