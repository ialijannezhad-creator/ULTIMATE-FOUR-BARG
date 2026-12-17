import React, {useEffect, useState} from 'react';
import {
  AVATAR_OPTIONS,
  CARD_BACK_DESIGNS,
  CardBackDesign,
  getCustomCourtArtworkSrc,
} from './constants';
import {Card, Suit} from './gameEngine';
import {AvatarOptionId} from './storage';

/**
 * Crisp inline SVG suit pip — guarantees identical traditional shapes on every
 * Android WebView, iOS Safari, and desktop browser without emoji rendering drift.
 */
const SuitPipSVG: React.FC<{
  suit: Suit;
  color: string;
  className?: string;
}> = React.memo(({suit, color, className = 'w-full h-full'}) => {
  if (suit === 'hearts') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill={color} aria-hidden="true">
        <path d="M12 21.35C12 21.35 3 15.1 3 8.8C3 5.55 5.45 3.2 8.2 3.2C10 3.2 11.35 4.25 12 5.45C12.65 4.25 14 3.2 15.8 3.2C18.55 3.2 21 5.55 21 8.8C21 15.1 12 21.35 12 21.35Z" />
      </svg>
    );
  }
  if (suit === 'diamonds') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill={color} aria-hidden="true">
        <path d="M12 2.2L20.6 12L12 21.8L3.4 12Z" />
      </svg>
    );
  }
  if (suit === 'spades') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill={color} aria-hidden="true">
        <path d="M12 2.2C12 2.2 3.5 9.2 3.5 14C3.5 17 5.7 18.8 8.2 18.8C9.7 18.8 10.7 18.1 11.2 17.3C11.1 19 10.4 20.6 9.1 21.7H14.9C13.6 20.6 12.9 19 12.8 17.3C13.3 18.1 14.3 18.8 15.8 18.8C18.3 18.8 20.5 17 20.5 14C20.5 9.2 12 2.2 12 2.2Z" />
      </svg>
    );
  }
  // clubs
  return (
    <svg viewBox="0 0 24 24" className={className} fill={color} aria-hidden="true">
      <path d="M12 2.6C9.6 2.6 7.8 4.4 7.8 6.7C7.8 8.1 8.5 9.3 9.5 10C8.8 9.6 8 9.4 7.1 9.4C4.8 9.4 3 11.2 3 13.5C3 15.8 4.8 17.6 7.1 17.6C8.9 17.6 10.4 16.5 11 15C10.9 17.6 10.2 20 8.8 21.6H15.2C13.8 20 13.1 17.6 13 15C13.6 16.5 15.1 17.6 16.9 17.6C19.2 17.6 21 15.8 21 13.5C21 11.2 19.2 9.4 16.9 9.4C16 9.4 15.2 9.6 14.5 10C15.5 9.3 16.2 8.1 16.2 6.7C16.2 4.4 14.4 2.6 12 2.6Z" />
    </svg>
  );
});

/**
 * Classic traditional French pip coordinates (2 through 10).
 * Bottom-half pips are inverted 180 degrees.
 */
const PIP_POSITIONS: Record<
  number,
  {top: string; left: string; rotate?: boolean}[]
> = {
  2: [
    {top: '21%', left: '50%'},
    {top: '79%', left: '50%', rotate: true},
  ],
  3: [
    {top: '20%', left: '50%'},
    {top: '50%', left: '50%'},
    {top: '80%', left: '50%', rotate: true},
  ],
  4: [
    {top: '22%', left: '31%'},
    {top: '22%', left: '69%'},
    {top: '78%', left: '31%', rotate: true},
    {top: '78%', left: '69%', rotate: true},
  ],
  5: [
    {top: '22%', left: '31%'},
    {top: '22%', left: '69%'},
    {top: '50%', left: '50%'},
    {top: '78%', left: '31%', rotate: true},
    {top: '78%', left: '69%', rotate: true},
  ],
  6: [
    {top: '21%', left: '31%'},
    {top: '21%', left: '69%'},
    {top: '50%', left: '31%'},
    {top: '50%', left: '69%'},
    {top: '79%', left: '31%', rotate: true},
    {top: '79%', left: '69%', rotate: true},
  ],
  7: [
    {top: '20%', left: '31%'},
    {top: '20%', left: '69%'},
    {top: '35%', left: '50%'},
    {top: '50%', left: '31%'},
    {top: '50%', left: '69%'},
    {top: '80%', left: '31%', rotate: true},
    {top: '80%', left: '69%', rotate: true},
  ],
  8: [
    {top: '20%', left: '31%'},
    {top: '20%', left: '69%'},
    {top: '35%', left: '50%'},
    {top: '50%', left: '31%'},
    {top: '50%', left: '69%'},
    {top: '65%', left: '50%', rotate: true},
    {top: '80%', left: '31%', rotate: true},
    {top: '80%', left: '69%', rotate: true},
  ],
  9: [
    {top: '19%', left: '31%'},
    {top: '19%', left: '69%'},
    {top: '39%', left: '31%'},
    {top: '39%', left: '69%'},
    {top: '50%', left: '50%'},
    {top: '61%', left: '31%', rotate: true},
    {top: '61%', left: '69%', rotate: true},
    {top: '81%', left: '31%', rotate: true},
    {top: '81%', left: '69%', rotate: true},
  ],
  10: [
    {top: '18%', left: '31%'},
    {top: '18%', left: '69%'},
    {top: '30%', left: '50%'},
    {top: '41%', left: '31%'},
    {top: '41%', left: '69%'},
    {top: '59%', left: '31%', rotate: true},
    {top: '59%', left: '69%', rotate: true},
    {top: '70%', left: '50%', rotate: true},
    {top: '82%', left: '31%', rotate: true},
    {top: '82%', left: '69%', rotate: true},
  ],
};

/**
 * Ornate Traditional Ace of Spades medallion filigree SVG (classic French/Anglo style).
 */
const OrnateAceOfSpades: React.FC<{color: string}> = React.memo(({color}) => (
  <svg viewBox="0 0 80 110" className="w-[74%] h-[74%]" aria-hidden="true">
    <ellipse
      cx="40"
      cy="54"
      rx="30"
      ry="38"
      fill="none"
      stroke="#D4A017"
      strokeWidth="1.2"
      strokeDasharray="2 2"
    />
    <ellipse
      cx="40"
      cy="54"
      rx="24"
      ry="31"
      fill="none"
      stroke={color}
      strokeWidth="0.9"
      strokeOpacity="0.45"
    />
    {/* Classic Spade Silhouette */}
    <path
      d="M40 16 C40 16 14 42 14 58 C14 70 22 76 31 76 C35 76 37.8 74 39.2 71.5 C38.8 78 36.4 84 31.5 89 H48.5 C43.6 84 41.2 78 40.8 71.5 C42.2 74 45 76 49 76 C58 76 66 70 66 58 C66 42 40 16 40 16 Z"
      fill={color}
      stroke="#18181B"
      strokeWidth="1.2"
    />
    {/* Internal Baroque Scroll Filigree */}
    <path
      d="M40 28 C35 37 26 47 26 57 C26 63 30 67 35 67 C38 67 40 65 40 62 C40 65 42 67 45 67 C50 67 54 63 54 57 C54 47 45 37 40 28 Z"
      fill="none"
      stroke="#F5D376"
      strokeWidth="1.4"
    />
    <circle cx="40" cy="53" r="5" fill="#D4A017" stroke="#FCF8EE" strokeWidth="1" />
    <path
      d="M34 86 H46"
      stroke="#D4A017"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
  </svg>
));

/**
 * Authentic Traditional French/Anglo-American Symmetrical Double-Ended Court Card SVG.
 * Uses classic woodblock engraving linework (#18181B), crimson (#B91C1C), royal navy (#1E3A8A),
 * antique gold (#D4A017), and warm parchment flesh (#F3D5B5) inside a hairline court box.
 * Top half is mirrored 180 degrees around center (50, 70) for authentic double-ended symmetry.
 */
const TraditionalCourtSVG: React.FC<{
  rank: 'J' | 'Q' | 'K';
  suit: Suit;
  suitColor: string;
}> = React.memo(({rank, suit, suitColor}) => {
  const isRedSuit = suit === 'hearts' || suit === 'diamonds';
  const primaryRobe = isRedSuit ? '#B91C1C' : '#1E3A8A';
  const secondaryRobe = isRedSuit ? '#1E3A8A' : '#B91C1C';
  const gold = '#D4A017';
  const goldBright = '#F4D06F';
  const skin = '#F3D5B5';
  const ink = '#18181B';
  const cream = '#FCF8EE';
  const clipId = `court-half-${rank}-${suit}`;

  const renderTopHalfFigure = () => {
    if (rank === 'K') {
      // Authentic Traditional French King: Bearded Sovereign, Jeweled Crown, Ermine Collar & Iconic Weapon/Orb
      const isProfileDiamond = suit === 'diamonds';
      return (
        <g>
          {/* Decorative Hairline Corner Suit Emblem */}
          <g transform="translate(10, 8) scale(0.55)">
            <SuitPipSVG suit={suit} color={suitColor} />
          </g>

          {/* Iconic Suit-Specific Traditional Royal Attribute */}
          {suit === 'hearts' && (
            /* Classic King of Hearts: Sword raised behind head */
            <g>
              <path
                d="M18 18 L52 24 L51 28 L17 22 Z"
                fill="#CBD5E1"
                stroke={ink}
                strokeWidth="1.3"
              />
              <path d="M13 15 L21 25" stroke={gold} strokeWidth="3" strokeLinecap="round" />
              <circle cx="15" cy="18" r="2.2" fill={gold} stroke={ink} strokeWidth="0.9" />
            </g>
          )}
          {suit === 'diamonds' && (
            /* Classic King of Diamonds: Traditional Halberd / Battle-Axe */
            <g>
              <line x1="80" y1="10" x2="78" y2="66" stroke={ink} strokeWidth="2.2" />
              <path
                d="M80 15 C90 16 92 28 84 34 L79 29 Z"
                fill="#D4D4D8"
                stroke={ink}
                strokeWidth="1.3"
              />
              <path d="M80 12 L84 8 L77 11 Z" fill={gold} stroke={ink} strokeWidth="0.9" />
            </g>
          )}
          {suit === 'clubs' && (
            /* Classic King of Clubs: Sovereign Orb (Globus Cruciger) + Upright Sword */
            <g>
              <circle cx="80" cy="40" r="8" fill={gold} stroke={ink} strokeWidth="1.3" />
              <line x1="72" y1="40" x2="88" y2="40" stroke={ink} strokeWidth="1.1" />
              <line x1="80" y1="26" x2="80" y2="33" stroke={ink} strokeWidth="1.4" />
              <line x1="76" y1="29" x2="84" y2="29" stroke={ink} strokeWidth="1.4" />
              <line x1="20" y1="16" x2="22" y2="54" stroke="#CBD5E1" strokeWidth="3" />
              <line x1="20" y1="16" x2="22" y2="54" stroke={ink} strokeWidth="1" />
            </g>
          )}
          {suit === 'spades' && (
            /* Classic King of Spades: Broadsword held upright */
            <g>
              <path
                d="M81 10 L84 48 L78 48 Z"
                fill="#E2E8F0"
                stroke={ink}
                strokeWidth="1.3"
              />
              <line x1="74" y1="48" x2="88" y2="48" stroke={gold} strokeWidth="2.8" strokeLinecap="round" />
              <rect x="79.5" y="48" width="3" height="9" fill={primaryRobe} stroke={ink} strokeWidth="0.9" />
            </g>
          )}

          {/* Royal Robes & Shoulders */}
          <path
            d="M12 72 L16 48 Q26 42 50 42 Q74 42 84 48 L88 72 Z"
            fill={primaryRobe}
            stroke={ink}
            strokeWidth="1.5"
          />
          {/* Heraldic Vertical Sash & Gold Brocade Tunic */}
          <path
            d="M32 45 L68 45 L72 72 L28 72 Z"
            fill={secondaryRobe}
            stroke={ink}
            strokeWidth="1.2"
          />
          <path
            d="M42 45 L58 45 L56 72 L44 72 Z"
            fill={gold}
            stroke={ink}
            strokeWidth="1.1"
          />
          {/* Classic Geometric Checkered Heraldic Trim */}
          <path d="M18 56 L30 56 M70 56 L82 56 M44 54 L56 54 M44 62 L56 62" stroke={goldBright} strokeWidth="1.6" />
          <circle cx="50" cy="58" r="2.6" fill={primaryRobe} stroke={ink} strokeWidth="0.9" />

          {/* White Ermine Collar */}
          <path
            d="M30 43 Q50 51 70 43 L66 38 Q50 44 34 38 Z"
            fill={cream}
            stroke={ink}
            strokeWidth="1.2"
          />

          {/* Flowing Royal Hair Curls */}
          <path
            d="M31 24 C25 27 25 38 32 40 M69 24 C75 27 75 38 68 40"
            fill={gold}
            stroke={ink}
            strokeWidth="1.4"
          />

          {/* Face & Classic Curled King's Beard */}
          <ellipse cx="50" cy="30" rx="14" ry="13" fill={skin} stroke={ink} strokeWidth="1.3" />
          <path
            d="M36 31 C36 42 44 45 50 45 C56 45 64 42 64 31 C60 35 55 36 50 36 C45 36 40 35 36 31 Z"
            fill="#E5C07B"
            stroke={ink}
            strokeWidth="1.2"
          />
          {/* Mustache & Facial Linework */}
          <path d="M43 34 Q50 31 57 34" fill="none" stroke={ink} strokeWidth="1.4" strokeLinecap="round" />
          {isProfileDiamond ? (
            <>
              <circle cx="55" cy="28" r="1.4" fill={ink} />
              <path d="M58 28 L61 31 L57 32" fill="none" stroke={ink} strokeWidth="1.1" />
            </>
          ) : (
            <>
              <circle cx="44" cy="27.5" r="1.4" fill={ink} />
              <circle cx="56" cy="27.5" r="1.4" fill={ink} />
              <path d="M41 25 Q44 23.5 47 25 M53 25 Q56 23.5 59 25" fill="none" stroke={ink} strokeWidth="1.1" />
              <path d="M50 27 L49 31.5 L51.5 31.5" fill="none" stroke={ink} strokeWidth="1" />
            </>
          )}

          {/* Traditional Jeweled Trefoil King's Crown */}
          <path
            d="M33 21 L35 9 L43 15 L50 7 L57 15 L65 9 L67 21 Z"
            fill={gold}
            stroke={ink}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <rect x="33" y="18" width="34" height="4" fill={primaryRobe} stroke={ink} strokeWidth="1.1" />
          <circle cx="41" cy="20" r="1.3" fill={goldBright} />
          <circle cx="50" cy="20" r="1.5" fill={cream} />
          <circle cx="59" cy="20" r="1.3" fill={goldBright} />
          <circle cx="50" cy="6.5" r="2" fill={goldBright} stroke={ink} strokeWidth="0.9" />
        </g>
      );
    }

    if (rank === 'Q') {
      // Authentic Traditional French Queen: Veiled Crowned Bust, Ruffled Collar, Tudor Rose & Scepter (Q♠)
      return (
        <g>
          {/* Decorative Hairline Corner Suit Emblem */}
          <g transform="translate(10, 8) scale(0.55)">
            <SuitPipSVG suit={suit} color={suitColor} />
          </g>

          {/* Traditional Queen's Tudor Rose (all Queens) & Scepter (Q♠) */}
          <g transform="translate(79, 34)">
            <line x1="0" y1="6" x2="-4" y2="26" stroke="#15803D" strokeWidth="1.8" />
            <circle cx="0" cy="0" r="6.5" fill="#DC2626" stroke={ink} strokeWidth="1.2" />
            <circle cx="0" cy="0" r="3" fill={goldBright} stroke={ink} strokeWidth="0.9" />
          </g>
          {suit === 'spades' && (
            <g>
              <line x1="21" y1="16" x2="23" y2="60" stroke={gold} strokeWidth="2.4" />
              <line x1="21" y1="16" x2="23" y2="60" stroke={ink} strokeWidth="0.8" />
              <circle cx="21" cy="14" r="3.4" fill={goldBright} stroke={ink} strokeWidth="1.1" />
            </g>
          )}

          {/* Traditional White Queen's Veil framing head & shoulders */}
          <path
            d="M32 20 C24 26 22 40 24 54 L76 54 C78 40 76 26 68 20 Z"
            fill={cream}
            stroke={ink}
            strokeWidth="1.3"
          />

          {/* Royal Brocade Gown & Bodice */}
          <path
            d="M15 72 L20 48 Q34 42 50 42 Q66 42 80 48 L85 72 Z"
            fill={primaryRobe}
            stroke={ink}
            strokeWidth="1.5"
          />
          <path
            d="M35 45 L50 67 L65 45 Z"
            fill={gold}
            stroke={ink}
            strokeWidth="1.2"
          />
          <path
            d="M20 55 L34 55 L30 72 L16 72 Z M66 55 L80 55 L84 72 L70 72 Z"
            fill={secondaryRobe}
            stroke={ink}
            strokeWidth="1.1"
          />
          {/* Pearl Necklace */}
          <path
            d="M37 44 Q50 51 63 44"
            fill="none"
            stroke={cream}
            strokeWidth="2.2"
            strokeDasharray="2.2 2"
          />

          {/* Renaissance Queen Face & Golden Hair */}
          <path d="M35 23 C31 28 31 36 36 39 M65 23 C69 28 69 36 64 39" fill={gold} stroke={ink} strokeWidth="1.3" />
          <ellipse cx="50" cy="30" rx="12.5" ry="12.5" fill={skin} stroke={ink} strokeWidth="1.3" />
          <circle cx="45" cy="28" r="1.3" fill={ink} />
          <circle cx="55" cy="28" r="1.3" fill={ink} />
          <path d="M42.5 25.5 Q45 24 47.5 25.5 M52.5 25.5 Q55 24 57.5 25.5" fill="none" stroke={ink} strokeWidth="1" />
          <path d="M50 28.5 L49.5 32 L51 32" fill="none" stroke={ink} strokeWidth="0.9" />
          <path d="M47 35.5 Q50 37.5 53 35.5" fill="none" stroke="#B91C1C" strokeWidth="1.3" strokeLinecap="round" />

          {/* Traditional French Queen's Coronet Crown */}
          <path
            d="M35 20 L38 10 L44 15 L50 8 L56 15 L62 10 L65 20 Z"
            fill={gold}
            stroke={ink}
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <rect x="35" y="17.5" width="30" height="3.5" fill={secondaryRobe} stroke={ink} strokeWidth="1" />
          <circle cx="50" cy="19.2" r="1.4" fill={goldBright} />
        </g>
      );
    }

    // Authentic Traditional French Jack (Knave): Plumed Renaissance Cap, Tunic & Halberd/Leaf
    const isOneEyedProfile = suit === 'spades' || suit === 'hearts';
    return (
      <g>
        {/* Decorative Hairline Corner Suit Emblem */}
        <g transform="translate(10, 8) scale(0.55)">
          <SuitPipSVG suit={suit} color={suitColor} />
        </g>

        {/* Traditional Knave's Halberd / Pike / Leaf */}
        {suit === 'hearts' ? (
          /* Classic Jack of Hearts: Laurel leaf & Halberd */
          <g>
            <line x1="81" y1="12" x2="79" y2="66" stroke={ink} strokeWidth="2" />
            <path d="M81 14 L88 22 L80 28 Z" fill={gold} stroke={ink} strokeWidth="1.1" />
            <ellipse cx="22" cy="36" rx="4" ry="8" transform="rotate(-25 22 36)" fill="#15803D" stroke={ink} strokeWidth="1.1" />
          </g>
        ) : (
          /* Classic Halberd / Lance */
          <g>
            <line x1="80" y1="10" x2="79" y2="66" stroke={ink} strokeWidth="2.1" />
            <path d="M80 12 L88 21 L80 27 L73 20 Z" fill="#D4D4D8" stroke={ink} strokeWidth="1.2" />
            <circle cx="80" cy="20" r="1.8" fill={gold} />
          </g>
        )}

        {/* Renaissance Tunic & Diagonal Heraldic Sash */}
        <path
          d="M15 72 L19 47 Q34 42 50 42 Q66 42 81 47 L85 72 Z"
          fill={secondaryRobe}
          stroke={ink}
          strokeWidth="1.5"
        />
        <path
          d="M24 45 L72 72 L56 72 L18 52 Z"
          fill={gold}
          stroke={ink}
          strokeWidth="1.2"
        />
        <path
          d="M36 45 L64 45 L62 72 L38 72 Z"
          fill={primaryRobe}
          fillOpacity="0.88"
          stroke={ink}
          strokeWidth="1.1"
        />
        {/* High Renaissance Collar */}
        <path
          d="M35 42 L50 50 L65 42 L61 38 L50 43 L39 38 Z"
          fill={cream}
          stroke={ink}
          strokeWidth="1.1"
        />

        {/* Youthful Hair & Face (One-Eyed Profile for J♠ and J♥!) */}
        <path
          d="M33 24 C27 28 27 38 35 40 M67 24 C73 28 73 38 65 40"
          fill={gold}
          stroke={ink}
          strokeWidth="1.3"
        />
        <ellipse cx="50" cy="30.5" rx="12.5" ry="12" fill={skin} stroke={ink} strokeWidth="1.3" />
        {isOneEyedProfile ? (
          <>
            {/* Classic One-Eyed Jack Profile */}
            <circle cx="55" cy="28.5" r="1.4" fill={ink} />
            <path d="M52 26 Q55 24.5 58 26" fill="none" stroke={ink} strokeWidth="1.1" />
            <path d="M59 28 L63 32 L58 33" fill="none" stroke={ink} strokeWidth="1.2" />
            <path d="M53 36 Q56 37 59 35.5" fill="none" stroke={ink} strokeWidth="1.1" />
          </>
        ) : (
          <>
            <circle cx="45" cy="28.5" r="1.3" fill={ink} />
            <circle cx="55" cy="28.5" r="1.3" fill={ink} />
            <path d="M42.5 26 Q45 24.5 47.5 26 M52.5 26 Q55 24.5 57.5 26" fill="none" stroke={ink} strokeWidth="1" />
            <path d="M50 28.5 L49.5 32.5 L51 32.5" fill="none" stroke={ink} strokeWidth="0.9" />
            <path d="M46.5 36 Q50 37.5 53.5 36" fill="none" stroke={ink} strokeWidth="1.1" />
          </>
        )}

        {/* Plumed Renaissance Velvet Cap */}
        <path
          d="M32 21 Q38 8 54 10 Q66 12 68 21 Z"
          fill={primaryRobe}
          stroke={ink}
          strokeWidth="1.3"
        />
        <path d="M31 20 Q50 24 69 20 L67 23 Q50 26 33 23 Z" fill={gold} stroke={ink} strokeWidth="1.1" />
        {/* Plume Feather */}
        <path
          d="M36 14 C24 10 20 18 27 22"
          fill={cream}
          stroke={ink}
          strokeWidth="1.2"
        />
      </g>
    );
  };

  return (
    <svg viewBox="0 0 100 140" className="w-full h-full block" aria-hidden="true">
      <defs>
        <clipPath id={clipId}>
          <rect x="3" y="3" width="94" height="67" />
        </clipPath>
      </defs>

      {/* Warm Ivory Court Background with Fine Traditional Border */}
      <rect
        x="2"
        y="2"
        width="96"
        height="136"
        rx="4"
        fill="#FAF4E4"
        stroke="#B88E38"
        strokeWidth="1.6"
      />
      <rect
        x="4.5"
        y="4.5"
        width="91"
        height="131"
        rx="2.5"
        fill="none"
        stroke="#18181B"
        strokeWidth="0.8"
        strokeOpacity="0.4"
      />

      {/* Top Half Court Figure */}
      <g clipPath={`url(#${clipId})`}>{renderTopHalfFigure()}</g>

      {/* Symmetrical 180-Degree Mirrored Bottom Half */}
      <g transform="rotate(180 50 70)" clipPath={`url(#${clipId})`}>
        {renderTopHalfFigure()}
      </g>

      {/* Classic Center Divider Belt */}
      <line x1="4" y1="70" x2="96" y2="70" stroke={gold} strokeWidth="2.4" />
      <line x1="4" y1="70" x2="96" y2="70" stroke={ink} strokeWidth="0.8" />
    </svg>
  );
});

/**
 * Exact Court-Card Artwork Slot (J / Q / K).
 * Renders any user-uploaded image mapped in `CUSTOM_COURT_ARTWORK` verbatim with
 * `object-contain` inside the white/ivory traditional card frame (zero distortion,
 * zero recoloring, crisp corner indices preserved). Automatically falls back to
 * the authentic traditional French double-ended SVG whenever a slot is empty.
 */
const CourtArtworkFrame: React.FC<{
  rank: 'J' | 'Q' | 'K';
  suit: Suit;
  suitColor: string;
}> = React.memo(({rank, suit, suitColor}) => {
  const customSrc = getCustomCourtArtworkSrc(rank, suit);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [customSrc]);

  if (customSrc && !imgFailed) {
    // Uploaded SVGs contain the complete traditional card face, including
    // its white frame and mirrored corner indices. Render the whole card.
    return (
      <div className="absolute inset-0 w-full h-full overflow-hidden rounded-[7px] bg-white">
        <img
          src={customSrc}
          alt={`${rank} of ${suit}`}
          draggable={false}
          decoding="async"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-fill block"
        />
      </div>
    );
  }

  return (
    <div className="w-full h-full px-[14%] py-[13%] flex items-center justify-center">
      <TraditionalCourtSVG rank={rank} suit={suit} suitColor={suitColor} />
    </div>
  );
});

export interface CardBackProps {
  cardBackId: string;
  sizeClass?: string;
  className?: string;
  isHidden?: boolean;
  cardRef?: (el: HTMLElement | null) => void;
}

export const CardBackView: React.FC<CardBackProps> = React.memo(
  ({
    cardBackId,
    sizeClass = 'w-11 sm:w-14',
    className = '',
    isHidden = false,
    cardRef,
  }) => {
    const design: CardBackDesign =
      CARD_BACK_DESIGNS.find((d) => d.id === cardBackId) ?? CARD_BACK_DESIGNS[0];

    const imgSrc =
      design.assetKey === 'cardback_royal_gold'
        ? 'assets/images/cardback_royal_gold.png'
        : design.assetKey === 'cardback_persian_carpet'
          ? 'assets/images/cardback_persian_carpet.png'
          : null;

    return (
      <div
        ref={cardRef}
        className={`${sizeClass} aspect-[2.5/3.5] flex-shrink-0 rounded-lg shadow-md relative overflow-hidden select-none border ${
          isHidden ? 'opacity-0 pointer-events-none' : ''
        } ${className}`}
        style={{borderColor: design.borderHex}}>
        {imgSrc ? (
          <img
            src={imgSrc}
            alt={design.nameEn}
            draggable={false}
            decoding="async"
            className="w-full h-full object-cover block"
          />
        ) : (
          <div
            className={`w-full h-full bg-gradient-to-br ${design.bgClass} p-1 flex items-center justify-center`}>
            <div
              className="w-full h-full rounded border flex flex-col items-center justify-between py-0.5 px-0.5"
              style={{borderColor: `${design.borderHex}99`}}>
              <span
                className="text-[7px] leading-none opacity-80"
                style={{color: design.accentHex}}>
                ✦
              </span>
              <div
                className="w-5 h-5 sm:w-7 sm:h-7 rounded-full border flex items-center justify-center bg-black/25"
                style={{borderColor: design.borderHex}}>
                <span
                  className="text-[10px] sm:text-xs font-bold leading-none"
                  style={{color: design.accentHex}}>
                  {design.motif}
                </span>
              </div>
              <span
                className="text-[7px] leading-none opacity-80"
                style={{color: design.accentHex}}>
                ✦
              </span>
            </div>
          </div>
        )}
      </div>
    );
  },
);

/**
 * Lightweight optional Avatar Medallion (zero continuous 60fps Canvas overhead!).
 * Renders Frame 0 cleanly cropped from the 16-frame 8192x512 horizontal strip.
 */
export const AvatarMedallion: React.FC<{
  avatarId: AvatarOptionId;
  sizeClass?: string;
  isActive?: boolean;
}> = React.memo(({avatarId, sizeClass = 'w-9 h-9', isActive = false}) => {
  if (avatarId === 'none') return null;
  const def = AVATAR_OPTIONS.find((a) => a.id === avatarId);
  if (!def?.idleSheetPath) return null;

  return (
    <div
      className={`${sizeClass} rounded-full shrink-0 overflow-hidden bg-[#0a141b] border-2 ${
        isActive ? 'border-amber-300 shadow-[0_0_10px_rgba(246,216,132,0.55)]' : 'border-amber-500/55'
      }`}
      style={{
        backgroundImage: `url(${def.idleSheetPath})`,
        backgroundRepeat: 'no-repeat',
        backgroundSize: '1600% 100%',
        backgroundPosition: '0% 50%',
      }}
      aria-hidden="true"
    />
  );
});

export interface CardViewProps {
  card: Card;
  isFaceUp?: boolean;
  cardBackId?: string;
  isSelected?: boolean;
  isHighlighted?: boolean;
  isCapturingTarget?: boolean;
  isRecommended?: boolean;
  isShaking?: boolean;
  isHidden?: boolean;
  highContrast?: boolean;
  lowQuality?: boolean;
  badgeText?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  disabled?: boolean;
  onClick?: () => void;
  cardRef?: (el: HTMLElement | null) => void;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<CardViewProps['size']>, string> = {
  xs: 'w-[46px] sm:w-[54px]',
  sm: 'w-[56px] sm:w-[66px] [@media(max-height:450px)]:w-[46px]',
  md: 'w-[66px] sm:w-[76px] md:w-[82px] [@media(max-height:450px)]:w-[52px]',
  lg: 'w-[76px] sm:w-[88px] md:w-[96px]',
};

export const CardView: React.FC<CardViewProps> = React.memo(
  ({
    card,
    isFaceUp = true,
    cardBackId = 'royal_ultimate',
    isSelected = false,
    isHighlighted = false,
    isCapturingTarget = false,
    isRecommended = false,
    isShaking = false,
    isHidden = false,
    highContrast = false,
    lowQuality = false,
    badgeText,
    size = 'md',
    disabled = false,
    onClick,
    cardRef,
    className = '',
  }) => {
    if (!isFaceUp) {
      return (
        <CardBackView
          cardBackId={cardBackId}
          sizeClass={SIZE_CLASSES[size]}
          isHidden={isHidden}
          cardRef={cardRef}
          className={className}
        />
      );
    }

    const isRed = card.suit === 'hearts' || card.suit === 'diamonds';
    const suitHex = highContrast
      ? card.suit === 'hearts'
        ? '#B91C1C'
        : card.suit === 'diamonds'
          ? '#1D4ED8'
          : card.suit === 'clubs'
            ? '#047857'
            : '#09090B'
      : isRed
        ? '#B91C1C'
        : '#18181B';

    const isSpecialPointCard =
      (card.suit === 'diamonds' && card.rank === '10') ||
      (card.suit === 'clubs' && card.rank === '2') ||
      card.rank === 'A' ||
      card.rank === 'J';

    const pipSizeClass =
      size === 'xs'
        ? 'w-2 h-2'
        : size === 'sm'
          ? 'w-2.5 h-2.5 sm:w-3 sm:h-3'
          : 'w-3 h-3 sm:w-3.5 sm:h-3.5';

    const hasCustomCourtArtwork =
      (card.rank === 'J' || card.rank === 'Q' || card.rank === 'K') &&
      Boolean(getCustomCourtArtworkSrc(card.rank, card.suit));

    const renderCenterArtwork = () => {
      const val = card.value;
      if (val === 1) {
        if (card.suit === 'spades') {
          return <OrnateAceOfSpades color={suitHex} />;
        }
        return (
          <div className="w-[46%] h-[46%] flex items-center justify-center">
            <SuitPipSVG suit={card.suit} color={suitHex} />
          </div>
        );
      }
      if (card.rank === 'J' || card.rank === 'Q' || card.rank === 'K') {
        return (
          <CourtArtworkFrame
            rank={card.rank}
            suit={card.suit}
            suitColor={suitHex}
          />
        );
      }

      const positions = PIP_POSITIONS[val] ?? [];
      return (
        <div className="relative w-full h-full">
          {positions.map((pos, idx) => (
            <span
              key={idx}
              className={`absolute -translate-x-1/2 -translate-y-1/2 ${pipSizeClass} ${
                pos.rotate ? 'rotate-180' : ''
              }`}
              style={{top: pos.top, left: pos.left}}>
              <SuitPipSVG suit={card.suit} color={suitHex} />
            </span>
          ))}
        </div>
      );
    };

    const shadowClass = isCapturingTarget
      ? 'ring-[3px] ring-yellow-300 border-yellow-200 scale-[1.04] shadow-[0_0_16px_rgba(253,224,71,0.75)] z-20'
      : lowQuality
        ? isSelected
          ? 'ring-2 ring-amber-400 border-amber-400 -translate-y-2.5 z-20'
          : isHighlighted
            ? 'ring-2 ring-amber-300 border-amber-300 -translate-y-1 z-10'
            : isRecommended
              ? 'ring-2 ring-emerald-400 border-emerald-400'
              : 'border-stone-500/80'
        : isSelected
          ? 'ring-[3px] ring-amber-400 border-amber-300 -translate-y-3 shadow-[0_8px_18px_rgba(245,196,81,0.45)] z-20'
          : isHighlighted
            ? 'ring-2 ring-amber-300 border-amber-300 -translate-y-1.5 shadow-[0_5px_12px_rgba(245,196,81,0.3)] z-10'
            : isRecommended
              ? 'ring-2 ring-emerald-400 border-emerald-400 shadow-[0_4px_10px_rgba(52,211,153,0.35)]'
              : 'border-stone-500/75 shadow-[0_3px_8px_rgba(0,0,0,0.45)] hover:-translate-y-1 hover:border-amber-400/80';

    return (
      <button
        ref={cardRef}
        type="button"
        disabled={disabled || isHidden}
        onClick={onClick}
        className={`${SIZE_CLASSES[size]} aspect-[2.5/3.5] flex-shrink-0 rounded-[7px] relative select-none border transition-transform duration-150 flex flex-col justify-between p-[3px] text-left ${shadowClass} ${
          isShaking ? 'animate-shake ring-2 ring-red-500 border-red-500' : ''
        } ${isHidden ? 'opacity-0 pointer-events-none' : ''} ${
          disabled ? 'cursor-default' : 'cursor-pointer active:scale-95'
        } ${className}`}
        style={{
          color: suitHex,
          backgroundColor: '#FCF8EE',
          backgroundImage: lowQuality
            ? undefined
            : 'linear-gradient(160deg, #FFFDF7 0%, #FCF8EE 65%, #F2E8D2 100%)',
        }}>
        {/* Uploaded full-card SVGs already include both corner indices. */}
        {!hasCustomCourtArtwork && (
          <div className="flex flex-col items-center leading-none z-10 w-[14px] sm:w-[16px]">
            <span
              className={`font-black tracking-tighter ${
                highContrast
                  ? 'text-[12px] sm:text-[14px]'
                  : size === 'xs'
                    ? 'text-[10px]'
                    : 'text-[11px] sm:text-[13px]'
              }`}>
              {card.rank}
            </span>
            <span
              className={
                highContrast ? 'w-2.5 h-2.5 sm:w-3 sm:h-3' : 'w-2 h-2 sm:w-2.5 sm:h-2.5'
              }>
              <SuitPipSVG suit={card.suit} color={suitHex} />
            </span>
          </div>
        )}

        {/* Center Traditional French Artwork / Pips */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          {renderCenterArtwork()}
        </div>

        {!hasCustomCourtArtwork && (
          <div className="flex flex-col items-center leading-none rotate-180 self-end z-10 w-[14px] sm:w-[16px]">
            <span
              className={`font-black tracking-tighter ${
                highContrast
                  ? 'text-[12px] sm:text-[14px]'
                  : size === 'xs'
                    ? 'text-[10px]'
                    : 'text-[11px] sm:text-[13px]'
              }`}>
              {card.rank}
            </span>
            <span
              className={
                highContrast ? 'w-2.5 h-2.5 sm:w-3 sm:h-3' : 'w-2 h-2 sm:w-2.5 sm:h-2.5'
              }>
              <SuitPipSVG suit={card.suit} color={suitHex} />
            </span>
          </div>
        )}

        {/* Subtle Scoring Card Gold Pin */}
        {isSpecialPointCard && (
          <span
            title="Scoring Card"
            className="pointer-events-none absolute top-[3px] right-[3px] w-1.5 h-1.5 rounded-full bg-amber-500/85"
          />
        )}

        {/* Optional Sum / SOOR Badge */}
        {badgeText && (
          <span className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black text-[9px] leading-none shadow whitespace-nowrap border border-amber-100 z-30">
            {badgeText}
          </span>
        )}
      </button>
    );
  },
);

export const PlayingCard = CardView;
