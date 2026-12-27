import * as THREE from 'three';

/**
 * Generates a high-contrast procedural HDR studio lightbox environment via PMREMGenerator.
 * Gives brushed brass gears, machined satin chrome, smoked transparent crystal shell,
 * and multi-coated glass lenses museum-grade specular ribbons with zero external HDRIs.
 */
export function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#0c0e13');

  const addPanel = (
    w: number,
    h: number,
    color: string,
    intensity: number,
    pos: [number, number, number],
    lookAt: [number, number, number] = [0, 0, 0]
  ) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(...pos);
    mesh.lookAt(...lookAt);
    envScene.add(mesh);
  };

  // Large overhead warm-white museum softbox
  addPanel(16, 10, '#fff7eb', 4.4, [0, 11, 2]);
  // Front-left crisp cool daylight reflector strip (catches lens curves & chrome)
  addPanel(6, 12, '#c8e4ff', 3.4, [-11, 4, 8]);
  // Front-right warm golden studio softbox (makes internal brass gears glow)
  addPanel(7, 10, '#ffd8a8', 3.6, [11, 3.5, 7]);
  // Rear rim kicker strip for crisp translucent shell silhouette edge highlights
  addPanel(15, 4.5, '#f0f5ff', 4.0, [0, 6, -12]);
  // Low warm bounce card so underside brass & lens barrel stay rich, not black
  addPanel(14, 14, '#5a4c3c', 1.3, [0, -9, 1]);
  // Accent pinpoint catchlights for sparkling optical reflections
  addPanel(2.4, 2.4, '#ffffff', 6.5, [4.5, 6.5, 9.5]);
  addPanel(2.0, 2.0, '#b5dcff', 5.2, [-5.5, -2.5, 9.5]);
  // Subtle dark-navy surround ring for metallic contrast
  const ring = new THREE.Mesh(
    new THREE.SphereGeometry(24, 24, 16),
    new THREE.MeshBasicMaterial({ color: '#141821', side: THREE.BackSide })
  );
  envScene.add(ring);

  const renderTarget = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  return renderTarget.texture;
}
