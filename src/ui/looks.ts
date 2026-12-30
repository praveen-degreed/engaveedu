/** The looks of the app. Every colour, font and corner is named here; screens only ask for them. */
export type LookName = 'colour' | 'calm' | 'bold';

/** A filled area and what stands on it. */
export interface Block {
  bg: string;
  ink: string;
  /** a button on it */ button: string;
  onButton: string;
  /** the empty part of a bar */ track: string;
}

export interface Look {
  dark: boolean;
  ground: string;
  card: string;
  /** quiet buttons, and what must stand apart from a card */ soft: string;
  /** boxes to type in */ field: string;
  ink: string;
  sub: string;
  /** links and icons that can be tapped */ accent: string;
  /** the main button, and what is chosen among several */ main: string;
  onMain: string;
  /** the ground of a chosen card */ picked: string;
  line: string;
  edge: string;
  ok: string;
  okBg: string;
  warn: string;
  warnBg: string;
  bad: string;
  badBg: string;
  /** behind the white knob of a switch that is on */ switchOn: string;
  tab: { bg: string; line: string; ink: string; on: string; onInk: string; plus: string; onPlus: string };
  /** the total of the house, and an agreed price */ hero: Block;
  /** the sums of one person */ person: Block;
  /** who to pay next, in turn */ tiles: readonly Block[];
  /** series of a chart, always in this order */ chart: readonly string[];
  font: { regular: string; medium: string; semi: string; bold: string };
  /** titles and big amounts use the bold font; a narrow one is drawn larger */ boldScale: number;
  cardCorner: number;
  /** a corner of this size, or none in a look with square corners */ round: (size: number) => number;
}

const INK = '#14151A';
const WHITE = '#FFFFFF';
const block = (bg: string, ink: string, button = ink, onButton = bg): Block => ({
  bg,
  ink,
  button,
  onButton,
  track: ink === WHITE || ink === '#F3F5F7' ? 'rgba(255,255,255,.26)' : 'rgba(20,21,26,.2)',
});

const light = {
  dark: false,
  ok: '#0B6640',
  okBg: '#DDF6E9',
  warn: '#754900',
  warnBg: '#FFF0CC',
  bad: '#A82D1A',
  badBg: '#FFE4DE',
  chart: ['#257DE0', '#F47230', '#00B894', '#F2A600', '#EE7FAC'],
};
const dark = {
  dark: true,
  ok: '#8FE3BE',
  okBg: '#14382A',
  warn: '#FFD98A',
  warnBg: '#3D2F0A',
  bad: '#FFB4A8',
  badBg: '#47201A',
  chart: ['#338CED', '#E76624', '#00A888', '#D28E05', '#E24D8B'],
};

const COBALT = '#2447D8';
const colour = {
  hero: block(COBALT, WHITE),
  person: block('#FF8A3D', INK),
  tiles: [block('#FF8A3D', INK), block('#5FD3A6', INK), block('#FF9EC4', INK), block('#FFD23F', INK)],
  font: {
    regular: 'BricolageGrotesque_400Regular',
    medium: 'BricolageGrotesque_500Medium',
    semi: 'BricolageGrotesque_600SemiBold',
    bold: 'BricolageGrotesque_800ExtraBold',
  },
  boldScale: 1,
  cardCorner: 26,
  round: (size: number) => size,
};

/** Calm keeps colour for what can be tapped. Everything else is the colour of a card. */
const calm = (card: string, ink: string, main: string, onMain: string) => {
  const plain = block(card, ink, main, onMain);
  return {
    hero: plain,
    person: plain,
    tiles: [plain],
    font: {
      regular: 'Inter_400Regular',
      medium: 'Inter_500Medium',
      semi: 'Inter_600SemiBold',
      bold: 'Inter_700Bold',
    },
    boldScale: 1,
    cardCorner: 22,
    round: (size: number) => size,
  };
};

const ORANGE = '#FF5A26';
const COAL = '#0C0E12';
const FOG = '#F3F5F7';
/** Bold is orange, the opposite of the ground, and the colour of a card, with square corners. */
const bold = (card: string, ink: string, opposite: Block) => ({
  hero: block(ORANGE, COAL),
  person: block(ORANGE, COAL),
  tiles: [opposite, block(card, ink, ORANGE, COAL), block(card, ink, ORANGE, COAL), opposite],
  font: {
    regular: 'Archivo_400Regular',
    medium: 'Archivo_500Medium',
    semi: 'Archivo_600SemiBold',
    bold: 'ArchivoNarrow_700Bold',
  },
  boldScale: 1.2,
  cardCorner: 0,
  round: () => 0,
});

export const LOOKS: Record<LookName, { label: string; light: Look; dark: Look }> = {
  colour: {
    label: 'Colour',
    light: {
      ...light,
      ...colour,
      ground: WHITE,
      card: '#F0F1F4',
      soft: '#E1E3EA',
      field: WHITE,
      ink: INK,
      sub: '#5A5D68',
      accent: COBALT,
      switchOn: '#2447D8',
      main: INK,
      onMain: WHITE,
      picked: '#E3E9FF',
      line: '#DCDEE5',
      edge: '#B4B8C5',
      tab: {
        bg: '#F0F1F4',
        line: '#DCDEE5',
        ink: '#5A5D68',
        on: INK,
        onInk: WHITE,
        plus: COBALT,
        onPlus: WHITE,
      },
    },
    dark: {
      ...dark,
      ...colour,
      ground: '#0F1014',
      card: '#1E2027',
      soft: '#2E313B',
      field: '#0F1014',
      ink: '#F6F6F8',
      sub: '#B4B6C0',
      accent: '#AFC0FF',
      switchOn: '#5B78F0',
      main: '#F6F6F8',
      onMain: '#0F1014',
      picked: '#26305C',
      line: '#343741',
      edge: '#5A5E6C',
      tab: {
        bg: '#1E2027',
        line: '#343741',
        ink: '#B4B6C0',
        on: '#F6F6F8',
        onInk: '#0F1014',
        plus: COBALT,
        onPlus: WHITE,
      },
    },
  },
  calm: {
    label: 'Calm',
    light: {
      ...light,
      ...calm(WHITE, '#111114', '#3D45D6', WHITE),
      ground: '#F2F2F7',
      card: WHITE,
      soft: '#E6E7F1',
      field: WHITE,
      ink: '#111114',
      sub: '#5F5F68',
      accent: '#3D45D6',
      switchOn: '#3D45D6',
      main: '#3D45D6',
      onMain: WHITE,
      picked: '#E6E8FF',
      line: '#E3E3E9',
      edge: '#B9BAC6',
      tab: {
        bg: WHITE,
        line: '#E3E3E9',
        ink: '#5F5F68',
        on: '#E6E8FF',
        onInk: '#3D45D6',
        plus: '#3D45D6',
        onPlus: WHITE,
      },
    },
    dark: {
      ...dark,
      ...calm('#1C1C1F', WHITE, '#A9B4FF', '#0B1040'),
      ground: '#000000',
      card: '#1C1C1F',
      soft: '#2F2F36',
      field: '#000000',
      ink: WHITE,
      sub: '#A5A5AE',
      accent: '#A9B4FF',
      switchOn: '#6A76F0',
      main: '#A9B4FF',
      onMain: '#0B1040',
      picked: '#262A4A',
      line: '#38383D',
      edge: '#5C5C66',
      tab: {
        bg: '#1C1C1F',
        line: '#38383D',
        ink: '#A5A5AE',
        on: '#262A4A',
        onInk: '#A9B4FF',
        plus: '#A9B4FF',
        onPlus: '#0B1040',
      },
    },
  },
  bold: {
    label: 'Bold',
    light: {
      ...light,
      ...bold('#DCE1E7', COAL, block(COAL, FOG)),
      ground: '#EDF0F3',
      card: '#DCE1E7',
      soft: '#C6CED7',
      field: '#F7F9FA',
      ink: COAL,
      sub: '#4C535C',
      accent: '#A02A04',
      switchOn: '#C73A0A',
      main: ORANGE,
      onMain: COAL,
      picked: '#FFD9CC',
      line: '#BCC4CD',
      edge: '#8E98A3',
      tab: { bg: COAL, line: COAL, ink: '#C9CED6', on: ORANGE, onInk: COAL, plus: FOG, onPlus: COAL },
    },
    dark: {
      ...dark,
      ...bold('#1D2026', FOG, block(FOG, COAL)),
      ground: COAL,
      card: '#1D2026',
      soft: '#30353F',
      field: COAL,
      ink: FOG,
      sub: '#A7ADB6',
      accent: '#FF7D52',
      switchOn: '#D9430F',
      main: ORANGE,
      onMain: COAL,
      picked: '#3D1B10',
      line: '#363B45',
      edge: '#626A76',
      tab: { bg: '#1D2026', line: '#1D2026', ink: '#C9CED6', on: ORANGE, onInk: COAL, plus: FOG, onPlus: COAL },
    },
  },
};

/** Receipts and statements go to other people, so they are the same white paper in every look. */
export const PAPER: Look = LOOKS.calm.light;
/** The dark band across the top of a receipt or statement. */
export const PAPER_BAND = { bg: '#0F2350', ink: WHITE, sub: '#C3D2F3' };
