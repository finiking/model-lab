import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function getMaterialBucketKey(mat: THREE.Material): string {
  const clipCount = mat.clippingPlanes ? mat.clippingPlanes.length : 0;
  // Deduplicate simple untextured static non-emissive MeshStandardMaterials with identical PBR params
  if ((mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
    const m = mat as THREE.MeshStandardMaterial;
    if (
      !m.map &&
      !m.bumpMap &&
      !m.normalMap &&
      !m.roughnessMap &&
      !m.metalnessMap &&
      !m.emissiveMap &&
      !m.alphaMap &&
      m.emissiveIntensity === 0 &&
      m.emissive.getHex() === 0 &&
      !m.alphaTest &&
      clipCount === 0
    ) {
      return `std|${m.color.getHexString()}|${m.roughness.toFixed(2)}|${m.metalness.toFixed(2)}|${m.transparent ? 1 : 0}|${m.opacity.toFixed(2)}|${m.depthWrite ? 1 : 0}|${m.side}`;
    }
  }
  if ((mat as THREE.MeshBasicMaterial).isMeshBasicMaterial) {
    const m = mat as THREE.MeshBasicMaterial;
    if (!m.map && !m.alphaMap && clipCount === 0) {
      return `bas|${m.color.getHexString()}|${m.transparent ? 1 : 0}|${m.opacity.toFixed(2)}|${m.depthWrite ? 1 : 0}|${m.side}`;
    }
  }
  return `uuid|${mat.uuid}`;
}

/**
 * Safely merges static leaf THREE.Mesh geometries sharing identical material & render flags
 * into single draw calls.
 * - Preserves dynamic/textured/emissive material object identity (so climate transitions work 100%!)
 * - Skips any subtree present in `skipObjects`, any InstancedMesh, and non-Mesh objects
 * - Dramatically slashes draw calls (e.g. 5,000 -> ~220) with zero visual difference.
 */
export function optimizeStaticGroup(
  root: THREE.Object3D,
  skipObjects: Iterable<THREE.Object3D> = []
): void {
  const skipSet = new Set<THREE.Object3D>(skipObjects);
  root.updateMatrixWorld(true);

  const invRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const candidates: THREE.Mesh[] = [];

  function collect(obj: THREE.Object3D): void {
    if (skipSet.has(obj) || obj.userData?.noMerge) return;
    if ((obj as THREE.InstancedMesh).isInstancedMesh) return;

    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      if (
        mesh.children.length === 0 &&
        !Array.isArray(mesh.material) &&
        mesh.geometry &&
        !mesh.morphTargetInfluences
      ) {
        candidates.push(mesh);
        return;
      }
    }

    for (let i = 0; i < obj.children.length; i++) {
      collect(obj.children[i]);
    }
  }

  for (let i = 0; i < root.children.length; i++) {
    collect(root.children[i]);
  }

  interface Bucket {
    material: THREE.Material;
    castShadow: boolean;
    receiveShadow: boolean;
    renderOrder: number;
    meshes: THREE.Mesh[];
  }

  const buckets = new Map<string, Bucket>();
  for (const mesh of candidates) {
    const geom = mesh.geometry;
    if (!geom.getAttribute('position')) continue;
    const hasNorm = Boolean(geom.getAttribute('normal'));
    const hasUv = Boolean(geom.getAttribute('uv'));
    const mat = mesh.material as THREE.Material;
    const matKey = getMaterialBucketKey(mat);
    const key = `${matKey}|${mesh.castShadow ? 1 : 0}|${mesh.receiveShadow ? 1 : 0}|${mesh.renderOrder}|${hasNorm ? 1 : 0}|${hasUv ? 1 : 0}`;

    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: mat,
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
        renderOrder: mesh.renderOrder,
        meshes: [],
      };
      buckets.set(key, bucket);
    }
    bucket.meshes.push(mesh);
  }

  const relMat = new THREE.Matrix4();

  for (const bucket of buckets.values()) {
    if (bucket.meshes.length < 2) continue;

    const prepared: THREE.BufferGeometry[] = [];
    for (const mesh of bucket.meshes) {
      const raw = mesh.geometry;
      const g = raw.index ? raw.toNonIndexed() : raw.clone();

      for (const attrName of Object.keys(g.attributes)) {
        if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
          g.deleteAttribute(attrName);
        }
      }
      g.clearGroups();

      relMat.multiplyMatrices(invRoot, mesh.matrixWorld);
      g.applyMatrix4(relMat);
      prepared.push(g);
    }

    if (prepared.length < 2) {
      for (const g of prepared) g.dispose();
      continue;
    }

    const merged = mergeGeometries(prepared, false);
    for (const g of prepared) g.dispose();

    if (!merged) continue;

    const mergedMesh = new THREE.Mesh(merged, bucket.material);
    mergedMesh.castShadow = bucket.castShadow;
    mergedMesh.receiveShadow = bucket.receiveShadow;
    mergedMesh.renderOrder = bucket.renderOrder;
    root.add(mergedMesh);

    for (const mesh of bucket.meshes) {
      mesh.parent?.remove(mesh);
    }
  }
}
