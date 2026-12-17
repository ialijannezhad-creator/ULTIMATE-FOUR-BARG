import {SpriteConfig} from './utils/helper';

/**
 * Configuration for Four Barg Ultimate (1v1 Offline Portrait Edition).
 */
export const CONFIG = {
  // Core Game Metadata
  title: {
    value: 'Four Barg Ultimate',
    type: 'string',
    label: 'Game Title',
    group: 'GAME',
  },
  playerSprite: {
    value: undefined as SpriteConfig | undefined,
    type: 'sprite',
    label: 'Player Sprite',
    group: 'Visuals',
  },
  baseCanvasWidth: {
    value: 720,
    type: 'number',
    label: 'Base FX Canvas Width',
    group: 'GAME',
  },
  baseCanvasHeight: {
    value: 1280,
    type: 'number',
    label: 'Base FX Canvas Height',
    group: 'GAME',
  },

  // System Constants
  targetFPS: {
    value: 60,
    type: 'number',
    label: 'Target FPS',
    group: 'SYSTEM',
  },
  stepMs: {
    value: 1000 / 60,
    type: 'number',
    label: 'Step MS',
    group: 'SYSTEM',
  },
  maxSubSteps: {
    value: 5,
    type: 'number',
    label: 'Max Sub Steps',
    group: 'SYSTEM',
  },

  // Four Barg Rules (tunable in Playground & Custom Game)
  targetWinningScore: {
    value: 62,
    type: 'number',
    label: 'Target Winning Score',
    group: 'Rules',
  },
  soorPoints: {
    value: 5,
    type: 'number',
    label: 'Soor Bonus Points',
    group: 'Rules',
  },
  clubsMajorityPoints: {
    value: 7,
    type: 'number',
    label: 'Clubs Majority Points',
    group: 'Rules',
  },
  tenDiamondsPoints: {
    value: 3,
    type: 'number',
    label: '10 of Diamonds Points',
    group: 'Rules',
  },
  twoClubsPoints: {
    value: 2,
    type: 'number',
    label: '2 of Clubs Points',
    group: 'Rules',
  },
  jackTakesAll: {
    value: false,
    type: 'boolean',
    label: 'Jack Captures Face Cards',
    group: 'Rules',
  },
  allowLastHandSoor: {
    value: false,
    type: 'boolean',
    label: 'Allow Last-Hand Soor',
    group: 'Rules',
  },
  cpuThinkDelayMs: {
    value: 650,
    type: 'number',
    label: 'CPU Think Delay (ms)',
    group: 'Rules',
  },
  showSumHintsDefault: {
    value: true,
    type: 'boolean',
    label: 'Show 11-Sum Visual Guides',
    group: 'Rules',
  },

  // Theme Palette
  backgroundColor: {
    value: '#0a1914',
    type: 'color',
    label: 'Background Color',
    group: 'THEME',
  },
  primaryColor: {
    value: '#d4a84b',
    type: 'color',
    label: 'Primary Gold Accent',
    group: 'THEME',
  },
  fontFamily: {
    value: 'Georgia, "Palatino Linotype", "Book Antiqua", "Times New Roman", serif',
    type: 'string',
    label: 'Font Family',
    group: 'THEME',
  },

  // Audio Defaults
  defaultMusicVolume: {
    value: 0.45,
    type: 'number',
    label: 'Default Music Volume',
    group: 'AUDIO',
  },
  defaultSfxVolume: {
    value: 0.65,
    type: 'number',
    label: 'Default SFX Volume',
    group: 'AUDIO',
  },

  // Asset Dimensions & Aspect Ratios (verified via read_assets_metadata)
  assetBgAspectRatio: {
    value: 1.0, // 1024 / 1024
    type: 'number',
    label: 'Room Background Aspect Ratio',
    group: 'ASSETS',
  },
  assetLogoAspectRatio: {
    value: 1.0016, // 621 / 620
    type: 'number',
    label: 'Royal Crest Aspect Ratio',
    group: 'ASSETS',
  },
  assetTableAspectRatio: {
    value: 1.003, // ~1:1 square rounded tables
    type: 'number',
    label: 'Table Surface Aspect Ratio',
    group: 'ASSETS',
  },
  assetCardBackRoyalAspectRatio: {
    value: 0.722, // 587 / 813
    type: 'number',
    label: 'Royal Gold Card Back Aspect Ratio',
    group: 'ASSETS',
  },
  assetCardBackCarpetAspectRatio: {
    value: 0.672, // 500 / 744
    type: 'number',
    label: 'Persian Carpet Card Back Aspect Ratio',
    group: 'ASSETS',
  },
  assetSoorSize: {
    value: 240,
    type: 'number',
    label: 'Soor Medallion Draw Size',
    group: 'ASSETS',
  },
};

// Merge customized config values if present (injected by Playground)
const {playgroundConfig} = globalThis as {
  playgroundConfig?: Record<string, unknown>;
};
if (playgroundConfig) {
  for (const [key, value] of Object.entries(playgroundConfig)) {
    if (key in CONFIG) {
      Object.assign(CONFIG[key as keyof typeof CONFIG], {value});
    }
  }
}

export type ConfigKey = keyof typeof CONFIG;

export function getConfig<K extends ConfigKey>(
  key: K,
): (typeof CONFIG)[K]['value'] {
  return CONFIG[key].value;
}

export const PRESETS = {};

// 100% Offline Local Font Stacks (Zero external CDN requests!)
export const THEME = {
  bgDeep: '#071410',
  emeraldDark: '#0b2920',
  emeraldMid: '#114232',
  burgundyDark: '#3f0e1c',
  navyDark: '#0c162b',
  goldLight: '#f6d884',
  goldMain: '#d4a84b',
  goldDim: '#8e6c28',
  ivoryCard: '#fcf8ee',
  crimsonSuit: '#b91c1c',
  inkSuit: '#18181b',
  fontDisplay:
    'Georgia, "Palatino Linotype", "Book Antiqua", "Times New Roman", "Tahoma", serif',
  fontUi:
    'system-ui, -apple-system, "Segoe UI", Roboto, Tahoma, "Noto Naskh Arabic", sans-serif',
};

export const BACKGROUND_MUSIC_PATH = 'assets/audio/bgm_royal_parlor.mp3';

/**
 * Lightweight core preload manifest for fast Galaxy A12 startup & low RAM.
 * Room backgrounds, table surfaces, and optional avatars lazy-load on demand!
 */
export const CORE_ASSETS_MANIFEST: Record<string, string> = {
  ui_game_logo: 'assets/images/ui_game_logo.png',
  fx_soor_medallion_other: 'assets/images/fx_soor_medallion_other.png',
};

export interface EnvironmentTheme {
  id: string;
  nameEn: string;
  nameFa: string;
  assetPath: string;
  swatch: string;
  gradient: [string, string, string];
  borderGold: string;
}

// All 12 Dedicated Local 1:1 Room Backgrounds
export const ENVIRONMENT_THEMES: EnvironmentTheme[] = [
  {
    id: 'persian_palace',
    nameEn: 'Persian Royal Palace',
    nameFa: 'کاخ سلطنتی پارسی',
    assetPath: 'assets/images/bg_persian_palace.png',
    swatch: '#0e352a',
    gradient: ['#0b2d23', '#071c16', '#04110d'],
    borderGold: '#d4a84b',
  },
  {
    id: 'traditional_room',
    nameEn: 'Traditional Persian Room',
    nameFa: 'اتاق سنتی ایرانی',
    assetPath: 'assets/images/bg_traditional_room.png',
    swatch: '#3d2516',
    gradient: ['#3d2516', '#24140b', '#140a05'],
    borderGold: '#c89b3c',
  },
  {
    id: 'luxury_library',
    nameEn: 'Dark Luxury Library',
    nameFa: 'کتابخانه لوکس تاریک',
    assetPath: 'assets/images/bg_luxury_library.png',
    swatch: '#281812',
    gradient: ['#2b1912', '#170d09', '#0c0604'],
    borderGold: '#b88c38',
  },
  {
    id: 'candlelit_room',
    nameEn: 'Warm Candlelit Room',
    nameFa: 'اتاق شمع‌آجین گرم',
    assetPath: 'assets/images/bg_candlelit_room.png',
    swatch: '#4a1220',
    gradient: ['#4b1322', '#290811', '#140308'],
    borderGold: '#e2b454',
  },
  {
    id: 'emerald_hall',
    nameEn: 'Emerald Royal Hall',
    nameFa: 'تالار زمردین شاهانه',
    assetPath: 'assets/images/bg_emerald_hall.png',
    swatch: '#0d4030',
    gradient: ['#114b38', '#08271d', '#04140f'],
    borderGold: '#dfb556',
  },
  {
    id: 'burgundy_velvet',
    nameEn: 'Burgundy Velvet Room',
    nameFa: 'اتاق مخمل زرشکی',
    assetPath: 'assets/images/bg_burgundy_velvet.png',
    swatch: '#541427',
    gradient: ['#581529', '#310a16', '#19040b'],
    borderGold: '#e3bb62',
  },
  {
    id: 'black_gold_interior',
    nameEn: 'Black & Gold Interior',
    nameFa: 'فضای مشکی و طلایی',
    assetPath: 'assets/images/bg_black_gold_interior.png',
    swatch: '#141418',
    gradient: ['#1c1b20', '#0e0e11', '#060608'],
    borderGold: '#f2cd6d',
  },
  {
    id: 'wooden_card_room',
    nameEn: 'Classic Wooden Card Room',
    nameFa: 'اتاق چوبی کلاسیک',
    assetPath: 'assets/images/bg_classic_wood_room.png',
    swatch: '#462a18',
    gradient: ['#4f301b', '#2e1a0e', '#1a0e07'],
    borderGold: '#cca049',
  },
  {
    id: 'marble_palace',
    nameEn: 'Marble Palace',
    nameFa: 'کاخ مرمرین',
    assetPath: 'assets/images/bg_marble_palace.png',
    swatch: '#4a4e57',
    gradient: ['#3d414a', '#23262c', '#121418'],
    borderGold: '#d8b45c',
  },
  {
    id: 'blue_royal_interior',
    nameEn: 'Blue Royal Interior',
    nameFa: 'تالار لاجوردی شاهانه',
    assetPath: 'assets/images/bg_blue_royal_interior.png',
    swatch: '#0e2242',
    gradient: ['#122b52', '#09172e', '#040b18'],
    borderGold: '#e5be63',
  },
  {
    id: 'minimal_modern',
    nameEn: 'Minimal Modern Room',
    nameFa: 'اتاق مدرن مینیمال',
    assetPath: 'assets/images/bg_minimal_modern.png',
    swatch: '#1c242b',
    gradient: ['#232d36', '#151c22', '#0b0f13'],
    borderGold: '#c9a659',
  },
  {
    id: 'night_garden',
    nameEn: 'Night Garden',
    nameFa: 'باغ شبانه پارسی',
    assetPath: 'assets/images/bg_night_garden.png',
    swatch: '#101b36',
    gradient: ['#12203f', '#0a1226', '#050914'],
    borderGold: '#d6ae55',
  },
];

export interface TableDesign {
  id: string;
  nameEn: string;
  nameFa: string;
  assetPath?: string;
  isLightSurface?: boolean;
  swatch: string;
  primary: string;
  secondary: string;
  trim: string;
  woodRail: string;
  pattern: 'carpet' | 'felt' | 'wood' | 'marble' | 'suits';
}

// 8 Generated 1:1 Table Textures + 4 Distinct Local Rich Finishes
export const TABLE_DESIGNS: TableDesign[] = [
  {
    id: 'emerald_felt',
    nameEn: 'Emerald Green Felt',
    nameFa: 'مخمل سبز زمردی',
    assetPath: 'assets/images/table_emerald_felt.png',
    swatch: '#0f4c36',
    primary: '#0f4c36',
    secondary: '#082b1e',
    trim: '#d4a84b',
    woodRail: '#331d10',
    pattern: 'felt',
  },
  {
    id: 'persian_red_carpet',
    nameEn: 'Persian Red Carpet',
    nameFa: 'فرش قرمز ایرانی',
    assetPath: 'assets/images/table_persian_red_carpet.png',
    swatch: '#6d1624',
    primary: '#6d1624',
    secondary: '#3d0b14',
    trim: '#dfb658',
    woodRail: '#3a1612',
    pattern: 'carpet',
  },
  {
    id: 'persian_blue_carpet',
    nameEn: 'Persian Blue Carpet',
    nameFa: 'فرش آبی فیروزه‌ای',
    assetPath: 'assets/images/table_persian_blue_carpet.png',
    swatch: '#1d4466',
    primary: '#1d4466',
    secondary: '#10283d',
    trim: '#d9b560',
    woodRail: '#1d2433',
    pattern: 'carpet',
  },
  {
    id: 'persian_cream_carpet',
    nameEn: 'Persian Cream Carpet',
    nameFa: 'فرش کرم اصیل',
    assetPath: 'assets/images/table_persian_cream_carpet.png',
    isLightSurface: true,
    swatch: '#8f7856',
    primary: '#7a6345',
    secondary: '#4d3c27',
    trim: '#c99c45',
    woodRail: '#3b2617',
    pattern: 'carpet',
  },
  {
    id: 'black_gold_royal',
    nameEn: 'Black & Gold Royal',
    nameFa: 'میز سلطنتی مشکی طلایی',
    assetPath: 'assets/images/table_black_gold_royal.png',
    swatch: '#15171c',
    primary: '#15171c',
    secondary: '#0a0b0e',
    trim: '#f0c863',
    woodRail: '#18181b',
    pattern: 'carpet',
  },
  {
    id: 'dark_walnut',
    nameEn: 'Dark Walnut Wood',
    nameFa: 'چوب گردوی تیره',
    assetPath: 'assets/images/table_dark_walnut.png',
    swatch: '#3d2517',
    primary: '#3d2517',
    secondary: '#24140b',
    trim: '#c99b44',
    woodRail: '#26140a',
    pattern: 'wood',
  },
  {
    id: 'burgundy_velvet_table',
    nameEn: 'Burgundy Velvet',
    nameFa: 'مخمل زرشکی',
    assetPath: 'assets/images/table_burgundy_velvet.png',
    swatch: '#5c1428',
    primary: '#5c1428',
    secondary: '#360916',
    trim: '#e5bc61',
    woodRail: '#331118',
    pattern: 'felt',
  },
  {
    id: 'white_marble',
    nameEn: 'White Marble',
    nameFa: 'مرمر سفید طلایی',
    assetPath: 'assets/images/table_white_marble.png',
    isLightSurface: true,
    swatch: '#9ca3af',
    primary: '#646b75',
    secondary: '#3e434d',
    trim: '#d6ae55',
    woodRail: '#2c2f36',
    pattern: 'marble',
  },
  {
    id: 'mahogany_wood',
    nameEn: 'Mahogany Wood',
    nameFa: 'چوب ماهون شاهانه',
    swatch: '#521e17',
    primary: '#562018',
    secondary: '#2b0f0b',
    trim: '#d5a448',
    woodRail: '#2e100c',
    pattern: 'wood',
  },
  {
    id: 'black_marble',
    nameEn: 'Black Marble',
    nameFa: 'مرمر سیاه طلایی',
    swatch: '#1b1d22',
    primary: '#1c1e24',
    secondary: '#0d0e12',
    trim: '#deb559',
    woodRail: '#121318',
    pattern: 'marble',
  },
  {
    id: 'four_suit_pattern',
    nameEn: 'Four-Suit Pattern',
    nameFa: 'نقش چهار خال شاهانه',
    swatch: '#13353e',
    primary: '#143842',
    secondary: '#091c22',
    trim: '#e4be64',
    woodRail: '#15252b',
    pattern: 'suits',
  },
  {
    id: 'classic_green_table',
    nameEn: 'Classic Green Card Table',
    nameFa: 'میز سبز کلاسیک',
    swatch: '#185432',
    primary: '#175432',
    secondary: '#0c301c',
    trim: '#c9a14a',
    woodRail: '#2f1b0e',
    pattern: 'felt',
  },
];

export interface CardBackDesign {
  id: string;
  nameEn: string;
  nameFa: string;
  assetKey?: string;
  bgClass: string;
  borderHex: string;
  accentHex: string;
  motif: string;
}

export const CARD_BACK_DESIGNS: CardBackDesign[] = [
  {
    id: 'royal_ultimate',
    nameEn: 'Four Barg Ultimate',
    nameFa: 'طرح ویژه چهار برگ',
    assetKey: 'cardback_royal_gold',
    bgClass: 'from-slate-950 via-indigo-950 to-rose-950',
    borderHex: '#e6be60',
    accentHex: '#f6d884',
    motif: '✦',
  },
  {
    id: 'persian_carpet',
    nameEn: 'Persian Carpet',
    nameFa: 'فرش سنتی ایرانی',
    assetKey: 'cardback_persian_carpet',
    bgClass: 'from-red-950 via-rose-900 to-amber-950',
    borderHex: '#dfba64',
    accentHex: '#f5d996',
    motif: '❖',
  },
  {
    id: 'royal_blue_gold',
    nameEn: 'Royal Blue & Gold',
    nameFa: 'لاجوردی و طلایی',
    bgClass: 'from-blue-950 via-indigo-950 to-slate-950',
    borderHex: '#e8c266',
    accentHex: '#fde08d',
    motif: '✧',
  },
  {
    id: 'burgundy_gold',
    nameEn: 'Burgundy & Gold',
    nameFa: 'زرشکی و طلایی',
    bgClass: 'from-rose-950 via-red-950 to-stone-950',
    borderHex: '#dfb559',
    accentHex: '#f8d77f',
    motif: '⚜',
  },
  {
    id: 'black_gold',
    nameEn: 'Obsidian & Gold',
    nameFa: 'مشکی و طلایی',
    bgClass: 'from-zinc-950 via-neutral-900 to-stone-950',
    borderHex: '#f1ca68',
    accentHex: '#fce093',
    motif: '◈',
  },
  {
    id: 'geometric_persian',
    nameEn: 'Geometric Persian',
    nameFa: 'گره‌چینی ایرانی',
    bgClass: 'from-teal-950 via-emerald-950 to-cyan-950',
    borderHex: '#d9b45a',
    accentHex: '#f2d382',
    motif: '✺',
  },
  {
    id: 'diamond_persian',
    nameEn: 'Royal Diamond',
    nameFa: 'الماس شاهانه',
    bgClass: 'from-amber-950 via-yellow-950 to-stone-950',
    borderHex: '#ecc466',
    accentHex: '#fde69e',
    motif: '♦',
  },
  {
    id: 'four_suit_back',
    nameEn: 'Four-Suit Emblem',
    nameFa: 'نشان چهار خال',
    bgClass: 'from-emerald-950 via-slate-900 to-rose-950',
    borderHex: '#e0b85c',
    accentHex: '#f7d887',
    motif: '♠♥',
  },
  {
    id: 'emerald_back',
    nameEn: 'Emerald Sovereign',
    nameFa: 'زمرد سلطنتی',
    bgClass: 'from-emerald-950 via-green-950 to-teal-950',
    borderHex: '#e2bd64',
    accentHex: '#f6d98a',
    motif: '❋',
  },
  {
    id: 'navy_classic',
    nameEn: 'Navy Classic',
    nameFa: 'سرمه‌ای کلاسیک',
    bgClass: 'from-slate-900 via-blue-950 to-indigo-950',
    borderHex: '#cbb06e',
    accentHex: '#ecd59a',
    motif: '❂',
  },
];

export interface AvatarOptionDef {
  id:
    | 'none'
    | 'avatar_player_noble'
    | 'avatar_partner_vizier'
    | 'avatar_rival_shirin'
    | 'avatar_rival_bahram';
  labelKey: string;
  idleSheetPath?: string;
  contentBox?: {x: number; y: number; width: number; height: number};
}

export const AVATAR_OPTIONS: AvatarOptionDef[] = [
  {id: 'none', labelKey: 'noAvatar'},
  {
    id: 'avatar_player_noble',
    labelKey: 'avatarNoble',
    idleSheetPath: 'assets/images/avatar_player_noble_idle.png',
    contentBox: {x: 54, y: 40, width: 406, height: 431},
  },
  {
    id: 'avatar_partner_vizier',
    labelKey: 'avatarVizier',
    idleSheetPath: 'assets/images/avatar_partner_vizier_idle.png',
    contentBox: {x: 41, y: 47, width: 431, height: 420},
  },
  {
    id: 'avatar_rival_shirin',
    labelKey: 'avatarShirin',
    idleSheetPath: 'assets/images/avatar_rival_shirin_idle.png',
    contentBox: {x: 41, y: 45, width: 431, height: 424},
  },
  {
    id: 'avatar_rival_bahram',
    labelKey: 'avatarBahram',
    idleSheetPath: 'assets/images/avatar_rival_bahram_idle.png',
    contentBox: {x: 42, y: 45, width: 430, height: 423},
  },
];

/**
 * Exact 12-card Court Artwork Lookup Map for user-uploaded King, Queen, and Jack faces.
 * Keyed strictly by exact Rank + Suit initial:
 *   KH, KD, KC, KS, QH, QD, QC, QS, JH, JD, JC, JS
 *
 * Populate any slot with a local image path (e.g. 'assets/images/court_KH.png') or a
 * data URI to render the exact uploaded artwork verbatim (`object-contain`) inside the
 * traditional ivory playing-card frame with crisp suit corner indices.
 * Empty (`null` / `''`) slots automatically render the traditional French SVG court face.
 */
export type CourtArtworkKey =
  | 'KH'
  | 'KD'
  | 'KC'
  | 'KS'
  | 'QH'
  | 'QD'
  | 'QC'
  | 'QS'
  | 'JH'
  | 'JD'
  | 'JC'
  | 'JS';

export const CUSTOM_COURT_ARTWORK: Record<CourtArtworkKey, string | null> = {
  KH: 'assets/images/court_KH.svg',
  KD: 'assets/images/court_KD.svg',
  KC: 'assets/images/court_KC.svg',
  KS: 'assets/images/court_KS.svg',
  QH: 'assets/images/court_QH.svg',
  QD: 'assets/images/court_QD.svg',
  QC: 'assets/images/court_QC.svg',
  QS: 'assets/images/court_QS.svg',
  JH: 'assets/images/court_JH.svg',
  JD: 'assets/images/court_JD.svg',
  JC: 'assets/images/court_JC.svg',
  JS: 'assets/images/court_JS.svg',
};

export function getCourtArtworkKey(
  rank: string,
  suit: 'hearts' | 'diamonds' | 'clubs' | 'spades',
): CourtArtworkKey | null {
  if (rank !== 'J' && rank !== 'Q' && rank !== 'K') return null;
  const suitCode =
    suit === 'hearts'
      ? 'H'
      : suit === 'diamonds'
        ? 'D'
        : suit === 'clubs'
          ? 'C'
          : 'S';
  return `${rank}${suitCode}` as CourtArtworkKey;
}

export function getCustomCourtArtworkSrc(
  rank: string,
  suit: 'hearts' | 'diamonds' | 'clubs' | 'spades',
): string | null {
  const key = getCourtArtworkKey(rank, suit);
  if (!key) return null;
  const src = CUSTOM_COURT_ARTWORK[key];
  return typeof src === 'string' && src.trim().length > 0 ? src.trim() : null;
}
