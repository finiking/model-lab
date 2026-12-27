import * as THREE from 'three';

/**
 * Generates an offline, zero-network HDR-style optical studio environment map via PMREMGenerator.
 * Designed specifically to showcase polished watchmaker brass teeth, clearcoat crystal polycarbonate,
 * brushed silver-chrome, and multi-coated curved optical glass elements across 360° orbit.
 */
export function createOpticalStudioEnvMap(gl: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(gl);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#080a0f');

  const addLightPanel = (
    pos: [number, number, number],
    lookAtPos: [number, number, number],
    size: [number, number],
    colorHex: string,
    intensity: number
  ) => {
    const geom = new THREE.PlaneGeometry(size[0], size[1]);
    const color = new THREE.Color(colorHex).multiplyScalar(intensity);
    const mat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAtPos[0], lookAtPos[1], lookAtPos[2]);
    envScene.add(mesh);
    return mesh;
  };

  // 1. Main overhead studio softbox (crisp neutral white)
  addLightPanel([0, 9.5, 2.5], [0, 0, 0], [8.5, 4.2], '#f8fbff', 5.2);

  // 2. Key 4-pane photographer's window (front-left) — produces iconic window pane reflections in curved lens!
  const winGroup = new THREE.Group();
  winGroup.position.set(-6.5, 3.2, 7.5);
  winGroup.lookAt(0, 0, 0);
  const paneOffsets: Array<[number, number]> = [
    [-1.15, 0.95],
    [1.15, 0.95],
    [-1.15, -0.95],
    [1.15, -0.95],
  ];
  paneOffsets.forEach(([px, py]) => {
    const pane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.05, 1.68),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#eef6ff').multiplyScalar(6.5),
        side: THREE.DoubleSide,
        toneMapped: false,
      })
    );
    pane.position.set(px, py, 0);
    winGroup.add(pane);
  });
  envScene.add(winGroup);

  // 3. Front-right warm tungsten / amber Leica studio rim strip
  addLightPanel([7.5, 2.4, 6.2], [0, 0, 0], [3.6, 5.4], '#ffcf86', 4.6);

  // 4. Rear-left cool cyan rim card (illuminates rear crystal shell & film strip)
  addLightPanel([-7.2, 3.0, -6.8], [0, 0, 0], [5.0, 4.0], '#9ee6ff', 3.8);

  // 5. Rear-right warm champagne fill card (makes brass gears gleam from back orbit)
  addLightPanel([6.8, 4.2, -7.0], [0, 0, 0], [5.2, 3.6], '#ffe3b3', 3.9);

  // 6. Subtle lower bounce reflector card so bottom plate & lens underside gleam
  addLightPanel([0, -7.5, 2.0], [0, 0, 0], [9.0, 6.0], '#273042', 1.5);

  // 7. Horizon ring strip for continuous 360° metallic chrome highlights
  const ringGeom = new THREE.CylinderGeometry(13, 13, 0.45, 64, 1, true);
  const ringMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#8ea4c8').multiplyScalar(1.35),
    side: THREE.BackSide,
    toneMapped: false,
  });
  const horizonRing = new THREE.Mesh(ringGeom, ringMat);
  horizonRing.position.y = 1.1;
  envScene.add(horizonRing);

  const renderTarget = pmrem.fromScene(envScene, 0.018);
  pmrem.dispose();
  return renderTarget.texture;
}
