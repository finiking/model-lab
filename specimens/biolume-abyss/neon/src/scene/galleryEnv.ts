import * as THREE from 'three';

/**
 * Generates a procedural museum-gallery PMREM cubemap (ZERO external HDR assets!)
 * with overhead pelagic skylight softbox + cool cerulean gallery side strips so
 * the submersible titanium/acrylic dome, optical glass edges, and obsidian pedestal
 * exhibit crisp specular studio reflections.
 */
export function createGalleryPMREM(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#040912');

  // Overhead cool turquoise-white skylight softbox
  const topBox = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#a6f2ff'), side: THREE.DoubleSide })
  );
  topBox.position.set(0, 10, 0);
  topBox.rotation.x = Math.PI * 0.5;
  envScene.add(topBox);

  // Subtle side gallery architectural rim strips
  const leftStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 4.5),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#1d6f8a'), side: THREE.DoubleSide })
  );
  leftStrip.position.set(-12, 2.5, 0);
  leftStrip.rotation.y = Math.PI * 0.5;
  envScene.add(leftStrip);

  const rightStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 4.5),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#2c5282'), side: THREE.DoubleSide })
  );
  rightStrip.position.set(12, 1.8, 0);
  rightStrip.rotation.y = -Math.PI * 0.5;
  envScene.add(rightStrip);

  // Warm accent reflection dot (adds subtle warmth to titanium & acrylic dome speculars)
  const warmAccent = new THREE.Mesh(
    new THREE.PlaneGeometry(5, 3),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#f59e0b'), side: THREE.DoubleSide })
  );
  warmAccent.position.set(8, -4, 9);
  warmAccent.lookAt(0, 0, 0);
  envScene.add(warmAccent);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}
