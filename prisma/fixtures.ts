export interface DemoCard {
  cardCode: string;
  name: string;
  // Each number is a run of stamps. A redemption separates adjacent runs.
  // For example, [8, 2] means eight stamps, one redemption, then two stamps.
  stampRuns: [number, ...number[]];
}

interface DemoBusiness {
  slug: string;
  name: string;
  rewardName: string;
  stampsRequired: number;
  cards: DemoCard[];
}

export const businesses: DemoBusiness[] = [
  {
    slug: 'bruma-coffee',
    name: 'Bruma Coffee',
    rewardName: 'Café gratis',
    stampsRequired: 8,
    cards: [
      { cardCode: 'BRU-001', name: 'Ana García', stampRuns: [7] },
      { cardCode: 'BRU-002', name: 'Marcos Ruiz', stampRuns: [8] },
      { cardCode: 'BRU-003', name: 'Lucía Pérez', stampRuns: [3] },
      { cardCode: 'BRU-004', name: 'Daniel Martín', stampRuns: [0] },
      { cardCode: 'BRU-005', name: 'Sara López', stampRuns: [16] },
      { cardCode: 'BRU-006', name: 'Pablo Díaz', stampRuns: [8, 2] },
      { cardCode: 'BRU-007', name: 'Julia Romero', stampRuns: [4] },
      { cardCode: 'BRU-008', name: 'Mateo Santos', stampRuns: [9, 7, 1] },
      { cardCode: 'BRU-009', name: 'Alba López', stampRuns: [6] },
      { cardCode: 'BRU-010', name: 'Leo Ramos', stampRuns: [1] },
      { cardCode: 'BRU-011', name: 'Valeria Costa', stampRuns: [8, 0] },
      { cardCode: 'BRU-012', name: 'Hugo Navarro', stampRuns: [5] },
    ],
  },
  {
    slug: 'studio-ambar',
    name: 'Studio Ámbar',
    rewardName: 'Corte gratis',
    stampsRequired: 5,
    cards: [
      { cardCode: 'AMB-001', name: 'Laura Sánchez', stampRuns: [4] },
      { cardCode: 'AMB-002', name: 'Carlos Vega', stampRuns: [5] },
      { cardCode: 'AMB-003', name: 'Elena Torres', stampRuns: [2] },
      { cardCode: 'AMB-004', name: 'Javier Molina', stampRuns: [0] },
      { cardCode: 'AMB-005', name: 'Marta Gil', stampRuns: [6] },
      { cardCode: 'AMB-006', name: 'Nora Ortiz', stampRuns: [5, 1] },
      { cardCode: 'AMB-007', name: 'Adrián Vidal', stampRuns: [3] },
      { cardCode: 'AMB-008', name: 'Clara Soler', stampRuns: [5, 0] },
      { cardCode: 'AMB-009', name: 'Irene Cano', stampRuns: [1] },
      { cardCode: 'AMB-010', name: 'Mario León', stampRuns: [5, 2] },
    ],
  },
];
