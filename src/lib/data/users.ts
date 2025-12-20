import { User } from '../types';

/**
 * 25 Users with diverse roles and vectors
 * Vector dimensions: [Business, Creative, Nightlife, Wellness, Hospitality]
 *
 * Role distribution:
 * - 5 Tech/Business (Founders, VCs, Engineers)
 * - 5 Creative (Artists, Designers, Directors)
 * - 4 Hospitality (Chefs, Restaurateurs)
 * - 4 Wellness (Trainers, Athletes)
 * - 3 Entertainment (Musicians, DJs)
 * - 2 Finance (Bankers, Traders)
 * - 2 Cold start users (empty pastEventCategories)
 *
 * Location distribution: NYC (14), LA (11) - concentrated for better score distribution
 * with some cross-domain interest vectors to create medium scores
 */
export const USERS: User[] = [
  // ============ TECH/BUSINESS (5 users) ============
  {
    id: 'u1',
    name: 'Marcus Chen',
    role: 'Series A Founder',
    location: 'NYC',
    bio: 'Building the future of fintech. Previously at Goldman Sachs. YC W21.',
    pastEventCategories: ['Business', 'Tech'],
    vector: [0.95, 0.15, 0.10, 0.20, 0.15],
  },
  {
    id: 'u2',
    name: 'Alexandra Petrova',
    role: 'Venture Capital Partner',
    location: 'NYC',
    bio: 'Partner at Sequoia focused on consumer and enterprise SaaS.',
    pastEventCategories: ['Business', 'Tech'],
    vector: [0.92, 0.20, 0.15, 0.18, 0.12],
  },
  {
    id: 'u3',
    name: 'David Kim',
    role: 'Tech CEO',
    location: 'NYC',
    bio: 'CEO of a Series B AI startup. Ex-Google, Stanford CS.',
    pastEventCategories: ['Business', 'Tech', 'Wellness'],
    vector: [0.88, 0.25, 0.20, 0.35, 0.10],
  },
  {
    id: 'u4',
    name: 'Sarah Mitchell',
    role: 'Angel Investor',
    location: 'LA',
    bio: 'Early-stage investor, 50+ portfolio companies. Forbes 30 under 30.',
    pastEventCategories: ['Business'],
    vector: [0.85, 0.35, 0.30, 0.25, 0.20],
  },
  {
    id: 'u5',
    name: 'James Liu',
    role: 'Software Engineer',
    location: 'LA',
    bio: 'Staff engineer at Stripe. Open source contributor.',
    pastEventCategories: ['Tech'],
    vector: [0.75, 0.40, 0.35, 0.30, 0.20],
  },

  // ============ CREATIVE (5 users) ============
  {
    id: 'u6',
    name: 'Sofia Laurent',
    role: 'Fashion Designer',
    location: 'NYC',
    bio: 'Creative director at major fashion house. CFDA award winner.',
    pastEventCategories: ['Art', 'Creative', 'Nightlife'],
    vector: [0.25, 0.95, 0.70, 0.25, 0.30],
  },
  {
    id: 'u7',
    name: 'Elena Rodriguez',
    role: 'Contemporary Artist',
    location: 'LA',
    bio: 'Mixed media artist exhibited at Art Basel and Frieze.',
    pastEventCategories: ['Art', 'Creative'],
    vector: [0.20, 0.92, 0.55, 0.30, 0.25],
  },
  {
    id: 'u8',
    name: 'Michael Torres',
    role: 'Film Director',
    location: 'LA',
    bio: 'Independent filmmaker, Sundance selection. Music video director.',
    pastEventCategories: ['Creative', 'Art', 'Nightlife'],
    vector: [0.30, 0.88, 0.65, 0.20, 0.25],
  },
  {
    id: 'u9',
    name: 'Yuki Tanaka',
    role: 'Photographer',
    location: 'NYC',
    bio: 'Fashion and portrait photographer. Vogue, Elle, Harper\'s Bazaar.',
    pastEventCategories: ['Art', 'Creative'],
    vector: [0.35, 0.85, 0.50, 0.30, 0.35],
  },
  {
    id: 'u10',
    name: 'Lucas Bernard',
    role: 'Art Director',
    location: 'LA',
    bio: 'Creative lead at luxury brand. Art collector and curator.',
    pastEventCategories: ['Art', 'Creative', 'Hospitality'],
    vector: [0.40, 0.90, 0.45, 0.25, 0.45],
  },

  // ============ HOSPITALITY (4 users) ============
  {
    id: 'u11',
    name: 'Chef Daniel Park',
    role: 'Executive Chef',
    location: 'NYC',
    bio: 'Michelin-starred chef with restaurants in NYC and Tokyo.',
    pastEventCategories: ['Hospitality', 'Food'],
    vector: [0.35, 0.40, 0.25, 0.30, 0.95],
  },
  {
    id: 'u12',
    name: 'Isabella Romano',
    role: 'Restaurateur',
    location: 'LA',
    bio: 'Owner of five acclaimed restaurants across California.',
    pastEventCategories: ['Hospitality', 'Business'],
    vector: [0.50, 0.35, 0.35, 0.25, 0.90],
  },
  {
    id: 'u13',
    name: 'Thomas Wright',
    role: 'Culinary Director',
    location: 'LA',
    bio: 'Oversees culinary programs for hotel group. James Beard nominee.',
    pastEventCategories: ['Hospitality', 'Wellness'],
    vector: [0.40, 0.35, 0.25, 0.45, 0.88],
  },
  {
    id: 'u14',
    name: 'Marie Dubois',
    role: 'Sommelier',
    location: 'NYC',
    bio: 'Master sommelier. Wine director at top NYC restaurants.',
    pastEventCategories: ['Hospitality', 'Art'],
    vector: [0.35, 0.50, 0.40, 0.25, 0.85],
  },

  // ============ WELLNESS (4 users) ============
  {
    id: 'u15',
    name: 'Jordan Rivera',
    role: 'Fitness Trainer',
    location: 'LA',
    bio: 'Celebrity trainer, wellness entrepreneur. 2M Instagram followers.',
    pastEventCategories: ['Wellness', 'Lifestyle'],
    vector: [0.35, 0.35, 0.35, 0.95, 0.30],
  },
  {
    id: 'u16',
    name: 'Aisha Johnson',
    role: 'Professional Athlete',
    location: 'NYC',
    bio: 'Olympic medalist, now wellness advocate and speaker.',
    pastEventCategories: ['Wellness', 'Business'],
    vector: [0.45, 0.30, 0.30, 0.92, 0.25],
  },
  {
    id: 'u17',
    name: 'Ryan Cooper',
    role: 'Yoga Instructor',
    location: 'LA',
    bio: 'Founder of boutique yoga studio chain. Meditation teacher.',
    pastEventCategories: ['Wellness'],
    vector: [0.30, 0.45, 0.25, 0.88, 0.35],
  },
  {
    id: 'u18',
    name: 'Dr. Nina Patel',
    role: 'Health Coach',
    location: 'NYC',
    bio: 'Integrative health practitioner. Author of wellness bestseller.',
    pastEventCategories: ['Wellness', 'Business'],
    vector: [0.50, 0.35, 0.25, 0.85, 0.35],
  },

  // ============ ENTERTAINMENT (3 users) ============
  {
    id: 'u19',
    name: 'DJ Marcus',
    role: 'DJ & Producer',
    location: 'NYC',
    bio: 'Resident DJ at top NYC clubs. Electronic music producer.',
    pastEventCategories: ['Nightlife', 'Creative'],
    vector: [0.20, 0.55, 0.95, 0.20, 0.35],
  },
  {
    id: 'u20',
    name: 'Zara Williams',
    role: 'Musician',
    location: 'LA',
    bio: 'Grammy-nominated R&B artist. Songwriter and performer.',
    pastEventCategories: ['Nightlife', 'Creative', 'Art'],
    vector: [0.25, 0.70, 0.88, 0.25, 0.30],
  },
  {
    id: 'u21',
    name: 'Carlos Mendez',
    role: 'Nightclub Owner',
    location: 'NYC',
    bio: 'Owner of exclusive NYC nightlife venues. Events promoter.',
    pastEventCategories: ['Nightlife', 'Hospitality', 'Business'],
    vector: [0.55, 0.45, 0.92, 0.20, 0.55],
  },

  // ============ FINANCE (2 users) ============
  {
    id: 'u22',
    name: 'William Hayes',
    role: 'Investment Banker',
    location: 'NYC',
    bio: 'Managing Director at Goldman Sachs. M&A specialist.',
    pastEventCategories: ['Business'],
    vector: [0.90, 0.20, 0.35, 0.30, 0.25],
  },
  {
    id: 'u23',
    name: 'Priya Sharma',
    role: 'Hedge Fund Manager',
    location: 'NYC',
    bio: 'Partner at top hedge fund. Quantitative trading background.',
    pastEventCategories: ['Business', 'Tech'],
    vector: [0.88, 0.25, 0.30, 0.35, 0.20],
  },

  // ============ COLD START USERS (2 users) ============
  {
    id: 'u24',
    name: 'Emma Thompson',
    role: 'Graduate Student',
    location: 'NYC',
    bio: 'MBA candidate at Columbia. Career changer from teaching.',
    pastEventCategories: [],
    vector: [0.55, 0.55, 0.45, 0.50, 0.45],
  },
  {
    id: 'u25',
    name: 'Alex Reyes',
    role: 'Recent Graduate',
    location: 'LA',
    bio: 'Just finished university, exploring career options in creative industries.',
    pastEventCategories: [],
    vector: [0.45, 0.65, 0.55, 0.40, 0.35],
  },
];

export const getUserById = (id: string) => USERS.find(u => u.id === id);
export const getAllUsers = () => USERS;
