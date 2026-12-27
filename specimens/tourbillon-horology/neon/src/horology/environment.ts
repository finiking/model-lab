import * as THREE from 'three';

export interface HorologyEnvironments {
  daylightEnv: THREE.Texture;
  nocturnalEnv: THREE.Texture;
  dispose: () => void;
}

/**
 * Generates two 100% procedural PMREM studio light-tent environments:
 * 1. Daylight Swiss Watchmaker Atelier: high-contrast softbox strips + champagne bounce +
 *    dark negative-fill panels so rose gold, titanium, blued steel & sapphire crystal gleam.
 * 2. Nocturnal Obsidian Studio: deep midnight charcoal with subtle cool rim strips so
 *    Super-LumiNova turquoise/emerald lume stands out dramatically.
 */
export function createHorologyEnvironments(renderer: THREE.WebGLRenderer): HorologyEnvironments {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const buildStudioEnv = (nocturnal: boolean): THREE.Texture => {
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(nocturnal ? '#03060d' : '#11141b');

    const addPanel = (
      w: number,
      h: number,
      color: string,
      intensity: number,
      pos: [number, number, number],
      lookAt: [number, number, number] = [0, 0, 0]
    ) => {
      const geo = new THREE.PlaneGeometry(w, h);
      const col = new THREE.Color(color).multiplyScalar(intensity);
      const mat = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(pos[0], pos[1], pos[2]);
      mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
      envScene.add(mesh);
    };

    if (!nocturnal) {
      // Overhead main warm champagne watchmaker softbox
      addPanel(20, 8, '#fff6eb', 3.4, [0, 14, 2]);
      // Side rim strip (cool white Swiss daylight)
      addPanel(18, 4.5, '#dce9ff', 2.8, [-15, 7, 6]);
      // Warm rose-gold accent kicker on right
      addPanel(14, 5, '#ffd8b0', 2.6, [15, 6, -4]);
      // Overhead front grazing strip for sapphire crystal highlight ribbon
      addPanel(22, 2.6, '#ffffff', 3.6, [2, 11, 13]);
      // Back rim light to catch chamfered anglage bridge edges
      addPanel(18, 4, '#e6eeff', 2.4, [-2, 8, -15]);
      // Subtle lower bounce so caseback & under-bridges aren't pitch black
      addPanel(22, 22, '#3a404f', 1.1, [0, -14, 0]);
      // Dark negative-fill flags for crisp luxury metal contrast
      addPanel(10, 14, '#050608', 1.0, [-14, 2, -10]);
      addPanel(10, 14, '#050608', 1.0, [13, 2, 11]);
    } else {
      // Deep obsidian night studio with restrained cold lunar rim strips
      addPanel(18, 3, '#1e3a5f', 1.1, [0, 14, 4]);
      addPanel(14, 2.2, '#134e4a', 1.25, [-15, 6, 8]);
      addPanel(12, 2.2, '#2c3e66', 0.9, [15, 6, -6]);
      addPanel(16, 2.0, '#0f2838', 0.85, [0, 8, -15]);
      addPanel(20, 20, '#040812', 0.5, [0, -14, 0]);
    }

    const rt = pmrem.fromScene(envScene, 0.035);

    // Clean up temporary studio geometry/materials
    envScene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        (obj.material as THREE.Material).dispose();
      }
    });

    return rt.texture;
  };

  const daylightEnv = buildStudioEnv(false);
  const nocturnalEnv = buildStudioEnv(true);
  pmrem.dispose();

  return {
    daylightEnv,
    nocturnalEnv,
    dispose: () => {
      daylightEnv.dispose();
      nocturnalEnv.dispose();
    },
  };
}
