// Uniforms compartidos, texturas y el parche que da a cada material sus 7 capas.
import * as THREE from 'three';

export const U = {
  uCapa: { value: 6 }, uT: { value: 0 },
  uLuzB: { value: 1 }, uLuzP: { value: 1 }, uLuzF: { value: 1 },   // barco, puerto, faro
  uMapa: { value: null },                                           // R farolas, G suelo, B cubiertas, A costa
  uCaja: { value: new THREE.Vector4(-880, -330, 1500, 1180) },       // x0, z0, ancho, fondo (m)
  uRuido: { value: null }, uJuego: { value: 0 },
};
export const T = {};

export async function cargaTexturas(aviso) {
  const L = new THREE.TextureLoader(), t = [];
  for (const k of ['paint', 'deck', 'rust', 'roof', 'plaster', 'stone', 'rock'])
    for (const m of ['d', 'n', 'a']) t.push(L.loadAsync(`tex/${k}_${m}.jpg`).then(x => {
      x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 4;
      if (m === 'd') x.colorSpace = THREE.SRGBColorSpace;
      T[k + '_' + m] = x; aviso?.();
    }));
  await Promise.all(t);
}

// Ruido repetible en 4 canales (fbm); lo usan la espuma, las nubes, la niebla y el óxido.
export function creaRuido(n = 256) {
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const out = new Uint8Array(n * n * 4);
  for (let c = 0; c < 4; c++) {
    const acc = new Float32Array(n * n); let amp = .5;
    for (let f = [8, 16, 32, 5][c], o = 0; o < 4; o++, f *= 2, amp *= .5) {
      const g = Float32Array.from({ length: f * f }, r);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const u = x / n * f, v = y / n * f, i = u | 0, j = v | 0; let a = u - i, b = v - j;
        a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
        const i1 = (i + 1) % f, j1 = (j + 1) % f;
        acc[y * n + x] += amp * ((g[j * f + i] * (1 - a) + g[j * f + i1] * a) * (1 - b) + (g[j1 * f + i] * (1 - a) + g[j1 * f + i1] * a) * b);
      }
    }
    for (let i = 0; i < n * n; i++) out[i * 4 + c] = Math.max(0, Math.min(255, (acc[i] / .9375 - .5) * 1.7 * 255 + 127));
  }
  const t = new THREE.DataTexture(out, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

export const GLSL = /* glsl */`
uniform float uCapa,uT,uLuzB,uLuzP,uLuzF,uJuego; uniform sampler2D uMapa,uRuido; uniform vec4 uCaja;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec4 mapa(vec3 w){vec2 q=(w.xz-uCaja.xy)/uCaja.zw;return (q.x<0.||q.y<0.||q.x>1.||q.y>1.)?vec4(0.):textureLod(uMapa,q,0.);}
const vec3 CALIDO=vec3(1.,.62,.27);
`;

/* modo: 'muro' | 'teja' | 'tri' (textura por los tres ejes) | 'casco' | 'suelo'
   tex: textura; media: su color medio lineal; esc: metros por repetición; moja: cuánto oscurece al mojarse */
export function parchea(mat, { modo = 'tri', tex = null, media = [.3, .3, .3], esc = 2, moja = .8, foco = 0, oxido = 0, tinta = 1, rel = 1 } = {}) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    if (tex) { sh.uniforms.tD = { value: T[tex + '_d'] }; sh.uniforms.tN = { value: T[tex + '_n'] }; sh.uniforms.tA = { value: T[tex + '_a'] }; }
    if (modo === 'suelo') { sh.uniforms.tD2 = { value: T.rock_d }; sh.uniforms.tN2 = { value: T.rock_n }; }
    const f = x => Number(x).toFixed(4), M = `vec3(${media.map(f)})`;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vOP,vON,vWP; ${modo === 'muro' || modo === 'teja' ? 'attribute vec4 aF; attribute vec3 aS; varying vec4 vF; flat varying vec3 vS;' : ''} ${modo === 'casco' ? 'attribute float aQ; varying float vQ;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vOP=position; vON=normal; ${modo === 'muro' || modo === 'teja' ? 'vF=aF; vS=aS;' : ''} ${modo === 'casco' ? 'vQ=aQ;' : ''}
      #ifdef USE_INSTANCING
      vWP=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      #else
      vWP=(modelMatrix*vec4(position,1.)).xyz;
      #endif`);
    const tri = tex ? `
      vec3 wT=pow(abs(normalize(vON)),vec3(6.)); wT/=wT.x+wT.y+wT.z; vec3 qT=vOP/${f(esc)};
      vec3 cT=texture2D(tD,qT.zy).rgb*wT.x+texture2D(tD,qT.xz).rgb*wT.y+texture2D(tD,qT.xy).rgb*wT.z;
      vec3 aT=texture2D(tA,qT.zy).rgb*wT.x+texture2D(tA,qT.xz).rgb*wT.y+texture2D(tA,qT.xy).rgb*wT.z;
      vec3 nx=texture2D(tN,qT.zy).xyz*2.-1.,ny=texture2D(tN,qT.xz).xyz*2.-1.,nz=texture2D(tN,qT.xy).xyz*2.-1.;
      nObj=normalize(vON+${f(rel)}*(vec3(0.,nx.y,nx.x)*wT.x+vec3(ny.x,0.,ny.y)*wT.y+vec3(nz.xy,0.)*wT.z));` : '';
    const uv2 = tex ? `vec3 cT=texture2D(tD,vF.xy/${f(esc)}).rgb,aT=texture2D(tA,vF.xy/${f(esc)}).rgb;` : '';
    const cuerpo = {
      tri: `if(uCapa>1.5){${tri} ${tex ? `vec3 det=mix(vec3(dot(cT,vec3(.3333))/dot(${M},vec3(.3333))),cT/${M},${f(tinta)});
          diffuseColor.rgb*=clamp(det,0.,2.4)*mix(.6,1.,aT.r); rug=aT.g;` : ''}
          ${oxido ? `float ch=texture2D(uRuido,vec2(vOP.x*.55+vOP.z*.55,vOP.y*.05)).g*.6+texture2D(uRuido,vOP.zy*.35+vOP.x*.2).b*.4;
          float ox=smoothstep(.56,.74,ch)*${f(oxido)}; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.085,.03)*(.6+ch),ox); rug=mix(rug,.95,ox);` : ''}}`,
      casco: `float yb=vOP.y; vec3 cc=yb<.10?vec3(.42,.045,.035):yb<.2?vec3(.82,.8,.74):vQ>.9?vec3(.85,.83,.76):vQ>.86?vec3(.75,.32,.03):diffuseColor.rgb;
          diffuseColor.rgb=cc;
          if(uCapa>1.5){${tri} float pel=smoothstep(.62,.8,(cT.r-cT.b)/(cT.r+.02)); float l=dot(cT,vec3(.3333))/dot(${M},vec3(.3333));
          diffuseColor.rgb*=clamp(l,.3,1.7)*mix(.65,1.,aT.r); rug=aT.g*.8;
          float gr=texture2D(uRuido,vec2(vOP.z*.21+vOP.x*.21,vOP.y*.5)).b; pel=max(pel*.9,smoothstep(.72,.8,gr)*.8);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.13,.08)*l,pel);
          float ch=texture2D(uRuido,vec2((vOP.z+vOP.x)*.9,vOP.y*.07)).g; float ox=smoothstep(.55,.8,ch)*smoothstep(.1,.9,vQ)*.8;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.27,.1,.035),ox);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.05,.025),smoothstep(.25,-.1,yb)*.7);}`,
      teja: `if(uCapa>1.5){${uv2} vec3 det=cT/${M}; float hum=texture2D(uRuido,vWP.xz*.03).r;
          diffuseColor.rgb*=clamp(det,0.,2.2)*mix(.55,1.,aT.r)*mix(.6,1.15,hum); rug=aT.g; tN2v=(texture2D(tN,vF.xy/${f(esc)}).xyz*2.-1.).xy*.7;}
          else if(uCapa>.5) diffuseColor.rgb*=.86+.14*sin(vF.x*12.);`,
      muro: `
          float w=vF.z,y=vF.y,pl=vS.y,sd=vS.x; float piso=y<3.4?0.:1.+floor((y-3.4)/2.95),fy=y<3.4?y/3.4:fract((y-3.4)/2.95);
          float cols=max(1.,floor(w/2.6)),cw=w/cols,cx=floor(vF.x/cw),fx=(fract(vF.x/cw)-.5)*cw; float hh=piso<.5?3.4:2.95,yy=fy*hh;
          float px=max(fwidth(vF.x),fwidth(vF.y))*.75+.01; float hay=step(1.9,w)*step(0.,y)*step(piso+.5,pl);
          bool gal=sd>.70&&pl>2.5&&cols>1.5&&uCapa>.5;                                     // miradores acristalados blancos
          vec2 mt=piso<.5?vec2(.85,1.25):vec2(gal?cw*.46:.5,gal?1.15:.72); float cy=piso<.5?1.35:1.55;
          vec2 dW=abs(vec2(fx,yy-cy))-mt; float dq=max(dW.x,dW.y);
          float vano=(1.-smoothstep(-px,px,dq))*hay, marco=(1.-smoothstep(-px,px,dq-.14))*hay-vano;
          float az=h21(vec2(cx+sd*91.,piso+sd*37.)); float enc=step(piso<.5?.55:.66,az);
          if(uCapa>1.5){${uv2} float mn=texture2D(uRuido,vec2((vWP.x+vWP.z)*.06,vWP.y*.02)).g;
            diffuseColor.rgb*=clamp(dot(cT,vec3(.3333))/dot(${M},vec3(.3333)),.4,1.6)*mix(.68,1.1,mn); rug=aT.g; tN2v=(texture2D(tN,vF.xy/${f(esc)}).xyz*2.-1.).xy;}
          if(uCapa>.5){ float banda=smoothstep(.12+px,.12,abs(y-3.4))*step(1.9,w); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.72,banda*.7);
            float bar=(fract(sd*13.)>.45&&!gal&&piso>.5&&yy<.95&&abs(fx)<.95)?hay:0.; bar*=mix(step(.6,fract(fx*7.)),.45,clamp(px*6.,0.,1.)); 
            float jun=gal?max(smoothstep(.06+px,.06,abs(fract(fx/.62)-.5)*.62),smoothstep(.05+px,.05,abs(yy-1.1))):max(smoothstep(.04+px,.04,abs(fx)),smoothstep(.04+px,.04,abs(yy-cy-.25)));
            vec3 mc=gal||fract(sd*7.)>.35?vec3(.8,.79,.74):vec3(.1,.17,.12);
            diffuseColor.rgb=mix(diffuseColor.rgb,mc,clamp(marco+vano*jun*step(.5,piso),0.,1.)); vano*=1.-jun*step(.5,piso);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03),bar*.85); vano*=1.-bar*.8;
            rug=mix(rug,.18,vano); }
          vec3 vid=uCapa<.5?vec3(.16,.2,.32):vec3(.035,.05,.075);
          diffuseColor.rgb=mix(diffuseColor.rgb,vid,vano);
          float cort=.55+.45*step(.35,fract(az*17.)); vec3 lc=mix(vec3(1.,.55,.2),vec3(1.,.83,.55),fract(az*29.));
          float baja=uCapa<3.5?(uCapa<.5?.8*step(.8,az):.7*step(.82,az)):enc*uLuzP*(piso<.5?1.5:1.9); 
          brillo+=lc*vano*cort*baja*(.7+.3*smoothstep(.0,1.,fy));`,
      suelo: `float pen=1.-normalize(vON).y; vec4 mm=mapa(vWP);
          vec3 pav=vec3(.30,.29,.28),hier=vec3(.115,.15,.07),roc=vec3(.27,.23,.18);
          float verde=smoothstep(.035,.12,pen)+smoothstep(26.,34.,vWP.y)+step(-155.,vWP.x)*smoothstep(12.5,14.5,vWP.y)*.85+step(vWP.z,-95.)*.7; verde=clamp(verde,0.,1.);
          float rr=smoothstep(.22,.42,pen); vec3 cb=mix(mix(pav,hier,verde),roc,rr);
          if(uCapa>1.5){ vec3 c1=texture2D(tD,vWP.xz/3.).rgb/${M},c2=texture2D(tD2,(abs(vON.x)>abs(vON.z)?vWP.zy:vWP.xy)/7.).rgb/vec3(.21,.09,.033);
            float n1=texture2D(uRuido,vWP.xz*.05).g,n2=texture2D(uRuido,vWP.xz*.4).b;
            cb*=mix(mix(c1*.95,vec3(.5+n1*.7+n2*.3),verde),vec3(dot(c2,vec3(.333))),rr); rug=mix(.75,1.,verde); }
          diffuseColor.rgb=cb;`,
    }[modo];
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vOP,vON,vWP; ${modo === 'muro' || modo === 'teja' ? 'varying vec4 vF; flat varying vec3 vS;' : ''} ${modo === 'casco' ? 'varying float vQ;' : ''}
      uniform mat3 normalMatrix; ${tex ? 'uniform sampler2D tD,tN,tA;' : ''} ${modo === 'suelo' ? 'uniform sampler2D tD2,tN2;' : ''} ${GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float rug=roughness; vec3 nObj=vON,brillo=vec3(0.); vec2 tN2v=vec2(0.);
      ${cuerpo}
      if(uCapa>2.5) diffuseColor.rgb*=${f(moja)};`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=rug; if(uCapa>2.5) roughnessFactor=max(.14,rug*${f(moja < .75 ? .42 : .7)});`)
      .replace('#include <normal_fragment_maps>', modo === 'tri' || modo === 'casco'
        ? 'if(uCapa>1.5){ vec3 nn=normalize(normalMatrix*nObj); normal=normalize(faceDirection*nn); }'
        : modo === 'suelo' ? '' : 'if(uCapa>1.5){ vec3 tg=normalize(dFdx(vViewPosition)+1e-5); vec3 bt=normalize(cross(normal,tg)); normal=normalize(normal+(tg*tN2v.x+bt*tN2v.y)*.6); }')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance+=brillo;
      ${modo === 'casco' || foco < 0 ? '' : `if(uCapa>3.5&&uLuzP>0.){ vec4 mz=mapa(vWP); float alt=vWP.y-mz.g*64.; float vert=exp(-max(alt-4.,0.)*.28)*smoothstep(-14.,-2.,alt);
        totalEmissiveRadiance+=diffuseColor.rgb*(CALIDO*mz.r*vert*4.+vec3(.060,.042,.027)*step(vWP.x,60.))*uLuzP;
        ${foco > 0 ? `totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.66,.33)*uLuzP*${f(foco)}*(.25+.75*exp(-max(alt,0.)*.05))*(.55+.45*clamp(dot(normalize(vON),normalize(vec3(.35,-.25,.9))),-1.,1.));` : ''} }`}`);
  };
  mat.customProgramCacheKey = () => [modo, tex, esc, moja, foco, oxido, tinta, rel].join();
  return mat;
}
export const std = (o, p) => parchea(new THREE.MeshStandardMaterial({ roughness: .8, metalness: 0, vertexColors: true, ...o }), p);
