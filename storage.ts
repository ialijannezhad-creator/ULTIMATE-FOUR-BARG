import {getConfig} from './constants';
import {ACHIEVEMENTS, Language} from './i18n';

export type Difficulty = 'easy' | 'normal' | 'hard';
export type MatchSpeed = 'fast' | 'normal' | 'relaxed';
export type GraphicsQuality = 'low' | 'medium' | 'high';
export type CardAnimationMode = 'normal' | 'fast' | 'reduced' | 'off';
export type AvatarOptionId =
  | 'none'
  | 'avatar_player_noble'
  | 'avatar_partner_vizier'
  | 'avatar_rival_shirin'
  | 'avatar_rival_bahram';

export interface CustomRulesConfig {
  targetScore: number;
  soorPoints: number;
  jackTakesAll: boolean;
  allowLastHandSoor: boolean;
  difficulty: Difficulty;
  speed: MatchSpeed;
}

export interface UserSettings {
  language: Language;
  environmentId: string;
  tableId: string;
  cardBackId: string;
  playerAvatar: AvatarOptionId;
  cpuAvatar: AvatarOptionId;
  highContrast: boolean;
  reducedMotion: boolean;
  graphicsQuality: GraphicsQuality;
  cardAnimations: CardAnimationMode;
  customRules: CustomRulesConfig;
}

export interface PlayerProfile {
  name: string;
  matches: number;
  wins: number;
  losses: number;
  winStreak: number;
  bestStreak: number;
  totalCaptures: number;
  totalSoors: number;
  bestMatchScore: number;
  playtimeSeconds: number;
  xp: number;
  unlockedAchievements: string[];
  recentResults: ('W' | 'L')[];
}

const SETTINGS_KEY = 'four_barg_ultimate_settings_v2';
const PROFILE_KEY = 'four_barg_ultimate_profile_v2';

export const VALID_AVATAR_IDS: AvatarOptionId[] = [
  'none',
  'avatar_player_noble',
  'avatar_partner_vizier',
  'avatar_rival_shirin',
  'avatar_rival_bahram',
];

export function getDefaultSettings(): UserSettings {
  return {
    language: 'en',
    environmentId: 'persian_palace',
    tableId: 'emerald_felt',
    cardBackId: 'royal_ultimate',
    playerAvatar: 'none',
    cpuAvatar: 'none',
    highContrast: false,
    reducedMotion: false,
    graphicsQuality: 'medium',
    cardAnimations: 'normal',
    customRules: {
      targetScore: getConfig('targetWinningScore'),
      soorPoints: getConfig('soorPoints'),
      jackTakesAll: getConfig('jackTakesAll'),
      allowLastHandSoor: getConfig('allowLastHandSoor'),
      difficulty: 'normal',
      speed: 'normal',
    },
  };
}

export function getDefaultProfile(): PlayerProfile {
  return {
    name: 'Royal Scholar',
    matches: 0,
    wins: 0,
    losses: 0,
    winStreak: 0,
    bestStreak: 0,
    totalCaptures: 0,
    totalSoors: 0,
    bestMatchScore: 0,
    playtimeSeconds: 0,
    xp: 0,
    unlockedAchievements: [],
    recentResults: [],
  };
}

export function loadSettings(): UserSettings {
  const defaults = getDefaultSettings();
  try {
    const raw =
      localStorage.getItem(SETTINGS_KEY) ??
      localStorage.getItem('four_barg_ultimate_settings_v1');
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    const playerAvatar = VALID_AVATAR_IDS.includes(
      parsed.playerAvatar as AvatarOptionId,
    )
      ? (parsed.playerAvatar as AvatarOptionId)
      : 'none';
    const cpuAvatar = VALID_AVATAR_IDS.includes(
      parsed.cpuAvatar as AvatarOptionId,
    )
      ? (parsed.cpuAvatar as AvatarOptionId)
      : 'none';

    const cardAnimations: CardAnimationMode =
      parsed.cardAnimations === 'normal' ||
      parsed.cardAnimations === 'fast' ||
      parsed.cardAnimations === 'reduced' ||
      parsed.cardAnimations === 'off'
        ? parsed.cardAnimations
        : parsed.reducedMotion
          ? 'reduced'
          : defaults.cardAnimations;

    return {
      ...defaults,
      ...parsed,
      playerAvatar,
      cpuAvatar,
      cardAnimations,
      customRules: {
        targetScore:
          typeof parsed.customRules?.targetScore === 'number'
            ? parsed.customRules.targetScore
            : defaults.customRules.targetScore,
        soorPoints:
          typeof parsed.customRules?.soorPoints === 'number'
            ? parsed.customRules.soorPoints
            : defaults.customRules.soorPoints,
        jackTakesAll:
          typeof parsed.customRules?.jackTakesAll === 'boolean'
            ? parsed.customRules.jackTakesAll
            : defaults.customRules.jackTakesAll,
        allowLastHandSoor:
          typeof parsed.customRules?.allowLastHandSoor === 'boolean'
            ? parsed.customRules.allowLastHandSoor
            : defaults.customRules.allowLastHandSoor,
        difficulty:
          parsed.customRules?.difficulty === 'easy' ||
          parsed.customRules?.difficulty === 'normal' ||
          parsed.customRules?.difficulty === 'hard'
            ? parsed.customRules.difficulty
            : defaults.customRules.difficulty,
        speed:
          parsed.customRules?.speed === 'fast' ||
          parsed.customRules?.speed === 'normal' ||
          parsed.customRules?.speed === 'relaxed'
            ? parsed.customRules.speed
            : defaults.customRules.speed,
      },
    };
  } catch {
    return defaults;
  }
}

export function saveSettings(settings: UserSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Storage unavailable (private mode / sandbox)
  }
}

export function loadProfile(): PlayerProfile {
  const defaults = getDefaultProfile();
  try {
    const raw =
      localStorage.getItem(PROFILE_KEY) ??
      localStorage.getItem('four_barg_ultimate_profile_v1');
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    return {
      ...defaults,
      ...parsed,
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? parsed.unlockedAchievements
        : [],
      recentResults: Array.isArray(parsed.recentResults)
        ? parsed.recentResults.slice(-12)
        : [],
    };
  } catch {
    return defaults;
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

export function evaluateAchievements(
  profile: PlayerProfile,
  context: {
    wonMatch?: boolean;
    difficulty?: Difficulty;
    roundScore?: number;
    hasRoyalCollectorRound?: boolean;
  },
): {updatedProfile: PlayerProfile; newlyUnlocked: string[]} {
  const unlocked = new Set(profile.unlockedAchievements);
  const newlyUnlocked: string[] = [];

  const grant = (id: string) => {
    if (!unlocked.has(id)) {
      unlocked.add(id);
      newlyUnlocked.push(id);
    }
  };

  if (profile.wins >= 1) grant('first_victory');
  if (profile.totalSoors >= 3) grant('soor_master');
  if ((context.roundScore ?? 0) >= 18) grant('perfect_round');
  if (context.hasRoyalCollectorRound) grant('card_collector');
  if (context.wonMatch && context.difficulty === 'hard')
    grant('strategic_player');
  if (profile.wins >= 10) grant('ten_victories');
  if (profile.totalCaptures >= 100) grant('hundred_captures');
  if (profile.winStreak >= 3) grant('unstoppable');

  let bonusXp = 0;
  for (const id of newlyUnlocked) {
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (def) bonusXp += def.xp;
  }

  return {
    updatedProfile: {
      ...profile,
      xp: profile.xp + bonusXp,
      unlockedAchievements: Array.from(unlocked),
    },
    newlyUnlocked,
  };
}
