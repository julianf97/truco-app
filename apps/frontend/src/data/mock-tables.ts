export type AvatarKind = 'photo' | 'default' | 'initials';

export interface MockPlayer {
  username: string;
  avatarKind: AvatarKind;
  photoUrl?: string;
  color?: string;
}

export type TableStatus = 'available' | 'playing';
export type TableMode = '1 vs. 1' | '2 vs. 2' | '3 vs. 3';

export interface MockTable {
  id: string;
  host: MockPlayer;
  players: MockPlayer[];
  capacity: 2 | 4 | 6;
  mode: TableMode;
  points: 15 | 30;
  turnSeconds: 15 | 20 | 30;
  flor: boolean;
  status: TableStatus;
  privacy: 'Pública' | 'Privada';
}

const players: Record<string, MockPlayer> = {
  el_matero: {
    username: 'el_matero',
    avatarKind: 'photo',
    photoUrl: 'https://i.pravatar.cc/160?img=12',
  },
  Facu87: { username: 'Facu87', avatarKind: 'default' },
  gaucho_sur: {
    username: 'gaucho_sur',
    avatarKind: 'initials',
    color: '#a65d42',
  },
  Martin_1995: {
    username: 'Martin_1995',
    avatarKind: 'photo',
    photoUrl: 'https://i.pravatar.cc/160?img=14',
  },
  nacho10: { username: 'nacho10', avatarKind: 'default' },
  SofiRosario: {
    username: 'SofiRosario',
    avatarKind: 'photo',
    photoUrl: 'https://i.pravatar.cc/160?img=47',
  },
  el_ancho: { username: 'el_ancho', avatarKind: 'initials', color: '#537d84' },
  NicoSN: {
    username: 'NicoSN',
    avatarKind: 'photo',
    photoUrl: 'https://i.pravatar.cc/160?img=11',
  },
  truquero22: { username: 'truquero22', avatarKind: 'default' },
  Agus98: { username: 'Agus98', avatarKind: 'initials', color: '#7569a8' },
  Lucho23: {
    username: 'Lucho23',
    avatarKind: 'photo',
    photoUrl: 'https://i.pravatar.cc/160?img=8',
  },
  Tucu_truco: { username: 'Tucu_truco', avatarKind: 'default' },
  LaMorocha: {
    username: 'LaMorocha',
    avatarKind: 'photo',
    photoUrl: 'https://i.pravatar.cc/160?img=49',
  },
  Pato_acevedo: {
    username: 'Pato_acevedo',
    avatarKind: 'initials',
    color: '#a27d36',
  },
  Cordobes_73: { username: 'Cordobes_73', avatarKind: 'default' },
  Cami_del_sur: {
    username: 'Cami_del_sur',
    avatarKind: 'photo',
    photoUrl: 'https://i.pravatar.cc/160?img=44',
  },
  ElTano: { username: 'ElTano', avatarKind: 'initials', color: '#4d7664' },
  MicaB: {
    username: 'MicaB',
    avatarKind: 'photo',
    photoUrl: 'https://i.pravatar.cc/160?img=32',
  },
  Rulo_88: { username: 'Rulo_88', avatarKind: 'default' },
  Chino_Arg: {
    username: 'Chino_Arg',
    avatarKind: 'initials',
    color: '#80644d',
  },
  Vale_truco: {
    username: 'Vale_truco',
    avatarKind: 'photo',
    photoUrl: 'https://i.pravatar.cc/160?img=45',
  },
  ElPampa: { username: 'ElPampa', avatarKind: 'default' },
  Juani_R: { username: 'Juani_R', avatarKind: 'initials', color: '#4d6390' },
  Tati_23: {
    username: 'Tati_23',
    avatarKind: 'photo',
    photoUrl: 'https://i.pravatar.cc/160?img=28',
  },
};

const p = (username: string) => players[username];
const table = (
  id: string,
  host: string,
  occupants: string[],
  capacity: 2 | 4 | 6,
  points: 15 | 30,
  turnSeconds: 15 | 20 | 30,
  flor: boolean,
  status: TableStatus = 'available',
  privacy: 'Pública' | 'Privada' = 'Pública',
): MockTable => ({
  id,
  host: p(host),
  players: occupants.map(p),
  capacity,
  mode: capacity === 2 ? '1 vs. 1' : capacity === 4 ? '2 vs. 2' : '3 vs. 3',
  points,
  turnSeconds,
  flor,
  status,
  privacy,
});

export const mockTables: MockTable[] = [
  table('mesa-001', 'el_matero', ['el_matero'], 2, 15, 20, true),
  table('mesa-002', 'Facu87', ['Facu87', 'gaucho_sur'], 4, 30, 30, false),
  table(
    'mesa-003',
    'Martin_1995',
    ['Martin_1995', 'nacho10', 'SofiRosario'],
    4,
    15,
    20,
    true,
  ),
  table(
    'mesa-004',
    'el_ancho',
    ['el_ancho', 'NicoSN', 'truquero22', 'Agus98'],
    6,
    30,
    15,
    false,
  ),
  table('mesa-005', 'Lucho23', ['Lucho23'], 2, 30, 20, false),
  table('mesa-006', 'Tucu_truco', ['Tucu_truco', 'LaMorocha'], 4, 15, 30, true),
  table(
    'mesa-007',
    'Pato_acevedo',
    ['Pato_acevedo', 'Cordobes_73', 'Cami_del_sur'],
    6,
    30,
    20,
    true,
  ),
  table('mesa-008', 'ElTano', ['ElTano'], 4, 15, 15, false),
  table('mesa-009', 'MicaB', ['MicaB', 'Rulo_88'], 2, 30, 30, true),
  table('mesa-010', 'Chino_Arg', ['Chino_Arg', 'Vale_truco'], 4, 15, 20, false),
  table(
    'mesa-011',
    'ElPampa',
    ['ElPampa', 'Juani_R', 'Tati_23'],
    6,
    30,
    15,
    true,
  ),
  table(
    'mesa-012',
    'gaucho_sur',
    ['gaucho_sur'],
    2,
    15,
    30,
    false,
    'available',
    'Privada',
  ),
  table(
    'mesa-013',
    'NicoSN',
    ['NicoSN', 'el_matero'],
    2,
    15,
    20,
    true,
    'playing',
  ),
  table(
    'mesa-014',
    'SofiRosario',
    ['SofiRosario', 'Martin_1995', 'Agus98', 'ElTano'],
    4,
    30,
    30,
    false,
    'playing',
  ),
  table(
    'mesa-015',
    'truquero22',
    ['truquero22', 'nacho10', 'Pato_acevedo', 'MicaB'],
    6,
    15,
    15,
    true,
    'playing',
  ),
  table(
    'mesa-016',
    'Facu87',
    ['Facu87', 'Cami_del_sur'],
    4,
    30,
    20,
    false,
    'playing',
  ),
  table(
    'mesa-017',
    'LaMorocha',
    ['LaMorocha', 'Lucho23'],
    2,
    30,
    30,
    true,
    'playing',
  ),
  table(
    'mesa-018',
    'Cordobes_73',
    ['Cordobes_73', 'ElPampa', 'Tati_23', 'Juani_R'],
    6,
    15,
    20,
    false,
    'playing',
  ),
  table(
    'mesa-019',
    'Rulo_88',
    ['Rulo_88', 'Chino_Arg', 'Vale_truco'],
    4,
    15,
    20,
    true,
    'playing',
  ),
  table(
    'mesa-020',
    'Tucu_truco',
    ['Tucu_truco', 'el_ancho'],
    2,
    30,
    15,
    false,
    'playing',
  ),
  table(
    'mesa-021',
    'Martin_1995',
    ['Martin_1995', 'ElTano', 'MicaB', 'Pato_acevedo', 'Cami_del_sur'],
    6,
    30,
    30,
    true,
    'playing',
  ),
  table(
    'mesa-022',
    'nacho10',
    ['nacho10', 'Agus98'],
    4,
    15,
    15,
    false,
    'playing',
  ),
  table(
    'mesa-023',
    'el_matero',
    ['el_matero', 'SofiRosario'],
    2,
    30,
    20,
    true,
    'playing',
  ),
  table(
    'mesa-024',
    'Vale_truco',
    ['Vale_truco', 'Juani_R', 'Rulo_88', 'NicoSN', 'Tati_23'],
    6,
    15,
    30,
    false,
    'playing',
  ),
];
