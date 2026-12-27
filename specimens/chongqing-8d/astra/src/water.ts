import * as T from 'three'
import { wetMaterial, wetRoad } from './ground'
// The road samples an oblique reflection of the moving miniature in linear light.
export function pavementReflection(renderer: T.WebGLRenderer, scene: T.Scene, tier: T.Object3D) {
  const mirror = new T.PerspectiveCamera(),
    rt = new T.WebGLRenderTarget(640, 360, {
      type: T.HalfFloatType,
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter,
      depthBuffer: true,
    })
  const bias = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1),
    vp = new T.Matrix4()
  const cp = new T.Plane(),
    clip = new T.Vector4(),
    q = new T.Vector4(),
    direction = new T.Vector3(),
    aim = new T.Vector3(),
    up = new T.Vector3(),
    wp = new T.Vector3()
  wetMaterial.uniforms.mirrorImage.value = rt.texture
  let tick = -100,
    previous = 0
  return function update(camera: T.PerspectiveCamera, clock: number, revision: number, force = false) {
    if (!wetRoad.visible) return
    if (!force && previous === revision && clock >= tick && clock - tick < 0.115) return
    previous = revision
    tick = clock
    const level = tier.getWorldPosition(wp).y + 0.059
    camera.getWorldDirection(direction)
    mirror.position.copy(camera.position)
    mirror.position.y = 2 * level - camera.position.y
    aim.copy(direction)
    aim.y = -aim.y
    aim.add(mirror.position)
    up.set(0, 1, 0).applyQuaternion(camera.quaternion)
    up.y = -up.y
    mirror.up.copy(up)
    mirror.lookAt(aim)
    mirror.updateMatrixWorld()
    mirror.projectionMatrix.copy(camera.projectionMatrix)
    vp.copy(bias).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse)
    wetMaterial.uniforms.mirrorProjection.value.copy(vp)
    cp.set(new T.Vector3(0, 1, 0), -level - 0.04).applyMatrix4(mirror.matrixWorldInverse)
    clip.set(cp.normal.x, cp.normal.y, cp.normal.z, cp.constant)
    const pr = mirror.projectionMatrix.elements
    q.set(
      (Math.sign(clip.x) + pr[8]) / pr[0],
      (Math.sign(clip.y) + pr[9]) / pr[5],
      -1,
      (1 + pr[10]) / pr[14],
    )
    const cd = clip.dot(q)
    if (Math.abs(cd) < 0.00001) return
    clip.multiplyScalar(2 / cd)
    pr[2] = clip.x
    pr[6] = clip.y
    pr[10] = clip.z + 1
    pr[14] = clip.w
    wetRoad.visible = false
    renderer.setRenderTarget(rt)
    renderer.render(scene, mirror)
    renderer.setRenderTarget(null)
    wetRoad.visible = true
  }
}
