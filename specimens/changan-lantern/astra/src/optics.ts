import * as T from 'three'
import { V, canvasTex } from './craft'

// A warm gallery softbox and a cool sky provide broad reflections on fired glaze and bronze.
export function galleryReflections(renderer: T.WebGLRenderer, scene: T.Scene) {
  const env = canvasTex(512, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256)
    g.addColorStop(0, '#9ba9bb')
    g.addColorStop(0.43, '#717480')
    g.addColorStop(0.52, '#363037')
    g.addColorStop(0.83, '#1e2731')
    g.addColorStop(1, '#3f3531')
    c.fillStyle = g
    c.fillRect(0, 0, 512, 256)
    for (const [x, y, w, h, color] of [
      [76, 79, 73, 24, '#f5dfbc'],
      [394, 95, 43, 66, '#b7cadd'],
      [247, 113, 83, 5, '#e8b475'],
    ] as const) {
      c.fillStyle = color
      c.fillRect(x, y, w, h)
    }
  })
  env.mapping = T.EquirectangularReflectionMapping
  const gen = new T.PMREMGenerator(renderer)
  const rt = gen.fromEquirectangular(env)
  scene.environment = rt.texture
  scene.environmentIntensity = 0.59
  env.dispose()
  gen.dispose()
}

// Project the reflected orthographic camera into the canal and refract its image with the ripple field.
export function canalMirror(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  camera: T.OrthographicCamera,
  street: T.Group,
  lower: T.Group,
  mat: T.ShaderMaterial,
) {
  const target = new T.WebGLRenderTarget(752, 430, {
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
    generateMipmaps: false,
    depthBuffer: true,
  })
  const cam = new T.OrthographicCamera(),
    normal = V(0, 1, 0),
    origin = V(0, 0, 0),
    direction = V(0, 0, 0),
    reflectedTarget = V(0, 0, 0)
  let surface: T.Mesh | undefined
  street.traverse((o) => {
    if (o instanceof T.Mesh && o.material === mat) surface = o
  })
  const underGlass: T.Object3D[] = []
  lower.traverse((o) => {
    if (o instanceof T.Mesh && !(o.material instanceof T.MeshStandardMaterial)) underGlass.push(o)
  })
  const plane = new T.Plane(normal, 0.32)
  mat.uniforms.reflection.value = target.texture
  return () => {
    origin.y = -0.33 + street.position.y
    cam.copy(camera)
    cam.position.copy(camera.position)
    cam.position.y = 2 * origin.y - camera.position.y
    camera.getWorldDirection(direction)
    direction.reflect(normal)
    reflectedTarget.copy(cam.position).add(direction)
    cam.up.set(0, 1, 0).applyQuaternion(camera.quaternion).reflect(normal).negate()
    cam.lookAt(reflectedTarget)
    cam.updateMatrixWorld()
    mat.uniforms.mirrorProjection.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
    plane.constant = -origin.y - 0.016
    const previous = renderer.clippingPlanes
    if (surface) surface.visible = false
    const active = underGlass.filter((o) => o.visible)
    active.forEach((o) => (o.visible = false))
    renderer.clippingPlanes = [plane]
    renderer.setRenderTarget(target)
    renderer.render(scene, cam)
    renderer.setRenderTarget(null)
    renderer.clippingPlanes = previous
    active.forEach((o) => (o.visible = true))
    if (surface) surface.visible = true
  }
}

// Keep paper texture in the base exposure. Only warm highlights above 0.93 feed the two-pass glow.
export function highlightBloom(renderer: T.WebGLRenderer) {
  const full = new T.WebGLRenderTarget(1, 1, { type: T.UnsignedByteType, samples: 4, depthBuffer: true })
  const halfA = new T.WebGLRenderTarget(1, 1, { depthBuffer: false }),
    halfB = halfA.clone()
  const screen = new T.Scene(),
    quadCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const v = 'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}'
  const extract = new T.ShaderMaterial({
    vertexShader: v,
    depthTest: false,
    depthWrite: false,
    uniforms: { sceneImage: { value: full.texture }, threshold: { value: 0.93 } },
    fragmentShader: `varying vec2 coord;uniform sampler2D sceneImage;uniform float threshold;void main(){vec3 c=texture2D(sceneImage,coord).rgb;float warm=smoothstep(.07,.35,c.r-c.b);gl_FragColor=vec4(c*warm*smoothstep(threshold,1.0,c.r),1.);}`,
  })
  const blur = new T.ShaderMaterial({
    vertexShader: v,
    depthTest: false,
    depthWrite: false,
    uniforms: { source: { value: halfA.texture }, axis: { value: new T.Vector2() } },
    fragmentShader: `varying vec2 coord;uniform sampler2D source;uniform vec2 axis;void main(){vec3 a=texture2D(source,coord).rgb*.227;for(int i=1;i<=4;i++){float f=float(i);float w=exp(-f*f*.147)*.205;a+=(texture2D(source,coord+f*axis).rgb+texture2D(source,coord-f*axis).rgb)*w;}gl_FragColor=vec4(a,1.);}`,
  })
  const output = new T.ShaderMaterial({
    vertexShader: v,
    depthTest: false,
    depthWrite: false,
    uniforms: { base: { value: full.texture }, bloom: { value: halfA.texture } },
    fragmentShader: `varying vec2 coord;uniform sampler2D base;uniform sampler2D bloom;void main(){vec4 c=texture2D(base,coord);vec3 h=texture2D(bloom,coord).rgb*.48;float a=clamp(c.a+max(h.r,max(h.g,h.b)),0.,1.);vec3 rgb=(c.rgb+h)/max(a,1e-5);gl_FragColor=vec4(rgb,a);
 #include <colorspace_fragment>
 gl_FragColor.rgb*=a;}`,
  })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), extract)
  screen.add(quad)
  let w = 0,
    h = 0
  return (scene: T.Scene, camera: T.Camera) => {
    const size = renderer.getDrawingBufferSize(new T.Vector2())
    if (size.x !== w || size.y !== h) {
      w = size.x
      h = size.y
      full.setSize(w, h)
      halfA.setSize(Math.max(1, Math.round(w / 3)), Math.max(1, Math.round(h / 3)))
      halfB.setSize(halfA.width, halfA.height)
    }
    renderer.setRenderTarget(full)
    renderer.render(scene, camera)
    const stats = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }
    quad.material = extract
    renderer.setRenderTarget(halfA)
    renderer.render(screen, quadCamera)
    quad.material = blur
    blur.uniforms.source.value = halfA.texture
    blur.uniforms.axis.value.set(1.5 / halfA.width, 0)
    renderer.setRenderTarget(halfB)
    renderer.render(screen, quadCamera)
    blur.uniforms.source.value = halfB.texture
    blur.uniforms.axis.value.set(0, 1.5 / halfA.height)
    renderer.setRenderTarget(halfA)
    renderer.render(screen, quadCamera)
    quad.material = output
    renderer.setRenderTarget(null)
    renderer.render(screen, quadCamera)
    return stats
  }
}
