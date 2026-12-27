import React from 'react';
import { CAD_CALLOUTS } from '../sim/constants';
import { ProjectedCallout } from '../scene/AbyssSceneEngine';

interface CadCalloutOverlayProps {
  explodeFactor: number;
  callouts: ProjectedCallout[];
  viewportW: number;
  viewportH: number;
}

// Four cleanly balanced non-overlapping vertical slot percentages safely between Top HUD & Bottom Dock
const SLOT_TOP_PCT = [16.5, 34.5, 52.5, 70.5];
const CARD_WIDTH = 232;
const CARD_MARGIN_X = 22;
const CARD_HALF_H = 34;

export const CadCalloutOverlay: React.FC<CadCalloutOverlayProps> = ({
  explodeFactor,
  callouts,
  viewportW,
  viewportH,
}) => {
  const opacity = Math.max(0, Math.min(1, (explodeFactor - 0.15) / 0.65));
  if (opacity <= 0.01) return null;

  const anchorMap = new Map<string, ProjectedCallout>();
  for (const c of callouts) {
    anchorMap.set(c.id, c);
  }

  return (
    <div className="cad-overlay" style={{ opacity }}>
      <svg className="cad-svg-lines" viewBox={`0 0 ${viewportW} ${viewportH}`}>
        {CAD_CALLOUTS.map((spec) => {
          const proj = anchorMap.get(spec.id);
          if (!proj || !proj.visible) return null;

          const topPct = SLOT_TOP_PCT[spec.slotIndex];
          const cardCenterY = (topPct / 100) * viewportH + CARD_HALF_H;
          const isLeft = spec.side === 'left';
          const portX = isLeft ? CARD_MARGIN_X + CARD_WIDTH : viewportW - CARD_MARGIN_X - CARD_WIDTH;
          const elbowX = isLeft ? portX + 36 : portX - 36;

          const pathD = `M ${portX.toFixed(1)} ${cardCenterY.toFixed(1)} L ${elbowX.toFixed(1)} ${cardCenterY.toFixed(1)} L ${proj.anchorX.toFixed(1)} ${proj.anchorY.toFixed(1)}`;

          return (
            <g key={spec.id}>
              <path
                d={pathD}
                fill="none"
                stroke={spec.accent}
                strokeWidth={1.15}
                strokeOpacity={0.68}
                strokeDasharray="3 2.5"
              />
              <circle
                cx={portX}
                cy={cardCenterY}
                r={2.5}
                fill={spec.accent}
                fillOpacity={0.9}
              />
              <circle
                cx={proj.anchorX}
                cy={proj.anchorY}
                r={5.8}
                fill="none"
                stroke={spec.accent}
                strokeWidth={1.1}
                strokeOpacity={0.62}
              />
              <circle
                cx={proj.anchorX}
                cy={proj.anchorY}
                r={2.5}
                fill="#ffffff"
              />
            </g>
          );
        })}
      </svg>

      {CAD_CALLOUTS.map((spec) => {
        const topPct = SLOT_TOP_PCT[spec.slotIndex];
        return (
          <div
            key={spec.id}
            className={`cad-card ${spec.side}`}
            style={
              {
                top: `${topPct}%`,
                '--cad-accent': spec.accent,
              } as React.CSSProperties
            }
          >
            <div className="cad-card-head">
              <span className="cad-code">{spec.code}</span>
              <span className="cad-depth-pill">{spec.depthTag}</span>
            </div>
            <div className="cad-title">{spec.title}</div>
            <div className="cad-sub">{spec.subtitle}</div>
          </div>
        );
      })}
    </div>
  );
};
