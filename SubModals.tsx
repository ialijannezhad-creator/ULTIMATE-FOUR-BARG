import {
  Activity,
  Clock,
  Gamepad,
  HelpCircle,
  Info,
  Package,
  Play,
  Settings,
  Shield,
  Sparkles,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import React, {useState} from 'react';
import {AvatarMedallion, CardBackView, CardView} from './CardView';
import {
  AVATAR_OPTIONS,
  CARD_BACK_DESIGNS,
  ENVIRONMENT_THEMES,
  TABLE_DESIGNS,
} from './constants';
import {createDeck, RoundSummary, Suit, SUIT_SYMBOLS, SUITS} from './gameEngine';
import {ACHIEVEMENTS, Language, t} from './i18n';
import {
  AvatarOptionId,
  CardAnimationMode,
  CustomRulesConfig,
  Difficulty,
  GraphicsQuality,
  MatchSpeed,
  PlayerProfile,
  UserSettings,
} from './storage';
import {formatTime, gameAudio, MenuOverlay} from './utils/helper';

const ALL_52_CARDS = createDeck();

const AvatarPickerRow: React.FC<{
  lang: Language;
  label: string;
  value: AvatarOptionId;
  onSelect: (id: AvatarOptionId) => void;
}> = ({lang, label, value, onSelect}) => (
  <div className="bg-emerald-950/75 p-2.5 rounded-xl border border-amber-500/25 flex flex-col gap-2">
    <span className="text-xs sm:text-sm font-bold text-amber-200">{label}</span>
    <div className="grid grid-cols-5 gap-1.5">
      {AVATAR_OPTIONS.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              onSelect(opt.id);
            }}
            className={`p-1.5 rounded-xl border flex flex-col items-center justify-center gap-1 transition-colors ${
              active
                ? 'bg-amber-400/20 border-amber-300 ring-2 ring-amber-400'
                : 'bg-black/35 border-amber-500/25 hover:border-amber-400/60'
            }`}>
            {opt.id === 'none' ? (
              <div className="w-8 h-8 rounded-full border border-dashed border-amber-400/50 flex items-center justify-center text-[10px] font-bold text-amber-300/80">
                ✕
              </div>
            ) : (
              <AvatarMedallion
                avatarId={opt.id}
                sizeClass="w-8 h-8"
                isActive={active}
              />
            )}
            <span className="text-[9px] font-bold text-amber-100 leading-tight text-center line-clamp-1">
              {t(lang, opt.labelKey)}
            </span>
          </button>
        );
      })}
    </div>
  </div>
);

export const ConfirmDialogModal: React.FC<{
  lang: Language;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({lang, title, description, confirmLabel, onConfirm, onCancel}) => {
  const isRtl = lang === 'fa';
  return (
    <MenuOverlay tone="neutral" zIndex={70} backdropClassName="bg-black/85">
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        className="w-full max-w-sm max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col bg-[#0b2019] border-2 border-amber-400/85 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 shadow-2xl text-amber-50 text-center">
        <h3 className="text-lg sm:text-xl font-black text-amber-300">
          {title}
        </h3>
        <p className="text-xs sm:text-sm text-amber-100/85 leading-relaxed">
          {description}
        </p>
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            autoFocus
            onClick={() => {
              gameAudio.playCrispClick();
              onCancel();
            }}
            className="min-h-[48px] px-3 py-2 rounded-xl bg-emerald-950 border border-amber-500/45 text-amber-100 font-bold text-sm hover:border-amber-300">
            {t(lang, 'cancel')}
          </button>
          <button
            type="button"
            onClick={() => {
              gameAudio.playConfirmSelect();
              onConfirm();
            }}
            className="min-h-[48px] px-3 py-2 rounded-xl bg-rose-700 border border-rose-300/60 text-white font-extrabold text-sm hover:bg-rose-600">
            {confirmLabel}
          </button>
        </div>
      </div>
    </MenuOverlay>
  );
};

export const HowToPlayModal: React.FC<{
  lang: Language;
  zIndex?: number;
  onClose: () => void;
}> = ({lang, zIndex = 60, onClose}) => {
  const isRtl = lang === 'fa';
  return (
    <MenuOverlay tone="neutral" zIndex={zIndex} backdropClassName="bg-black/85">
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        className="w-full max-w-lg max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col bg-[#0b2019] border-2 border-amber-500/70 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-2 shadow-2xl text-amber-50">
        <div className="flex items-center justify-between gap-2 border-b border-amber-500/30 pb-2">
          <div className="flex items-center gap-2">
            <HelpCircle size={20} className="text-amber-400 shrink-0" />
            <h2 className="text-xl sm:text-2xl [@media(max-height:450px)]:text-lg font-bold text-amber-300 tracking-wide">
              {t(lang, 'quickRulesTitle')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              onClose();
            }}
            className="min-w-[44px] min-h-[44px] rounded-lg bg-emerald-950/90 border border-amber-500/50 text-amber-200 hover:bg-amber-500 hover:text-slate-950 flex items-center justify-center transition-colors">
            <X size={20} />
          </button>
        </div>

        <ul className="space-y-2 text-xs sm:text-sm text-amber-100/95 leading-relaxed">
          <li className="p-2.5 rounded-xl bg-emerald-950/80 border border-amber-500/20">
            <span className="text-amber-300 font-bold">1. </span>
            {t(lang, 'rule1')}
          </li>
          <li className="p-2.5 rounded-xl bg-emerald-950/80 border border-amber-500/20">
            <span className="text-amber-300 font-bold">2. </span>
            {t(lang, 'rule2')}
          </li>
          <li className="p-2.5 rounded-xl bg-emerald-950/80 border border-amber-500/20">
            <span className="text-amber-300 font-bold">3. </span>
            {t(lang, 'rule3')}
          </li>
          <li className="p-2.5 rounded-xl bg-emerald-950/80 border border-amber-500/20">
            <span className="text-amber-300 font-bold">4. </span>
            {t(lang, 'rule4')}
          </li>
          <li className="p-2.5 rounded-xl bg-amber-950/50 border border-amber-400/40">
            <span className="text-amber-300 font-bold">★ </span>
            {t(lang, 'rule5')}
          </li>
        </ul>

        <p className="text-xs text-emerald-200/90 bg-black/30 rounded-lg px-3 py-2 border border-emerald-700/40">
          {t(lang, 'controlsGuide')}
        </p>

        <button
          type="button"
          autoFocus
          onClick={() => {
            gameAudio.playCrispClick();
            onClose();
          }}
          className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-extrabold text-base hover:brightness-110 transition-all shadow-lg">
          {t(lang, 'close')}
        </button>
      </div>
    </MenuOverlay>
  );
};

export const GameModesModal: React.FC<{
  lang: Language;
  customRules: CustomRulesConfig;
  onUpdateCustomRules: (next: CustomRulesConfig) => void;
  onStartMode: (
    mode: 'classic' | 'practice' | 'custom' | 'tutorial',
    rules?: CustomRulesConfig,
  ) => void;
  onClose: () => void;
}> = ({lang, customRules, onUpdateCustomRules, onStartMode, onClose}) => {
  const [tab, setTab] = useState<'modes' | 'custom'>('modes');
  const isRtl = lang === 'fa';

  const setRule = <K extends keyof CustomRulesConfig>(
    key: K,
    val: CustomRulesConfig[K],
  ) => {
    gameAudio.playCrispClick();
    onUpdateCustomRules({...customRules, [key]: val});
  };

  return (
    <MenuOverlay tone="neutral" zIndex={50} backdropClassName="bg-black/85">
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        className="w-full max-w-lg max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col bg-[#0b2019] border-2 border-amber-500/70 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-2 shadow-2xl text-amber-50">
        <div className="flex items-center justify-between border-b border-amber-500/30 pb-2">
          <div className="flex items-center gap-2">
            <Gamepad size={20} className="text-amber-400" />
            <h2 className="text-xl [@media(max-height:450px)]:text-lg font-bold text-amber-300">
              {t(lang, 'gameModes')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              onClose();
            }}
            className="min-w-[44px] min-h-[44px] rounded-lg bg-emerald-950 border border-amber-500/40 text-amber-200 hover:bg-amber-500 hover:text-slate-950 flex items-center justify-center">
            <X size={20} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              setTab('modes');
            }}
            className={`min-h-[44px] rounded-xl font-bold text-sm border transition-colors ${
              tab === 'modes'
                ? 'bg-amber-400 text-slate-950 border-amber-300'
                : 'bg-emerald-950/70 text-amber-200 border-amber-500/30'
            }`}>
            {t(lang, 'gameModes')}
          </button>
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              setTab('custom');
            }}
            className={`min-h-[44px] rounded-xl font-bold text-sm border transition-colors ${
              tab === 'custom'
                ? 'bg-amber-400 text-slate-950 border-amber-300'
                : 'bg-emerald-950/70 text-amber-200 border-amber-500/30'
            }`}>
            {t(lang, 'modeCustom')}
          </button>
        </div>

        {tab === 'modes' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                gameAudio.playConfirmSelect();
                onStartMode('classic');
              }}
              className="p-3 rounded-xl bg-gradient-to-br from-emerald-900/90 to-emerald-950 border border-amber-400/60 hover:border-amber-300 text-start flex flex-col gap-1 transition-transform active:scale-[0.98]">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-amber-300 text-sm">
                  {t(lang, 'modeClassic')}
                </span>
                <Play size={16} className="text-amber-300" />
              </div>
              <p className="text-xs text-amber-100/80 leading-snug">
                {t(lang, 'modeClassicDesc')}
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                gameAudio.playConfirmSelect();
                onStartMode('practice');
              }}
              className="p-3 rounded-xl bg-gradient-to-br from-teal-900/80 to-emerald-950 border border-emerald-400/50 hover:border-amber-300 text-start flex flex-col gap-1 transition-transform active:scale-[0.98]">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-emerald-300 text-sm">
                  {t(lang, 'modePractice')}
                </span>
                <Shield size={16} className="text-emerald-300" />
              </div>
              <p className="text-xs text-amber-100/80 leading-snug">
                {t(lang, 'modePracticeDesc')}
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                gameAudio.playConfirmSelect();
                onStartMode('tutorial');
              }}
              className="p-3 rounded-xl bg-gradient-to-br from-amber-900/70 to-stone-950 border border-amber-400/50 hover:border-amber-300 text-start flex flex-col gap-1 transition-transform active:scale-[0.98]">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-yellow-300 text-sm">
                  {t(lang, 'modeTutorial')}
                </span>
                <Sparkles size={16} className="text-yellow-300" />
              </div>
              <p className="text-xs text-amber-100/80 leading-snug">
                {t(lang, 'modeTutorialDesc')}
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                setTab('custom');
              }}
              className="p-3 rounded-xl bg-gradient-to-br from-rose-950/90 to-slate-950 border border-rose-400/40 hover:border-amber-300 text-start flex flex-col gap-1 transition-transform active:scale-[0.98]">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-rose-200 text-sm">
                  {t(lang, 'modeCustom')}
                </span>
                <Settings size={16} className="text-rose-200" />
              </div>
              <p className="text-xs text-amber-100/80 leading-snug">
                {t(lang, 'modeCustomDesc')}
              </p>
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5 text-xs sm:text-sm">
            {/* Target score */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-emerald-950/70 p-2.5 rounded-xl border border-amber-500/20">
              <span className="font-semibold text-amber-200">
                {t(lang, 'targetScoreLabel')}
              </span>
              <div className="flex gap-1.5">
                {[31, 62, 100, 150].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setRule('targetScore', v)}
                    className={`px-2.5 py-1.5 rounded-lg font-bold ${
                      customRules.targetScore === v
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-black/40 text-amber-100 border border-amber-500/30'
                    }`}>
                    {v}
                  </button>
                ))}
              </div>
            </div>

            {/* CPU Difficulty */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-emerald-950/70 p-2.5 rounded-xl border border-amber-500/20">
              <span className="font-semibold text-amber-200">
                {t(lang, 'cpuDifficulty')}
              </span>
              <div className="flex gap-1.5">
                {(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setRule('difficulty', d)}
                    className={`px-3 py-1.5 rounded-lg font-bold ${
                      customRules.difficulty === d
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-black/40 text-amber-100 border border-amber-500/30'
                    }`}>
                    {t(
                      lang,
                      d === 'easy'
                        ? 'diffEasy'
                        : d === 'normal'
                          ? 'diffNormal'
                          : 'diffHard',
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Speed & Soor points */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="flex items-center justify-between gap-2 bg-emerald-950/70 p-2.5 rounded-xl border border-amber-500/20">
                <span className="font-semibold text-amber-200">
                  {t(lang, 'matchSpeed')}
                </span>
                <div className="flex gap-1">
                  {(['fast', 'normal', 'relaxed'] as MatchSpeed[]).map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setRule('speed', sp)}
                      className={`px-2 py-1 rounded-lg font-bold ${
                        customRules.speed === sp
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-black/40 text-amber-100'
                      }`}>
                      {t(
                        lang,
                        sp === 'fast'
                          ? 'speedFast'
                          : sp === 'normal'
                            ? 'speedNormal'
                            : 'speedRelaxed',
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 bg-emerald-950/70 p-2.5 rounded-xl border border-amber-500/20">
                <span className="font-semibold text-amber-200">
                  {t(lang, 'soorPointsLabel')}
                </span>
                <div className="flex gap-1">
                  {[0, 5, 10].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setRule('soorPoints', v)}
                      className={`px-2.5 py-1 rounded-lg font-bold ${
                        customRules.soorPoints === v
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-black/40 text-amber-100'
                      }`}>
                      +{v}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Rule Variation Toggles */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  setRule('jackTakesAll', !customRules.jackTakesAll)
                }
                className={`min-h-[44px] px-3 py-2 rounded-xl font-bold border text-xs ${
                  customRules.jackTakesAll
                    ? 'bg-emerald-600 text-white border-emerald-300'
                    : 'bg-black/35 text-amber-100 border-amber-500/30'
                }`}>
                {t(lang, 'jackTakesAllLabel')}:{' '}
                {customRules.jackTakesAll ? t(lang, 'on') : t(lang, 'off')}
              </button>
              <button
                type="button"
                onClick={() =>
                  setRule('allowLastHandSoor', !customRules.allowLastHandSoor)
                }
                className={`min-h-[44px] px-3 py-2 rounded-xl font-bold border text-xs ${
                  customRules.allowLastHandSoor
                    ? 'bg-emerald-600 text-white border-emerald-300'
                    : 'bg-black/35 text-amber-100 border-amber-500/30'
                }`}>
                {t(lang, 'lastHandSoorLabel')}:{' '}
                {customRules.allowLastHandSoor ? t(lang, 'on') : t(lang, 'off')}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                gameAudio.playConfirmSelect();
                onStartMode('custom', customRules);
              }}
              className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-extrabold text-base flex items-center justify-center gap-2 hover:brightness-110 shadow-lg">
              <Play size={18} />
              {t(lang, 'startMatch')}
            </button>
          </div>
        )}
      </div>
    </MenuOverlay>
  );
};

export const CustomizeModal: React.FC<{
  lang: Language;
  settings: UserSettings;
  onChange: (patch: Partial<UserSettings>) => void;
  onClose: () => void;
}> = ({lang, settings, onChange, onClose}) => {
  const [tab, setTab] = useState<'env' | 'table' | 'back' | 'avatar'>('env');
  const isRtl = lang === 'fa';

  return (
    <MenuOverlay tone="neutral" zIndex={50} backdropClassName="bg-black/85">
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        className="w-full max-w-lg max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col bg-[#0b2019] border-2 border-amber-500/70 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 shadow-2xl text-amber-50">
        <div className="flex items-center justify-between border-b border-amber-500/30 pb-2">
          <div className="flex items-center gap-2">
            <Sparkles size={20} className="text-amber-400" />
            <h2 className="text-xl [@media(max-height:450px)]:text-lg font-bold text-amber-300">
              {t(lang, 'customize')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              onClose();
            }}
            className="min-w-[44px] min-h-[44px] rounded-lg bg-emerald-950 border border-amber-500/40 text-amber-200 hover:bg-amber-500 hover:text-slate-950 flex items-center justify-center">
            <X size={20} />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1">
          {(
            [
              ['env', t(lang, 'environments')],
              ['table', t(lang, 'tables')],
              ['back', t(lang, 'cardBacks')],
              ['avatar', t(lang, 'avatars')],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                setTab(id);
              }}
              className={`min-h-[42px] px-1.5 rounded-xl font-bold text-[11px] sm:text-xs border transition-colors ${
                tab === id
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-emerald-950/70 text-amber-100 border-amber-500/30'
              }`}>
              {label}
            </button>
          ))}
        </div>

        {tab === 'env' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {ENVIRONMENT_THEMES.map((env) => {
              const active = settings.environmentId === env.id;
              return (
                <button
                  key={env.id}
                  type="button"
                  onClick={() => {
                    gameAudio.playConfirmSelect();
                    onChange({environmentId: env.id});
                  }}
                  className={`p-2 rounded-xl border text-start flex flex-col gap-1.5 transition-all ${
                    active
                      ? 'border-amber-300 bg-amber-500/20 ring-2 ring-amber-400'
                      : 'border-amber-500/25 bg-emerald-950/60 hover:border-amber-400/60'
                  }`}>
                  <div
                    className="w-full h-12 rounded-lg border border-amber-400/30 overflow-hidden"
                    style={{
                      background: `linear-gradient(135deg, ${env.gradient[0]}, ${env.gradient[2]})`,
                    }}>
                    <img
                      src={env.assetPath}
                      alt={env.nameEn}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <span className="text-[11px] font-bold text-amber-100 leading-tight line-clamp-1">
                    {lang === 'fa' ? env.nameFa : env.nameEn}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {tab === 'table' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {TABLE_DESIGNS.map((tbl) => {
              const active = settings.tableId === tbl.id;
              return (
                <button
                  key={tbl.id}
                  type="button"
                  onClick={() => {
                    gameAudio.playConfirmSelect();
                    onChange({tableId: tbl.id});
                  }}
                  className={`p-2 rounded-xl border text-start flex flex-col gap-1.5 transition-all ${
                    active
                      ? 'border-amber-300 bg-amber-500/20 ring-2 ring-amber-400'
                      : 'border-amber-500/25 bg-emerald-950/60 hover:border-amber-400/60'
                  }`}>
                  <div
                    className="w-full h-12 rounded-lg border overflow-hidden relative flex items-center justify-center"
                    style={{
                      borderColor: tbl.trim,
                      background: `radial-gradient(circle, ${tbl.primary}, ${tbl.secondary})`,
                    }}>
                    {tbl.assetPath ? (
                      <img
                        src={tbl.assetPath}
                        alt={tbl.nameEn}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover"
                      />
                    ) : tbl.pattern === 'suits' ? (
                      <span className="text-amber-300/60 text-xs tracking-widest font-bold">
                        ♠ ♥ ♣ ♦
                      </span>
                    ) : (
                      <span
                        className="w-8 h-5 rounded border"
                        style={{borderColor: `${tbl.trim}88`}}
                      />
                    )}
                  </div>
                  <span className="text-[11px] font-bold text-amber-100 leading-tight line-clamp-1">
                    {lang === 'fa' ? tbl.nameFa : tbl.nameEn}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {tab === 'back' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {CARD_BACK_DESIGNS.map((cb) => {
              const active = settings.cardBackId === cb.id;
              return (
                <button
                  key={cb.id}
                  type="button"
                  onClick={() => {
                    gameAudio.playConfirmSelect();
                    onChange({cardBackId: cb.id});
                  }}
                  className={`p-2 rounded-xl border flex flex-col items-center gap-1.5 transition-all ${
                    active
                      ? 'border-amber-300 bg-amber-500/20 ring-2 ring-amber-400'
                      : 'border-amber-500/25 bg-emerald-950/60 hover:border-amber-400/60'
                  }`}>
                  <CardBackView cardBackId={cb.id} sizeClass="w-12" />
                  <span className="text-[11px] font-bold text-amber-100 text-center leading-tight line-clamp-1">
                    {lang === 'fa' ? cb.nameFa : cb.nameEn}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {tab === 'avatar' && (
          <div className="flex flex-col gap-2.5">
            <AvatarPickerRow
              lang={lang}
              label={t(lang, 'playerAvatarLabel')}
              value={settings.playerAvatar}
              onSelect={(id) => onChange({playerAvatar: id})}
            />
            <AvatarPickerRow
              lang={lang}
              label={t(lang, 'cpuAvatarLabel')}
              value={settings.cpuAvatar}
              onSelect={(id) => onChange({cpuAvatar: id})}
            />
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            gameAudio.playCrispClick();
            onClose();
          }}
          className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-extrabold text-base">
          {t(lang, 'close')}
        </button>
      </div>
    </MenuOverlay>
  );
};

export const CollectionModal: React.FC<{
  lang: Language;
  cardBackId: string;
  highContrast: boolean;
  onClose: () => void;
}> = ({lang, cardBackId, highContrast, onClose}) => {
  const [suitFilter, setSuitFilter] = useState<Suit>('spades');
  const isRtl = lang === 'fa';
  const cards = ALL_52_CARDS.filter((c) => c.suit === suitFilter);

  return (
    <MenuOverlay tone="neutral" zIndex={50} backdropClassName="bg-black/85">
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        className="w-full max-w-lg max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col bg-[#0b2019] border-2 border-amber-500/70 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 shadow-2xl text-amber-50">
        <div className="flex items-center justify-between border-b border-amber-500/30 pb-2">
          <div className="flex items-center gap-2">
            <Package size={20} className="text-amber-400" />
            <h2 className="text-xl [@media(max-height:450px)]:text-lg font-bold text-amber-300">
              {t(lang, 'collection')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              onClose();
            }}
            className="min-w-[44px] min-h-[44px] rounded-lg bg-emerald-950 border border-amber-500/40 text-amber-200 hover:bg-amber-500 hover:text-slate-950 flex items-center justify-center">
            <X size={20} />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {SUITS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                setSuitFilter(s);
              }}
              className={`min-h-[40px] rounded-xl font-black text-lg border ${
                suitFilter === s
                  ? 'bg-amber-400 text-slate-950 border-amber-200'
                  : 'bg-emerald-950/80 text-amber-100 border-amber-500/30'
              }`}>
              {SUIT_SYMBOLS[s]}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 place-items-center py-1">
          {cards.map((card) => (
            <CardView
              key={card.id}
              card={card}
              size="sm"
              highContrast={highContrast}
              disabled
            />
          ))}
          <CardBackView cardBackId={cardBackId} sizeClass="w-[56px] sm:w-[66px]" />
        </div>

        <button
          type="button"
          onClick={() => {
            gameAudio.playCrispClick();
            onClose();
          }}
          className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-extrabold text-base">
          {t(lang, 'close')}
        </button>
      </div>
    </MenuOverlay>
  );
};

export const StatsModal: React.FC<{
  lang: Language;
  profile: PlayerProfile;
  onClose: () => void;
}> = ({lang, profile, onClose}) => {
  const isRtl = lang === 'fa';
  const winRate =
    profile.matches > 0
      ? Math.round((profile.wins / profile.matches) * 100)
      : 0;

  return (
    <MenuOverlay tone="neutral" zIndex={50} backdropClassName="bg-black/85">
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        className="w-full max-w-lg max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col bg-[#0b2019] border-2 border-amber-500/70 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 shadow-2xl text-amber-50">
        <div className="flex items-center justify-between border-b border-amber-500/30 pb-2">
          <div className="flex items-center gap-2">
            <Trophy size={20} className="text-amber-400" />
            <h2 className="text-xl [@media(max-height:450px)]:text-lg font-bold text-amber-300">
              {t(lang, 'statsAwards')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              onClose();
            }}
            className="min-w-[44px] min-h-[44px] rounded-lg bg-emerald-950 border border-amber-500/40 text-amber-200 hover:bg-amber-500 hover:text-slate-950 flex items-center justify-center">
            <X size={20} />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-2 rounded-xl bg-emerald-950/80 border border-amber-500/25">
            <div className="text-[10px] text-amber-200/80">{t(lang, 'matches')}</div>
            <div className="text-lg font-black text-amber-300">{profile.matches}</div>
          </div>
          <div className="p-2 rounded-xl bg-emerald-950/80 border border-amber-500/25">
            <div className="text-[10px] text-amber-200/80">{t(lang, 'winRate')}</div>
            <div className="text-lg font-black text-emerald-300">{winRate}%</div>
          </div>
          <div className="p-2 rounded-xl bg-emerald-950/80 border border-amber-500/25">
            <div className="text-[10px] text-amber-200/80">{t(lang, 'totalSoors')}</div>
            <div className="text-lg font-black text-yellow-300">{profile.totalSoors}</div>
          </div>
          <div className="p-2 rounded-xl bg-emerald-950/80 border border-amber-500/25">
            <div className="text-[10px] text-amber-200/80">{t(lang, 'totalCaptures')}</div>
            <div className="text-base font-extrabold text-amber-100">{profile.totalCaptures}</div>
          </div>
          <div className="p-2 rounded-xl bg-emerald-950/80 border border-amber-500/25">
            <div className="text-[10px] text-amber-200/80">{t(lang, 'xpLabel')}</div>
            <div className="text-base font-extrabold text-amber-300">{profile.xp}</div>
          </div>
          <div className="p-2 rounded-xl bg-emerald-950/80 border border-amber-500/25">
            <div className="text-[10px] text-amber-200/80 flex items-center justify-center gap-1">
              <Clock size={10} />
              {t(lang, 'playtime')}
            </div>
            <div className="text-base font-extrabold text-amber-100">
              {formatTime(profile.playtimeSeconds)}
            </div>
          </div>
        </div>

        <div className="w-full bg-black/40 rounded-full h-2.5 overflow-hidden border border-amber-500/30">
          <div
            className="h-full bg-gradient-to-r from-emerald-500 to-amber-400 transition-all"
            style={{width: `${Math.max(4, winRate)}%`}}
          />
        </div>

        <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300 uppercase tracking-wider">
          <Star size={14} />
          {t(lang, 'achievements')} ({profile.unlockedAchievements.length}/{ACHIEVEMENTS.length})
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {ACHIEVEMENTS.map((ach) => {
            const unlocked = profile.unlockedAchievements.includes(ach.id);
            return (
              <div
                key={ach.id}
                className={`p-2.5 rounded-xl border flex flex-col gap-0.5 ${
                  unlocked
                    ? 'bg-amber-500/15 border-amber-400/70'
                    : 'bg-black/30 border-emerald-800/50 opacity-65'
                }`}>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-extrabold text-amber-200">
                    {lang === 'fa' ? ach.titleFa : ach.titleEn}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                      unlocked
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-800 text-slate-300'
                    }`}>
                    {unlocked ? `+${ach.xp} XP` : t(lang, 'locked')}
                  </span>
                </div>
                <p className="text-[11px] text-amber-100/80 leading-snug">
                  {lang === 'fa' ? ach.descFa : ach.descEn}
                </p>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            gameAudio.playCrispClick();
            onClose();
          }}
          className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-extrabold text-base">
          {t(lang, 'close')}
        </button>
      </div>
    </MenuOverlay>
  );
};

export const SettingsModal: React.FC<{
  lang: Language;
  settings: UserSettings;
  onChange: (patch: Partial<UserSettings>) => void;
  onClose: () => void;
  zIndex?: number;
}> = ({lang, settings, onChange, onClose, zIndex = 50}) => {
  const isRtl = lang === 'fa';

  return (
    <MenuOverlay tone="neutral" zIndex={zIndex} backdropClassName="bg-black/85">
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col bg-[#0b2019] border-2 border-amber-500/70 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 shadow-2xl text-amber-50">
        <div className="flex items-center justify-between border-b border-amber-500/30 pb-2">
          <div className="flex items-center gap-2">
            <Settings size={20} className="text-amber-400" />
            <h2 className="text-xl [@media(max-height:450px)]:text-lg font-bold text-amber-300">
              {t(lang, 'settings')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              onClose();
            }}
            className="min-w-[44px] min-h-[44px] rounded-lg bg-emerald-950 border border-amber-500/40 text-amber-200 hover:bg-amber-500 hover:text-slate-950 flex items-center justify-center">
            <X size={20} />
          </button>
        </div>

        {/* Language */}
        <div className="flex items-center justify-between bg-emerald-950/75 p-2.5 rounded-xl border border-amber-500/25">
          <span className="text-xs sm:text-sm font-bold text-amber-200">
            {t(lang, 'languageLabel')}
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                onChange({language: 'en'});
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold ${
                settings.language === 'en'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-black/40 text-amber-100'
              }`}>
              English
            </button>
            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                onChange({language: 'fa'});
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold ${
                settings.language === 'fa'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-black/40 text-amber-100'
              }`}>
              فارسی
            </button>
          </div>
        </div>

        {/* Card Animations Mode (Normal / Fast / Reduced / Off) */}
        <div className="flex flex-col gap-1.5 bg-emerald-950/75 p-2.5 rounded-xl border border-amber-500/25">
          <span className="text-xs sm:text-sm font-bold text-amber-200">
            {t(lang, 'cardAnimations')}
          </span>
          <div className="grid grid-cols-4 gap-1">
            {(['normal', 'fast', 'reduced', 'off'] as CardAnimationMode[]).map(
              (mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    onChange({
                      cardAnimations: mode,
                      reducedMotion:
                        mode === 'reduced'
                          ? true
                          : mode === 'normal' || mode === 'fast'
                            ? false
                            : settings.reducedMotion,
                    });
                  }}
                  className={`min-h-[38px] px-1.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition-colors ${
                    settings.cardAnimations === mode
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-black/40 text-amber-100 hover:bg-black/60'
                  }`}>
                  {t(
                    lang,
                    mode === 'normal'
                      ? 'animNormal'
                      : mode === 'fast'
                        ? 'animFast'
                        : mode === 'reduced'
                          ? 'animReduced'
                          : 'animOff',
                  )}
                </button>
              ),
            )}
          </div>
        </div>

        {/* Graphics Quality */}
        <div className="flex items-center justify-between bg-emerald-950/75 p-2.5 rounded-xl border border-amber-500/25">
          <span className="text-xs sm:text-sm font-bold text-amber-200">
            {t(lang, 'graphicsQuality')}
          </span>
          <div className="flex gap-1">
            {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  onChange({graphicsQuality: q});
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold ${
                  settings.graphicsQuality === q
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-black/40 text-amber-100'
                }`}>
                {t(
                  lang,
                  q === 'low'
                    ? 'qualityLow'
                    : q === 'medium'
                      ? 'qualityMedium'
                      : 'qualityHigh',
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Accessibility Toggles */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              onChange({highContrast: !settings.highContrast});
            }}
            className={`min-h-[46px] px-2.5 py-2 rounded-xl text-xs font-bold border ${
              settings.highContrast
                ? 'bg-emerald-600 text-white border-emerald-300'
                : 'bg-emerald-950/75 text-amber-100 border-amber-500/25'
            }`}>
            {t(lang, 'highContrast')}:{' '}
            {settings.highContrast ? t(lang, 'on') : t(lang, 'off')}
          </button>
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              const nextReduced = !settings.reducedMotion;
              onChange({
                reducedMotion: nextReduced,
                cardAnimations:
                  settings.cardAnimations === 'off'
                    ? 'off'
                    : nextReduced
                      ? 'reduced'
                      : 'normal',
              });
            }}
            className={`min-h-[46px] px-2.5 py-2 rounded-xl text-xs font-bold border ${
              settings.reducedMotion
                ? 'bg-emerald-600 text-white border-emerald-300'
                : 'bg-emerald-950/75 text-amber-100 border-amber-500/25'
            }`}>
            {t(lang, 'reducedMotion')}:{' '}
            {settings.reducedMotion ? t(lang, 'on') : t(lang, 'off')}
          </button>
        </div>

        {/* Optional Avatar Customization (Default: No Avatar) */}
        <div className="flex flex-col gap-2">
          <div className="text-[11px] font-extrabold text-amber-300 uppercase tracking-wider">
            {t(lang, 'avatarCustomization')}
          </div>
          <AvatarPickerRow
            lang={lang}
            label={t(lang, 'playerAvatarLabel')}
            value={settings.playerAvatar}
            onSelect={(id) => onChange({playerAvatar: id})}
          />
          <AvatarPickerRow
            lang={lang}
            label={t(lang, 'cpuAvatarLabel')}
            value={settings.cpuAvatar}
            onSelect={(id) => onChange({cpuAvatar: id})}
          />
        </div>

        {/* Credits card */}
        <div className="p-3 rounded-xl bg-black/35 border border-amber-500/25 flex flex-col gap-1">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
            <Info size={14} />
            {t(lang, 'creditsStudio')}
          </div>
          <p className="text-[11px] text-amber-100/80 leading-relaxed">
            {t(lang, 'creditsDesc')}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            gameAudio.playCrispClick();
            onClose();
          }}
          className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-extrabold text-base">
          {t(lang, 'close')}
        </button>
      </div>
    </MenuOverlay>
  );
};

export const RoundSummaryModal: React.FC<{
  lang: Language;
  summary: RoundSummary;
  targetScore: number;
  onNextRound: () => void;
}> = ({lang, summary, targetScore, onNextRound}) => {
  const isRtl = lang === 'fa';
  const rows = [
    {
      label: `${t(lang, 'clubsMajority')} (${summary.player.clubsCount} / ${summary.cpu.clubsCount})`,
      player: summary.player.clubsMajorityPts,
      cpu: summary.cpu.clubsMajorityPts,
    },
    {
      label: t(lang, 'tenDiamonds'),
      player: summary.player.tenDiamondsPts,
      cpu: summary.cpu.tenDiamondsPts,
    },
    {
      label: t(lang, 'twoClubs'),
      player: summary.player.twoClubsPts,
      cpu: summary.cpu.twoClubsPts,
    },
    {
      label: `${t(lang, 'aces')} (${summary.player.acesCount} / ${summary.cpu.acesCount})`,
      player: summary.player.acesPts,
      cpu: summary.cpu.acesPts,
    },
    {
      label: `${t(lang, 'jacks')} (${summary.player.jacksCount} / ${summary.cpu.jacksCount})`,
      player: summary.player.jacksPts,
      cpu: summary.cpu.jacksPts,
    },
    {
      label: `${t(lang, 'soors')} (${summary.player.soorCount} / ${summary.cpu.soorCount})`,
      player: summary.player.soorPts,
      cpu: summary.cpu.soorPts,
    },
  ];

  return (
    <MenuOverlay tone="neutral" zIndex={45} backdropClassName="bg-black/80">
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col bg-[#0b2019] border-2 border-amber-400/80 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-2 shadow-2xl text-amber-50">
        <div className="flex items-center justify-between border-b border-amber-500/30 pb-2">
          <div className="flex items-center gap-2">
            <Activity size={20} className="text-amber-400" />
            <h2 className="text-xl [@media(max-height:450px)]:text-lg font-extrabold text-amber-300">
              {t(lang, 'roundComplete')} #{summary.roundNumber}
            </h2>
          </div>
          <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/40">
            {t(lang, 'target')}: {targetScore}
          </span>
        </div>

        {summary.sweptCount > 0 && (
          <div className="text-[11px] text-amber-200/85 bg-black/35 px-2.5 py-1.5 rounded-lg border border-amber-500/20 text-center">
            {t(lang, 'lastSweepNote')}{' '}
            <strong className="text-amber-300">
              {summary.lastSweepBy === 'player'
                ? t(lang, 'playerLabel')
                : t(lang, 'cpuLabel')}
            </strong>{' '}
            ({summary.sweptCount})
          </div>
        )}

        <table className="w-full text-xs sm:text-sm border-collapse">
          <thead>
            <tr className="text-amber-300/90 border-b border-amber-500/30">
              <th className="py-1.5 text-start font-bold">
                {lang === 'fa' ? 'امتیاز' : 'Category'}
              </th>
              <th className="py-1.5 text-center font-bold text-emerald-300">
                {t(lang, 'playerLabel')}
              </th>
              <th className="py-1.5 text-center font-bold text-rose-300">
                {t(lang, 'cpuLabel')}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.label}
                className="border-b border-emerald-900/60 text-amber-100/90">
                <td className="py-1.5">{r.label}</td>
                <td className="py-1.5 text-center font-bold text-emerald-300">
                  +{r.player}
                </td>
                <td className="py-1.5 text-center font-bold text-rose-300">
                  +{r.cpu}
                </td>
              </tr>
            ))}
            <tr className="bg-emerald-950/80 font-extrabold text-amber-200">
              <td className="py-2 px-1">{t(lang, 'roundTotal')}</td>
              <td className="py-2 text-center text-emerald-300">
                +{summary.player.roundTotal}
              </td>
              <td className="py-2 text-center text-rose-300">
                +{summary.cpu.roundTotal}
              </td>
            </tr>
            <tr className="bg-amber-500/15 font-black text-base text-amber-300">
              <td className="py-2 px-1">{t(lang, 'matchTotal')}</td>
              <td className="py-2 text-center">{summary.playerMatchTotal}</td>
              <td className="py-2 text-center">{summary.cpuMatchTotal}</td>
            </tr>
          </tbody>
        </table>

        <button
          type="button"
          autoFocus
          onClick={() => {
            gameAudio.playConfirmSelect();
            onNextRound();
          }}
          className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-extrabold text-base flex items-center justify-center gap-2 shadow-lg hover:brightness-110">
          <Play size={18} />
          {t(lang, 'nextRound')}
        </button>
      </div>
    </MenuOverlay>
  );
};
