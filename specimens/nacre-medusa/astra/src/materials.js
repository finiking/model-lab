import * as T from 'three';
export function makeMaterials() {
  const material = (opts) =>
    new T.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.17,
      clearcoat: 1,
      clearcoatRoughness: 0.14,
      side: T.DoubleSide,
      ...opts,
    });
  return {
    bell: material({
      transmission: 0.72,
      thickness: 0.16,
      ior: 1.36,
      attenuationColor: 0xf4daf9,
      attenuationDistance: 2.2,
    }),
    skirt: material({ transmission: 0.65, thickness: 0.075, ior: 1.36, iridescence: 0.12 }),
    cavity: material({ roughness: 0.32 }),
    stalk: material({ roughness: 0.25 }),
    arm: material({ transmission: 0.38, thickness: 0.055, ior: 1.36 }),
    branch: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.04 }),
    pore: material({ transmission: 0, roughness: 0.2, side: T.FrontSide }),
    hair: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, side: T.DoubleSide }),
    glass: material({
      vertexColors: false,
      transmission: 1,
      ior: 1.5,
      thickness: 0.05,
      roughness: 0.025,
      dispersion: 0.12,
      iridescence: 0.31,
      side: T.FrontSide,
    }),
  };
}
