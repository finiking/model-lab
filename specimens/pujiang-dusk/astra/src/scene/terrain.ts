import * as T from "three";
import { relief, clamp, WIDTH, DEPTH } from "./coast";
export function makeDepthMap() {
  const size = 256,
    data = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const y = relief(
        (i / (size - 1) - 0.5) * WIDTH,
        (j / (size - 1) - 0.5) * DEPTH,
      ).y;
      const k = (j * size + i) * 4;
      data[k] = Math.round(clamp((y + 1.15) / 2.5) * 255);
      data[k + 3] = 255;
    }
  const tex = new T.DataTexture(data, size, size);
  tex.minFilter = tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
