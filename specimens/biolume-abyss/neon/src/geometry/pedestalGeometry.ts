import * as THREE from 'three';
import { CUBE_HALF_H, CUBE_WORLD_Y } from '../sim/constants';

/**
 * Builds the architectural dark obsidian & brushed-slate floating museum pedestal
 * positioned cleanly beneath the levitating ocean cube with a subtle magnetic air gap,
 * plus an animated caustic-receiver surface on its top face.
 */
export function createMuseumPedestal(causticPlinthMat: THREE.ShaderMaterial): THREE.Group {
  const group = new THREE.Group();
  // Cube bottom sits at CUBE_WORLD_Y - CUBE_HALF_H = -3.75; top of plinth at -4.55 (0.80 levitation gap)
  const plinthTopY = CUBE_WORLD_Y - CUBE_HALF_H - 0.80;

  const obsidianMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0a0f18'),
    metalness: 0.45,
    roughness: 0.36,
  });

  const slateBevelMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#131b27'),
    metalness: 0.32,
    roughness: 0.46,
  });

  const titaniumTrimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2d3e50'),
    metalness: 0.65,
    roughness: 0.34,
  });

  // Upper sleek beveled obsidian plinth deck (11.2 x 0.36 x 11.2)
  const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(11.1, 0.32, 11.1), slateBevelMat);
  upperDeck.position.set(0, plinthTopY - 0.16, 0);
  group.add(upperDeck);

  // Subtle recessed metallic perimeter inlay strip
  const trimRing = new THREE.Mesh(new THREE.BoxGeometry(11.24, 0.045, 11.24), titaniumTrimMat);
  trimRing.position.set(0, plinthTopY - 0.33, 0);
  group.add(trimRing);

  // Lower stepped dark obsidian gallery base (tapers slightly inward for floating architectural poise)
  const lowerBase = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.88, 10.2), obsidianMat);
  lowerBase.position.set(0, plinthTopY - 0.79, 0);
  group.add(lowerBase);

  // Top caustic reflection receiver sheet (captures underwater light transmitted through the floating cube!)
  const causticReceiver = new THREE.Mesh(new THREE.PlaneGeometry(10.7, 10.7), causticPlinthMat);
  causticReceiver.rotation.x = -Math.PI * 0.5;
  causticReceiver.position.set(0, plinthTopY + 0.004, 0);
  group.add(causticReceiver);

  return group;
}
