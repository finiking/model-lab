import { useControls } from "leva";
export function useSettings() {
  return useControls({
    wave: { label: "江面微浪", value: 0.7, min: 0, max: 1.6, step: 0.02 },
    ripple: { label: "触水涟漪", value: 0.85, min: 0, max: 1.6, step: 0.02 },
    speed: { label: "轮渡航速", value: 1, min: 0, max: 2, step: 0.05 },
  });
}
export type Settings = ReturnType<typeof useSettings>;
