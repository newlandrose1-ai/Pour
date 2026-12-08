import React, { useEffect, useRef } from 'react';
import { ModifierId, OrderInput } from '../minigame/types';
import { computeToleranceBand } from '../minigame/rules';
import { EngineSnapshot } from '../minigame/FlourPouringEngine';

interface ScaleVesselCanvasProps {
  order: OrderInput;
  modifiers: ModifierId[];
  snapshotRef: React.MutableRefObject<EngineSnapshot>;
  onTickFrame: (dtSeconds: number, nowMs: number) => void;
}

interface PowderParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
}

interface DustPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
}

/**
 * Tactile 60fps Canvas presentation:
 * - Tilting burlap flour sack at top (quivers under ShakyHands)
 * - Dynamic powder ribbon + falling flour particles + impact dust
 * - Graduated measuring vessel with target & tolerance band markings
 * - Spring-mounted Baker's Scale platform + sweeping brass analog dial needle
 */
export const ScaleVesselCanvas: React.FC<ScaleVesselCanvasProps> = ({
  order,
  modifiers,
  snapshotRef,
  onTickFrame,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<PowderParticle[]>([]);
  const dustRef = useRef<DustPuff[]>([]);
  const tiltAngleRef = useRef<number>(0);
  const needleAngleRef = useRef<number>(-Math.PI * 0.78);
  const panDipRef = useRef<number>(0);
  const prevPouringRef = useRef<boolean>(false);
  const lastTimeRef = useRef<number>(performance.now());

  const hasShaky = modifiers.includes('ShakyHands');
  const hasCheap = modifiers.includes('CheapScale');
  const band = computeToleranceBand(order);

  // Reset visual particles cleanly when order resets
  useEffect(() => {
    particlesRef.current = [];
    dustRef.current = [];
    tiltAngleRef.current = 0;
    panDipRef.current = 0;
    needleAngleRef.current = -Math.PI * 0.78;
    prevPouringRef.current = false;
    lastTimeRef.current = performance.now();
  }, [order]);

  useEffect(() => {
    let rafId: number;

    const frame = (now: number) => {
      const dt = Math.min(Math.max((now - lastTimeRef.current) / 1000, 0), 0.1);
      lastTimeRef.current = now;

      onTickFrame(dt, now);
      const snap = snapshotRef.current;

      // Release puff when valve closes
      if (prevPouringRef.current && !snap.pouring) {
        const canvas = canvasRef.current;
        if (canvas) {
          const w = canvas.clientWidth || 620;
          const h = canvas.clientHeight || 400;
          for (let i = 0; i < 12; i++) {
            dustRef.current.push({
              x: w * 0.5 + (Math.random() - 0.5) * 52,
              y: h * 0.54,
              vx: (Math.random() - 0.5) * 38,
              vy: -16 - Math.random() * 26,
              radius: 4 + Math.random() * 8,
              alpha: 0.34,
            });
          }
        }
      }
      prevPouringRef.current = snap.pouring;

      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = window.devicePixelRatio || 1;
        const width = canvas.clientWidth;
        const height = canvas.clientHeight;
        if (width > 0 && height > 0) {
          if (
            canvas.width !== Math.floor(width * dpr) ||
            canvas.height !== Math.floor(height * dpr)
          ) {
            canvas.width = Math.floor(width * dpr);
            canvas.height = Math.floor(height * dpr);
          }

          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.save();
            ctx.scale(dpr, dpr);
            ctx.clearRect(0, 0, width, height);

            const cx = width / 2;
            const maxCapacity = order.targetWeight * 1.32;

            // Warm overhead bakery lamp glow
            const glow = ctx.createRadialGradient(cx, 120, 15, cx, 180, width * 0.55);
            glow.addColorStop(0, 'rgba(217, 119, 6, 0.11)');
            glow.addColorStop(1, 'rgba(18, 16, 14, 0)');
            ctx.fillStyle = glow;
            ctx.fillRect(0, 0, width, height);

            // Smooth sack tilt interpolation
            const targetTilt = snap.pouring ? 0.34 : 0.0;
            tiltAngleRef.current += (targetTilt - tiltAngleRef.current) * Math.min(1, dt * 14);

            // Spring pan depression driven by physical flour in vessel
            const targetDip = Math.min(10, (snap.actualWeight / maxCapacity) * 10);
            panDipRef.current += (targetDip - panDipRef.current) * Math.min(1, dt * 12);

            const scaleBaseY = height - 22;
            const dialRadius = 46;
            const dialCx = cx;
            const dialCy = scaleBaseY - 48;
            const panY = dialCy - dialRadius - 18 + panDipRef.current;

            const vesselH = 146;
            const vesselW = 134;
            const vesselBottomY = panY - 2;
            const vesselTopY = vesselBottomY - vesselH;

            // ShakyHands spout tremor
            const tremorX =
              snap.pouring && hasShaky
                ? Math.sin(now * 0.05) * 6.5 + (Math.random() - 0.5) * 4.5
                : 0;
            const tremorY =
              snap.pouring && hasShaky ? Math.cos(now * 0.038) * 2.5 : 0;

            const spoutX = cx + tremorX;
            const spoutY = 82 + tremorY;

            // 1. Spawn powder particles while pouring
            const fillRatio = Math.min(1.08, snap.actualWeight / maxCapacity);
            const flourSurfaceY =
              vesselBottomY - 8 - Math.min(1, fillRatio) * (vesselH - 20);

            if (snap.pouring) {
              const rateRatio = snap.baselineRate > 0 ? snap.instantRate / snap.baselineRate : 1;
              const spawnCount = Math.max(3, Math.round(rateRatio * 6));
              for (let i = 0; i < spawnCount; i++) {
                const spread = hasShaky ? 12 : 4.5;
                particlesRef.current.push({
                  x: spoutX + (Math.random() - 0.5) * spread,
                  y: spoutY + 6,
                  vx: (Math.random() - 0.5) * (hasShaky ? 50 : 14),
                  vy: 205 + Math.random() * 145,
                  size: 1.4 + Math.random() * 2.2,
                  alpha: 0.78 + Math.random() * 0.22,
                });
              }
            }

            // Update & draw falling particles
            const nextParticles: PowderParticle[] = [];
            ctx.fillStyle = '#FAF5EB';
            for (const p of particlesRef.current) {
              p.x += p.vx * dt;
              p.y += p.vy * dt;
              p.vy += 450 * dt;
              if (p.y < flourSurfaceY) {
                ctx.globalAlpha = p.alpha;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fill();
                nextParticles.push(p);
              } else if (Math.random() < 0.11) {
                dustRef.current.push({
                  x: p.x,
                  y: flourSurfaceY,
                  vx: (Math.random() - 0.5) * 26,
                  vy: -10 - Math.random() * 16,
                  radius: 3 + Math.random() * 5,
                  alpha: 0.22,
                });
              }
            }
            particlesRef.current = nextParticles;
            ctx.globalAlpha = 1;

            // Continuous core powder stream ribbon
            if (snap.pouring) {
              const rateRatio = snap.baselineRate > 0 ? snap.instantRate / snap.baselineRate : 1;
              const ribbonWidth = Math.max(3, rateRatio * 8);
              const streamGrad = ctx.createLinearGradient(spoutX, spoutY, cx, flourSurfaceY);
              streamGrad.addColorStop(0, 'rgba(255, 252, 245, 0.95)');
              streamGrad.addColorStop(1, 'rgba(245, 238, 224, 0.6)');
              ctx.strokeStyle = streamGrad;
              ctx.lineWidth = ribbonWidth;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(spoutX, spoutY);
              ctx.quadraticCurveTo(
                spoutX + tremorX * 0.5,
                (spoutY + flourSurfaceY) * 0.5,
                cx + tremorX * 0.3,
                flourSurfaceY + 3
              );
              ctx.stroke();
            }

            // 2. Draw Tilting Burlap Flour Sack (top-left leaning to center spout)
            ctx.save();
            ctx.translate(spoutX - 18, spoutY - 26);
            ctx.rotate(tiltAngleRef.current);

            // Sack body (burlap weave gradient)
            const sackGrad = ctx.createLinearGradient(-95, -55, 25, 25);
            sackGrad.addColorStop(0, '#6B533B');
            sackGrad.addColorStop(0.55, '#9A7B56');
            sackGrad.addColorStop(1, '#785D3E');
            ctx.fillStyle = sackGrad;
            ctx.beginPath();
            ctx.roundRect(-105, -52, 118, 74, [24, 14, 18, 24]);
            ctx.fill();

            // Burlap seam stitching
            ctx.strokeStyle = 'rgba(42, 30, 18, 0.45)';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 4]);
            ctx.strokeRect(-96, -42, 92, 54);
            ctx.setLineDash([]);

            // Pinched brass-cuffed pouring spout
            ctx.fillStyle = snap.pouring ? '#D97706' : '#57534E';
            ctx.beginPath();
            ctx.roundRect(6, -10, 22, 24, 5);
            ctx.fill();

            // Flour rim inside sack opening
            ctx.fillStyle = '#FAF5EB';
            ctx.beginPath();
            ctx.ellipse(26, 2, 4, 8, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            // 3. Draw Measuring Vessel (Graduated Glass & Brass Measure)
            // Back glass tint
            ctx.fillStyle = 'rgba(28, 25, 23, 0.72)';
            ctx.beginPath();
            ctx.roundRect(cx - vesselW / 2, vesselTopY, vesselW, vesselH, [4, 4, 10, 10]);
            ctx.fill();

            // Accumulated Flour Mound inside vessel
            if (snap.actualWeight > 0.2) {
              ctx.save();
              ctx.beginPath();
              ctx.roundRect(cx - vesselW / 2 + 3, vesselTopY + 3, vesselW - 6, vesselH - 6, [2, 2, 8, 8]);
              ctx.clip();

              const moundH = Math.min(1, fillRatio) * (vesselH - 18);
              const baseMoundY = vesselBottomY - 2;
              const topMoundY = baseMoundY - moundH;

              const flourGrad = ctx.createLinearGradient(0, topMoundY - 12, 0, baseMoundY);
              flourGrad.addColorStop(0, '#FFFDF9');
              flourGrad.addColorStop(1, '#E7DFCD');
              ctx.fillStyle = flourGrad;

              ctx.beginPath();
              ctx.moveTo(cx - vesselW / 2, baseMoundY + 4);
              ctx.lineTo(cx - vesselW / 2, topMoundY + 6);
              ctx.quadraticCurveTo(cx, topMoundY - 12, cx + vesselW / 2, topMoundY + 6);
              ctx.lineTo(cx + vesselW / 2, baseMoundY + 4);
              ctx.closePath();
              ctx.fill();
              ctx.restore();
            }

            // Vessel graduation markings & Tolerance Band Zone on the glass wall
            const bandMinRatio = Math.min(1, band.minWeight / maxCapacity);
            const bandMaxRatio = Math.min(1, band.maxWeight / maxCapacity);
            const targetRatio = Math.min(1, band.targetWeight / maxCapacity);

            const usableH = vesselH - 18;
            const yFromRatio = (r: number) => vesselBottomY - 8 - r * usableH;

            const yBandTop = yFromRatio(bandMaxRatio);
            const yBandBottom = yFromRatio(bandMinRatio);
            const yTarget = yFromRatio(targetRatio);

            // Subtle emerald tolerance window painted on glass edge
            ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
            ctx.fillRect(cx + vesselW / 2 - 22, yBandTop, 18, Math.max(2, yBandBottom - yBandTop));

            // Target mark line
            ctx.strokeStyle = '#F59E0B';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(cx + vesselW / 2 - 28, yTarget);
            ctx.lineTo(cx + vesselW / 2 - 2, yTarget);
            ctx.stroke();

            // Minor graduation ticks along vessel right side
            ctx.strokeStyle = 'rgba(214, 211, 209, 0.35)';
            ctx.lineWidth = 1;
            for (let i = 1; i <= 8; i++) {
              const ty = yFromRatio(i / 8);
              ctx.beginPath();
              ctx.moveTo(cx - vesselW / 2 + 6, ty);
              ctx.lineTo(cx - vesselW / 2 + (i % 2 === 0 ? 18 : 12), ty);
              ctx.stroke();
            }

            // Glass vessel outline & brass lip rim
            ctx.strokeStyle = 'rgba(244, 239, 230, 0.35)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(cx - vesselW / 2, vesselTopY, vesselW, vesselH, [4, 4, 10, 10]);
            ctx.stroke();

            ctx.fillStyle = '#9A7B4F';
            ctx.fillRect(cx - vesselW / 2 - 3, vesselTopY - 3, vesselW + 6, 6);

            // Dust puffs
            const nextDust: DustPuff[] = [];
            for (const d of dustRef.current) {
              d.x += d.vx * dt;
              d.y += d.vy * dt;
              d.radius += 11 * dt;
              d.alpha -= 0.45 * dt;
              if (d.alpha > 0.01) {
                ctx.fillStyle = `rgba(250, 245, 235, ${d.alpha})`;
                ctx.beginPath();
                ctx.arc(d.x, d.y, d.radius, 0, Math.PI * 2);
                ctx.fill();
                nextDust.push(d);
              }
            }
            dustRef.current = nextDust;

            // 4. Draw Spring-Mounted Scale Pan & Brass Analog Dial Gauge
            // Coiled spring stem
            ctx.strokeStyle = '#78716C';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(cx - 14, panY + 6);
            ctx.lineTo(cx - 14, dialCy - dialRadius + 2);
            ctx.moveTo(cx + 14, panY + 6);
            ctx.lineTo(cx + 14, dialCy - dialRadius + 2);
            ctx.stroke();

            // Brass scale pan
            ctx.fillStyle = '#B89768';
            ctx.beginPath();
            ctx.roundRect(cx - 94, panY, 188, 8, 3);
            ctx.fill();

            // Scale cast-iron pedestal housing
            ctx.fillStyle = '#292524';
            ctx.strokeStyle = '#44403C';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.roundRect(cx - 105, dialCy - dialRadius - 8, 210, dialRadius * 2 + 24, 14);
            ctx.fill();
            ctx.stroke();

            // Analog Dial Face
            ctx.fillStyle = '#F4EFE6';
            ctx.beginPath();
            ctx.arc(dialCx, dialCy, dialRadius, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = '#9A7B4F';
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.arc(dialCx, dialCy, dialRadius, 0, Math.PI * 2);
            ctx.stroke();

            // Dial sweep angles (-140deg to +140deg)
            const startAng = -Math.PI * 0.78 - Math.PI * 0.5;
            const endAng = Math.PI * 0.78 - Math.PI * 0.5;
            const sweepSpan = endAng - startAng;
            const weightToAng = (w: number) =>
              startAng + Math.max(0, Math.min(1, w / maxCapacity)) * sweepSpan;

            // Tolerance Band Arc on Dial Face
            ctx.strokeStyle = 'rgba(16, 185, 129, 0.45)';
            ctx.lineWidth = 7;
            ctx.beginPath();
            ctx.arc(
              dialCx,
              dialCy,
              dialRadius - 9,
              weightToAng(band.minWeight),
              weightToAng(band.maxWeight)
            );
            ctx.stroke();

            // Overfill Waste Arc on Dial Face
            ctx.strokeStyle = 'rgba(220, 38, 38, 0.35)';
            ctx.lineWidth = 7;
            ctx.beginPath();
            ctx.arc(
              dialCx,
              dialCy,
              dialRadius - 9,
              weightToAng(band.maxWeight),
              endAng
            );
            ctx.stroke();

            // Exact target tick on Dial
            const targetAng = weightToAng(band.targetWeight);
            ctx.strokeStyle = '#D97706';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(
              dialCx + Math.cos(targetAng) * (dialRadius - 16),
              dialCy + Math.sin(targetAng) * (dialRadius - 16)
            );
            ctx.lineTo(
              dialCx + Math.cos(targetAng) * (dialRadius - 4),
              dialCy + Math.sin(targetAng) * (dialRadius - 4)
            );
            ctx.stroke();

            // Mechanical Needle (driven strictly by displayedWeight — lags & ticks under CheapScale!)
            const desiredNeedleAng = weightToAng(snap.displayedWeight);
            const needleResponsiveness = hasCheap ? 18 : 26;
            needleAngleRef.current +=
              (desiredNeedleAng - needleAngleRef.current) *
              Math.min(1, dt * needleResponsiveness);

            ctx.strokeStyle = '#1C1917';
            ctx.lineWidth = 2.2;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(dialCx, dialCy);
            ctx.lineTo(
              dialCx + Math.cos(needleAngleRef.current) * (dialRadius - 11),
              dialCy + Math.sin(needleAngleRef.current) * (dialRadius - 11)
            );
            ctx.stroke();

            ctx.fillStyle = '#D97706';
            ctx.beginPath();
            ctx.arc(dialCx, dialCy, 4.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
          }
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [order, hasShaky, hasCheap, band, snapshotRef, onTickFrame]);

  return (
    <div className="relative w-full h-[380px] rounded-xl bg-[#141210] border border-[#2E2925] overflow-hidden">
      <canvas
        ref={canvasRef}
        className="w-full h-full block"
        aria-label="Flour sack pouring into measuring vessel on spring baker scale"
      />
    </div>
  );
};
