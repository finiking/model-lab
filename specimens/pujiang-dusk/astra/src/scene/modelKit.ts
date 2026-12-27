import * as T from "three";
import { bindShow, showGLSL, type ShowUniforms } from "./lightShow";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Facade UV units represent individual bays/floors, independent of building size.
export type Finish = "body" | "glass" | "lamp" | "pearl";
export class CityKit {
  batches: Record<Finish, T.BufferGeometry[]> = {
    body: [],
    glass: [],
    lamp: [],
    pearl: [],
  };
  add(
    g: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    color: string,
    kind: Finish = "body",
    rotation = 0,
    bays = 1,
    floors = 1,
  ) {
    const geom = g.index ? g.toNonIndexed() : g;
    if (g !== geom) g.dispose();
    const p = geom.getAttribute("position"),
      c = new T.Color(color),
      rgb = new Float32Array(p.count * 3),
      uv = geom.getAttribute("uv");
    for (let i = 0; i < p.count; i++) {
      rgb.set([c.r, c.g, c.b], i * 3);
      if (uv) {
        uv.setXY(i, uv.getX(i) * bays, uv.getY(i) * floors);
      }
    }
    if (!uv)
      geom.setAttribute(
        "uv",
        new T.BufferAttribute(new Float32Array(p.count * 2), 2),
      );
    geom.setAttribute("color", new T.BufferAttribute(rgb, 3));
    geom.rotateY(rotation);
    geom.translate(x, y, z);
    if (kind === "glass") {
      geom.computeBoundingBox();
      const box = geom.boundingBox!,
        center = box.getCenter(new T.Vector3()),
        range = Math.max(0.001, box.max.y - box.min.y);
      const address = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        address[3 * i] = center.x;
        address[3 * i + 1] = center.z;
        address[3 * i + 2] = (p.getY(i) - box.min.y) / range;
      }
      geom.setAttribute("facade", new T.BufferAttribute(address, 3));
    }
    this.batches[kind].push(geom);
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    k: Finish = "body",
    r = 0,
    bays = 1,
    floors = 1,
  ) {
    this.add(new T.BoxGeometry(w, h, d), x, y, z, c, k, r, bays, floors);
  }
  cyl(
    x: number,
    y: number,
    z: number,
    rb: number,
    rt: number,
    h: number,
    c: string,
    k: Finish = "body",
    n = 24,
  ) {
    this.add(new T.CylinderGeometry(rt, rb, h, n), x, y, z, c, k);
  }
  rod(
    a: T.Vector3,
    b: T.Vector3,
    r: number,
    c: string,
    k: Finish = "body",
    rTop = r,
  ) {
    const dir = b.clone().sub(a),
      g = new T.CylinderGeometry(rTop, r, dir.length(), 7);
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        dir.normalize(),
      ),
    );
    const m = a.clone().lerp(b, 0.5);
    this.add(g, m.x, m.y, m.z, c, k);
  }
  beam(
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    r: number,
    c: string,
    k: Finish = "body",
  ) {
    this.rod(new T.Vector3(x, y, z), new T.Vector3(dx, dy, dz), r, c, k);
  }
  ring(
    x: number,
    y: number,
    z: number,
    r: number,
    wire: number,
    c: string,
    k: Finish = "body",
  ) {
    const g = new T.TorusGeometry(r, wire, 6, 42);
    g.rotateX(Math.PI / 2);
    this.add(g, x, y, z, c, k);
  }
  finish() {
    const out: Partial<Record<Finish, T.BufferGeometry>> = {};
    for (const k of Object.keys(this.batches) as Finish[]) {
      const parts = this.batches[k];
      if (parts.length) {
        out[k] = mergeGeometries(parts)!;
        for (const p of parts) p.dispose();
      }
    }
    return out;
  }
}
export function facadeMaterial(night: { value: number }, show: ShowUniforms) {
  const m = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.51,
    roughness: 0.28,
    side: T.DoubleSide,
  });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, bindShow(show));
    s.uniforms.uNight = night;
    s.vertexShader =
      "attribute vec3 facade; varying vec3 vFacade; varying vec2 vBay; varying vec3 vCity;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvBay=uv; vCity=position; vFacade=facade;",
      );
    s.fragmentShader =
      showGLSL +
      "varying vec3 vFacade;varying vec2 vBay; varying vec3 vCity;uniform float uNight;\n" +
      s.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
   vec2 tile=fract(vBay); vec2 aa=clamp(fwidth(vBay)*.75,vec2(.014),vec2(.32));
   vec2 pane=smoothstep(vec2(.055,.14)-aa,vec2(.055,.14)+aa,tile)*(1.-smoothstep(vec2(.92,.86)-aa,vec2(.92,.86)+aa,tile));
   float windowMask=pane.x*pane.y;
   float id=fract(sin(dot(floor(vBay),vec2(17.13,89.71))+floor(vCity.x*1.4)*9.3)*4375.31);
   float floorZone=fract(sin(dot(floor(vBay/vec2(4.,3.)),vec2(32.13,17.39)))*7543.19);
   float office=smoothstep(.27,.68,id)*smoothstep(.20,.70,floorZone)*(.35+.55*id);
   float cloudy=.5+.5*sin(vCity.y*5.+vCity.x*3.+1.6*sin(vCity.z*4.+vCity.y*2.3));
   diffuseColor.rgb*=mix(.55,1.22,windowMask)*(.78+.28*cloudy)*(1.-uNight*.34);`,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
    vec3 officeLight=mix(vec3(.23,.53,.69),vec3(1.,.63,.32),smoothstep(.48,.80,floorZone));
    totalEmissiveRadiance+=officeLight*windowMask*office*uNight*(1.32-.92*uShow);
    totalEmissiveRadiance+=diffuseColor.rgb*(.08+.13*cloudy);
    if(uShow>.5){
      float t=uShowTime*showTau/20.;
      float block=fract(sin(dot(floor(vFacade.xy*3.+.5),vec2(16.33,52.17)))*1579.36);
      float relay=.5+.5*cos(t*2.-vFacade.x*1.47-vFacade.y*.66);
      float gate=.23+.77*smoothstep(.10,.90,relay);
      float y=vCity.y;
      float front=.5+.5*cos(y*8.-t*3.-vFacade.x*1.42+.55*sin(vCity.x*3.2));
      float ribbon=smoothstep(.48,.97,front);
      float col=.5+.5*cos((floor(vBay.x)+.5)*1.57);
      float strips=mix(.14,1.,smoothstep(.48,.95,col));
      float floorLine=(1.-smoothstep(.08,.27,abs(tile.y-.79)))*(.52+.48*tile.x);
      float hasEdge=smoothstep(.92,.985,vFacade.z);
      vec3 dye=mix(uShowBody,uShowAccent,.13+.60*block);
      totalEmissiveRadiance+=gate*(dye*(.11+.64*ribbon)*strips*windowMask + uShowBody*(.22+.88*ribbon)*floorLine + uShowAccent*.68*hasEdge*strips);
    }`,
        );
  };
  return m;
}

export function lampMaterial(show: ShowUniforms) {
  const m = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, bindShow(show));
    s.vertexShader =
      "varying vec3 vLamp;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvLamp=position;",
      );
    s.fragmentShader =
      showGLSL +
      "varying vec3 vLamp;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
  if(uShow>.5){
   float relay=.5+.5*cos(uShowTime*showTau/10.-vLamp.x*1.42);
   float pudong=1.-smoothstep(-.27,.38,vLamp.z);
   vec3 warm=vec3(1.22,.63,.24)*(.82+.32*relay);
   vec3 line=mix(uShowBody,uShowAccent,relay)*(.75+1.02*relay);
   diffuseColor.rgb=mix(diffuseColor.rgb,mix(warm,line,pudong),.77);
  }`,
      );
  };
  return m;
}
