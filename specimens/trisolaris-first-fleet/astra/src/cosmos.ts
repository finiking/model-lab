import * as T from 'three'

export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

const noiseGL = `
float hash3(vec3 p){
  p=fract(p*.1031); p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
}
float noise3(vec3 p){
  vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),
                 mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),
                 mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float fbm(vec3 p){
  float s=0.,a=.51;
  for(int i=0;i<6;i++){s+=a*noise3(p);p=p.yzx*2.07+vec3(12.4,5.7,9.3); a*=.49;}
  return s;
}`

export function createCosmos(renderer: T.WebGLRenderer, scene: T.Scene) {
  // Bake the large angular structure once. The near dust volume moves independently.
  const domeMat = new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false,
    uniforms:{uStudio:{value:0}},
    vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 dir;uniform float uStudio;
    ${noiseGL}
    void main(){
      vec3 d=normalize(dir);
      vec3 p=d*3.75+vec3(4.72,9.13,15.41);
      float w=fbm(p*.84); float a=fbm(p*2.2+vec3(w*3.,w*2.,-w*4.));
      float b=fbm(p*6.1+vec3(a*3.5,w*6.,a*4.));
      float fine=fbm(p*21.+vec3(5.*b,2.*a,4.*b));
      float lat=dot(d,normalize(vec3(-.19,.96,-.26)));
      float curve=lat+.24+(w-.5)*.95+.18*sin(d.x*3.3);
      float band=exp(-curve*curve*12.);
      float spine=exp(-abs(curve-.07+(a-.5)*.58)*8.);
      float knots=smoothstep(.27,.76,.49*a+.32*b+.19*fine);
      float dark=fbm(p*4.1+vec3(a*5.,b*2.,-w*6.));
      float extinction=mix(.14,1.,smoothstep(.30,.60,dark));
      float sheet=band*(.06+knots*knots*1.16)+spine*(.10+.76*knots);
      vec3 col=mix(vec3(.0018,.0030,.0061),vec3(.008,.013,.023),w);
      float amber=smoothstep(-.7,.85,d.x+.40*d.z+(a-.50)*2.2);
      vec3 tint=mix(vec3(.120,.153,.216),vec3(.185,.160,.143),amber);
      col+=tint*sheet*extinction;
      float streak=1.-smoothstep(.008,.14,abs(b+.19*a-.61));
      col+=tint*streak*spine*.14*extinction;
      float thread=fbm(p*30.+vec3(8.*b,13.*b,3.*fine));
      col*=.82+.38*smoothstep(.26,.73,thread);
      if(uStudio>.5){
        // High dynamic range incident starlight and the long reflection from the dust belt.
        float key=dot(d,normalize(vec3(-.26,.86,.44)));
        col+=vec3(1.,.91,.82)*exp((key-1.)*39.)*5.;
        float strip=dot(d,normalize(vec3(.08,.76,-.64)));
        col+=vec3(.55,.74,1.)*exp((strip-1.)*24.)*2.3;
        float glint=dot(d,normalize(vec3(.51,-.20,.84)));
        col+=vec3(.64,.80,1.)*exp((glint-1.)*360.)*9.;
        col+=vec3(.41,.52,.71)*spine*.7;
        float lower=dot(d,normalize(vec3(.20,-.69,.71)));
        col+=vec3(.41,.52,.72)*exp((lower-1.)*8.)*1.85;
        col+=vec3(.052,.063,.076)*(.35+.65*w);
        vec3 cell=d*112.;
        float pin=length(fract(cell)-.5);
        col+=vec3(3.8,4.3,5.)*(1.-smoothstep(.09,.20,pin))*smoothstep(.69,.90,hash3(floor(cell)));
        float reflectedBand=dot(d,normalize(vec3(.17,.94,-.28)))+.46;
        col+=vec3(.42,.51,.64)*exp(-abs(reflectedBand)*13.)*(.36+.40*knots);

      }
      gl_FragColor=vec4(col,1.);
    }`
  })
  const bake = new T.Scene()
  bake.add(new T.Mesh(new T.BoxGeometry(2,2,2),domeMat))
  const cube = new T.WebGLCubeRenderTarget(1024,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  new T.CubeCamera(.01,10,cube).update(renderer,bake)
  scene.background=cube.texture
  const envCube=new T.WebGLCubeRenderTarget(512,{type:T.HalfFloatType})
  domeMat.uniforms.uStudio.value=1
  new T.CubeCamera(.01,10,envCube).update(renderer,bake)
  const pmrem=new T.PMREMGenerator(renderer)
  scene.environment=pmrem.fromCubemap(envCube.texture).texture
  envCube.dispose(); pmrem.dispose(); domeMat.dispose(); (bake.children[0] as T.Mesh).geometry.dispose()

  const rng=random(4107), points:number[]=[], colors:number[]=[], sizes:number[]=[]
  const solDir=new T.Vector3(1,.009,-.008).normalize()
  function star(d:T.Vector3,size:number,lum:number,c:T.Color){
    points.push(...d.multiplyScalar(4500).toArray()); sizes.push(size);colors.push(c.r*lum,c.g*lum,c.b*lum)
  }
  for(let i=0;i<105000;i++){
    const y=rng()*2-1,phi=2*Math.PI*rng(),r=Math.sqrt(1-y*y)
    const d=new T.Vector3(r*Math.cos(phi),y,r*Math.sin(phi))
    const nearLane=Math.exp(-8*Math.abs(d.dot(new T.Vector3(-.19,.96,-.26))+.19))
    if(rng()>.33+.62*nearLane)continue
    const m=Math.pow(rng(),4.6), tint=rng()
    const c=new T.Color().setRGB(...(tint>.82?[1,.83,.65]:tint<.32?[.65,.78,1]:[.9,.94,1]) as [number,number,number])
    star(d,.84+2.15*m,.16+2.32*m,c)
  }
  star(solDir.clone(),7.6,8.0,new T.Color().setRGB(1,.77,.42))
  const triad=new T.Vector3(-1,.014,.013)
  for(let i=0;i<3;i++)star(triad.clone().add(new T.Vector3(0,Math.sin(i*2.1)*.006,Math.cos(i*2.1)*.007)).normalize(),2.6-i*.38,2.8-i*.46,new T.Color().setRGB(1,.84+i*.03,.68+i*.08))
  const starsG=new T.BufferGeometry()
  starsG.setAttribute('position',new T.Float32BufferAttribute(points,3)); starsG.setAttribute('color',new T.Float32BufferAttribute(colors,3));starsG.setAttribute('size',new T.Float32BufferAttribute(sizes,1))
  const stars=new T.Points(starsG,new T.ShaderMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{dpr:{value:renderer.getPixelRatio()}},
    vertexShader:`attribute float size;varying vec3 tint;uniform float dpr;void main(){tint=color;vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=size*dpr;}`,
    fragmentShader:`varying vec3 tint;void main(){vec2 p=gl_PointCoord-.5;float a=exp(-dot(p,p)*14.)*(1.-smoothstep(.12,.51,length(p)));gl_FragColor=vec4(tint,a);}`
  }))
  stars.renderOrder=-100;scene.add(stars)

  // View-aligned slices integrate a bounded, world-space cloud. Opaque hulls
  // occlude the slices behind them, allowing ships to pass through the volume.
  const side=64, voxels=new Uint8Array(side**3), volumeRng=random(9517)
  for(let i=0;i<voxels.length;i++)voxels[i]=Math.floor(volumeRng()*256)
  const volume=new T.Data3DTexture(voxels,side,side,side)
  volume.format=T.RedFormat;volume.minFilter=volume.magFilter=T.LinearFilter
  volume.wrapS=volume.wrapT=volume.wrapR=T.RepeatWrapping;volume.needsUpdate=true
  const sliceUniforms={uVolume:{value:volume},uTime:{value:0},uDust:{value:1}}
  const distances=[8,18,36,59,88,123,167,217,276,346,428,521]
  const cloudLayers:T.Mesh[]=[]
  const cloudG=new T.PlaneGeometry(2,2)
  for(let i=0;i<distances.length;i++){
    const depth=distances[i],span=depth-(distances[i-1]||0)
    const mat=new T.ShaderMaterial({glslVersion:T.GLSL3,transparent:true,depthWrite:false,
      uniforms:{...sliceUniforms,uDepth:{value:depth},uSpan:{value:span}},
      vertexShader:`uniform float uDepth;out vec3 world;
        void main(){
          vec3 p=vec3(position.x*uDepth/projectionMatrix[0][0],position.y*uDepth/projectionMatrix[1][1],-uDepth);
          world=cameraPosition+transpose(mat3(viewMatrix))*p;gl_Position=projectionMatrix*vec4(p,1.);
        }`,
      fragmentShader:`precision highp sampler3D;uniform sampler3D uVolume;uniform float uTime,uDust,uSpan;in vec3 world;out vec4 finalColor;
        float n(vec3 p){return texture(uVolume,p).r;}
        void main(){
          vec3 p=(world+vec3(uTime*.5,0.,0.))*vec3(.00036,.00062,.00046)+vec3(.123,.417,.287);
          float billow=n(p*.55);
          float detail=.51*billow+.27*n(p*1.85+billow*.013)+.15*n(p*3.8)+.07*n(p*8.7);
          float height=(world.y+9.+.12*world.z-.025*world.x+(billow-.5)*41.)/23.;
          vec2 footprint=(world.xz-vec2(133.,-21.))/vec2(256.,151.);
          float density=exp(-height*height-dot(footprint,footprint))*smoothstep(.30,.78,detail);
          vec3 light=mix(vec3(.086,.114,.17),vec3(.19,.159,.145),smoothstep(40.,310.,world.x+70.*detail));
          finalColor=vec4(light,1.-exp(-uSpan*.0055*density*uDust));
        }`})
    const layer=new T.Mesh(cloudG,mat)
    layer.frustumCulled=false;layer.renderOrder=-25-i;scene.add(layer);cloudLayers.push(layer)
  }

  const motesG=new T.BufferGeometry(), motes:number[]=[], glow:number[]=[]
  for(let i=0;i<4200;i++){motes.push((rng()-.5)*570,(rng()-.5)*175,(rng()-.5)*410);glow.push(.25+.75*rng())}
  motesG.setAttribute('position',new T.Float32BufferAttribute(motes,3));motesG.setAttribute('strength',new T.Float32BufferAttribute(glow,1))
  const motesMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{uTime:{value:0},uDust:{value:1}},
    vertexShader:`uniform float uTime;attribute float strength;varying float lum;void main(){vec3 p=position;p.x=mod(p.x+285.-uTime*1.55,570.)-285.; vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(33./max(4.,-mv.z),.8,2.6);lum=strength*smoothstep(1.,7.,-mv.z);}`,
    fragmentShader:`uniform float uDust;varying float lum;void main(){float a=1.-smoothstep(.1,.5,length(gl_PointCoord-.5));gl_FragColor=vec4(.44,.59,.76,lum*a*(.025+.24*uDust));}`
  })
  const motesObj=new T.Points(motesG,motesMat);motesObj.frustumCulled=false;scene.add(motesObj)
  // Neighbouring stars sit at finite distances in the co-moving reference frame.
  const nearPositions:number[]=[], nearColors:number[]=[], nearSizes:number[]=[]
  for(let i=0;i<3400;i++){
    const y=rng()*2-1,r=Math.sqrt(1-y*y),phi=rng()*Math.PI*2,dist=1000+rng()*1800
    nearPositions.push(r*Math.cos(phi)*dist,y*dist,r*Math.sin(phi)*dist)
    const v=.21+rng()*.9;nearColors.push(.71*v,.82*v,v);nearSizes.push(.85+rng()*1.05)
  }
  const nearG=new T.BufferGeometry()
  nearG.setAttribute('position',new T.Float32BufferAttribute(nearPositions,3))
  nearG.setAttribute('color',new T.Float32BufferAttribute(nearColors,3))
  nearG.setAttribute('size',new T.Float32BufferAttribute(nearSizes,1))
  const nearStars=new T.Points(nearG,stars.material);nearStars.renderOrder=-99;scene.add(nearStars)
  return (time:number,dust:number,camera:T.Camera,boost:number)=>{
    scene.backgroundIntensity=.28+.78*dust
    stars.position.copy(camera.position)
    nearStars.position.x=-13*Math.sin(time*.022)*(1+boost*.14)
    sliceUniforms.uTime.value=time;sliceUniforms.uDust.value=dust
    for(const layer of cloudLayers)layer.visible=dust>.001
    motesMat.uniforms.uTime.value=time;motesMat.uniforms.uDust.value=dust
  }
}
