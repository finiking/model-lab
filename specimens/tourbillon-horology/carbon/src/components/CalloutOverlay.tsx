import React from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import {
  AnchorRegistry,
  CALLOUT_SPECS,
  CalloutAnchorId,
  WatchTelemetry,
} from '../types';

export interface CalloutDomRefs {
  container: HTMLDivElement | null;
  cards: Partial<Record<CalloutAnchorId, HTMLDivElement | null>>;
  lines: Partial<Record<CalloutAnchorId, SVGPolylineElement | null>>;
  dots: Partial<Record<CalloutAnchorId, SVGCircleElement | null>>;
  rings: Partial<Record<CalloutAnchorId, SVGCircleElement | null>>;
}

interface CalloutProjectorProps {
  anchorsRef: React.MutableRefObject<AnchorRegistry>;
  telemetryRef: React.MutableRefObject<WatchTelemetry>;
  domRefs: React.MutableRefObject<CalloutDomRefs>;
}

interface ProjectedItem {
  id: CalloutAnchorId;
  sx: number;
  sy: number;
  labelY: number;
  side: 'left' | 'right';
}

const tmpVec = new THREE.Vector3();

/**
 * Runs inside <Canvas> useFrame to project all 11 3D horological anchors into 2D screen space
 * and solve guaranteed non-overlapping left/right CAD datum columns at 60fps.
 */
export const CalloutProjector: React.FC<CalloutProjectorProps> = ({
  anchorsRef,
  telemetryRef,
  domRefs,
}) => {
  useFrame(({ camera, size }) => {
    const container = domRefs.current.container;
    if (!container) return;

    const e = telemetryRef.current.explodeProgress;
    if (e < 0.16) {
      container.style.opacity = '0';
      return;
    }

    const alpha = Math.min(1, (e - 0.16) / 0.45);
    container.style.opacity = alpha.toFixed(3);

    const W = size.width;
    const H = size.height;
    if (W < 320 || H < 240) return;

    const items: ProjectedItem[] = [];
    for (const spec of CALLOUT_SPECS) {
      const obj = anchorsRef.current[spec.id];
      if (!obj) continue;
      obj.getWorldPosition(tmpVec);
      tmpVec.project(camera);

      const sx = (tmpVec.x * 0.5 + 0.5) * W;
      const sy = (-tmpVec.y * 0.5 + 0.5) * H;
      const centerDeadband = W * 0.065;
      let side: 'left' | 'right' = spec.preferredSide;
      if (sx < W * 0.5 - centerDeadband) side = 'left';
      else if (sx > W * 0.5 + centerDeadband) side = 'right';

      items.push({ id: spec.id, sx, sy, labelY: sy, side });
    }

    // Balance left & right columns so neither exceeds 6 cards
    let leftCol = items.filter((it) => it.side === 'left');
    let rightCol = items.filter((it) => it.side === 'right');

    if (leftCol.length > 6) {
      leftCol.sort((a, b) => a.sx - b.sx);
      const overflow = leftCol.splice(6);
      for (const mv of overflow) mv.side = 'right';
      rightCol.push(...overflow);
    } else if (rightCol.length > 6) {
      rightCol.sort((a, b) => b.sx - a.sx);
      const overflow = rightCol.splice(6);
      for (const mv of overflow) mv.side = 'left';
      leftCol.push(...overflow);
    }

    const topBound = 108;
    const bottomBound = Math.max(topBound + 220, H - 118);
    const span = bottomBound - topBound;

    const solveColumn = (col: ProjectedItem[]) => {
      if (col.length === 0) return;
      col.sort((a, b) => a.sy - b.sy);
      const gap = Math.min(58, span / Math.max(1, col.length));

      // Forward pass (push down)
      col[0].labelY = Math.max(topBound, col[0].sy);
      for (let i = 1; i < col.length; i++) {
        col[i].labelY = Math.max(col[i].sy, col[i - 1].labelY + gap);
      }

      // Backward pass (pull up from bottom bound)
      col[col.length - 1].labelY = Math.min(bottomBound, col[col.length - 1].labelY);
      for (let i = col.length - 2; i >= 0; i--) {
        col[i].labelY = Math.min(col[i].labelY, col[i + 1].labelY - gap);
      }

      // Final top safety clamp
      if (col[0].labelY < topBound) {
        col[0].labelY = topBound;
        for (let i = 1; i < col.length; i++) {
          col[i].labelY = Math.max(col[i].labelY, col[i - 1].labelY + gap);
        }
      }
    };

    solveColumn(leftCol);
    solveColumn(rightCol);

    const sideMargin = Math.max(16, Math.min(34, W * 0.022));
    const cardWidth = Math.max(210, Math.min(276, W * 0.235));

    const applyLayout = (col: ProjectedItem[], isLeft: boolean) => {
      for (const it of col) {
        const card = domRefs.current.cards[it.id];
        const line = domRefs.current.lines[it.id];
        const dot = domRefs.current.dots[it.id];
        const ring = domRefs.current.rings[it.id];

        const cardX = isLeft ? sideMargin : W - sideMargin - cardWidth;
        const cardAnchorX = isLeft ? cardX + cardWidth + 4 : cardX - 4;
        const elbowX = isLeft ? cardAnchorX + 20 : cardAnchorX - 20;

        if (card) {
          card.style.width = `${cardWidth.toFixed(0)}px`;
          card.style.transform = `translate3d(${cardX.toFixed(1)}px, ${(it.labelY - 22).toFixed(1)}px, 0)`;
          card.dataset.side = isLeft ? 'left' : 'right';
        }
        if (line) {
          line.setAttribute(
            'points',
            `${it.sx.toFixed(1)},${it.sy.toFixed(1)} ${elbowX.toFixed(1)},${it.labelY.toFixed(1)} ${cardAnchorX.toFixed(1)},${it.labelY.toFixed(1)}`
          );
        }
        if (dot) {
          dot.setAttribute('cx', it.sx.toFixed(1));
          dot.setAttribute('cy', it.sy.toFixed(1));
        }
        if (ring) {
          ring.setAttribute('cx', it.sx.toFixed(1));
          ring.setAttribute('cy', it.sy.toFixed(1));
        }
      }
    };

    applyLayout(leftCol, true);
    applyLayout(rightCol, false);
  });

  return null;
};

interface CalloutOverlayProps {
  domRefs: React.MutableRefObject<CalloutDomRefs>;
  nocturnal: boolean;
}

export const CalloutOverlay: React.FC<CalloutOverlayProps> = ({ domRefs, nocturnal }) => {
  return (
    <div
      ref={(el) => {
        domRefs.current.container = el;
      }}
      className={`callout-layer ${nocturnal ? 'nocturnal' : ''}`}
      style={{ opacity: 0 }}
      aria-hidden="true"
    >
      <svg className="callout-svg" width="100%" height="100%">
        {CALLOUT_SPECS.map((spec) => (
          <g key={spec.id}>
            <polyline
              ref={(el) => {
                domRefs.current.lines[spec.id] = el;
              }}
              className="callout-line"
              fill="none"
            />
            <circle
              ref={(el) => {
                domRefs.current.rings[spec.id] = el;
              }}
              className="callout-ring"
              r="6.5"
              fill="none"
            />
            <circle
              ref={(el) => {
                domRefs.current.dots[spec.id] = el;
              }}
              className="callout-dot"
              r="2.8"
            />
          </g>
        ))}
      </svg>

      {CALLOUT_SPECS.map((spec) => (
        <div
          key={spec.id}
          ref={(el) => {
            domRefs.current.cards[spec.id] = el;
          }}
          className="callout-card"
        >
          <div className="callout-card-header">
            <span className="callout-code">{spec.code}</span>
            <span className="callout-title">{spec.title}</span>
          </div>
          <div className="callout-sub">{spec.subtitle}</div>
        </div>
      ))}
    </div>
  );
};
