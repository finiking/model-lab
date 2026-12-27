import type { CSSProperties } from 'react';
const drawings: Record<string, React.ReactNode> = {
  cube: (
    <>
      <path d="m12 2 9 5.1v9.8L12 22l-9-5.1V7.1Z" />
      <path d="m3 7 9 5 9-5m-9 5v10" />
    </>
  ),
  dive: (
    <>
      <path d="m2 14 7-4 4 .6 3-3 2 1-1 3 4-.7-3 4-5 .7-4 2-4-.6Z" />
      <path d="m9 15 3 3 3-1M3 7l2-1m2-3 2 1" />
    </>
  ),
  moon: (
    <>
      <path d="M19.5 15.5A8.1 8.1 0 0 1 8.7 4.4a8.2 8.2 0 1 0 10.8 11.1Z" />
      <path d="M17.5 2.8v4m-2-2h4" />
    </>
  ),
  strata: (
    <>
      <path d="m12 3 9 5-9 5-9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 1v3m0 16v3M1 12h3m16 0h3M4.2 4.2l2 2m11.6 11.6 2 2M4.2 19.8l2-2M17.8 6.2l2-2" />
    </>
  ),
  dusk: (
    <>
      <path d="M3 17h18M5 21h14m-13-7a6 6 0 0 1 12 0M12 2v3M2 11l3 1m14 0 3-1M4 5l2 2m12 0 2-2" />
    </>
  ),
  sonar: (
    <>
      <circle cx="12" cy="12" r="2" />
      <circle cx="12" cy="12" r="6" />
      <path d="M12 2a10 10 0 1 1-7.1 2.9M12 12l7-7" />
    </>
  ),
  audio: (
    <>
      <path d="M3 9h4l5-4v14l-5-4H3ZM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" />
    </>
  ),
  mute: (
    <>
      <path d="M3 9h4l5-4v14l-5-4H3Zm13 1 5 5m0-5-5 5" />
    </>
  ),
  expand: <path d="M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5" />,
  collapse: <path d="M3 8h5V3m8 0v5h5m0 8h-5v5m-8 0v-5H3" />,
  mouse: (
    <>
      <rect x="6.3" y="2.2" width="11.4" height="19.5" rx="5.7" />
      <path d="M12 3v6" />
    </>
  ),
  wheel: (
    <>
      <path d="m8 6 4-4 4 4m-4-4v8m-4 8 4 4 4-4m-4 4v-8" />
    </>
  ),
  wave: (
    <>
      <path d="M2 12h3l2-6 3 12 3-15 3 14 2-5h4" />
    </>
  ),
  target: (
    <>
      <path d="M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  arrow: <path d="m9 5 7 7-7 7" />,
  temp: (
    <>
      <path d="M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0Z" />
      <path d="M12 8v8" />
    </>
  ),
  drop: <path d="M12 2c-2 4-7 9-7 13a7 7 0 0 0 14 0c0-4-5-9-7-13Z" />,
};
export function Icon({
  name,
  size = 18,
  style,
}: {
  name: string;
  size?: number;
  style?: CSSProperties;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={style}
    >
      {drawings[name]}
    </svg>
  );
}
export function Logo() {
  return (
    <svg viewBox="0 0 38 40" width="38" height="40" fill="none" aria-hidden="true">
      <path d="m19 2.4 15 8.5v17.5L19 37l-15-8.6V10.9Z" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="m4.5 11 14.5 8.3 14.5-8.3M19 19.3V37m-14-16.9 14 8 14-8M11.3 7.1l14.8 8.5v8.6"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  );
}
export function WhalePlate() {
  return (
    <svg className="whale-plate" viewBox="0 0 212 80" fill="none" aria-hidden="true">
      <defs>
        <pattern id="plate-grid" width="13" height="13" patternUnits="userSpaceOnUse">
          <path d="M13 0H0v13" stroke="#799f9d" strokeOpacity=".13" strokeWidth=".65" />
        </pattern>
      </defs>
      <rect x="0" y="0" width="212" height="80" fill="url(#plate-grid)" />
      <g stroke="currentColor" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round">
        <path
          fill="#183235"
          d="M10 34q-2-4 5-7 10-5 23-7c17-4 31-2 52 3l15 4q9 2 15-6 4-4 8-3l-3 6q-1 3 1 5c15 3 28 1 43-4l15-9 12-4q-2 5-8 9l-6 6q8 0 17-1l8-3q-5 7-15 10l-11 1-6-3q-16 4-27 9-13 6-38 7l-31 1-23 2q-16 1-31-4Q15 43 10 34Z"
        />
        <path
          d="M10 34q17 3 37-1M14 37q14 8 40 8m-35-6q12 7 37 8m-31-5q11 6 29 6m5-13q16-1 32-1 30 3 47 1m-68-8q22-2 43 3m-65-9q13-2 24 0m-4 18q10 4 19 7M26 26l2-1m5-2 2-.5m6-2 2-.5"
          opacity=".72"
        />
        <path fill="#101e24" d="M52 36q6 1 11 5 11 10 25 17l10 7-5 1q-13-3-26-11L54 45" />
        <path d="m58 40 16 14 17 9" opacity=".65" />
        <circle cx="46" cy="32.5" r="1.4" fill="currentColor" />
        <path d="M4 5h5M4 5v5m199 61h5v-5" opacity=".5" />
      </g>
    </svg>
  );
}
