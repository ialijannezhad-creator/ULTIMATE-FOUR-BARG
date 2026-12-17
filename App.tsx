// tslint:disable
/* eslint-disable */
import {
  Gamepad,
  HelpCircle,
  Home,
  Menu,
  Package,
  Play,
  RotateCw,
  Settings,
  Shield,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {CardFlightLayer, FlyingCardItem, RectBox} from './CardFlightLayer';
import {AvatarMedallion, CardBackView, CardView} from './CardView';
import {
  BACKGROUND_MUSIC_PATH,
  CORE_ASSETS_MANIFEST,
  ENVIRONMENT_THEMES,
  getConfig,
  TABLE_DESIGNS,
  THEME,
} from './constants';
import {
  applyCardMove,
  CaptureOption,
  Card,
  chooseCpuMove,
  computeRoundSummary,
  createInitialRoundState,
  createTutorialMatchState,
  dealNextHandIfNeeded,
  findLegalCaptureOptions,
  isFinalTurnOfRound,
  MatchState,
  matchSelectedTableIds,
  ParticipantId,
  RoundSummary,
  TUTORIAL_STEPS,
} from './gameEngine';
import {ACHIEVEMENTS, t} from './i18n';
import {
  CardAnimationMode,
  evaluateAchievements,
  loadProfile,
  loadSettings,
  MatchSpeed,
  PlayerProfile,
  saveProfile,
  saveSettings,
  UserSettings,
} from './storage';
import {
  CollectionModal,
  ConfirmDialogModal,
  CustomizeModal,
  GameModesModal,
  HowToPlayModal,
  RoundSummaryModal,
  SettingsModal,
  StatsModal,
} from './SubModals';
import {
  createInitialFxState,
  createSoorRenderer,
  drawFxOverlay,
  hasActiveFx,
  spawnGoldParticles,
  stepFxState,
} from './TableCanvas';
import BackgroundMusic from './utils/BackgroundMusic';
import {
  createFixedStepper,
  gameAudio,
  GameState,
  MenuOverlay,
  Overlay,
  prepareCanvas,
  useAssets,
  useInput,
  useIsMobile,
  usePageVisibility,
} from './utils/helper';
import {
  usePlayground,
  usePlaygroundGameLifecycle,
  usePlaygroundResume,
  useRpc,
} from './utils/usePlayground';

interface CustomWindow extends Window {
  canHandleBackKey?: boolean;
}

type ActiveSubModal =
  | null
  | 'modes'
  | 'customize'
  | 'collection'
  | 'stats'
  | 'settings';

type ConfirmIntent = null | 'restart' | 'quit';

interface TouchModeState {
  usingTouch: boolean;
}

interface DealAnimItem {
  card: Card;
  dest: 'table' | 'player' | 'cpu';
}

interface AnimTimings {
  mode: CardAnimationMode;
  dealIntervalMs: number;
  dealFlightMs: number;
  playHumanFlightMs: number;
  playCpuFlightMs: number;
  captureBeatMs: number;
  captureStaggerMs: number;
  captureFlightMs: number;
  sweepStaggerMs: number;
  sweepFlightMs: number;
  postSweepHoldMs: number;
  reduced: boolean;
}

function getEffectiveAnimMode(s: UserSettings): CardAnimationMode {
  if (s.cardAnimations === 'off') return 'off';
  if (s.cardAnimations === 'reduced' || s.reducedMotion) return 'reduced';
  return s.cardAnimations;
}

function getAnimTimings(s: UserSettings, matchSpeed: MatchSpeed): AnimTimings {
  const mode = getEffectiveAnimMode(s);
  if (mode === 'off') {
    return {
      mode: 'off',
      dealIntervalMs: 0,
      dealFlightMs: 0,
      playHumanFlightMs: 0,
      playCpuFlightMs: 0,
      captureBeatMs: 0,
      captureStaggerMs: 0,
      captureFlightMs: 0,
      sweepStaggerMs: 0,
      sweepFlightMs: 0,
      postSweepHoldMs: 0,
      reduced: true,
    };
  }
  if (mode === 'reduced') {
    return {
      mode: 'reduced',
      dealIntervalMs: 55,
      dealFlightMs: 165,
      playHumanFlightMs: 165,
      playCpuFlightMs: 185,
      captureBeatMs: 155,
      captureStaggerMs: 36,
      captureFlightMs: 175,
      sweepStaggerMs: 38,
      sweepFlightMs: 180,
      postSweepHoldMs: 100,
      reduced: true,
    };
  }
  const speedScale =
    mode === 'fast'
      ? 0.66
      : matchSpeed === 'fast'
        ? 0.74
        : matchSpeed === 'relaxed'
          ? 1.24
          : 1.0;

  return {
    mode,
    dealIntervalMs: Math.round(122 * speedScale),
    dealFlightMs: Math.round(330 * speedScale),
    playHumanFlightMs: Math.round(295 * speedScale),
    playCpuFlightMs: Math.round(355 * speedScale),
    captureBeatMs: Math.round(250 * speedScale),
    captureStaggerMs: Math.round(54 * speedScale),
    captureFlightMs: Math.round(330 * speedScale),
    sweepStaggerMs: Math.round(56 * speedScale),
    sweepFlightMs: Math.round(340 * speedScale),
    postSweepHoldMs: Math.round(220 * speedScale),
    reduced: false,
  };
}

function measureRect(el: HTMLElement | null | undefined): RectBox | null {
  if (!el || !el.isConnected) return null;
  const r = el.getBoundingClientRect();
  if (r.width < 4 || r.height < 4) return null;
  return {left: r.left, top: r.top, width: r.width, height: r.height};
}

function getViewportCenterRect(w = 66, h = 92): RectBox {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 390;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  return {
    left: vw * 0.5 - w * 0.5,
    top: vh * 0.46 - h * 0.5,
    width: w,
    height: h,
  };
}

function buildInitialDealOrder(state: MatchState): DealAnimItem[] {
  const items: DealAnimItem[] = [];
  for (const c of state.table) {
    items.push({card: c, dest: 'table'});
  }
  const maxHand = Math.max(state.hands.player.length, state.hands.cpu.length);
  for (let i = 0; i < maxHand; i++) {
    if (state.hands.player[i]) {
      items.push({card: state.hands.player[i], dest: 'player'});
    }
    if (state.hands.cpu[i]) {
      items.push({card: state.hands.cpu[i], dest: 'cpu'});
    }
  }
  return items;
}

function buildHandDealOrder(state: MatchState): DealAnimItem[] {
  const items: DealAnimItem[] = [];
  const maxHand = Math.max(state.hands.player.length, state.hands.cpu.length);
  for (let i = 0; i < maxHand; i++) {
    if (state.hands.player[i]) {
      items.push({card: state.hands.player[i], dest: 'player'});
    }
    if (state.hands.cpu[i]) {
      items.push({card: state.hands.cpu[i], dest: 'cpu'});
    }
  }
  return items;
}

const isCoarsePointer = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(pointer: coarse)').matches ?? false);

function useTouchMode(touch: React.MutableRefObject<TouchModeState>): boolean {
  const [showTouchControls, setShowTouchControls] = useState(isCoarsePointer);
  useEffect(() => {
    touch.current.usingTouch = isCoarsePointer();
    const onPointerDown = (e: PointerEvent) => {
      const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
      touch.current.usingTouch = isTouch;
      setShowTouchControls(isTouch);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (
        e.isComposing ||
        e.keyCode === 229 ||
        el?.isContentEditable ||
        el?.closest?.('input, textarea, select')
      ) {
        return;
      }
      touch.current.usingTouch = false;
      setShowTouchControls(false);
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [touch]);
  return showTouchControls;
}

export default function App() {
  const fxCanvasRef = useRef<HTMLCanvasElement>(null);
  const stepperRef = useRef<ReturnType<typeof createFixedStepper>>();
  const isMobile = useIsMobile();
  const touchRef = useRef<TouchModeState>({usingTouch: isCoarsePointer()});
  const showTouchControls = useTouchMode(touchRef);
  void showTouchControls;

  // --- PLAYGROUND SDK INTEGRATION ---
  const {sdk, isReady} = usePlayground();
  const [exitChat] = useRpc<Record<string, unknown>, void>('ExitChat');

  // --- LIGHTWEIGHT CORE ASSETS (Room/Table images lazy-load cleanly on demand!) ---
  const {assets, isReady: assetsReady} = useAssets(CORE_ASSETS_MANIFEST);
  const assetsRef = useRef(assets);
  assetsRef.current = assets;
  const isPageVisible = usePageVisibility();

  const fxWidth = getConfig('baseCanvasWidth') as number;
  const fxHeight = getConfig('baseCanvasHeight') as number;

  // --- PERSISTENT USER SETTINGS & PROFILE ---
  const [settings, setSettings] = useState<UserSettings>(() => loadSettings());
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());

  const updateSettings = useCallback((patch: Partial<UserSettings>) => {
    setSettings((prev) => {
      const next = {...prev, ...patch};
      saveSettings(next);
      return next;
    });
  }, []);

  const updateProfile = useCallback(
    (updater: (prev: PlayerProfile) => PlayerProfile) => {
      setProfile((prev) => {
        const next = updater(prev);
        saveProfile(next);
        return next;
      });
    },
    [],
  );

  // --- AUDIO & ASSIST CONTROLS ---
  const [isMusicMuted, setIsMusicMuted] = useState(false);
  const [isSfxMuted, setIsSfxMuted] = useState(false);
  const [assistOn, setAssistOn] = useState(false);
  const assistOnRef = useRef(assistOn);
  assistOnRef.current = assistOn;

  useEffect(() => {
    gameAudio.setVolume(getConfig('defaultSfxVolume'));
  }, []);

  // Inject lightweight local CSS keyframes ONLY (Zero external CDN font requests!)
  useEffect(() => {
    const styleId = 'four-barg-keyframes';
    if (!document.getElementById(styleId)) {
      const style = document.createElement('style');
      style.id = styleId;
      style.textContent = `
        @keyframes cardShake {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-5px) rotate(-2deg); }
          40% { transform: translateX(5px) rotate(2deg); }
          60% { transform: translateX(-4px) rotate(-1deg); }
          80% { transform: translateX(4px) rotate(1deg); }
        }
        .animate-shake { animation: cardShake 0.34s ease-in-out; }
        @keyframes deckRecoil {
          0% { transform: scale(1) translateY(0); }
          35% { transform: scale(0.9) translateY(2px); }
          75% { transform: scale(1.04) translateY(-1px); }
          100% { transform: scale(1) translateY(0); }
        }
        .animate-deck-recoil { animation: deckRecoil 0.18s ease-out; }
        @keyframes pilePulse {
          0% { transform: scale(1); }
          40% { transform: scale(1.16); }
          100% { transform: scale(1); }
        }
        .animate-pile-pulse { animation: pilePulse 0.34s cubic-bezier(0.22, 1, 0.36, 1); }
        @keyframes calloutFloat {
          0% { opacity: 0; transform: translate3d(-50%, 6px, 0) scale(0.84); }
          20% { opacity: 1; transform: translate3d(-50%, -4px, 0) scale(1.06); }
          75% { opacity: 1; transform: translate3d(-50%, -14px, 0) scale(1); }
          100% { opacity: 0; transform: translate3d(-50%, -22px, 0) scale(0.94); }
        }
        .animate-callout-float { animation: calloutFloat 0.85s ease-out forwards; }
      `;
      document.head.appendChild(style);
    }
  }, []);

  // --- AUTOPLAY CHECK ---
  const hasAutoplayParam =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).has('autoplay');

  // --- OVERLAY / SUB-MODAL STATES ---
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
  const [activeSubModal, setActiveSubModal] = useState<ActiveSubModal>(null);
  const [confirmIntent, setConfirmIntent] = useState<ConfirmIntent>(null);
  const [roundSummary, setRoundSummary] = useState<RoundSummary | null>(null);
  const [tutorialFinished, setTutorialFinished] = useState(false);

  // --- MATCH ENGINE STATE (STRICTLY 1v1) ---
  const [matchState, setMatchState] = useState<MatchState | null>(null);
  const matchStateRef = useRef<MatchState | null>(null);
  matchStateRef.current = matchState;

  const [undoStack, setUndoStack] = useState<MatchState[]>([]);
  const [selectedHandCardId, setSelectedHandCardId] = useState<string | null>(
    null,
  );
  const [selectedTableIds, setSelectedTableIds] = useState<string[]>([]);
  const [activeOptionIdx, setActiveOptionIdx] = useState(0);
  const [shakingCardId, setShakingCardId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [showAdvice, setShowAdvice] = useState(false);

  // --- REAL DOM-MEASURED CARD ANIMATION SYSTEM (GPU-ACCELERATED, ZERO TELEPORTING) ---
  const deckRef = useRef<HTMLDivElement>(null);
  const cpuRowRef = useRef<HTMLDivElement>(null);
  const tableGridRef = useRef<HTMLDivElement>(null);
  const playerHandRowRef = useRef<HTMLDivElement>(null);
  const playerPileRef = useRef<HTMLDivElement>(null);
  const cpuPileRef = useRef<HTMLDivElement>(null);
  const tableCardElsRef = useRef<Map<string, HTMLElement>>(new Map());
  const playerCardElsRef = useRef<Map<string, HTMLElement>>(new Map());
  const cpuCardElsRef = useRef<Map<string, HTMLElement>>(new Map());

  const [isAnimating, setIsAnimating] = useState(false);
  const isAnimatingRef = useRef(false);
  const [animPhaseLabel, setAnimPhaseLabel] = useState<string | null>(null);
  const [flyingCards, setFlyingCards] = useState<FlyingCardItem[]>([]);
  const [hiddenCardIds, setHiddenCardIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [capturingHighlightIds, setCapturingHighlightIds] = useState<
    Set<string>
  >(() => new Set());
  const [displayDeckCount, setDisplayDeckCount] = useState<number | null>(null);
  const [deckPulseKey, setDeckPulseKey] = useState(0);
  const [pilePulse, setPilePulse] = useState<{
    side: ParticipantId;
    label: string;
    key: number;
  } | null>(null);
  const [displayCapturedDelta, setDisplayCapturedDelta] = useState<{
    player: number;
    cpu: number;
  }>({player: 0, cpu: 0});

  const animSessionRef = useRef(0);
  const animTimersRef = useRef<Set<number>>(new Set());
  const animRafsRef = useRef<Set<number>>(new Set());
  const pendingCommitRef = useRef<(() => void) | null>(null);
  const flightSeqRef = useRef(0);
  const pilePulseTimerRef = useRef<number | null>(null);

  const registerTableCardEl = useCallback(
    (id: string, el: HTMLElement | null) => {
      if (el) tableCardElsRef.current.set(id, el);
      else tableCardElsRef.current.delete(id);
    },
    [],
  );

  const registerPlayerCardEl = useCallback(
    (id: string, el: HTMLElement | null) => {
      if (el) playerCardElsRef.current.set(id, el);
      else playerCardElsRef.current.delete(id);
    },
    [],
  );

  const registerCpuCardEl = useCallback(
    (id: string, el: HTMLElement | null) => {
      if (el) cpuCardElsRef.current.set(id, el);
      else cpuCardElsRef.current.delete(id);
    },
    [],
  );

  const setAnimLocked = useCallback((locked: boolean) => {
    isAnimatingRef.current = locked;
    setIsAnimating(locked);
  }, []);

  const clearAnimVisuals = useCallback(() => {
    setFlyingCards([]);
    setHiddenCardIds(new Set());
    setCapturingHighlightIds(new Set());
    setDisplayDeckCount(null);
    setDisplayCapturedDelta({player: 0, cpu: 0});
    setAnimPhaseLabel(null);
  }, []);

  const clearAllAnimTimers = useCallback(() => {
    animTimersRef.current.forEach((id) => window.clearTimeout(id));
    animTimersRef.current.clear();
    animRafsRef.current.forEach((id) => window.cancelAnimationFrame(id));
    animRafsRef.current.clear();
  }, []);

  const abortAnimations = useCallback(
    (flushPending = false) => {
      animSessionRef.current += 1;
      clearAllAnimTimers();
      const pending = pendingCommitRef.current;
      pendingCommitRef.current = null;
      clearAnimVisuals();
      setAnimLocked(false);
      if (flushPending && pending) {
        pending();
      }
    },
    [clearAllAnimTimers, clearAnimVisuals, setAnimLocked],
  );

  useEffect(() => {
    return () => {
      abortAnimations(false);
      if (pilePulseTimerRef.current) {
        window.clearTimeout(pilePulseTimerRef.current);
      }
    };
  }, [abortAnimations]);

  const scheduleAnimTimer = useCallback(
    (ms: number, session: number, fn: () => void) => {
      const id = window.setTimeout(() => {
        animTimersRef.current.delete(id);
        if (animSessionRef.current !== session) return;
        fn();
      }, Math.max(0, ms));
      animTimersRef.current.add(id);
      return id;
    },
    [],
  );

  const waitMs = useCallback(
    (ms: number, session: number): Promise<boolean> => {
      if (animSessionRef.current !== session) return Promise.resolve(false);
      if (ms <= 0) return Promise.resolve(true);
      return new Promise((resolve) => {
        const id = window.setTimeout(() => {
          animTimersRef.current.delete(id);
          resolve(animSessionRef.current === session);
        }, ms);
        animTimersRef.current.add(id);
      });
    },
    [],
  );

  const waitFrames = useCallback(
    (frames: number, session: number): Promise<boolean> => {
      if (animSessionRef.current !== session) return Promise.resolve(false);
      return new Promise((resolve) => {
        let remaining = Math.max(1, frames);
        const tick = (rafId: number) => {
          animRafsRef.current.delete(rafId);
          if (animSessionRef.current !== session) {
            resolve(false);
            return;
          }
          remaining -= 1;
          if (remaining <= 0) {
            resolve(true);
            return;
          }
          const nextId = window.requestAnimationFrame(() => tick(nextId));
          animRafsRef.current.add(nextId);
        };
        const firstId = window.requestAnimationFrame(() => tick(firstId));
        animRafsRef.current.add(firstId);
      });
    },
    [],
  );

  const playDealCardSound = useCallback((stepIndex: number) => {
    const pitch = 250 + (stepIndex % 4) * 20;
    gameAudio.playTone({
      type: 'triangle',
      freq: pitch,
      freqTo: 112,
      dur: 0.052,
      gain: 0.075,
    });
  }, []);

  const triggerPilePulse = useCallback(
    (side: ParticipantId, label: string) => {
      const key = Date.now() + Math.random();
      setPilePulse({side, label, key});
      if (pilePulseTimerRef.current) {
        window.clearTimeout(pilePulseTimerRef.current);
      }
      pilePulseTimerRef.current = window.setTimeout(() => {
        setPilePulse((prev) => (prev?.key === key ? null : prev));
        pilePulseTimerRef.current = null;
      }, 900);
    },
    [],
  );

  const showToast = useCallback((msg: string, durationMs = 2400) => {
    setToastMsg(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
      toastTimerRef.current = null;
    }, durationMs);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // --- ON-DEMAND FX CANVAS (STOPS RAF WHEN IDLE FOR GALAXY A12 PERFORMANCE!) ---
  const soorRendererRef = useRef<ReturnType<typeof createSoorRenderer> | null>(
    null,
  );
  if (!soorRendererRef.current) {
    soorRendererRef.current = createSoorRenderer();
  }
  const fxStateRef = useRef(createInitialFxState());
  const [fxActive, setFxActive] = useState(false);

  // Do not remove: Playground save/resume
  const {initialLevel, initialScore, persistenceEnabled, autoStartPending} =
    usePlaygroundResume({
      isReady,
      assetsReady,
      onAutoStart: () => {
        if (gameStateRef.current.status === 'START') {
          initGame();
        }
      },
    });

  const startLevel = initialLevel;
  const startScore = initialScore;

  const levelStartScoreRef = useRef(startScore);
  const prevLevelRef = useRef(startLevel);
  const runWonRef = useRef(false);

  const [gameState, setGameState] = useState<GameState>({
    status: 'START',
    score: startScore,
    level: startLevel,
  });

  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  useEffect(() => {
    if (gameState.level !== prevLevelRef.current) {
      prevLevelRef.current = gameState.level;
      levelStartScoreRef.current = gameStateRef.current.score;
    }
  }, [gameState.level]);

  useEffect(() => {
    if (gameState.status === 'VICTORY') {
      runWonRef.current = true;
    }
  }, [gameState.status]);

  useEffect(() => {
    if (gameState.status === 'GAME_OVER') {
      gameAudio.playDefeatMotif();
    } else if (gameState.status === 'VICTORY') {
      gameAudio.playVictoryFanfare();
    }
  }, [gameState.status]);

  useEffect(() => {
    const canHandleBackKey =
      gameState.status !== 'START' ||
      isGameMenuOpen ||
      isHowToPlayOpen ||
      activeSubModal !== null ||
      confirmIntent !== null;
    (window as CustomWindow).canHandleBackKey = canHandleBackKey;
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        {
          type: 'PLAYGROUND_CAN_HANDLE_BACK_KEY',
          value: canHandleBackKey,
        },
        '*',
      );
    }
  }, [
    gameState.status,
    isGameMenuOpen,
    isHowToPlayOpen,
    activeSubModal,
    confirmIntent,
  ]);

  const inputRef = useInput(fxCanvasRef, false, {
    width: fxWidth,
    height: fxHeight,
  });
  void inputRef;

  // --- PLAYGROUND SDK SCORE & LIFECYCLE REPORTING ---
  usePlaygroundGameLifecycle(gameState, sdk);

  // Track active playtime locally
  useEffect(() => {
    if (gameState.status !== 'PLAYING' || isGameMenuOpen) return;
    const id = window.setInterval(() => {
      updateProfile((p) => ({...p, playtimeSeconds: p.playtimeSeconds + 5}));
    }, 5000);
    return () => window.clearInterval(id);
  }, [gameState.status, isGameMenuOpen, updateProfile]);

  const lang = settings.language;
  const isRtl = lang === 'fa';
  const lowQuality = settings.graphicsQuality === 'low';

  const activeEnvironment = useMemo(
    () =>
      ENVIRONMENT_THEMES.find((e) => e.id === settings.environmentId) ??
      ENVIRONMENT_THEMES[0],
    [settings.environmentId],
  );

  const activeTable = useMemo(
    () =>
      TABLE_DESIGNS.find((tbl) => tbl.id === settings.tableId) ??
      TABLE_DESIGNS[0],
    [settings.tableId],
  );

  // --- SEQUENTIAL ONE-BY-ONE CARD DEALING ANIMATION ---
  const runDealAnimation = useCallback(
    async (
      nextMatch: MatchState,
      dealItems: DealAnimItem[],
      startingDeckCount: number,
      existingSession?: number,
    ) => {
      const timings = getAnimTimings(settingsRef.current, nextMatch.rules.speed);
      if (timings.mode === 'off' || dealItems.length === 0) {
        pendingCommitRef.current = null;
        setMatchState(nextMatch);
        clearAnimVisuals();
        setAnimLocked(false);
        gameAudio.playFootstepWood();
        return;
      }

      const session = existingSession ?? ++animSessionRef.current;
      if (existingSession === undefined) {
        clearAllAnimTimers();
      }

      setAnimLocked(true);
      setAnimPhaseLabel(t(settingsRef.current.language, 'dealingCards'));
      setDisplayDeckCount(startingDeckCount);
      setHiddenCardIds(new Set(dealItems.map((d) => d.card.id)));
      setFlyingCards([]);
      setMatchState(nextMatch);
      pendingCommitRef.current = () => {
        setMatchState(nextMatch);
      };

      // Wait 2 frames so React mounts hidden destination slots and browser completes layout
      const ready = await waitFrames(2, session);
      if (!ready) return;

      const deckRect =
        measureRect(deckRef.current) ?? getViewportCenterRect(30, 42);
      const tableFallback =
        measureRect(tableGridRef.current) ?? getViewportCenterRect(66, 92);
      const playerFallback =
        measureRect(playerHandRowRef.current) ?? getViewportCenterRect(68, 96);
      const cpuFallback =
        measureRect(cpuRowRef.current) ?? getViewportCenterRect(30, 42);

      const resolveDestRect = (item: DealAnimItem): RectBox => {
        if (item.dest === 'table') {
          return (
            measureRect(tableCardElsRef.current.get(item.card.id)) ?? {
              left: tableFallback.left + tableFallback.width * 0.5 - 33,
              top: tableFallback.top + tableFallback.height * 0.5 - 46,
              width: 66,
              height: 92,
            }
          );
        }
        if (item.dest === 'player') {
          return (
            measureRect(playerCardElsRef.current.get(item.card.id)) ?? {
              left: playerFallback.left + playerFallback.width * 0.5 - 34,
              top: playerFallback.top + playerFallback.height * 0.5 - 48,
              width: 68,
              height: 95,
            }
          );
        }
        return (
          measureRect(cpuCardElsRef.current.get(item.card.id)) ?? {
            left: cpuFallback.left + cpuFallback.width * 0.5 - 15,
            top: cpuFallback.top + cpuFallback.height * 0.5 - 21,
            width: 30,
            height: 42,
          }
        );
      };

      dealItems.forEach((item, idx) => {
        const launchAt = idx * timings.dealIntervalMs;
        scheduleAnimTimer(launchAt, session, () => {
          const destRect = resolveDestRect(item);
          const flightId = `deal-${session}-${++flightSeqRef.current}-${item.card.id}`;

          setDisplayDeckCount(Math.max(0, startingDeckCount - (idx + 1)));
          setDeckPulseKey((k) => k + 1);
          playDealCardSound(idx);

          const arcX = timings.reduced
            ? 0
            : item.dest === 'player'
              ? -16
              : item.dest === 'cpu'
                ? 14
                : idx % 2 === 0
                  ? 12
                  : -10;
          const arcY = timings.reduced
            ? 0
            : item.dest === 'cpu'
              ? -16
              : -26;

          const flight: FlyingCardItem = {
            flightId,
            card: item.card,
            from: deckRect,
            to: destRect,
            baseSizeFrom: 'dest',
            faceMode:
              item.dest === 'cpu'
                ? 'face-down'
                : item.dest === 'player' && !timings.reduced
                  ? 'flip-to-up'
                  : 'face-up',
            durationMs: timings.dealFlightMs,
            arcX,
            arcY,
            startRotateDeg: timings.reduced ? 0 : -14,
            midRotateDeg: timings.reduced ? 0 : idx % 2 === 0 ? 6 : -6,
            endRotateDeg: 0,
            settleBounce: !timings.reduced,
            zIndex: 32 + idx,
          };

          setFlyingCards((prev) => [...prev, flight]);

          scheduleAnimTimer(timings.dealFlightMs, session, () => {
            setHiddenCardIds((prev) => {
              const next = new Set(prev);
              next.delete(item.card.id);
              return next;
            });
            setFlyingCards((prev) =>
              prev.filter((f) => f.flightId !== flightId),
            );
          });
        });
      });

      const totalDealMs =
        (dealItems.length - 1) * timings.dealIntervalMs +
        timings.dealFlightMs +
        30;
      const done = await waitMs(totalDealMs, session);
      if (!done) return;

      pendingCommitRef.current = null;
      clearAnimVisuals();
      setAnimLocked(false);
    },
    [
      clearAllAnimTimers,
      clearAnimVisuals,
      playDealCardSound,
      scheduleAnimTimer,
      setAnimLocked,
      waitFrames,
      waitMs,
    ],
  );

  // --- START / RESTART 1v1 MATCH LIFECYCLE ---
  const launchMatch = useCallback(
    (
      mode: MatchState['mode'],
      level: number,
      score: number,
      overrideRules?: UserSettings['customRules'],
    ) => {
      abortAnimations(false);

      const baseRules = overrideRules ?? settingsRef.current.customRules;
      const rules: UserSettings['customRules'] =
        mode === 'classic'
          ? {
              ...baseRules,
              targetScore: getConfig('targetWinningScore'),
              soorPoints: getConfig('soorPoints'),
              jackTakesAll: getConfig('jackTakesAll'),
              allowLastHandSoor: getConfig('allowLastHandSoor'),
            }
          : mode === 'practice'
            ? {
                ...baseRules,
                difficulty: 'easy',
              }
            : baseRules;

      levelStartScoreRef.current = score;
      prevLevelRef.current = level;
      runWonRef.current = false;

      fxStateRef.current = createInitialFxState();
      setFxActive(false);
      setIsGameMenuOpen(false);
      setIsHowToPlayOpen(false);
      setActiveSubModal(null);
      setConfirmIntent(null);
      setRoundSummary(null);
      setTutorialFinished(false);
      setSelectedHandCardId(null);
      setSelectedTableIds([]);
      setActiveOptionIdx(0);
      setUndoStack([]);
      setShowAdvice(mode === 'practice');

      const initialMatch =
        mode === 'tutorial'
          ? createTutorialMatchState(rules, 0)
          : createInitialRoundState(mode, rules, Math.max(1, level), {
              player: Math.max(0, score),
              cpu: 0,
            });

      setGameState({
        status: 'PLAYING',
        level: Math.max(1, level),
        score: Math.max(0, score),
      });

      if (sdk) {
        sdk.startGame();
      }

      if (mode === 'tutorial') {
        setMatchState(initialMatch);
        gameAudio.playFootstepWood();
      } else {
        const dealItems = buildInitialDealOrder(initialMatch);
        void runDealAnimation(
          initialMatch,
          dealItems,
          initialMatch.deck.length + dealItems.length,
        );
      }
    },
    [abortAnimations, runDealAnimation, sdk],
  );

  const startRun = useCallback(
    (level: number, score: number) => {
      const currentMode = matchStateRef.current?.mode ?? 'classic';
      launchMatch(
        currentMode === 'tutorial' ? 'classic' : currentMode,
        level,
        score,
      );
    },
    [launchMatch],
  );

  const initGame = useCallback(() => {
    if (persistenceEnabled && !runWonRef.current) {
      startRun(gameStateRef.current.level, levelStartScoreRef.current);
    } else {
      startRun(1, 0);
    }
  }, [startRun, persistenceEnabled]);

  const resetGame = useCallback(() => {
    startRun(1, 0);
  }, [startRun]);

  const hasAutoplayed = useRef(false);
  useEffect(() => {
    if (!hasAutoplayed.current && hasAutoplayParam && assetsReady) {
      hasAutoplayed.current = true;
      launchMatch('classic', 1, 0);
    }
  }, [hasAutoplayParam, assetsReady, launchMatch]);

  // --- LEGAL CAPTURE COMPUTATION ---
  const isPlayerTurn =
    gameState.status === 'PLAYING' &&
    !isAnimating &&
    !isGameMenuOpen &&
    !isHowToPlayOpen &&
    activeSubModal === null &&
    confirmIntent === null &&
    !roundSummary &&
    !tutorialFinished &&
    matchState !== null &&
    matchState.activeTurn === 'player';

  const selectedHandCard: Card | null = useMemo(() => {
    if (!matchState || !selectedHandCardId) return null;
    return (
      matchState.hands.player.find((c) => c.id === selectedHandCardId) ?? null
    );
  }, [matchState, selectedHandCardId]);

  const legalOptions: CaptureOption[] = useMemo(() => {
    if (!matchState || !selectedHandCard) return [];
    return findLegalCaptureOptions(
      selectedHandCard,
      matchState.table,
      matchState.rules,
      isFinalTurnOfRound(matchState),
    );
  }, [matchState, selectedHandCard]);

  const recommendedMove = useMemo(() => {
    if (!matchState || !isPlayerTurn || matchState.hands.player.length === 0) {
      return null;
    }
    if (matchState.mode === 'tutorial') {
      const step = TUTORIAL_STEPS[matchState.tutorialStepIndex];
      if (!step) return null;
      const card = matchState.hands.player.find(
        (c) => c.id === step.requiredCardId,
      );
      if (!card) return null;
      return {cardId: card.id, captureIds: step.requiredCaptureIds};
    }
    if (showAdvice || assistOn) {
      try {
        const best = chooseCpuMove(matchState, 'player', 'hard', false);
        return {
          cardId: best.card.id,
          captureIds: best.capture ? best.capture.cards.map((c) => c.id) : [],
        };
      } catch {
        return null;
      }
    }
    return null;
  }, [matchState, isPlayerTurn, showAdvice, assistOn]);

  const activeCaptureOption: CaptureOption | null = useMemo(() => {
    if (!selectedHandCard || legalOptions.length === 0) return null;
    if (selectedTableIds.length > 0) {
      const matched = matchSelectedTableIds(selectedTableIds, legalOptions);
      if (matched) return matched;
    }
    return (
      legalOptions[Math.min(activeOptionIdx, legalOptions.length - 1)] ?? null
    );
  }, [selectedHandCard, legalOptions, selectedTableIds, activeOptionIdx]);

  const legalTableCardIds = useMemo(() => {
    const set = new Set<string>();
    for (const opt of legalOptions) {
      for (const c of opt.cards) set.add(c.id);
    }
    return set;
  }, [legalOptions]);

  // --- MOVE VISUAL FEEDBACK (ONLY TRIGGERS FX LOOP ON CAPTURE / SOOR) ---
  const triggerMoveFx = useCallback(
    (
      playedCard: Card,
      wasCapture: boolean,
      wasSoor: boolean,
      soorPoints: number,
    ) => {
      const fx = fxStateRef.current;
      const cx = fxWidth * 0.5;
      const cy = fxHeight * 0.48;

      if (wasSoor) {
        fx.soorTimer = fx.soorMaxTimer;
        fx.soorLabel = `${t(settingsRef.current.language, 'soorExclaim')}${soorPoints}`;
        fx.soorAnim = {currentAction: 'other', currentFrame: 0, timer: 0};
        spawnGoldParticles(
          fx,
          cx,
          cy,
          28,
          settingsRef.current.graphicsQuality,
          settingsRef.current.reducedMotion,
        );
        setFxActive(true);
        gameAudio.playPowerupChime();
      } else if (wasCapture) {
        spawnGoldParticles(
          fx,
          cx,
          cy,
          12,
          settingsRef.current.graphicsQuality,
          settingsRef.current.reducedMotion,
        );
        if (hasActiveFx(fx)) {
          setFxActive(true);
        }
        const isPointCard =
          playedCard.rank === 'A' ||
          playedCard.rank === 'J' ||
          (playedCard.suit === 'diamonds' && playedCard.rank === '10') ||
          (playedCard.suit === 'clubs' && playedCard.rank === '2');
        if (isPointCard) {
          gameAudio.playCoinPickup();
        } else {
          gameAudio.playConfirmSelect();
        }
      } else {
        gameAudio.playFootstepWood();
      }
    },
    [fxWidth, fxHeight],
  );

  // --- ROUND END & MATCH SCORE EVALUATION (STRICTLY 1v1) ---
  const finalizeRoundAndCheckMatch = useCallback(
    (endedState: MatchState) => {
      const {summary, finalPlayerScore, finalCpuScore} =
        computeRoundSummary(endedState);

      const target = endedState.rules.targetScore;
      const reachedTarget =
        finalPlayerScore >= target || finalCpuScore >= target;
      const isTieAtTarget =
        reachedTarget && finalPlayerScore === finalCpuScore;

      if (endedState.mode !== 'tutorial') {
        const hasRoyalCollectorRound =
          summary.player.clubsMajorityPts > 0 &&
          summary.player.hasTenDiamonds &&
          summary.player.hasTwoClubs;

        const matchDecided = reachedTarget && !isTieAtTarget;
        const playerWon = matchDecided && finalPlayerScore > finalCpuScore;

        updateProfile((prev) => {
          const nextStreak = matchDecided
            ? playerWon
              ? prev.winStreak + 1
              : 0
            : prev.winStreak;
          const base: PlayerProfile = {
            ...prev,
            matches: prev.matches + (matchDecided ? 1 : 0),
            wins: prev.wins + (playerWon ? 1 : 0),
            losses: prev.losses + (matchDecided && !playerWon ? 1 : 0),
            winStreak: nextStreak,
            bestStreak: Math.max(prev.bestStreak, nextStreak),
            totalCaptures:
              prev.totalCaptures + endedState.roundCapturesByPlayer,
            totalSoors: prev.totalSoors + endedState.roundSoorsByPlayer,
            bestMatchScore: Math.max(prev.bestMatchScore, finalPlayerScore),
            xp:
              prev.xp +
              summary.player.roundTotal * 3 +
              (playerWon ? 80 : 0),
            recentResults: matchDecided
              ? [
                  ...prev.recentResults,
                  (playerWon ? 'W' : 'L') as 'W' | 'L',
                ].slice(-12)
              : prev.recentResults,
          };

          const {updatedProfile, newlyUnlocked} = evaluateAchievements(base, {
            wonMatch: playerWon,
            difficulty: endedState.rules.difficulty,
            roundScore: summary.player.roundTotal,
            hasRoyalCollectorRound,
          });

          if (newlyUnlocked.length > 0) {
            const firstDef = ACHIEVEMENTS.find((a) => a.id === newlyUnlocked[0]);
            if (firstDef) {
              const title =
                settingsRef.current.language === 'fa'
                  ? firstDef.titleFa
                  : firstDef.titleEn;
              showToast(`★ ${title}`, 3200);
              gameAudio.playLevelUpStinger();
            }
          }
          return updatedProfile;
        });
      }

      setGameState((prev) => ({
        ...prev,
        score: finalPlayerScore,
        level: endedState.roundNumber,
      }));

      if (reachedTarget && !isTieAtTarget) {
        const won = finalPlayerScore > finalCpuScore;
        setRoundSummary(null);
        setGameState({
          status: won ? 'VICTORY' : 'GAME_OVER',
          score: finalPlayerScore,
          level: endedState.roundNumber,
        });
      } else {
        gameAudio.playLevelUpStinger();
        setRoundSummary(summary);
      }
    },
    [updateProfile, showToast],
  );

  // --- END-OF-ROUND REMAINING TABLE SWEEP ANIMATION ---
  const runEndOfRoundSweep = useCallback(
    async (endedState: MatchState, session: number) => {
      const timings = getAnimTimings(
        settingsRef.current,
        endedState.rules.speed,
      );
      const remaining = endedState.table;
      const sweepWinner: ParticipantId =
        endedState.lastCapturingParticipant ?? 'player';

      if (timings.mode === 'off' || remaining.length === 0) {
        pendingCommitRef.current = null;
        clearAnimVisuals();
        setAnimLocked(false);
        finalizeRoundAndCheckMatch(endedState);
        return;
      }

      setAnimPhaseLabel(t(settingsRef.current.language, 'sweepingTable'));
      pendingCommitRef.current = () => {
        setMatchState(endedState);
        finalizeRoundAndCheckMatch(endedState);
      };

      const ready = await waitFrames(1, session);
      if (!ready) return;

      const tableBox =
        measureRect(tableGridRef.current) ?? getViewportCenterRect(66, 92);
      const pileRect =
        measureRect(
          sweepWinner === 'player'
            ? playerPileRef.current
            : cpuPileRef.current,
        ) ?? getViewportCenterRect(44, 34);

      const sources = remaining.map((card) => ({
        card,
        rect:
          measureRect(tableCardElsRef.current.get(card.id)) ?? {
            left: tableBox.left + tableBox.width * 0.5 - 33,
            top: tableBox.top + tableBox.height * 0.5 - 46,
            width: 66,
            height: 92,
          },
      }));

      setHiddenCardIds(new Set(remaining.map((c) => c.id)));

      const sweepFlights: FlyingCardItem[] = sources.map((src, idx) => ({
        flightId: `sweep-${session}-${++flightSeqRef.current}-${src.card.id}`,
        card: src.card,
        from: src.rect,
        to: pileRect,
        baseSizeFrom: 'source',
        faceMode: 'face-up',
        durationMs: timings.sweepFlightMs,
        delayMs: idx * timings.sweepStaggerMs,
        arcX: timings.reduced ? 0 : sweepWinner === 'player' ? 14 : -14,
        arcY: timings.reduced ? 0 : -20,
        startRotateDeg: 0,
        midRotateDeg: timings.reduced ? 0 : idx % 2 === 0 ? 7 : -7,
        endRotateDeg: timings.reduced ? 0 : sweepWinner === 'player' ? 6 : -6,
        startScale: 1,
        midScale: timings.reduced ? 0.85 : 0.92,
        endScale: 0.45,
        endOpacity: 0.85,
        zIndex: 34 + idx,
      }));

      setFlyingCards(sweepFlights);

      sources.forEach((src, idx) => {
        const landAt = idx * timings.sweepStaggerMs + timings.sweepFlightMs;
        scheduleAnimTimer(landAt, session, () => {
          setDisplayCapturedDelta((prev) => ({
            ...prev,
            [sweepWinner]: prev[sweepWinner] + 1,
          }));
          if (idx === 0) {
            gameAudio.playConfirmSelect();
            triggerPilePulse(sweepWinner, `+${sources.length}`);
          } else {
            playDealCardSound(idx);
          }
        });
      });

      const totalSweepMs =
        (sources.length - 1) * timings.sweepStaggerMs +
        timings.sweepFlightMs +
        timings.postSweepHoldMs;
      const done = await waitMs(totalSweepMs, session);
      if (!done) return;

      pendingCommitRef.current = null;
      setFlyingCards([]);
      setDisplayCapturedDelta({player: 0, cpu: 0});
      setAnimPhaseLabel(null);
      setAnimLocked(false);
      // Keep swept table cards hidden visually while passing untouched endedState so scoring never double-counts
      finalizeRoundAndCheckMatch(endedState);
    },
    [
      clearAnimVisuals,
      finalizeRoundAndCheckMatch,
      playDealCardSound,
      scheduleAnimTimer,
      setAnimLocked,
      triggerPilePulse,
      waitFrames,
      waitMs,
    ],
  );

  // --- EXECUTE MOVE (HUMAN & CPU, WITH FULL PLAY + CAPTURE + DEAL + SWEEP ANIMATIONS) ---
  const executeMove = useCallback(
    async (
      actor: ParticipantId,
      playedCard: Card,
      captureOption: CaptureOption | null,
      saveUndo = false,
    ) => {
      const current = matchStateRef.current;
      if (!current || isAnimatingRef.current) return;

      const timings = getAnimTimings(settingsRef.current, current.rules.speed);

      // Measure live source hand card rect BEFORE any state change
      const sourceRect =
        actor === 'player'
          ? measureRect(playerCardElsRef.current.get(playedCard.id)) ??
            measureRect(playerHandRowRef.current) ??
            getViewportCenterRect(68, 95)
          : measureRect(cpuCardElsRef.current.get(playedCard.id)) ??
            measureRect(cpuRowRef.current) ??
            getViewportCenterRect(30, 42);

      // ---- INTERACTIVE TUTORIAL MODE ----
      if (current.mode === 'tutorial' && actor === 'player') {
        const step = TUTORIAL_STEPS[current.tutorialStepIndex];
        if (step) {
          const playedCorrect = playedCard.id === step.requiredCardId;
          const capturedSig = (captureOption?.cards ?? [])
            .map((c) => c.id)
            .sort()
            .join('|');
          const requiredSig = [...step.requiredCaptureIds].sort().join('|');
          if (!playedCorrect || capturedSig !== requiredSig) {
            setShakingCardId(playedCard.id);
            window.setTimeout(() => setShakingCardId(null), 400);
            gameAudio.playErrorBuzz();
            showToast(
              settingsRef.current.language === 'fa'
                ? step.instructionFa
                : step.instructionEn,
              3200,
            );
            return;
          }

          setSelectedHandCardId(null);
          setSelectedTableIds([]);
          setActiveOptionIdx(0);

          const isSoorStep = step.index === TUTORIAL_STEPS.length - 1;
          const nextIdx = current.tutorialStepIndex + 1;
          const finishTutorialStep = () => {
            if (nextIdx >= TUTORIAL_STEPS.length) {
              gameAudio.playVictoryFanfare();
              setTutorialFinished(true);
              setGameState((prev) => ({...prev, score: prev.score + 20}));
            } else {
              gameAudio.playLevelUpStinger();
              setMatchState(createTutorialMatchState(current.rules, nextIdx));
              setGameState((prev) => ({...prev, score: prev.score + 5}));
            }
          };

          if (timings.mode === 'off' || !captureOption) {
            triggerMoveFx(playedCard, true, isSoorStep, current.rules.soorPoints);
            finishTutorialStep();
            return;
          }

          const session = ++animSessionRef.current;
          clearAllAnimTimers();
          setAnimLocked(true);
          pendingCommitRef.current = finishTutorialStep;

          const tableBox =
            measureRect(tableGridRef.current) ?? getViewportCenterRect(66, 92);
          const targetRects = captureOption.cards.map((c) => ({
            card: c,
            rect:
              measureRect(tableCardElsRef.current.get(c.id)) ?? {
                left: tableBox.left + tableBox.width * 0.5 - 33,
                top: tableBox.top + tableBox.height * 0.5 - 46,
                width: 66,
                height: 92,
              },
          }));
          const avgW =
            targetRects.reduce((s, r) => s + r.rect.width, 0) /
            Math.max(1, targetRects.length);
          const avgH =
            targetRects.reduce((s, r) => s + r.rect.height, 0) /
            Math.max(1, targetRects.length);
          const avgCx =
            targetRects.reduce(
              (s, r) => s + r.rect.left + r.rect.width * 0.5,
              0,
            ) / Math.max(1, targetRects.length);
          const avgCy =
            targetRects.reduce(
              (s, r) => s + r.rect.top + r.rect.height * 0.5,
              0,
            ) / Math.max(1, targetRects.length);

          const matchLandingRect: RectBox = {
            left: avgCx - avgW * 0.5 + 12,
            top: avgCy - avgH * 0.5 + 10,
            width: avgW,
            height: avgH,
          };

          setHiddenCardIds(new Set([playedCard.id]));
          setCapturingHighlightIds(
            new Set(captureOption.cards.map((c) => c.id)),
          );
          const playFlightId = `tut-play-${session}-${++flightSeqRef.current}`;
          setFlyingCards([
            {
              flightId: playFlightId,
              card: playedCard,
              from: sourceRect,
              to: matchLandingRect,
              baseSizeFrom: 'dest',
              faceMode: 'face-up',
              durationMs: timings.playHumanFlightMs,
              arcX: timings.reduced ? 0 : -12,
              arcY: timings.reduced ? 0 : -24,
              startRotateDeg: timings.reduced ? 0 : -6,
              endRotateDeg: timings.reduced ? 0 : 3,
              settleBounce: !timings.reduced,
              zIndex: 36,
            },
          ]);
          playDealCardSound(0);

          if (!(await waitMs(timings.playHumanFlightMs, session))) return;
          gameAudio.playFootstepWood();

          // Readable match beat
          if (!(await waitMs(timings.captureBeatMs, session))) return;

          // Collect into Player Captured Pile
          const pileRect =
            measureRect(playerPileRef.current) ??
            getViewportCenterRect(44, 34);
          setCapturingHighlightIds(new Set());
          setHiddenCardIds(
            new Set([playedCard.id, ...captureOption.cards.map((c) => c.id)]),
          );

          const waveSources = [
            {card: playedCard, rect: matchLandingRect},
            ...targetRects,
          ];
          setFlyingCards(
            waveSources.map((src, idx) => ({
              flightId: `tut-cap-${session}-${++flightSeqRef.current}-${src.card.id}`,
              card: src.card,
              from: src.rect,
              to: pileRect,
              baseSizeFrom: 'source',
              faceMode: 'face-up',
              durationMs: timings.captureFlightMs,
              delayMs: idx * timings.captureStaggerMs,
              arcX: timings.reduced ? 0 : 12,
              arcY: timings.reduced ? 0 : -18,
              endScale: 0.45,
              endOpacity: 0.85,
              zIndex: 35 + idx,
            })),
          );

          scheduleAnimTimer(timings.captureFlightMs, session, () => {
            triggerMoveFx(playedCard, true, isSoorStep, current.rules.soorPoints);
            triggerPilePulse(
              'player',
              isSoorStep
                ? `${t(settingsRef.current.language, 'soorExclaim')}${current.rules.soorPoints}`
                : `+${waveSources.length}`,
            );
          });

          const totalCapMs =
            (waveSources.length - 1) * timings.captureStaggerMs +
            timings.captureFlightMs +
            40;
          if (!(await waitMs(totalCapMs, session))) return;

          pendingCommitRef.current = null;
          clearAnimVisuals();
          setAnimLocked(false);
          finishTutorialStep();
          return;
        }
      }

      // ---- STANDARD 1v1 PLAY (CLASSIC / PRACTICE / CUSTOM) ----
      if (saveUndo && current.mode === 'practice') {
        setUndoStack((prev) => [...prev.slice(-8), current]);
      }

      const actorName =
        actor === 'player'
          ? t(settingsRef.current.language, 'playerLabel')
          : t(settingsRef.current.language, 'cpuLabel');

      const {
        nextState: afterPlay,
        wasCapture,
        wasSoor,
      } = applyCardMove(current, actor, playedCard, captureOption, actorName);

      if (actor === 'player') {
        setSelectedHandCardId(null);
        setSelectedTableIds([]);
        setActiveOptionIdx(0);
      }

      const {
        nextState: afterDeal,
        dealt,
        roundOver,
      } = dealNextHandIfNeeded(afterPlay);

      const syncLiveScore = (st: MatchState) => {
        const livePlayerScore =
          st.matchScores.player + st.soors.player * st.rules.soorPoints;
        setGameState((prev) => ({
          ...prev,
          score: Math.max(prev.score, livePlayerScore),
        }));
      };

      // Instant resolution when Card Animations are Off
      if (timings.mode === 'off') {
        triggerMoveFx(
          playedCard,
          wasCapture,
          wasSoor,
          current.rules.soorPoints,
        );
        if (dealt) {
          gameAudio.playFootstepWood();
        }
        syncLiveScore(afterDeal);
        setMatchState(afterDeal);
        if (roundOver) {
          finalizeRoundAndCheckMatch(afterDeal);
        }
        return;
      }

      const session = ++animSessionRef.current;
      clearAllAnimTimers();
      setAnimLocked(true);

      // Authoritative fallback if user pauses or disables animations mid-flight
      pendingCommitRef.current = () => {
        syncLiveScore(afterDeal);
        setMatchState(afterDeal);
        if (roundOver) {
          finalizeRoundAndCheckMatch(afterDeal);
        }
      };

      // -------------------------------------------------------------
      // CASE A: DISCARD (Hand -> Exact Measured Table Slot)
      // -------------------------------------------------------------
      if (!wasCapture || !captureOption) {
        // Remove card from hand immediately and mount it hidden in its exact destination table slot
        setHiddenCardIds(new Set([playedCard.id]));
        setMatchState(afterPlay);

        const layoutReady = await waitFrames(2, session);
        if (!layoutReady) return;

        const tableBox =
          measureRect(tableGridRef.current) ?? getViewportCenterRect(66, 92);
        const destRect =
          measureRect(tableCardElsRef.current.get(playedCard.id)) ?? {
            left: tableBox.left + tableBox.width * 0.5 - 33,
            top: tableBox.top + tableBox.height * 0.5 - 46,
            width: 66,
            height: 92,
          };

        const flightDuration =
          actor === 'player'
            ? timings.playHumanFlightMs
            : timings.playCpuFlightMs;
        const flightId = `discard-${session}-${++flightSeqRef.current}-${playedCard.id}`;

        setFlyingCards([
          {
            flightId,
            card: playedCard,
            from: sourceRect,
            to: destRect,
            baseSizeFrom: 'dest',
            faceMode:
              actor === 'cpu' && !timings.reduced ? 'flip-to-up' : 'face-up',
            durationMs: flightDuration,
            arcX: timings.reduced ? 0 : actor === 'player' ? -12 : 12,
            arcY: timings.reduced ? 0 : actor === 'player' ? -24 : 18,
            startRotateDeg: timings.reduced ? 0 : actor === 'player' ? -7 : 8,
            midRotateDeg: timings.reduced ? 0 : actor === 'player' ? 3 : -4,
            endRotateDeg: 0,
            settleBounce: !timings.reduced,
            zIndex: 35,
          },
        ]);
        playDealCardSound(actor === 'player' ? 0 : 2);

        if (!(await waitMs(flightDuration, session))) return;

        gameAudio.playFootstepWood();
        setHiddenCardIds(new Set());
        setFlyingCards([]);
        syncLiveScore(afterPlay);

        if (dealt) {
          if (!(await waitMs(timings.reduced ? 60 : 120, session))) return;
          const handDealItems = buildHandDealOrder(afterDeal);
          await runDealAnimation(
            afterDeal,
            handDealItems,
            afterDeal.deck.length + handDealItems.length,
            session,
          );
          return;
        }
        if (roundOver) {
          await runEndOfRoundSweep(afterPlay, session);
          return;
        }

        pendingCommitRef.current = null;
        setAnimLocked(false);
        return;
      }

      // -------------------------------------------------------------
      // CASE B: CAPTURE (Play Flight -> Match Beat -> Collection Waves)
      // -------------------------------------------------------------
      const tableBox =
        measureRect(tableGridRef.current) ?? getViewportCenterRect(66, 92);
      const targetRects = captureOption.cards.map((c) => ({
        card: c,
        rect:
          measureRect(tableCardElsRef.current.get(c.id)) ?? {
            left: tableBox.left + tableBox.width * 0.5 - 33,
            top: tableBox.top + tableBox.height * 0.5 - 46,
            width: 66,
            height: 92,
          },
      }));

      const avgW =
        targetRects.reduce((s, r) => s + r.rect.width, 0) /
        Math.max(1, targetRects.length);
      const avgH =
        targetRects.reduce((s, r) => s + r.rect.height, 0) /
        Math.max(1, targetRects.length);
      const avgCx =
        targetRects.reduce(
          (s, r) => s + r.rect.left + r.rect.width * 0.5,
          0,
        ) / Math.max(1, targetRects.length);
      const avgCy =
        targetRects.reduce(
          (s, r) => s + r.rect.top + r.rect.height * 0.5,
          0,
        ) / Math.max(1, targetRects.length);

      const offsetX = actor === 'player' ? 14 : -14;
      const offsetY = actor === 'player' ? 10 : -8;
      const clampedLeft = Math.max(
        tableBox.left + 4,
        Math.min(
          tableBox.left + Math.max(4, tableBox.width - avgW - 4),
          avgCx - avgW * 0.5 + offsetX,
        ),
      );
      const clampedTop = Math.max(
        tableBox.top + 4,
        Math.min(
          tableBox.top + Math.max(4, tableBox.height - avgH - 4),
          avgCy - avgH * 0.5 + offsetY,
        ),
      );

      const matchLandingRect: RectBox = {
        left: clampedLeft,
        top: clampedTop,
        width: avgW,
        height: avgH,
      };

      // Hide played card from hand immediately while keeping table & pile counters pre-capture
      setHiddenCardIds(new Set([playedCard.id]));
      setCapturingHighlightIds(new Set(captureOption.cards.map((c) => c.id)));

      const playDuration =
        actor === 'player'
          ? timings.playHumanFlightMs
          : timings.playCpuFlightMs;
      const playFlightId = `cap-play-${session}-${++flightSeqRef.current}-${playedCard.id}`;

      setFlyingCards([
        {
          flightId: playFlightId,
          card: playedCard,
          from: sourceRect,
          to: matchLandingRect,
          baseSizeFrom: 'dest',
          faceMode:
            actor === 'cpu' && !timings.reduced ? 'flip-to-up' : 'face-up',
          durationMs: playDuration,
          arcX: timings.reduced ? 0 : actor === 'player' ? -14 : 14,
          arcY: timings.reduced ? 0 : actor === 'player' ? -26 : 16,
          startRotateDeg: timings.reduced ? 0 : actor === 'player' ? -7 : 8,
          midRotateDeg: timings.reduced ? 0 : actor === 'player' ? 4 : -4,
          endRotateDeg: timings.reduced ? 0 : actor === 'player' ? 3 : -3,
          settleBounce: !timings.reduced,
          zIndex: 38,
        },
      ]);
      playDealCardSound(actor === 'player' ? 1 : 3);

      if (!(await waitMs(playDuration, session))) return;
      gameAudio.playFootstepWood();

      // Readable match beat (~220–280ms) so player clearly sees the matched cards before sweep
      if (!(await waitMs(timings.captureBeatMs, session))) return;

      // Launch captured table cards + played card in tight staggered waves into owner's pile
      const pileRect =
        measureRect(
          actor === 'player' ? playerPileRef.current : cpuPileRef.current,
        ) ?? getViewportCenterRect(44, 34);

      setCapturingHighlightIds(new Set());
      setHiddenCardIds(
        new Set([playedCard.id, ...captureOption.cards.map((c) => c.id)]),
      );

      const waveSources = [
        {card: playedCard, rect: matchLandingRect},
        ...targetRects,
      ];

      const waveFlights: FlyingCardItem[] = waveSources.map((src, idx) => ({
        flightId: `cap-wave-${session}-${++flightSeqRef.current}-${src.card.id}`,
        card: src.card,
        from: src.rect,
        to: pileRect,
        baseSizeFrom: 'source',
        faceMode: 'face-up',
        durationMs: timings.captureFlightMs,
        delayMs: idx * timings.captureStaggerMs,
        arcX: timings.reduced ? 0 : actor === 'player' ? 14 : -14,
        arcY: timings.reduced ? 0 : -20,
        startRotateDeg:
          idx === 0 && !timings.reduced ? (actor === 'player' ? 3 : -3) : 0,
        midRotateDeg: timings.reduced ? 0 : idx % 2 === 0 ? 7 : -7,
        endRotateDeg: timings.reduced ? 0 : actor === 'player' ? 6 : -6,
        startScale: 1,
        midScale: timings.reduced ? 0.86 : 0.94,
        endScale: 0.45,
        endOpacity: 0.85,
        zIndex: 35 + idx,
      }));

      setFlyingCards(waveFlights);

      waveSources.forEach((_, idx) => {
        const arriveAt = idx * timings.captureStaggerMs + timings.captureFlightMs;
        scheduleAnimTimer(arriveAt, session, () => {
          setDisplayCapturedDelta((prev) => ({
            ...prev,
            [actor]: prev[actor] + 1,
          }));
          if (idx === 0) {
            triggerMoveFx(playedCard, true, wasSoor, current.rules.soorPoints);
            triggerPilePulse(
              actor,
              wasSoor
                ? `${t(settingsRef.current.language, 'soorExclaim')}${current.rules.soorPoints}`
                : `+${waveSources.length}`,
            );
          } else {
            playDealCardSound(idx);
          }
        });
      });

      const totalWaveMs =
        (waveSources.length - 1) * timings.captureStaggerMs +
        timings.captureFlightMs +
        35;
      if (!(await waitMs(totalWaveMs, session))) return;

      // Commit post-capture state seamlessly once cards have stacked into the pile
      setDisplayCapturedDelta({player: 0, cpu: 0});
      setFlyingCards([]);
      setHiddenCardIds(new Set());
      setMatchState(afterPlay);
      syncLiveScore(afterPlay);

      if (dealt) {
        if (!(await waitMs(timings.reduced ? 60 : 120, session))) return;
        const handDealItems = buildHandDealOrder(afterDeal);
        await runDealAnimation(
          afterDeal,
          handDealItems,
          afterDeal.deck.length + handDealItems.length,
          session,
        );
        return;
      }

      if (roundOver) {
        await runEndOfRoundSweep(afterPlay, session);
        return;
      }

      pendingCommitRef.current = null;
      setAnimLocked(false);
    },
    [
      clearAllAnimTimers,
      clearAnimVisuals,
      finalizeRoundAndCheckMatch,
      playDealCardSound,
      runDealAnimation,
      runEndOfRoundSweep,
      scheduleAnimTimer,
      setAnimLocked,
      showToast,
      triggerMoveFx,
      triggerPilePulse,
      waitFrames,
      waitMs,
    ],
  );

  // --- PLAYER CARD INTERACTIONS ---
  const handleSelectHandCard = useCallback(
    (card: Card) => {
      if (!isPlayerTurn || isAnimatingRef.current || !matchState) return;
      if (selectedHandCardId === card.id) {
        const opts = findLegalCaptureOptions(
          card,
          matchState.table,
          matchState.rules,
          isFinalTurnOfRound(matchState),
        );
        if (opts.length > 0) {
          if (selectedTableIds.length > 0) {
            const customOpt = matchSelectedTableIds(selectedTableIds, opts);
            if (!customOpt) {
              setShakingCardId(card.id);
              window.setTimeout(() => setShakingCardId(null), 400);
              gameAudio.playErrorBuzz();
              showToast(t(lang, 'invalidCapture'));
              return;
            }
            void executeMove('player', card, customOpt, true);
          } else {
            const chosen = opts[Math.min(activeOptionIdx, opts.length - 1)];
            void executeMove('player', card, chosen, true);
          }
        } else {
          void executeMove('player', card, null, true);
        }
        return;
      }

      gameAudio.playHoverMicroTone();
      setSelectedHandCardId(card.id);
      setSelectedTableIds([]);
      setActiveOptionIdx(0);
    },
    [
      isPlayerTurn,
      matchState,
      selectedHandCardId,
      selectedTableIds,
      activeOptionIdx,
      executeMove,
      lang,
      showToast,
    ],
  );

  const handleTapTableCard = useCallback(
    (tableCard: Card) => {
      if (!isPlayerTurn || isAnimatingRef.current || !matchState) return;
      if (!selectedHandCard) {
        gameAudio.playHoverMicroTone();
        showToast(t(lang, 'selectCardHint'), 1600);
        return;
      }

      if (legalOptions.length === 0) {
        void executeMove('player', selectedHandCard, null, true);
        return;
      }

      if (!legalTableCardIds.has(tableCard.id)) {
        setShakingCardId(tableCard.id);
        window.setTimeout(() => setShakingCardId(null), 400);
        gameAudio.playErrorBuzz();
        showToast(t(lang, 'invalidCapture'));
        return;
      }

      const matchingOpts = legalOptions.filter((opt) =>
        opt.cards.some((c) => c.id === tableCard.id),
      );
      if (matchingOpts.length === 1 && selectedTableIds.length === 0) {
        const opt = matchingOpts[0];
        const alreadyActive = activeCaptureOption?.key === opt.key;
        if (alreadyActive) {
          void executeMove('player', selectedHandCard, opt, true);
        } else {
          gameAudio.playCrispClick();
          const idx = legalOptions.findIndex((o) => o.key === opt.key);
          setActiveOptionIdx(Math.max(0, idx));
          setSelectedTableIds(opt.cards.map((c) => c.id));
        }
        return;
      }

      gameAudio.playCrispClick();
      setSelectedTableIds((prev) => {
        const exists = prev.includes(tableCard.id);
        return exists
          ? prev.filter((id) => id !== tableCard.id)
          : [...prev, tableCard.id];
      });
    },
    [
      isPlayerTurn,
      matchState,
      selectedHandCard,
      legalOptions,
      legalTableCardIds,
      selectedTableIds,
      activeCaptureOption,
      executeMove,
      lang,
      showToast,
    ],
  );

  const handleConfirmMove = useCallback(() => {
    if (!isPlayerTurn || isAnimatingRef.current || !matchState || !selectedHandCard) {
      return;
    }

    if (legalOptions.length === 0) {
      void executeMove('player', selectedHandCard, null, true);
      return;
    }

    if (selectedTableIds.length > 0) {
      const matched = matchSelectedTableIds(selectedTableIds, legalOptions);
      if (!matched) {
        setShakingCardId(selectedHandCard.id);
        window.setTimeout(() => setShakingCardId(null), 400);
        gameAudio.playErrorBuzz();
        showToast(t(lang, 'invalidCapture'));
        return;
      }
      void executeMove('player', selectedHandCard, matched, true);
      return;
    }

    if (activeCaptureOption) {
      void executeMove('player', selectedHandCard, activeCaptureOption, true);
    }
  }, [
    isPlayerTurn,
    matchState,
    selectedHandCard,
    legalOptions,
    selectedTableIds,
    activeCaptureOption,
    executeMove,
    lang,
    showToast,
  ]);

  const handleUndo = useCallback(() => {
    if (!undoStack.length) return;
    abortAnimations(false);
    gameAudio.playCrispClick();
    const prevState = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setMatchState(prevState);
    setSelectedHandCardId(null);
    setSelectedTableIds([]);
    setActiveOptionIdx(0);
  }, [abortAnimations, undoStack]);

  const handleStartNextRound = useCallback(() => {
    if (!matchState || !roundSummary) return;
    abortAnimations(false);
    const nextRoundNum = matchState.roundNumber + 1;
    const nextMatch = createInitialRoundState(
      matchState.mode,
      matchState.rules,
      nextRoundNum,
      {
        player: roundSummary.playerMatchTotal,
        cpu: roundSummary.cpuMatchTotal,
      },
    );
    setRoundSummary(null);
    setSelectedHandCardId(null);
    setSelectedTableIds([]);
    setActiveOptionIdx(0);
    setUndoStack([]);
    setGameState((prev) => ({
      ...prev,
      level: nextRoundNum,
      score: roundSummary.playerMatchTotal,
    }));
    const dealItems = buildInitialDealOrder(nextMatch);
    void runDealAnimation(
      nextMatch,
      dealItems,
      nextMatch.deck.length + dealItems.length,
    );
  }, [abortAnimations, matchState, roundSummary, runDealAnimation]);

  // --- CPU TURN SCHEDULER (Strictly 1v1: fires only when activeTurn === 'cpu' & not animating) ---
  useEffect(() => {
    if (
      gameState.status !== 'PLAYING' ||
      isAnimating ||
      isGameMenuOpen ||
      isHowToPlayOpen ||
      activeSubModal !== null ||
      confirmIntent !== null ||
      roundSummary !== null ||
      tutorialFinished ||
      !matchState ||
      matchState.mode === 'tutorial' ||
      matchState.activeTurn !== 'cpu'
    ) {
      return;
    }

    const baseDelay = getConfig('cpuThinkDelayMs');
    const speedMult =
      matchState.rules.speed === 'fast'
        ? 0.55
        : matchState.rules.speed === 'relaxed'
          ? 1.45
          : 1.0;
    const delayMs = Math.max(240, Math.round(baseDelay * speedMult));

    const timer = window.setTimeout(() => {
      const latest = matchStateRef.current;
      if (isAnimatingRef.current || !latest || latest.activeTurn !== 'cpu') {
        return;
      }
      if (latest.hands.cpu.length === 0) return;

      const decision = chooseCpuMove(
        latest,
        'cpu',
        latest.rules.difficulty,
        assistOnRef.current,
      );
      void executeMove('cpu', decision.card, decision.capture, false);
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [
    gameState.status,
    isAnimating,
    isGameMenuOpen,
    isHowToPlayOpen,
    activeSubModal,
    confirmIntent,
    roundSummary,
    tutorialFinished,
    matchState,
    executeMove,
  ]);

  // --- KEYBOARD SHORTCUTS (Desktop parity: Arrows/A/D, Enter/Space, Esc/P) ---
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const isEscape = e.key === 'Escape' || e.code === 'Escape';
      const isPauseP =
        (e.key === 'p' || e.key === 'P') &&
        gameStateRef.current.status === 'PLAYING';

      if (isEscape) {
        if (confirmIntent) {
          e.preventDefault();
          setConfirmIntent(null);
          return;
        }
        if (isHowToPlayOpen) {
          e.preventDefault();
          setIsHowToPlayOpen(false);
          return;
        }
        if (activeSubModal) {
          e.preventDefault();
          setActiveSubModal(null);
          return;
        }
        if (gameStateRef.current.status === 'PLAYING') {
          e.preventDefault();
          if (isAnimatingRef.current) abortAnimations(true);
          setIsGameMenuOpen((prev) => !prev);
          return;
        }
        if (gameStateRef.current.status === 'START') {
          exitChat({}).catch(() => {});
          return;
        }
        if (
          gameStateRef.current.status === 'GAME_OVER' ||
          gameStateRef.current.status === 'VICTORY'
        ) {
          e.preventDefault();
          setGameState((prev) => ({...prev, status: 'START'}));
          return;
        }
      }

      if (
        isPauseP &&
        !isHowToPlayOpen &&
        !roundSummary &&
        activeSubModal === null &&
        confirmIntent === null
      ) {
        e.preventDefault();
        if (isAnimatingRef.current) abortAnimations(true);
        setIsGameMenuOpen((prev) => !prev);
        return;
      }

      if (!isPlayerTurn || !matchStateRef.current) return;

      const hand = matchStateRef.current.hands.player;
      if (!hand.length) return;

      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        const curIdx = hand.findIndex((c) => c.id === selectedHandCardId);
        const nextIdx = (curIdx + 1) % hand.length;
        gameAudio.playHoverMicroTone();
        setSelectedHandCardId(hand[nextIdx].id);
        setSelectedTableIds([]);
        setActiveOptionIdx(0);
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        const curIdx = hand.findIndex((c) => c.id === selectedHandCardId);
        const nextIdx = curIdx <= 0 ? hand.length - 1 : curIdx - 1;
        gameAudio.playHoverMicroTone();
        setSelectedHandCardId(hand[nextIdx].id);
        setSelectedTableIds([]);
        setActiveOptionIdx(0);
      } else if (e.key === 'Enter' || e.key === ' ') {
        const activeEl = document.activeElement;
        if (activeEl instanceof HTMLButtonElement) return;
        e.preventDefault();
        if (!selectedHandCardId) {
          setSelectedHandCardId(hand[0].id);
        } else {
          handleConfirmMove();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    abortAnimations,
    confirmIntent,
    isHowToPlayOpen,
    activeSubModal,
    roundSummary,
    isPlayerTurn,
    selectedHandCardId,
    handleConfirmMove,
    exitChat,
  ]);

  // --- ON-DEMAND REF-CACHED VFX LOOP (ZERO IDLE RAF ON GALAXY A12!) ---
  const isPausedRef = useRef(false);
  isPausedRef.current =
    isGameMenuOpen ||
    isHowToPlayOpen ||
    activeSubModal !== null ||
    confirmIntent !== null;

  const update = (dt: number) => {
    if (isPausedRef.current || !soorRendererRef.current) return;
    stepFxState(
      fxStateRef.current,
      soorRendererRef.current,
      dt,
      settingsRef.current.reducedMotion,
    );
  };

  const draw = (ctx: CanvasRenderingContext2D) => {
    prepareCanvas(ctx, fxWidth, fxHeight);
    if (soorRendererRef.current) {
      drawFxOverlay(
        ctx,
        fxWidth,
        fxHeight,
        assetsRef.current,
        soorRendererRef.current,
        fxStateRef.current,
      );
    }
  };

  const updateRef = useRef(update);
  const drawRef = useRef(draw);
  updateRef.current = update;
  drawRef.current = draw;

  useEffect(() => {
    if (!fxActive || !isPageVisible) return;
    stepperRef.current = createFixedStepper(
      getConfig('stepMs'),
      getConfig('maxSubSteps'),
    );
    let raf = 0;
    const loop = (time: number) => {
      stepperRef.current?.(time, (dt) => updateRef.current(dt));
      const ctx = fxCanvasRef.current?.getContext('2d');
      if (ctx) drawRef.current(ctx);
      if (hasActiveFx(fxStateRef.current)) {
        raf = requestAnimationFrame(loop);
      } else {
        setFxActive(false);
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [fxActive, isPageVisible]);

  // --- DERIVED DISPLAY VALUES ---
  const isMusicPlaying =
    !['GAME_OVER', 'VICTORY'].includes(gameState.status) && !isMusicMuted;

  const playerClubsNow = useMemo(
    () =>
      matchState
        ? matchState.captured.player.filter((c) => c.suit === 'clubs').length
        : 0,
    [matchState],
  );
  const cpuClubsNow = useMemo(
    () =>
      matchState
        ? matchState.captured.cpu.filter((c) => c.suit === 'clubs').length
        : 0,
    [matchState],
  );

  const activeTutorialStep =
    matchState?.mode === 'tutorial'
      ? TUTORIAL_STEPS[matchState.tutorialStepIndex] ?? null
      : null;

  const activeOptionCardIds = useMemo(() => {
    const set = new Set<string>();
    if (selectedTableIds.length > 0) {
      for (const id of selectedTableIds) set.add(id);
    } else if (activeCaptureOption) {
      for (const c of activeCaptureOption.cards) set.add(c.id);
    }
    return set;
  }, [selectedTableIds, activeCaptureOption]);

  const cpuDifficultyLabel = useMemo(() => {
    const d = matchState?.rules.difficulty ?? settings.customRules.difficulty;
    return t(
      lang,
      d === 'easy' ? 'diffEasy' : d === 'normal' ? 'diffNormal' : 'diffHard',
    );
  }, [matchState?.rules.difficulty, settings.customRules.difficulty, lang]);

  // Procedural table surface CSS for the 4 local non-image finishes
  const localTableStyle = useMemo<React.CSSProperties>(() => {
    if (activeTable.assetPath) return {};
    if (activeTable.pattern === 'wood') {
      return {
        backgroundImage: `repeating-linear-gradient(90deg, ${activeTable.primary} 0px, ${activeTable.secondary} 14px, ${activeTable.primary} 28px)`,
      };
    }
    if (activeTable.pattern === 'marble') {
      return {
        backgroundImage: `radial-gradient(ellipse at 30% 25%, #2d3038 0%, ${activeTable.primary} 48%, ${activeTable.secondary} 100%)`,
      };
    }
    return {
      backgroundImage: `radial-gradient(circle at 50% 45%, ${activeTable.primary} 0%, ${activeTable.secondary} 100%)`,
    };
  }, [activeTable]);

  // Confirm handler for Restart Match / Return to Menu
  const handleConfirmIntent = useCallback(() => {
    const intent = confirmIntent;
    setConfirmIntent(null);
    setIsGameMenuOpen(false);
    abortAnimations(false);
    if (intent === 'restart') {
      startRun(gameStateRef.current.level, levelStartScoreRef.current);
    } else if (intent === 'quit') {
      setIsHowToPlayOpen(false);
      setActiveSubModal(null);
      setRoundSummary(null);
      setTutorialFinished(false);
      setMatchState(null);
      setGameState((prev) => ({...prev, status: 'START'}));
    }
  }, [abortAnimations, confirmIntent, startRun]);

  const liveDeckCount =
    displayDeckCount !== null ? displayDeckCount : (matchState?.deck.length ?? 0);
  const livePlayerCapturedCount =
    (matchState?.captured.player.length ?? 0) + displayCapturedDelta.player;
  const liveCpuCapturedCount =
    (matchState?.captured.cpu.length ?? 0) + displayCapturedDelta.cpu;

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      style={{fontFamily: THEME.fontUi}}
      className="fixed inset-0 w-screen h-[100dvh] overflow-hidden touch-none flex flex-col bg-[#071410] text-amber-50 select-none">
      {/* Background Music */}
      <BackgroundMusic
        url={BACKGROUND_MUSIC_PATH}
        isPlaying={isMusicPlaying}
        isMuted={isMusicMuted}
        volume={getConfig('defaultMusicVolume')}
      />

      {/* FULL-BLEED 1:1 ROOM BACKGROUND (Zero stretching, lazy-decoded, only active room in RAM!) */}
      <div
        className="absolute inset-0 z-0 pointer-events-none overflow-hidden"
        style={{
          background: `radial-gradient(circle at 50% 45%, ${activeEnvironment.gradient[0]}, ${activeEnvironment.gradient[2]})`,
        }}>
        <img
          src={activeEnvironment.assetPath}
          alt=""
          aria-hidden="true"
          decoding="async"
          className="w-full h-full object-cover object-center block"
        />
        {/* Subtle readability scrim (lighter on Low quality to save GPU compositing) */}
        <div
          className="absolute inset-0"
          style={{
            background: lowQuality
              ? 'rgba(5, 12, 10, 0.34)'
              : 'radial-gradient(circle at 50% 48%, rgba(5,12,10,0.16) 0%, rgba(4,10,8,0.56) 100%)',
          }}
        />
      </div>

      {/* Loading Screen */}
      {!assetsReady && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#071410] text-amber-200 gap-3">
          <div className="w-12 h-12 rounded-full border-4 border-amber-400/30 border-t-amber-400 animate-spin" />
          <div
            style={{fontFamily: THEME.fontDisplay}}
            className="text-lg font-bold tracking-widest text-amber-300">
            FOUR BARG ULTIMATE
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* COMPACT TOP HUD BAR (Fits cleanly at 360px portrait & short landscape) */}
      {/* =================================================================== */}
      {gameState.status === 'PLAYING' && matchState && (
        <header
          dir="ltr"
          style={{paddingTop: 'max(6px, env(safe-area-inset-top, 0px))'}}
          className="relative z-20 w-full max-w-full overflow-x-hidden flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1 px-2 sm:px-3 pb-1.5 bg-[#061510]/92 border-b border-amber-500/40 shrink-0">
          <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 min-w-0">
            {/* Round & Deal Pill */}
            <div className="px-1.5 py-0.5 rounded-md bg-black/55 border border-amber-500/35 text-[10px] sm:text-xs font-extrabold text-amber-200 whitespace-nowrap">
              R{matchState.roundNumber} · {t(lang, 'deal')}{' '}
              {matchState.dealNumber}/{matchState.totalDealsInRound}
            </div>

            {/* Deck Remaining Pill */}
            <div className="px-1.5 py-0.5 rounded-md bg-emerald-950/90 border border-emerald-500/40 text-[10px] sm:text-xs font-bold text-emerald-200 whitespace-nowrap">
              {t(lang, 'deck')}: {liveDeckCount}
            </div>

            {/* Target Score (hidden on ultra-narrow <400px to keep 1 crisp row) */}
            <div className="max-[400px]:hidden px-1.5 py-0.5 rounded-md bg-black/45 border border-amber-500/25 text-[10px] sm:text-xs font-bold text-amber-300/90 whitespace-nowrap">
              {t(lang, 'target')} {matchState.rules.targetScore}
            </div>

            {/* Turn Indicator */}
            <div
              className={`px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-extrabold whitespace-nowrap border ${
                animPhaseLabel
                  ? 'bg-amber-950/95 text-amber-200 border-amber-400/60'
                  : matchState.activeTurn === 'player'
                    ? 'bg-amber-400 text-slate-950 border-amber-100'
                    : 'bg-rose-950/95 text-rose-200 border-rose-400/50'
              }`}>
              {animPhaseLabel ??
                (matchState.activeTurn === 'player'
                  ? t(lang, 'yourTurn')
                  : t(lang, 'cpuTurn'))}
            </div>
          </div>

          {/* Right HUD Controls: Settings + Pause/Menu (generous one-handed targets) */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                if (isAnimatingRef.current) abortAnimations(true);
                setActiveSubModal('settings');
              }}
              aria-label={t(lang, 'settings')}
              className="min-w-[38px] min-h-[38px] sm:min-w-[40px] sm:min-h-[40px] rounded-lg bg-emerald-950/95 border border-amber-500/45 text-amber-200 hover:border-amber-300 active:scale-95 flex items-center justify-center">
              <Settings size={16} />
            </button>

            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                if (isAnimatingRef.current) abortAnimations(true);
                setIsGameMenuOpen(true);
              }}
              aria-label={t(lang, 'gameMenu')}
              className="min-h-[38px] sm:min-h-[40px] px-2.5 rounded-lg bg-gradient-to-b from-amber-400 to-amber-500 text-slate-950 font-black text-xs flex items-center gap-1 active:scale-95">
              <Menu size={15} />
              <span>{t(lang, 'menu')}</span>
            </button>
          </div>
        </header>
      )}

      {/* =================================================================== */}
      {/* PORTRAIT-FIRST 1v1 GAMEPLAY STAGE (Scales cleanly to any screen!)   */}
      {/* =================================================================== */}
      {assetsReady && gameState.status === 'PLAYING' && matchState && (
        <main className="relative z-10 flex-1 min-h-0 w-full flex flex-col items-center justify-between px-2 sm:px-4 py-1.5 sm:py-2 [@media(max-height:450px)]:py-1 gap-1.5 sm:gap-2 [@media(max-height:450px)]:gap-1">
          {/* Responsive content rail: full width on portrait phones, comfortable max width on wide desktops */}
          <div className="w-full max-w-[680px] lg:max-w-[820px] flex-1 min-h-0 flex flex-col justify-between gap-1.5 sm:gap-2 [@media(max-height:450px)]:gap-1">
            {/* ============================================================= */}
            {/* TOP SECTION — CPU OPPONENT INFO BAR + HIDDEN CARDS            */}
            {/* ============================================================= */}
            <section
              aria-label="CPU Opponent"
              className={`w-full rounded-xl px-2.5 py-1.5 [@media(max-height:450px)]:py-1 bg-[#071913]/92 border flex items-center justify-between gap-2 shrink-0 transition-colors ${
                matchState.activeTurn === 'cpu'
                  ? 'border-amber-400 ring-1 ring-amber-400/70'
                  : 'border-amber-500/35'
              }`}>
              <div className="flex items-center gap-2 min-w-0">
                {/* Optional CPU Avatar (Hidden by default when cpuAvatar === 'none') */}
                {settings.cpuAvatar !== 'none' && (
                  <AvatarMedallion
                    avatarId={settings.cpuAvatar}
                    sizeClass="w-9 h-9"
                    isActive={matchState.activeTurn === 'cpu'}
                  />
                )}
                <div className="min-w-0 leading-tight">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-extrabold text-xs sm:text-sm text-amber-100 truncate">
                      {t(lang, 'cpuOpponent')}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-rose-950/90 border border-rose-400/45 text-[9px] sm:text-[10px] font-bold text-rose-200 uppercase">
                      {cpuDifficultyLabel}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] sm:text-xs text-amber-200/90 mt-0.5">
                    <span className="font-black text-rose-300">
                      {matchState.matchScores.cpu}
                      <span className="text-amber-300/60 font-semibold">
                        /{matchState.rules.targetScore}
                      </span>
                    </span>
                    <span>♣{cpuClubsNow}</span>
                    <span>
                      {t(lang, 'capturedStack')}: {liveCpuCapturedCount}
                    </span>
                    {matchState.soors.cpu > 0 && (
                      <span className="text-amber-300 font-bold">
                        ★{matchState.soors.cpu}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Neat Row of CPU Hidden Card Backs (DOM-measured per card ID) */}
              <div
                ref={cpuRowRef}
                className="flex items-center -space-x-2.5 sm:-space-x-2 shrink-0 min-h-[38px]">
                {matchState.hands.cpu.length > 0 ? (
                  matchState.hands.cpu.map((c) => (
                    <CardBackView
                      key={c.id}
                      cardBackId={settings.cardBackId}
                      sizeClass="w-7 sm:w-8 [@media(max-height:450px)]:w-6"
                      isHidden={hiddenCardIds.has(c.id)}
                      cardRef={(el) => registerCpuCardEl(c.id, el)}
                    />
                  ))
                ) : (
                  <span className="text-[10px] text-amber-300/60 font-bold px-1">
                    0
                  </span>
                )}
              </div>
            </section>

            {/* ============================================================= */}
            {/* CENTER SECTION — SPACIOUS PORTRAIT-PROPORTION GAME TABLE      */}
            {/* ============================================================= */}
            <section
              aria-label="Card Table"
              style={{
                borderColor: activeTable.trim,
                backgroundColor: activeTable.woodRail,
              }}
              className="relative flex-1 min-h-0 w-full rounded-[26px] p-[5px] sm:p-[7px] border-2 shadow-[0_12px_28px_rgba(0,0,0,0.65)] flex flex-col overflow-hidden">
              {/* Inner Felt / Carpet / Wood / Marble Surface */}
              <div
                style={localTableStyle}
                className="relative flex-1 min-h-0 w-full rounded-[20px] border border-amber-300/45 overflow-hidden flex flex-col justify-between">
                {/* Active 1:1 Table Texture (object-cover, never squished!) */}
                {activeTable.assetPath && (
                  <img
                    src={activeTable.assetPath}
                    alt=""
                    aria-hidden="true"
                    decoding="async"
                    className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
                  />
                )}

                {/* Subtle Suit Watermark for Local Four-Suit Pattern */}
                {!activeTable.assetPath && activeTable.pattern === 'suits' && (
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center text-amber-300/10 text-4xl sm:text-5xl tracking-[0.45em] font-serif">
                    ♠ ♥ ♣ ♦
                  </div>
                )}

                {/* Calm Contrast Tint so Traditional Ivory Cards Always Pop (slightly deeper on cream/white marble) */}
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    backgroundColor: activeTable.isLightSurface
                      ? 'rgba(12, 16, 20, 0.34)'
                      : 'rgba(6, 12, 10, 0.22)',
                  }}
                />

                {/* Top Table Rail: Separated Deck Stack | CPU Won Stack | Player Won Stack */}
                <div className="relative z-10 w-full flex items-center justify-between gap-1.5 px-2.5 pt-2 pb-1 [@media(max-height:450px)]:pt-1">
                  {/* Deck Stack (DOM-measured origin for all dealt cards + tactile recoil!) */}
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#061410]/88 border border-amber-400/45">
                    <div
                      ref={deckRef}
                      className="relative flex items-center justify-center">
                      <div
                        key={`deck-pulse-${deckPulseKey}`}
                        className={`relative flex items-center justify-center ${
                          deckPulseKey > 0 ? 'animate-deck-recoil' : ''
                        }`}>
                        {liveDeckCount > 0 ? (
                          <>
                            {liveDeckCount > 12 && (
                              <span
                                aria-hidden="true"
                                className="absolute inset-0 translate-x-[2px] translate-y-[2px] rounded-md bg-amber-900/80 border border-amber-500/45 pointer-events-none"
                              />
                            )}
                            {liveDeckCount > 4 && (
                              <span
                                aria-hidden="true"
                                className="absolute inset-0 translate-x-[1px] translate-y-[1px] rounded-md bg-amber-950/90 border border-amber-400/55 pointer-events-none"
                              />
                            )}
                            <CardBackView
                              cardBackId={settings.cardBackId}
                              sizeClass="w-5 [@media(max-height:450px)]:w-4"
                              className="relative z-10"
                            />
                          </>
                        ) : (
                          <div className="w-5 [@media(max-height:450px)]:w-4 aspect-[2.5/3.5] rounded border border-dashed border-amber-400/35 bg-black/25" />
                        )}
                      </div>
                    </div>
                    <div className="leading-none">
                      <div className="text-[9px] text-amber-300/85 font-bold uppercase">
                        {t(lang, 'deck')}
                      </div>
                      <div className="text-xs font-black text-amber-100 tabular-nums">
                        {liveDeckCount}
                      </div>
                    </div>
                  </div>

                  {/* Practice Mode Quick Controls OR Tutorial Skip */}
                  <div className="flex items-center gap-1.5">
                    {matchState.mode === 'practice' && (
                      <>
                        <button
                          type="button"
                          disabled={undoStack.length === 0 || isAnimating}
                          onClick={handleUndo}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#071b14]/95 border border-amber-400/55 text-amber-200 text-[11px] font-extrabold disabled:opacity-40 active:scale-95">
                          {t(lang, 'undoMove')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            gameAudio.playCrispClick();
                            setShowAdvice((v) => !v);
                          }}
                          className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-extrabold active:scale-95 ${
                            showAdvice
                              ? 'bg-emerald-500 text-slate-950 border-emerald-200'
                              : 'bg-[#071b14]/95 text-amber-200 border-amber-500/45'
                          }`}>
                          {t(lang, 'advice')}
                        </button>
                      </>
                    )}
                    {matchState.mode === 'tutorial' && (
                      <button
                        type="button"
                        onClick={() => {
                          gameAudio.playCrispClick();
                          launchMatch('classic', 1, 0);
                        }}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 text-[11px] font-black active:scale-95">
                        {t(lang, 'skipTutorial')}
                      </button>
                    )}
                  </div>

                  {/* Separated Captured Stacks (CPU & Player — DOM-measured collection targets!) */}
                  <div className="flex items-center gap-1.5">
                    <div ref={cpuPileRef} className="relative">
                      <div
                        className={`px-2 py-1 rounded-lg bg-rose-950/88 border leading-none text-center transition-shadow ${
                          pilePulse?.side === 'cpu'
                            ? 'animate-pile-pulse border-amber-300 ring-2 ring-amber-300/90 shadow-[0_0_16px_rgba(251,191,36,0.7)]'
                            : 'border-rose-400/45'
                        }`}>
                        <div className="text-[8px] text-rose-200/85 font-bold uppercase">
                          CPU
                        </div>
                        <div className="text-[11px] font-black text-rose-100 tabular-nums">
                          {liveCpuCapturedCount}
                        </div>
                      </div>
                      {pilePulse?.side === 'cpu' && (
                        <span
                          key={`callout-cpu-${pilePulse.key}`}
                          className="animate-callout-float pointer-events-none absolute top-full mt-1 left-1/2 px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black text-[10px] leading-none whitespace-nowrap border border-amber-100 shadow-md z-30">
                          {pilePulse.label}
                        </span>
                      )}
                    </div>

                    <div ref={playerPileRef} className="relative">
                      <div
                        className={`px-2 py-1 rounded-lg bg-emerald-950/92 border leading-none text-center transition-shadow ${
                          pilePulse?.side === 'player'
                            ? 'animate-pile-pulse border-amber-300 ring-2 ring-amber-300/90 shadow-[0_0_16px_rgba(251,191,36,0.75)]'
                            : 'border-emerald-400/50'
                        }`}>
                        <div className="text-[8px] text-emerald-200/85 font-bold uppercase">
                          {t(lang, 'you')}
                        </div>
                        <div className="text-[11px] font-black text-emerald-100 tabular-nums">
                          {livePlayerCapturedCount}
                        </div>
                      </div>
                      {pilePulse?.side === 'player' && (
                        <span
                          key={`callout-player-${pilePulse.key}`}
                          className="animate-callout-float pointer-events-none absolute top-full mt-1 left-1/2 px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black text-[10px] leading-none whitespace-nowrap border border-amber-100 shadow-md z-30">
                          {pilePulse.label}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Central Play Area: Tutorial Banner / Toast / Spacious Face-Up Table Cards */}
                <div
                  className="relative z-10 flex-1 min-h-0 w-full flex flex-col items-center justify-center px-2 py-1 gap-1.5 overflow-y-auto touch-auto"
                  onClick={() => {
                    if (
                      isPlayerTurn &&
                      selectedHandCard &&
                      legalOptions.length === 0
                    ) {
                      handleConfirmMove();
                    }
                  }}>
                  {/* Tutorial Lesson Prompt */}
                  {activeTutorialStep && (
                    <div className="w-full max-w-md px-3 py-1.5 rounded-xl bg-[#071c15]/95 border border-amber-400 text-center">
                      <div className="text-[11px] font-extrabold text-amber-300">
                        {lang === 'fa'
                          ? activeTutorialStep.titleFa
                          : activeTutorialStep.titleEn}
                      </div>
                      <div className="text-[11px] sm:text-xs text-amber-50 leading-snug">
                        {lang === 'fa'
                          ? activeTutorialStep.instructionFa
                          : activeTutorialStep.instructionEn}
                      </div>
                    </div>
                  )}

                  {/* Non-blocking Toast Feedback */}
                  {toastMsg && (
                    <div className="px-3 py-1 rounded-full bg-slate-950/95 border border-amber-400 text-amber-200 text-[11px] sm:text-xs font-bold text-center max-w-xs">
                      {toastMsg}
                    </div>
                  )}

                  {/* Face-Up Table Cards Grid (DOM-measured per card ID) */}
                  <div
                    ref={tableGridRef}
                    className="w-full flex flex-wrap items-center justify-center content-center gap-1.5 sm:gap-2.5 py-1 min-h-[100px]">
                    {matchState.table.length === 0 ? (
                      !isAnimating && (
                        <div className="px-4 py-2.5 rounded-xl border border-dashed border-amber-300/55 bg-black/35 text-xs font-bold text-amber-100/90 text-center">
                          {isPlayerTurn && selectedHandCard
                            ? t(lang, 'noCaptureHint')
                            : '✦'}
                        </div>
                      )
                    ) : (
                      matchState.table.map((card) => {
                        const isInActiveOption = activeOptionCardIds.has(card.id);
                        const isAnyLegalTarget = legalTableCardIds.has(card.id);
                        const isCapturing = capturingHighlightIds.has(card.id);
                        const showMathBadge =
                          !isAnimating &&
                          (getConfig('showSumHintsDefault') ||
                            matchState.mode === 'practice' ||
                            matchState.mode === 'tutorial' ||
                            assistOn) &&
                          selectedHandCard !== null &&
                          isInActiveOption &&
                          selectedHandCard.value <= 10 &&
                          card.value <= 10;

                        return (
                          <CardView
                            key={card.id}
                            card={card}
                            size={
                              matchState.table.length > 8
                                ? 'xs'
                                : matchState.table.length > 5
                                  ? 'sm'
                                  : isMobile
                                    ? 'md'
                                    : 'md'
                            }
                            highContrast={settings.highContrast}
                            lowQuality={lowQuality}
                            isSelected={!isAnimating && isInActiveOption}
                            isHighlighted={
                              !isAnimating &&
                              isAnyLegalTarget &&
                              !isInActiveOption
                            }
                            isCapturingTarget={isCapturing}
                            isHidden={hiddenCardIds.has(card.id)}
                            isShaking={shakingCardId === card.id}
                            badgeText={
                              showMathBadge
                                ? `${selectedHandCard.value}+${card.value}`
                                : !isAnimating &&
                                    isInActiveOption &&
                                    activeCaptureOption?.isSoor
                                  ? 'SOOR!'
                                  : undefined
                            }
                            disabled={!isPlayerTurn}
                            cardRef={(el) => registerTableCardEl(card.id, el)}
                            onClick={() => handleTapTableCard(card)}
                          />
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Bottom Table Strip: Multi-Capture Combination Chips OR Last Move Summary */}
                <div className="relative z-10 w-full px-2 pb-1.5 flex flex-wrap items-center justify-center gap-1 min-h-[28px]">
                  {isPlayerTurn && selectedHandCard && legalOptions.length > 1 ? (
                    legalOptions.slice(0, 4).map((opt, idx) => {
                      const active = activeCaptureOption?.key === opt.key;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => {
                            gameAudio.playCrispClick();
                            setActiveOptionIdx(idx);
                            setSelectedTableIds(opt.cards.map((c) => c.id));
                          }}
                          className={`px-2 py-1 rounded-lg text-[10px] sm:text-xs font-extrabold border transition-colors ${
                            active
                              ? 'bg-amber-400 text-slate-950 border-amber-100'
                              : 'bg-[#061410]/90 text-amber-200 border-amber-500/50'
                          }`}>
                          {opt.label}
                          {opt.isSoor ? ' ★SOOR' : ''}
                        </button>
                      );
                    })
                  ) : matchState.lastMoveSummary ? (
                    <div className="px-2.5 py-0.5 rounded-full bg-black/60 border border-amber-500/25 text-[10px] sm:text-xs text-amber-100/90 font-semibold max-w-full truncate">
                      {matchState.lastMoveSummary}
                    </div>
                  ) : null}
                </div>
              </div>
            </section>

            {/* ============================================================= */}
            {/* BOTTOM SECTION — HUMAN PLAYER INFO BAR + ACTION BAR + HAND    */}
            {/* ============================================================= */}
            <section
              aria-label="Player Controls and Hand"
              style={{
                paddingBottom: 'max(4px, env(safe-area-inset-bottom, 0px))',
              }}
              className="w-full flex flex-col gap-1.5 [@media(max-height:450px)]:gap-1 shrink-0">
              {/* Compact Player Royal Info Bar + One-Handed Primary Action Button */}
              <div
                className={`w-full rounded-xl px-2.5 py-1.5 [@media(max-height:450px)]:py-1 bg-[#071913]/94 border flex items-center justify-between gap-2 transition-colors ${
                  matchState.activeTurn === 'player'
                    ? 'border-amber-400 ring-1 ring-amber-400/75'
                    : 'border-amber-500/35'
                }`}>
                <div className="flex items-center gap-2 min-w-0">
                  {/* Optional Player Avatar (Hidden by default when playerAvatar === 'none') */}
                  {settings.playerAvatar !== 'none' && (
                    <AvatarMedallion
                      avatarId={settings.playerAvatar}
                      sizeClass="w-9 h-9"
                      isActive={matchState.activeTurn === 'player'}
                    />
                  )}
                  <div className="min-w-0 leading-tight">
                    <div className="flex items-center gap-1.5">
                      <span className="font-extrabold text-xs sm:text-sm text-amber-100 truncate">
                        {t(lang, 'playerLabel')}
                      </span>
                      <span className="text-[10px] text-emerald-300/90 font-bold">
                        ({t(lang, 'handLeft')}: {matchState.hands.player.length})
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] sm:text-xs text-amber-200/90 mt-0.5">
                      <span className="font-black text-emerald-300">
                        {matchState.matchScores.player}
                        <span className="text-amber-300/60 font-semibold">
                          /{matchState.rules.targetScore}
                        </span>
                      </span>
                      <span>♣{playerClubsNow}</span>
                      <span>
                        {t(lang, 'capturedStack')}: {livePlayerCapturedCount}
                      </span>
                      {matchState.soors.player > 0 && (
                        <span className="text-amber-300 font-bold">
                          ★{matchState.soors.player}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* One-Handed Action Controls (Capture / Discard / Clear) */}
                <div className="flex items-center gap-1.5 shrink-0">
                  {isPlayerTurn && selectedHandCard ? (
                    <>
                      <button
                        type="button"
                        onClick={handleConfirmMove}
                        className={`min-h-[40px] px-3 sm:px-4 rounded-xl font-black text-xs sm:text-sm flex items-center gap-1 active:scale-95 ${
                          legalOptions.length > 0
                            ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-slate-950 border border-amber-100'
                            : 'bg-emerald-700 text-amber-50 border border-amber-400/60'
                        }`}>
                        <Zap size={14} />
                        <span>
                          {legalOptions.length > 0
                            ? `${t(lang, 'confirmCapture')}${activeCaptureOption?.isSoor ? ' ★' : ''}`
                            : t(lang, 'discardCard')}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          gameAudio.playCrispClick();
                          setSelectedHandCardId(null);
                          setSelectedTableIds([]);
                        }}
                        className="min-h-[40px] px-2.5 rounded-xl bg-black/60 border border-amber-500/40 text-amber-200 text-xs font-bold active:scale-95">
                        {t(lang, 'clearSelection')}
                      </button>
                    </>
                  ) : (
                    <span className="text-[10px] sm:text-xs font-bold text-amber-200/75 px-1 text-end">
                      {animPhaseLabel
                        ? animPhaseLabel
                        : isPlayerTurn
                          ? t(lang, 'selectCardHint')
                          : matchState.activeTurn === 'player'
                            ? t(lang, 'yourTurn')
                            : t(lang, 'cpuTurn')}
                    </span>
                  )}
                </div>
              </div>

              {/* Readable Player Hand (Generous pt-3.5 so lifted selected card NEVER clips + horizontal scroll safety!) */}
              <div className="w-full overflow-x-auto touch-auto pt-3.5 pb-1 [@media(max-height:450px)]:pt-2 px-1">
                <div
                  ref={playerHandRowRef}
                  className="min-w-full flex items-end justify-center gap-2 sm:gap-3 min-h-[96px]">
                  {matchState.hands.player.map((card, idx) => {
                    const handLen = matchState.hands.player.length;
                    const mid = (handLen - 1) / 2;
                    const fanAngle =
                      settings.reducedMotion ||
                      settings.cardAnimations === 'off' ||
                      lowQuality
                        ? 0
                        : (idx - mid) * 3;
                    const isSelected = selectedHandCardId === card.id;
                    const hasAnyCapture =
                      isPlayerTurn &&
                      findLegalCaptureOptions(
                        card,
                        matchState.table,
                        matchState.rules,
                        isFinalTurnOfRound(matchState),
                      ).length > 0;
                    const isRecommended =
                      recommendedMove !== null &&
                      recommendedMove.cardId === card.id;

                    return (
                      <div
                        key={card.id}
                        style={{
                          transform: isSelected
                            ? 'rotate(0deg)'
                            : `rotate(${fanAngle}deg)`,
                          transition: lowQuality
                            ? undefined
                            : 'transform 150ms ease',
                        }}>
                        <CardView
                          card={card}
                          size="md"
                          highContrast={settings.highContrast}
                          lowQuality={lowQuality}
                          isSelected={isSelected}
                          isHighlighted={hasAnyCapture && !isSelected}
                          isRecommended={isRecommended && !isSelected}
                          isHidden={hiddenCardIds.has(card.id)}
                          isShaking={shakingCardId === card.id}
                          badgeText={
                            isRecommended && !isSelected
                              ? '★'
                              : hasAnyCapture &&
                                  (matchState.mode === 'practice' || assistOn)
                                ? '11'
                                : undefined
                          }
                          disabled={!isPlayerTurn}
                          cardRef={(el) => registerPlayerCardEl(card.id, el)}
                          onClick={() => handleSelectHandCard(card)}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>

          {/* DEDICATED GPU-ACCELERATED FLYING CARDS OVERLAY (translate3d / rotate / scale / opacity) */}
          <CardFlightLayer
            flights={flyingCards}
            cardBackId={settings.cardBackId}
            highContrast={settings.highContrast}
            lowQuality={lowQuality}
          />

          {/* ON-DEMAND FX CANVAS (Only active during Soor bursts / capture sparkles) */}
          {fxActive && (
            <canvas
              ref={fxCanvasRef}
              width={fxWidth}
              height={fxHeight}
              className="pointer-events-none absolute inset-0 z-[35] w-full h-full"
            />
          )}
        </main>
      )}

      {/* ===================================================================== */}
      {/* PRESERVED MAIN MENU OVERLAY (START STATE) — Short-Landscape Safe      */}
      {/* ===================================================================== */}
      {gameState.status === 'START' && !autoStartPending && assetsReady && (
        <MenuOverlay
          tone="neutral"
          zIndex={40}
          backdropClassName="bg-black/65">
          <div
            dir={isRtl ? 'rtl' : 'ltr'}
            className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#0b211a] border-2 border-amber-400/80 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-[0_24px_64px_rgba(0,0,0,0.85)] text-amber-50">
            {/* Publisher Emblem & Brand Crest */}
            <div className="flex flex-col items-center gap-1">
              <span className="text-[10px] font-extrabold tracking-[0.22em] text-amber-300/85 uppercase [@media(max-height:450px)]:hidden">
                {t(lang, 'publisher')}
              </span>
              <img
                src="assets/images/ui_game_logo.png"
                alt="Four Barg Royal Crest"
                className="w-20 h-20 sm:w-24 sm:h-24 object-contain drop-shadow-[0_4px_18px_rgba(246,216,132,0.45)] [@media(max-height:450px)]:hidden"
              />
              <h1
                style={{fontFamily: THEME.fontDisplay}}
                className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl leading-tight font-black text-center bg-gradient-to-b from-yellow-200 via-amber-300 to-amber-500 bg-clip-text text-transparent">
                {t(lang, 'title')}
              </h1>
              <p className="text-xs sm:text-sm text-amber-100/85 text-center line-clamp-2 [@media(max-height:450px)]:hidden">
                {t(lang, 'subtitle')} · 11-Sum · Soor (+5) · 62 Pts
              </p>
            </div>

            {/* Primary CTA placed strictly ABOVE secondary grid */}
            <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
              <button
                type="button"
                autoFocus
                data-testid="start-button"
                onClick={() => {
                  gameAudio.playConfirmSelect();
                  initGame();
                }}
                className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 font-black text-base sm:text-lg [@media(max-height:450px)]:text-sm hover:brightness-110 active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-[0_6px_22px_rgba(245,196,81,0.4)]">
                <Play size={20} />
                {t(lang, 'playClassic')}
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setActiveSubModal('modes');
                }}
                className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-xl bg-emerald-900/90 border border-amber-400/60 text-amber-100 font-bold text-base sm:text-lg [@media(max-height:450px)]:text-sm hover:bg-emerald-800 transition-colors flex items-center justify-center gap-2">
                <Gamepad size={18} className="text-amber-300" />
                {t(lang, 'gameModes')}
              </button>
            </div>

            {/* Secondary Menu Grid (Strictly offline single-player, zero multiplayer items) */}
            <div className="w-full grid grid-cols-2 gap-2 [@media(max-height:450px)]:gap-1.5">
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setActiveSubModal('customize');
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-emerald-950/90 border border-amber-500/35 text-amber-100 font-bold text-xs sm:text-sm hover:border-amber-300 flex items-center justify-center gap-1.5">
                <Sparkles size={15} className="text-amber-300 shrink-0" />
                <span className="truncate">{t(lang, 'customize')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setActiveSubModal('stats');
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-emerald-950/90 border border-amber-500/35 text-amber-100 font-bold text-xs sm:text-sm hover:border-amber-300 flex items-center justify-center gap-1.5">
                <Trophy size={15} className="text-amber-300 shrink-0" />
                <span className="truncate">{t(lang, 'statsAwards')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setActiveSubModal('collection');
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-emerald-950/90 border border-amber-500/35 text-amber-100 font-bold text-xs sm:text-sm hover:border-amber-300 flex items-center justify-center gap-1.5">
                <Package size={15} className="text-amber-300 shrink-0" />
                <span className="truncate">{t(lang, 'collection')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsHowToPlayOpen(true);
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-emerald-950/90 border border-amber-500/35 text-amber-100 font-bold text-xs sm:text-sm hover:border-amber-300 flex items-center justify-center gap-1.5">
                <HelpCircle size={15} className="text-amber-300 shrink-0" />
                <span className="truncate">{t(lang, 'howToPlay')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setActiveSubModal('settings');
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-emerald-950/90 border border-amber-500/35 text-amber-100 font-bold text-xs sm:text-sm hover:border-amber-300 flex items-center justify-center gap-1.5">
                <Settings size={15} className="text-amber-300 shrink-0" />
                <span className="truncate">{t(lang, 'settings')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  updateSettings({language: lang === 'en' ? 'fa' : 'en'});
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-amber-950/70 border border-amber-400/50 text-amber-200 font-extrabold text-xs sm:text-sm hover:border-amber-300 flex items-center justify-center gap-1.5">
                <span>{lang === 'en' ? 'فارسی (RTL)' : 'English (LTR)'}</span>
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* ===================================================================== */}
      {/* IN-GAME PAUSE / GAME MENU OVERLAY (Short-landscape safe + Confirm!)   */}
      {/* ===================================================================== */}
      {isGameMenuOpen && gameState.status === 'PLAYING' && (
        <MenuOverlay tone="neutral" zIndex={40} backdropClassName="bg-black/80">
          <div
            dir={isRtl ? 'rtl' : 'ltr'}
            className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#0b211a] border-2 border-amber-400/80 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl text-amber-50">
            <h2
              style={{fontFamily: THEME.fontDisplay}}
              className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl leading-tight font-black text-amber-300 text-center">
              {t(lang, 'gameMenu')}
            </h2>

            {/* ONLY Resume is full-width */}
            <button
              type="button"
              autoFocus
              onClick={() => {
                gameAudio.playConfirmSelect();
                setIsGameMenuOpen(false);
              }}
              className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black text-base sm:text-lg [@media(max-height:450px)]:text-sm hover:brightness-110 flex items-center justify-center gap-2 shadow-lg">
              <Play size={20} />
              {t(lang, 'resume')}
            </button>

            {/* ALL secondary controls in compact 2-col grid (<= 3 rows) */}
            <div className="w-full grid grid-cols-2 gap-2 [@media(max-height:450px)]:gap-1.5">
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsMusicMuted((m) => !m);
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-emerald-950/90 border border-amber-500/40 text-amber-100 font-bold text-xs sm:text-sm hover:border-amber-300 flex items-center justify-center gap-1.5">
                {isMusicMuted ? (
                  <VolumeX size={16} className="text-rose-400 shrink-0" />
                ) : (
                  <Volume2 size={16} className="text-emerald-400 shrink-0" />
                )}
                <span>
                  {t(lang, 'music')}:{' '}
                  {isMusicMuted ? t(lang, 'off') : t(lang, 'on')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const muted = gameAudio.toggleMute();
                  setIsSfxMuted(muted);
                  if (!muted) gameAudio.playCrispClick();
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-emerald-950/90 border border-amber-500/40 text-amber-100 font-bold text-xs sm:text-sm hover:border-amber-300 flex items-center justify-center gap-1.5">
                {isSfxMuted ? (
                  <VolumeX size={16} className="text-rose-400 shrink-0" />
                ) : (
                  <Volume2 size={16} className="text-emerald-400 shrink-0" />
                )}
                <span>
                  {t(lang, 'sfx')}:{' '}
                  {isSfxMuted ? t(lang, 'off') : t(lang, 'on')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setAssistOn((a) => !a);
                }}
                className={`min-h-[48px] px-3 py-2 rounded-xl border font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 ${
                  assistOn
                    ? 'bg-emerald-700 text-white border-emerald-300'
                    : 'bg-emerald-950/90 text-amber-100 border-amber-500/40 hover:border-amber-300'
                }`}>
                <Shield size={15} className="shrink-0" />
                <span>Assist: {assistOn ? 'On' : 'Off'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsHowToPlayOpen(true);
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-emerald-950/90 border border-amber-500/40 text-amber-100 font-bold text-xs sm:text-sm hover:border-amber-300 flex items-center justify-center gap-1.5">
                <HelpCircle size={15} className="text-amber-300 shrink-0" />
                <span>{t(lang, 'howToPlay')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setConfirmIntent('restart');
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-amber-950/80 border border-amber-500/45 text-amber-100 font-bold text-xs sm:text-sm hover:border-amber-300 flex items-center justify-center gap-1.5">
                <RotateCw size={15} className="text-amber-300 shrink-0" />
                <span>{t(lang, 'tryAgain')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setConfirmIntent('quit');
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-rose-950/90 border border-rose-400/50 text-rose-100 font-bold text-xs sm:text-sm hover:bg-rose-900 flex items-center justify-center gap-1.5">
                <Home size={15} className="shrink-0" />
                <span>{t(lang, 'quitToMenu')}</span>
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* Confirmation Dialog before Discarding Active Match Progress */}
      {confirmIntent && (
        <ConfirmDialogModal
          lang={lang}
          title={
            confirmIntent === 'restart'
              ? t(lang, 'confirmRestartTitle')
              : t(lang, 'confirmQuitTitle')
          }
          description={
            confirmIntent === 'restart'
              ? t(lang, 'confirmRestartDesc')
              : t(lang, 'confirmQuitDesc')
          }
          confirmLabel={
            confirmIntent === 'restart'
              ? t(lang, 'tryAgain')
              : t(lang, 'quitToMenu')
          }
          onConfirm={handleConfirmIntent}
          onCancel={() => setConfirmIntent(null)}
        />
      )}

      {/* ===================================================================== */}
      {/* SECONDARY SUB-MODALS (Modes, Customize, Collection, Stats, Settings)  */}
      {/* ===================================================================== */}
      {activeSubModal === 'modes' && (
        <GameModesModal
          lang={lang}
          customRules={settings.customRules}
          onUpdateCustomRules={(next) => updateSettings({customRules: next})}
          onStartMode={(mode, rules) => launchMatch(mode, 1, 0, rules)}
          onClose={() => setActiveSubModal(null)}
        />
      )}

      {activeSubModal === 'customize' && (
        <CustomizeModal
          lang={lang}
          settings={settings}
          onChange={updateSettings}
          onClose={() => setActiveSubModal(null)}
        />
      )}

      {activeSubModal === 'collection' && (
        <CollectionModal
          lang={lang}
          cardBackId={settings.cardBackId}
          highContrast={settings.highContrast}
          onClose={() => setActiveSubModal(null)}
        />
      )}

      {activeSubModal === 'stats' && (
        <StatsModal
          lang={lang}
          profile={profile}
          onClose={() => setActiveSubModal(null)}
        />
      )}

      {activeSubModal === 'settings' && (
        <SettingsModal
          lang={lang}
          settings={settings}
          onChange={updateSettings}
          onClose={() => setActiveSubModal(null)}
          zIndex={60}
        />
      )}

      {isHowToPlayOpen && (
        <HowToPlayModal
          lang={lang}
          zIndex={65}
          onClose={() => setIsHowToPlayOpen(false)}
        />
      )}

      {roundSummary && gameState.status === 'PLAYING' && matchState && (
        <RoundSummaryModal
          lang={lang}
          summary={roundSummary}
          targetScore={matchState.rules.targetScore}
          onNextRound={handleStartNextRound}
        />
      )}

      {tutorialFinished && gameState.status === 'PLAYING' && (
        <MenuOverlay tone="victory" zIndex={45} backdropClassName="bg-black/80">
          <div
            dir={isRtl ? 'rtl' : 'ltr'}
            className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#0b211a] border-2 border-amber-400 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 text-center shadow-2xl">
            <Trophy size={40} className="text-amber-300" />
            <h2
              style={{fontFamily: THEME.fontDisplay}}
              className="text-2xl sm:text-3xl font-black text-amber-300">
              {t(lang, 'tutorialComplete')}
            </h2>
            <p className="text-sm text-amber-100/90">
              {t(lang, 'tutorialCompleteDesc')}
            </p>
            <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                autoFocus
                onClick={() => {
                  gameAudio.playConfirmSelect();
                  launchMatch('classic', 1, 0);
                }}
                className="min-h-[48px] rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black text-sm flex items-center justify-center gap-1.5">
                <Play size={16} />
                {t(lang, 'playClassic')}
              </button>
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setTutorialFinished(false);
                  setMatchState(null);
                  setGameState((prev) => ({...prev, status: 'START'}));
                }}
                className="min-h-[48px] rounded-xl bg-emerald-950 border border-amber-400/50 text-amber-100 font-bold text-sm">
                {t(lang, 'quitToMenu')}
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* ===================================================================== */}
      {/* TERMINAL OVERLAYS (GAME_OVER & VICTORY)                               */}
      {/* ===================================================================== */}
      {gameState.status === 'GAME_OVER' && (
        <Overlay
          title={t(lang, 'defeat')}
          description={`${t(lang, 'playerLabel')}: ${gameState.score} · ${t(lang, 'round')} ${gameState.level}`}
          actionLabel={t(lang, 'tryMatchAgain')}
          onAction={initGame}
          icon={<RotateCw size={22} />}
          tone="danger">
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              setMatchState(null);
              setGameState((prev) => ({...prev, status: 'START'}));
            }}
            className="mt-3 min-h-[48px] px-6 py-2 rounded-full bg-black/50 border border-amber-400/60 text-amber-100 font-bold text-base hover:bg-black/75 transition-colors">
            {t(lang, 'quitToMenu')}
          </button>
        </Overlay>
      )}

      {gameState.status === 'VICTORY' && (
        <Overlay
          title={t(lang, 'victory')}
          description={`${t(lang, 'playerLabel')}: ${gameState.score} · ${t(lang, 'round')} ${gameState.level}`}
          actionLabel={t(lang, 'playAgain')}
          onAction={resetGame}
          icon={<RotateCw size={22} />}
          tone="victory">
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              setMatchState(null);
              setGameState((prev) => ({...prev, status: 'START'}));
            }}
            className="mt-3 min-h-[48px] px-6 py-2 rounded-full bg-black/50 border border-amber-400/60 text-amber-100 font-bold text-base hover:bg-black/75 transition-colors">
            {t(lang, 'quitToMenu')}
          </button>
        </Overlay>
      )}
    </div>
  );
}
