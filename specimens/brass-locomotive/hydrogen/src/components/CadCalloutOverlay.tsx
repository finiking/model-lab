import React, { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { formatCalloutTelemetry, SUB_ASSEMBLIES, SUB_ASSEMBLY_MAP } from '../cad/subAssemblies';
import { useCad } from '../scene/CadContext';
import type { PresetId } from '../types/cad';

const CALLOUT_PARTS = SUB_ASSEMBLIES.filter((s) => Boolean(s.callout));

interface ProjectedCallout {
  id: string;
  code: string;
  anchorX: number;
  anchorY: number;
  elbowX: number;
  elbowY: number;
  connectX: number;
  boxX: number;
  boxY: number;
  boxW: number;
  labelText: string;
}

export interface CalloutOverlayHandle {
  update: (items: ProjectedCallout[], opacity: number, preset: PresetId) => void;
}

/** Runs inside R3F <Canvas> and pushes exact 60fps screen projections into the SVG DOM overlay */
export const CalloutProjector: React.FC<{
  overlayRef: React.MutableRefObject<CalloutOverlayHandle | null>;
}> = ({ overlayRef }) => {
  const { preset, isolatedId, runtimeRef } = useCad();
  const { camera, size } = useThree();
  const tempVec = useMemo(() => new THREE.Vector3(), []);

  useFrame(() => {
    const handle = overlayRef.current;
    if (!handle) return;

    const rt = runtimeRef.current;
    const explode = rt.explodeCurrent;

    let opacity = 0;
    if (isolatedId) {
      opacity = 1;
    } else if (explode > 0.35) {
      opacity = Math.min(1, (explode - 0.35) / 0.14);
    }

    if (opacity <= 0.01) {
      handle.update([], 0, preset);
      return;
    }

    const activeMetas = isolatedId
      ? [SUB_ASSEMBLY_MAP.get(isolatedId)!].filter(Boolean)
      : CALLOUT_PARTS;

    const projected: ProjectedCallout[] = [];
    const w = size.width;
    const h = size.height;
    const marginX = 18;
    const topSafe = 104;
    const botSafe = h - 92;

    for (const meta of activeMetas) {
      const worldPos = rt.partWorldPositions.get(meta.id);
      if (!worldPos) continue;

      tempVec.copy(worldPos).project(camera);
      if (tempVec.z > 1 || tempVec.z < -1) continue;

      const ax = (tempVec.x * 0.5 + 0.5) * w;
      const ay = (-tempVec.y * 0.5 + 0.5) * h;

      if (ax < 12 || ax > w - 12 || ay < 12 || ay > h - 12) continue;

      const rawText = isolatedId
        ? `${meta.name.toUpperCase()} // ${meta.code}`
        : formatCalloutTelemetry(meta, rt.telemetry);
      const labelText = `[${meta.code}] ${rawText}`;
      const boxW = Math.max(152, labelText.length * 6.75 + 18);

      const bias = meta.callout?.screenBias ?? [44, -44];
      let bx = isolatedId ? 54 : bias[0];
      const by = isolatedId ? -48 : bias[1];

      // Auto-flip horizontal direction if the box would clip viewport bounds
      if (bx >= 0 && ax + bx + 22 + boxW > w - marginX) {
        bx = -Math.max(42, Math.abs(bx));
      } else if (bx < 0 && ax + bx - 22 - boxW < marginX) {
        bx = Math.max(42, Math.abs(bx));
      }

      const elbowX = Math.max(marginX + 10, Math.min(w - marginX - 10, ax + bx * 0.65));
      const rawBoxY = Math.max(topSafe, Math.min(botSafe, ay + by)) - 12;

      const preferRight = bx >= 0;
      let boxX = preferRight ? elbowX + 20 : elbowX - 20 - boxW;
      boxX = Math.max(marginX, Math.min(w - marginX - boxW, boxX));

      const connectX = elbowX <= boxX + boxW * 0.5 ? boxX : boxX + boxW;

      projected.push({
        id: meta.id,
        code: meta.code,
        anchorX: ax,
        anchorY: ay,
        elbowX,
        elbowY: rawBoxY + 12,
        connectX,
        boxX,
        boxY: rawBoxY,
        boxW,
        labelText,
      });
    }

    // Multi-pass 2D AABB collision resolution so boxes never overlap each other
    projected.sort((a, b) => a.boxY - b.boxY);
    const boxH = 28;
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < projected.length; i++) {
        for (let j = i + 1; j < projected.length; j++) {
          const a = projected[i];
          const b = projected[j];
          const xOverlap = a.boxX < b.boxX + b.boxW + 8 && a.boxX + a.boxW + 8 > b.boxX;
          const yOverlap = Math.abs(a.boxY - b.boxY) < boxH;
          if (xOverlap && yOverlap) {
            const push = (boxH - (b.boxY - a.boxY)) * 0.6;
            a.boxY = Math.max(topSafe - 12, a.boxY - push * 0.35);
            b.boxY = Math.min(botSafe - 12, b.boxY + push);
            a.elbowY = a.boxY + 12;
            b.elbowY = b.boxY + 12;
          }
        }
      }
    }

    // Recompute connection edge after Y adjustments
    for (const item of projected) {
      item.connectX = item.elbowX <= item.boxX + item.boxW * 0.5 ? item.boxX : item.boxX + item.boxW;
    }

    handle.update(projected, opacity, preset);
  });

  return null;
};

export const CadCalloutOverlay: React.FC<{
  overlayRef: React.MutableRefObject<CalloutOverlayHandle | null>;
}> = ({ overlayRef }) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const groupRefs = useRef<Record<string, SVGGElement | null>>({});
  const lineRefs = useRef<Record<string, SVGPolylineElement | null>>({});
  const dotRefs = useRef<Record<string, SVGCircleElement | null>>({});
  const ringRefs = useRef<Record<string, SVGCircleElement | null>>({});
  const boxRefs = useRef<Record<string, SVGRectElement | null>>({});
  const textRefs = useRef<Record<string, SVGTextElement | null>>({});

  React.useImperativeHandle(overlayRef, () => ({
    update(items, opacity, preset) {
      const svg = svgRef.current;
      if (!svg) return;
      svg.style.opacity = opacity.toFixed(3);
      if (opacity <= 0.01) return;

      const accent = preset === 'xray' ? '#58ccff' : '#f2be5c';
      const activeSet = new Set<string>();

      for (const item of items) {
        activeSet.add(item.id);
        const g = groupRefs.current[item.id];
        const line = lineRefs.current[item.id];
        const dot = dotRefs.current[item.id];
        const ring = ringRefs.current[item.id];
        const box = boxRefs.current[item.id];
        const txt = textRefs.current[item.id];
        if (!g || !line || !dot || !ring || !box || !txt) continue;

        g.style.display = 'inline';
        line.setAttribute(
          'points',
          `${item.anchorX.toFixed(1)},${item.anchorY.toFixed(1)} ${item.elbowX.toFixed(1)},${item.elbowY.toFixed(1)} ${item.connectX.toFixed(1)},${item.elbowY.toFixed(1)}`
        );
        line.setAttribute('stroke', accent);

        dot.setAttribute('cx', item.anchorX.toFixed(1));
        dot.setAttribute('cy', item.anchorY.toFixed(1));
        dot.setAttribute('fill', accent);

        ring.setAttribute('cx', item.anchorX.toFixed(1));
        ring.setAttribute('cy', item.anchorY.toFixed(1));
        ring.setAttribute('stroke', accent);

        if (txt.textContent !== item.labelText) {
          txt.textContent = item.labelText;
        }

        box.setAttribute('x', item.boxX.toFixed(1));
        box.setAttribute('y', item.boxY.toFixed(1));
        box.setAttribute('width', item.boxW.toFixed(1));
        box.setAttribute('stroke', accent);

        txt.setAttribute('x', (item.boxX + 9).toFixed(1));
        txt.setAttribute('y', (item.boxY + 15.5).toFixed(1));
      }

      for (const id of Object.keys(groupRefs.current)) {
        if (!activeSet.has(id)) {
          const g = groupRefs.current[id];
          if (g) g.style.display = 'none';
        }
      }
    },
  }));

  return (
    <svg ref={svgRef} className="cad-callout-svg" aria-hidden="true">
      {SUB_ASSEMBLIES.map((meta) => (
        <g
          key={meta.id}
          ref={(el) => {
            groupRefs.current[meta.id] = el;
          }}
          style={{ display: 'none' }}
        >
          <polyline
            ref={(el) => {
              lineRefs.current[meta.id] = el;
            }}
            fill="none"
            stroke="#f2be5c"
            strokeWidth="1.25"
            strokeOpacity="0.88"
          />
          <circle
            ref={(el) => {
              ringRefs.current[meta.id] = el;
            }}
            r="7.5"
            fill="none"
            stroke="#f2be5c"
            strokeWidth="1"
            strokeOpacity="0.7"
            strokeDasharray="2.5 2.5"
          />
          <circle
            ref={(el) => {
              dotRefs.current[meta.id] = el;
            }}
            r="3.2"
            fill="#f2be5c"
          />
          <rect
            ref={(el) => {
              boxRefs.current[meta.id] = el;
            }}
            height="24"
            rx="4"
            fill="rgba(10, 14, 21, 0.85)"
            stroke="#f2be5c"
            strokeWidth="0.9"
            strokeOpacity="0.78"
          />
          <text
            ref={(el) => {
              textRefs.current[meta.id] = el;
            }}
            fill="#f7efe0"
            fontSize="10.5"
            fontFamily="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
            fontWeight="600"
            letterSpacing="0.04em"
          />
        </g>
      ))}
    </svg>
  );
};
