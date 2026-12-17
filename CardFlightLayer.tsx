import React, {useEffect, useRef} from 'react';
import {CardBackView, CardView} from './CardView';
import {Card} from './gameEngine';

export interface RectBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export type FlightFaceMode = 'face-up' | 'face-down' | 'flip-to-up';

export interface FlyingCardItem {
  flightId: string;
  card: Card;
  from: RectBox;
  to: RectBox;
  faceMode: FlightFaceMode;
  durationMs: number;
  delayMs?: number;
  arcX?: number;
  arcY?: number;
  startRotateDeg?: number;
  midRotateDeg?: number;
  endRotateDeg?: number;
  startScale?: number;
  midScale?: number;
  endScale?: number;
  endOpacity?: number;
  settleBounce?: boolean;
  /** Size reference: 'dest' renders crisp at destination card size; 'source' renders at source size */
  baseSizeFrom?: 'dest' | 'source';
  zIndex?: number;
}

function easeOutCubic(t: number): number {
  const inv = 1 - t;
  return 1 - inv * inv * inv;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Hardware-accelerated single flying card sprite.
 * Uses compositor-only CSS transforms (`translate3d`, `rotate`, `scale`) and `opacity`
 * via the Web Animations API so 60 FPS holds effortlessly on Samsung Galaxy A12 with
 * zero per-frame React renders and zero `top`/`left` layout thrashing.
 */
const FlyingCardSprite: React.FC<{
  item: FlyingCardItem;
  cardBackId: string;
  highContrast: boolean;
  lowQuality: boolean;
}> = React.memo(({item, cardBackId, highContrast, lowQuality}) => {
  const outerRef = useRef<HTMLDivElement>(null);
  const flipWrapRef = useRef<HTMLDivElement>(null);
  const backFaceRef = useRef<HTMLDivElement>(null);
  const frontFaceRef = useRef<HTMLDivElement>(null);

  const baseBox = item.baseSizeFrom === 'source' ? item.from : item.to;
  const baseW = Math.max(24, baseBox.width);
  const baseH = Math.max(34, baseBox.height);

  const fromCx = item.from.left + item.from.width * 0.5;
  const fromCy = item.from.top + item.from.height * 0.5;
  const toCx = item.to.left + item.to.width * 0.5;
  const toCy = item.to.top + item.to.height * 0.5;

  const fromTx = fromCx - baseW * 0.5;
  const fromTy = fromCy - baseH * 0.5;
  const toTx = toCx - baseW * 0.5;
  const toTy = toCy - baseH * 0.5;

  const defaultStartScale = item.from.width / baseW;
  const defaultEndScale = item.to.width / baseW;
  const startScale = item.startScale ?? defaultStartScale;
  const endScale = item.endScale ?? defaultEndScale;
  const midScale =
    item.midScale ?? Math.max(startScale, endScale) * (item.arcY ? 1.05 : 1.0);

  const startRot = item.startRotateDeg ?? 0;
  const endRot = item.endRotateDeg ?? 0;
  const midRot = item.midRotateDeg ?? (startRot + endRot) * 0.5;
  const arcX = item.arcX ?? 0;
  const arcY = item.arcY ?? 0;
  const endOpacity = item.endOpacity ?? 1;

  useEffect(() => {
    const outer = outerRef.current;
    if (!outer) return;

    const anims: Animation[] = [];
    const duration = Math.max(40, item.durationMs);
    const delay = Math.max(0, item.delayMs ?? 0);

    const cpX = (fromTx + toTx) * 0.5 + arcX;
    const cpY = (fromTy + toTy) * 0.5 + arcY;

    const sampleFractions = item.settleBounce
      ? [0, 0.16, 0.34, 0.54, 0.74, 0.88, 0.95, 1]
      : [0, 0.18, 0.38, 0.58, 0.78, 0.92, 1];

    const keyframes: Keyframe[] = sampleFractions.map((frac) => {
      const u = easeOutCubic(frac);
      const inv = 1 - u;
      let x = inv * inv * fromTx + 2 * inv * u * cpX + u * u * toTx;
      let y = inv * inv * fromTy + 2 * inv * u * cpY + u * u * toTy;

      const rot =
        frac < 0.5
          ? lerp(startRot, midRot, frac * 2)
          : lerp(midRot, endRot, (frac - 0.5) * 2);

      let sc =
        frac < 0.5
          ? lerp(startScale, midScale, frac * 2)
          : lerp(midScale, endScale, (frac - 0.5) * 2);

      if (item.settleBounce && frac === 0.88) {
        sc = endScale * 1.04;
        y -= 2;
      } else if (item.settleBounce && frac === 0.95) {
        sc = endScale * 0.985;
      }

      const opacity = frac < 0.8 ? 1 : lerp(1, endOpacity, (frac - 0.8) / 0.2);

      return {
        offset: frac,
        transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg) scale(${sc.toFixed(3)})`,
        opacity,
      };
    });

    if (typeof outer.animate === 'function') {
      anims.push(
        outer.animate(keyframes, {
          duration,
          delay,
          easing: 'linear',
          fill: 'forwards',
        }),
      );
    } else {
      const last = keyframes[keyframes.length - 1];
      if (last.transform) outer.style.transform = String(last.transform);
      if (last.opacity !== undefined) outer.style.opacity = String(last.opacity);
    }

    // Smooth GPU flip (card back -> face up) via compositor-only scaleX + opacity swap
    // Avoids Android WebView preserve-3d z-fighting while looking crisp at 60 FPS!
    if (
      item.faceMode === 'flip-to-up' &&
      flipWrapRef.current &&
      backFaceRef.current &&
      frontFaceRef.current &&
      typeof flipWrapRef.current.animate === 'function'
    ) {
      anims.push(
        flipWrapRef.current.animate(
          [
            {offset: 0, transform: 'scaleX(1)'},
            {offset: 0.22, transform: 'scaleX(0.92)'},
            {offset: 0.45, transform: 'scaleX(0.05)'},
            {offset: 0.74, transform: 'scaleX(1.03)'},
            {offset: 1, transform: 'scaleX(1)'},
          ],
          {duration, delay, easing: 'ease-in-out', fill: 'forwards'},
        ),
      );
      anims.push(
        backFaceRef.current.animate(
          [
            {offset: 0, opacity: 1},
            {offset: 0.44, opacity: 1},
            {offset: 0.46, opacity: 0},
            {offset: 1, opacity: 0},
          ],
          {duration, delay, easing: 'linear', fill: 'forwards'},
        ),
      );
      anims.push(
        frontFaceRef.current.animate(
          [
            {offset: 0, opacity: 0},
            {offset: 0.44, opacity: 0},
            {offset: 0.46, opacity: 1},
            {offset: 1, opacity: 1},
          ],
          {duration, delay, easing: 'linear', fill: 'forwards'},
        ),
      );
    }

    return () => {
      for (const a of anims) {
        try {
          a.cancel();
        } catch {
          // Ignore cancel errors on detached nodes
        }
      }
    };
  }, [
    item.flightId,
    item.durationMs,
    item.delayMs,
    item.faceMode,
    item.settleBounce,
    fromTx,
    fromTy,
    toTx,
    toTy,
    arcX,
    arcY,
    startRot,
    midRot,
    endRot,
    startScale,
    midScale,
    endScale,
    endOpacity,
  ]);

  const initialTransform = `translate3d(${fromTx.toFixed(1)}px, ${fromTy.toFixed(1)}px, 0) rotate(${startRot.toFixed(1)}deg) scale(${startScale.toFixed(3)})`;

  return (
    <div
      ref={outerRef}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: `${baseW}px`,
        height: `${baseH}px`,
        transformOrigin: '50% 50%',
        transform: initialTransform,
        willChange: 'transform, opacity',
        zIndex: item.zIndex ?? 32,
      }}
      className="pointer-events-none select-none">
      {item.faceMode === 'face-down' ? (
        <CardBackView
          cardBackId={cardBackId}
          sizeClass="w-full h-full"
          className="w-full h-full shadow-[0_8px_18px_rgba(0,0,0,0.5)]"
        />
      ) : item.faceMode === 'face-up' ? (
        <CardView
          card={item.card}
          size="md"
          highContrast={highContrast}
          lowQuality={lowQuality}
          disabled
          className="!w-full !h-full shadow-[0_10px_22px_rgba(0,0,0,0.52)]"
        />
      ) : (
        <div
          ref={flipWrapRef}
          style={{willChange: 'transform'}}
          className="relative w-full h-full">
          <div
            ref={backFaceRef}
            style={{willChange: 'opacity'}}
            className="absolute inset-0">
            <CardBackView
              cardBackId={cardBackId}
              sizeClass="w-full h-full"
              className="w-full h-full shadow-[0_8px_18px_rgba(0,0,0,0.5)]"
            />
          </div>
          <div
            ref={frontFaceRef}
            style={{opacity: 0, willChange: 'opacity'}}
            className="absolute inset-0">
            <CardView
              card={item.card}
              size="md"
              highContrast={highContrast}
              lowQuality={lowQuality}
              disabled
              className="!w-full !h-full shadow-[0_10px_22px_rgba(0,0,0,0.52)]"
            />
          </div>
        </div>
      )}
    </div>
  );
});

export interface CardFlightLayerProps {
  flights: FlyingCardItem[];
  cardBackId: string;
  highContrast: boolean;
  lowQuality: boolean;
}

export const CardFlightLayer: React.FC<CardFlightLayerProps> = React.memo(
  ({flights, cardBackId, highContrast, lowQuality}) => {
    if (flights.length === 0) return null;
    return (
      <div
        aria-hidden="true"
        className="fixed inset-0 z-30 pointer-events-none overflow-hidden">
        {flights.map((item) => (
          <FlyingCardSprite
            key={item.flightId}
            item={item}
            cardBackId={cardBackId}
            highContrast={highContrast}
            lowQuality={lowQuality}
          />
        ))}
      </div>
    );
  },
);
