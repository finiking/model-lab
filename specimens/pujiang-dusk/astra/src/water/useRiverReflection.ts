import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as T from "three";

// Only the city and boat are on layer 1. The plinth cannot occlude the mirrored camera.
export function useRiverReflection(low: boolean, night: boolean) {
  const { size } = useThree();
  const mirror = useMemo(() => {
    const target = new T.WebGLRenderTarget(low ? 512 : 1024, low ? 320 : 640, {
      type: T.HalfFloatType,
      depthBuffer: true,
    });
    const camera = new T.PerspectiveCamera();
    camera.layers.set(1);
    return {
      target,
      camera,
      projection: new T.Matrix4(),
      look: new T.Vector3(),
      bias: new T.Matrix4().set(
        0.5,
        0,
        0,
        0.5,
        0,
        0.5,
        0,
        0.5,
        0,
        0,
        0.5,
        0.5,
        0,
        0,
        0,
        1,
      ),
    };
  }, [low]);
  const elapsed = useRef(Infinity);
  useEffect(() => {
    elapsed.current = Infinity;
  }, [size.width, size.height, night, mirror]);
  useEffect(() => () => mirror.target.dispose(), [mirror]);
  useFrame(({ camera, gl, scene }, dt) => {
    elapsed.current += dt;
    if (elapsed.current < 0.17) return;
    elapsed.current = 0;
    const v = mirror.camera,
      level = 0.012;
    camera.updateMatrixWorld();
    camera.getWorldDirection(mirror.look).add(camera.position);
    mirror.look.y = 2 * level - mirror.look.y;
    v.position.copy(camera.position);
    v.position.y = 2 * level - v.position.y;
    v.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    v.up.y *= -1;
    v.lookAt(mirror.look);
    v.updateMatrixWorld();
    v.projectionMatrix.copy(camera.projectionMatrix);
    v.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    mirror.projection
      .copy(mirror.bias)
      .multiply(v.projectionMatrix)
      .multiply(v.matrixWorldInverse);
    const target = gl.getRenderTarget(),
      shadow = gl.shadowMap.autoUpdate,
      xr = gl.xr.enabled;
    gl.shadowMap.autoUpdate = false;
    gl.xr.enabled = false;
    gl.setRenderTarget(mirror.target);
    gl.clear();
    gl.render(scene, v);
    gl.setRenderTarget(target);
    gl.xr.enabled = xr;
    gl.shadowMap.autoUpdate = shadow;
  }, -1);
  return mirror;
}
