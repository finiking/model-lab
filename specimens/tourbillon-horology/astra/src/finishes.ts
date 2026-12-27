import * as T from 'three'

export function randomSource(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
}

export function canvasTexture(size: number, paint: (ctx: CanvasRenderingContext2D, size: number) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  paint(canvas.getContext('2d')!, size)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return map
}

function brushed(striped: boolean) {
  const rand = randomSource(striped ? 99 : 12)
  const map = canvasTexture(256, ctx => {
    const im = ctx.createImageData(256, 256)
    for (let y = 0; y < 256; y++) {
      const line = rand() * 11
      for (let x = 0; x < 256; x++) {
        const stripe = striped ? 33 * (((x + y * .16) % 40) / 40) + 5 * Math.sin(x * .3 + y * .05) : 0
        const v = 242 - rand() * 8 - line - stripe
        const k = (y * 256 + x) * 4
        im.data[k] = im.data[k + 1] = im.data[k + 2] = v
        im.data[k + 3] = 255
      }
    }
    ctx.putImageData(im, 0, 0)
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  return map
}

export function makeFinishes() {
  const fine = brushed(false), stripes = brushed(true)
  const metal = (color: T.ColorRepresentation, roughness: number, map?: T.Texture) =>
    new T.MeshStandardMaterial({color, roughness, metalness: .94, map: map ?? null, bumpMap: map ?? null, bumpScale: map === stripes ? .021 : .002})
  return {
    rose: metal(0xd19972, .31, fine), rosePolish: metal(0xe5b186,.19),
    gold: metal(0xb98b42,.30, fine), edge: metal(0xe3bb78,.22), darkGold: metal(0x87663c,.34),
    titanium: metal(0x65635e,.30, fine), silver: metal(0xcfcbc2,.19),
    bridge: metal(0x5c605c,.39, stripes), plate: metal(0x43484a,.46, stripes),
    black: metal(0x302e2b,.35, fine), recess: metal(0x201f20,.48),
    blued: metal(0x243b5a,.27), slot: metal(0x11131b,.46),
    jewel: new T.MeshPhysicalMaterial({color:0x9b0b3e,metalness:.28,roughness:.13,clearcoat:1,emissive:0x6e0023,emissiveIntensity:.28}),
    lume: new T.MeshStandardMaterial({color:0xffefd5,roughness:.29,metalness:.15,emissive:0x08e2ac,emissiveIntensity:0}),
    nightInk: new T.MeshStandardMaterial({color:0xaac5ae,roughness:.30,emissive:0x06d9a6,emissiveIntensity:0}),
    moon: metal(0xefcb83,.32), rubyDark:metal(0x651536,.24)
  }
}

// Panoramic studio light cards supply reflections on polished and brushed metal.
export function studioEnvironment(renderer: T.WebGLRenderer) {
  const w=512, h=256
  const data=new Uint16Array(w*h*4)
  const cards = [
    [.16,.33,.15,.22,2.45,[1,.94,.88]],
    [.76,.33,.085,.24,2.25,[.87,.94,1]],
    [.53,.19,.15,.055,3.80,[1,.97,.95]],
    [.94,.54,.022,.27,2.50,[1,.87,.72]],
    [.36,.61,.13,.035,1.60,[.83,.89,1]],
    [.54,.55,.018,.17,1.40,[1,1,1]]
  ] as const
  for (let j=0;j<h;j++) for(let i=0;i<w;i++) {
    const u=i/w,v=j/h, k=(j*w+i)*4
    const c=[.075,.078,.081]
    for (const [x,y,rx,ry,p,tint] of cards) {
      const dx=Math.min(Math.abs(u-x),1-Math.abs(u-x))/rx, dy=Math.abs(v-y)/ry
      const a=p*Math.exp(-Math.pow(dx,6)-Math.pow(dy,6))
      for(let n=0;n<3;n++) c[n]+=a*tint[n]
    }
    for(let n=0;n<3;n++) data[k+n]=T.DataUtils.toHalfFloat(c[n])
    data[k+3]=T.DataUtils.toHalfFloat(1)
  }
  const tex=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType)
  tex.mapping=T.EquirectangularReflectionMapping
  tex.needsUpdate=true
  const pmrem=new T.PMREMGenerator(renderer)
  const target=pmrem.fromEquirectangular(tex)
  pmrem.dispose(); tex.dispose()
  return target
}
