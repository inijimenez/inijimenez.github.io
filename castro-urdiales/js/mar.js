// El mar: 19 olas de Gerstner en tres tamaños, las mismas en la tarjeta gráfica y en la flotación.
import * as THREE from 'three';
import { U, GLSL } from './comun.js';

const VIENTO = Math.atan2(-.62, -.78);            // hacia dónde corre la mar (x, z)
export const OLAS = (() => {
  const L = [[36, .27, .1], [27, .2, -.28], [19, .14, .34], [11.5, .1, -.15], [8.7, .075, .45], [6.9, .06, -.5], [5.3, .045, .2], [4.1, .034, -.33], [3.3, .026, .6],
    [2.6, .02, -.7], [2.1, .016, .4], [1.7, .013, -.2], [1.37, .0105, .8], [1.1, .0085, -.6], [.9, .007, .15], [.72, .0055, -.95], [.58, .0043, .55], [.46, .0033, -.4], [.37, .0026, .9]];
  return L.map(([l, a, d], i) => { const k = 2 * Math.PI / l, an = VIENTO + d; return { x: Math.sin(an), z: Math.cos(an), k, a, w: Math.sqrt(9.81 * k), q: Math.min(.95 / (k * a * 19), .9 / (k * a) * .13), f: i * 1.7 }; });
})();
const NV = 9;                                       // las grandes y medianas mueven la malla
const F = x => { const s = x.toFixed(5); return s; };
const olaGLSL = (de, a, cuerpo) => OLAS.slice(de, a).map(o => cuerpo(o)).join('\n');

// Abrigo del puerto: dentro de los rompeolas la mar es corta; fuera, crece con el temporal.
export const MAR = { uAbr: { value: 0 }, uMar: { value: 1 }, uVel: { value: 1 } };
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export function abrigo(x, z) { const d = Math.max((x - 38) * .624 - (z - 72) * .781, (x - 455) * .731 + (z - 405) * .682, -60 - z), f = (.38 + .87 * sm(-25, 90, d)) * MAR.uMar.value; return 1 + (f - 1) * MAR.uAbr.value; }
const ABR = `uniform float uAbr,uMar,uVel; float abrigo(vec2 p){ float d=max(max(dot(p-vec2(38.,72.),vec2(.624,-.781)),dot(p-vec2(455.,405.),vec2(.731,.682))),-60.-p.y); return mix(1.,mix(.38,1.25,smoothstep(-25.,90.,d))*uMar,uAbr); }`;

export function altura(x, z, t) {                    // invierte el empuje horizontal con dos pasos
  let u = x, v = z, y = 0; const ab = abrigo(x, z);
  for (let i = 0; i < 3; i++) { let dx = 0, dz = 0; y = 0; for (let j = 0; j < NV; j++) { const o = OLAS[j], p = o.k * (o.x * u + o.z * v) - o.w * t + o.f, c = Math.cos(p) * o.q * o.a; dx += o.x * c; dz += o.z * c; y += o.a * Math.sin(p); } u = x - dx * ab; v = z - dz * ab; }
  return y * ab;
}

export function creaMar() {
  const na = 200, nr = 330, p = [], ix = [];          // abanico: denso cerca de la cámara, hasta 1,6 km
  for (let j = 0; j <= nr; j++) { const r = .6 * Math.pow(1700 / .6, Math.pow(j / nr, .92)); for (let i = 0; i <= na; i++) { const a = (i / na - .5) * 2.1; p.push(Math.sin(a) * r, 0, -Math.cos(a) * r); } }
  for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const a = j * (na + 1) + i, b = a + na + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  const un = {
    ...U, ...MAR, tEst: { value: null }, uEst: { value: new THREE.Vector3(0, 0, 1) }, uBancos: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uMuelle: { value: new THREE.Vector4() }, uFp: { value: new THREE.Vector3() }, uFpD: { value: new THREE.Vector3(0, 0, 1) }, tEspejo: { value: null }, uMEsp: { value: new THREE.Matrix4() }, uCentro: { value: new THREE.Vector3() }, uGiro: { value: 0 },
    uBar: { value: new THREE.Vector4() }, uAlt: { value: 0 }, tSombra: { value: null }, uMS: { value: new THREE.Matrix4() }, uFoco: { value: new THREE.Vector3() }, uFocoD: { value: new THREE.Vector3() },
    uLb: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] }, uLuna: { value: new THREE.Vector3(.35, .55, .42).normalize() },
  };
  const m = new THREE.ShaderMaterial({
    uniforms: un, side: 2,
    vertexShader: `${GLSL} ${ABR} uniform vec3 uCentro; uniform float uGiro; uniform vec4 uBar; varying vec3 vW; varying vec2 vP; varying float vD;
    void main(){ float c=cos(uGiro),s=sin(uGiro); vec3 q=vec3(c*position.x+s*position.z,0.,-s*position.x+c*position.z)+vec3(uCentro.x,0.,uCentro.z);
      vP=q.xz; vD=length(position.xz); vec3 o=vec3(0.);
      if(uCapa>.5){ float ph,cc; ${olaGLSL(0, NV, o => `ph=${F(o.k)}*dot(vec2(${F(o.x)},${F(o.z)}),vP)-${F(o.w)}*uT+${F(o.f)}; cc=${F(o.q * o.a)}*cos(ph); o+=vec3(${F(o.x)}*cc,${F(o.a)}*sin(ph),${F(o.z)}*cc);`)}
        o*=exp(-vD*.0006)*abrigo(vP);
        vec2 r=vP-uBar.xy; float al=-dot(r,uBar.zw),la=dot(r,vec2(-uBar.w,uBar.z));            // estela en V
        float br=1.5+max(al+5.5,0.)*.30, e=(abs(la)-br)/.75; float ev=mix(1.,uVel,uJuego); o.y+=.24*ev*exp(-e*e)*smoothstep(-6.5,-3.,al)*exp(-max(al,0.)*mix(.035,.11,uJuego));
        o.y-=.16*ev*exp(-la*la*.35)*smoothstep(4.,6.,al)*exp(-max(al-5.,0.)*.12); }
      vW=q+o; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: `#include <packing>
    ${GLSL} ${ABR} uniform sampler2D tEspejo,tSombra,tEst; uniform vec3 uEst,uFp,uFpD; uniform vec4 uBancos[6],uMuelle; uniform mat4 uMEsp,uMS; uniform vec4 uBar; uniform vec3 uFoco,uFocoD,uLb[3],uLuna; varying vec3 vW; varying vec2 vP; varying float vD;
    float D(float nh,float a){a*=a;float d=nh*nh*(a-1.)+1.;return a/(3.1416*d*d);}
    void main(){
      vec3 V=cameraPosition-vW; float dist=length(V); V/=dist;
      if(uCapa<.5){ gl_FragColor=vec4(mix(vec3(.012,.075,.21),vec3(.03,.10,.24),smoothstep(60.,700.,dist)),1.); return; }
      vec3 n=vec3(0.,1.,0.); float jx=1.,jz=1.,jxz=0.,h=0.,ph,s,c,fa,wa;
      ${olaGLSL(0, 19, o => `ph=${F(o.k)}*dot(vec2(${F(o.x)},${F(o.z)}),vP)-${F(o.w)}*uT+${F(o.f)}; fa=1./(1.+pow(vD*${F(o.k * .0042)},2.)); s=sin(ph)*fa; c=cos(ph)*fa; wa=${F(o.k * o.a)};
        n.x-=${F(o.x)}*wa*c; n.z-=${F(o.z)}*wa*c; h+=${F(o.a)}*s; s*=wa*${F(o.q)}; jx-=${F(o.x * o.x)}*s*2.2; jz-=${F(o.z * o.z)}*s*2.2; jxz-=${F(o.x * o.z)}*s*2.2;`)}
      float abri=abrigo(vP); n.xz*=abri; h*=abri; jx=1.-(1.-jx)*abri; jz=1.-(1.-jz)*abri; jxz*=abri;
      vec4 r1=texture2D(uRuido,vP*.11+uT*vec2(.012,.02)),r2=texture2D(uRuido,vP*.37-uT*vec2(.03,.015)),r3=texture2D(uRuido,vP*1.3);
      n.xz+=((r1.rg-.5)*.09+(r2.gb-.5)*.10)/(1.+dist*.012);
      // anillos de lluvia
      if(uCapa>4.5&&dist<45.){ vec2 an=vec2(0.); for(int i=0;i<2;i++){ vec2 q=vP*(i==0?1.7:2.6)+float(i)*7.3,ce=floor(q); float a=h21(ce+float(i)*31.),t=fract(uT*1.25+a*9.); vec2 p=fract(q)-.5-(vec2(h21(ce+3.),h21(ce+9.+floor(uT*1.25+a*9.)))-.5)*.5; float l=length(p); an+=p/(l+.01)*sin((l-t*.42)*46.)*exp(-pow((l-t*.42)*17.,2.))*(1.-t); } n.xz+=an*.55*smoothstep(45.,12.,dist); }
      n=normalize(n);
      // espuma: crestas que se cierran, proa, estela y rompiente
      vec2 r=vP-uBar.xy; float al=-dot(r,uBar.zw),la=dot(r,vec2(-uBar.w,uBar.z)),ab=abs(la);
      float gr=r2.g*.6+r3.b*.55, ma=r1.g; float J=jx*jz-jxz*jxz; float cre=smoothstep(.80,.52,J+(gr-.55)*.35)*smoothstep(260.,40.,dist);
      float man=1.98*(1.-pow(clamp((-al-.0)/6.6,0.,1.),2.3)); float cas=smoothstep(.75,.0,ab-man-.05)*smoothstep(-7.2,-6.4,al)*smoothstep(6.9+(gr-.55)*2.,4.9,al);
      float ce=smoothstep(1.3+max(al-4.5,0.)*.06,.2,ab)*smoothstep(4.2,5.8,al)*exp(-max(al-5.,0.)*.045);
      float br=1.5+max(al+5.5,0.)*.30; float ve=smoothstep(1.5,.1,abs(ab-br+.25))*smoothstep(-6.8,-4.5,al)*exp(-max(al+2.,0.)*.055);
      vec2 qe=(vP-uEst.xy)/uEst.z+.5; float est=(qe.x>0.&&qe.y>0.&&qe.x<1.&&qe.y<1.)?texture2D(tEst,qe).r*uJuego:0.;
      float den=clamp(cre*.75+cas*1.1*mix(1.,uVel,uJuego)+(ce*1.15+ve*1.1)*(1.-uJuego)+est*1.2,0.,1.3);
      vec4 mz=mapa(vec3(vP.x,0.,vP.y)); den=max(den,smoothstep(.12,.7,mz.a+(ma-.5)*.5+.12*sin(uT*.8+vP.x*.2))*.8);
      float e1=texture2D(uRuido,vP*.17+vec2(uT*.015)).g,e2=texture2D(uRuido,vP*.46-uT*.02).b,e3=texture2D(uRuido,vP*1.35+uT*.03).r; float red=1.-abs(e2*2.-1.); // red de burbujas
      float enc=e1*.34+red*.36+e3*.30; float esp=smoothstep(.98-den*.62,1.30-den*.52,enc+.34*den); esp=clamp(esp,0.,1.);
      vec3 N=normalize(mix(n,vec3(0.,1.,0.),esp*.35)+vec3((r3.r-.5),0.,(r3.g-.5))*esp*.9);
      bool noc=uCapa>3.5; float nv=max(dot(n,V),0.02),Fr=.02+.98*pow(1.-nv,5.);
      vec3 cielo=noc?vec3(.006,.011,.022):vec3(.075,.12,.27), base=uCapa<2.5?mix(vec3(.018,.055,.15),vec3(.06,.12,.25),smoothstep(-.4,.7,h)):noc?vec3(.0015,.0045,.007):vec3(.006,.022,.045);
      vec3 col=base;
      if(uCapa<2.5){ vec3 H=normalize(uLuna+V); col+=cielo*(.25+.75*Fr)+vec3(.5,.6,.9)*pow(max(dot(n,H),0.),90.)*.5; col*=.75+.5*clamp(dot(n,uLuna),0.,1.); }
      else {
        vec4 pe=uMEsp*vec4(vW.x,0.,vW.z,1.); vec2 uv=pe.xy/pe.w; vec2 de=n.xz*vec2(.055,.16)*clamp(18./dist+.35,0.,1.3); 
        vec3 re=texture2D(tEspejo,clamp(uv+de,.002,.998)).rgb*.5+texture2D(tEspejo,clamp(uv+de*1.9+vec2(0.,.004),.002,.998)).rgb*.3+texture2D(tEspejo,clamp(uv+de*.4,.002,.998)).rgb*.2;
        col=mix(base,re,clamp(Fr*1.05+.03,0.,1.));
        float cr=smoothstep(.12,.75,h)*pow(1.-abs(dot(n,vec3(0.,1.,0.))),.6); col+=vec3(.01,.085,.06)*cr*(noc?.18+.5*uLuzB*exp(-length(r)*.09):1.);  // luz verdosa por las crestas
        vec3 H=normalize(uLuna+V); col+=vec3(.5,.6,.9)*pow(max(dot(n,H),0.),160.)*(noc?.12:.55);
      }
      // luz sobre la espuma y brillos de las lámparas
      vec3 lz=noc?vec3(.012,.018,.032):vec3(.32,.40,.66)*(.55+.6*clamp(dot(N,uLuna),0.,1.));
      if(noc){
        for(int i=0;i<3;i++){ vec3 l=uLb[i]-vW; float d2=dot(l,l),d=sqrt(d2); l/=d; float at=uLuzB*(i==1?.8:2.)/(1.+d2*.16)*smoothstep(30.,8.,d); lz+=CALIDO*max(dot(N,l),0.)*at*1.7; vec3 H=normalize(l+V); col+=CALIDO*D(max(dot(n,H),0.),.13)*at*.09; }
        vec3 l=uFoco-vW; float d2=dot(l,l),d=sqrt(d2); l/=d; float co=smoothstep(.70,.88,dot(-l,uFocoD)); 
        if(co>0.){ vec4 sm=uMS*vec4(vW,1.); sm.xyz/=sm.w; float so=0.; for(int i=0;i<4;i++){ vec2 o=(vec2(i&1,i>>1)-.5)*.0022; so+=step(sm.z-.0025,unpackRGBAToDepth(texture2D(tSombra,sm.xy+o))); } so*=.25;
          vec3 fo=vec3(1.,.80,.52)*uLuzB*co*so*46./(6.+d2); lz+=fo*max(dot(N,l),0.)*1.9; vec3 H=normalize(l+V); col+=fo*D(max(dot(n,H),0.),.16)*.12+fo*vec3(.01,.04,.035)*mix(.6,.12,uJuego); }
        if(uJuego>.5){ vec3 lp=uFp-vW; float dp=length(lp); lp/=dp; float cp=smoothstep(.955,.992,dot(-lp,uFpD))*uLuzB; vec3 fp=vec3(1.,.9,.7)*cp*60./(30.+dp*1.6); lz+=fp*max(lp.y+.12,0.)*2.2; vec3 H=normalize(lp+V); col+=fp*(D(max(dot(n,H),0.),.2)*.10+vec3(.002,.008,.008)*2.2); }
        lz+=CALIDO*mz.r*uLuzP*1.4; col+=CALIDO*mz.r*uLuzP*.012;
      }
      float bur=.72+.28*r3.b; col=mix(col,vec3(.86,.9,.92)*lz*bur,esp*.93);
      // ardora: el banco de peces enciende el plancton
      if(uJuego>.5){ for(int i=0;i<6;i++){ vec4 b=uBancos[i]; if(b.w<=0.) continue; float d=length(vP-b.xy); if(d>b.z*1.3) continue; float g=smoothstep(b.z*1.3,b.z*.2,d)*b.w; vec2 rem=vec2(cos(uT*.35+float(i)),sin(uT*.35+float(i)))*.6; float ch=smoothstep(.52,.82,texture2D(uRuido,vP*.21+rem*.12).b*.55+texture2D(uRuido,vP*.9-uT*.06).r*.5); col+=vec3(.015,.42,.46)*g*(.16+ch*1.5)*(noc?1.:.8); }
        float dm=length(vP-uMuelle.xy),an=smoothstep(1.1,.0,abs(dm-uMuelle.z))*(.6+.4*sin(uT*3.)); col+=vec3(.9,.55,.16)*an*uMuelle.w*.8; }
      if(!noc) col=mix(col,vec3(.055,.085,.2),smoothstep(250.,1500.,dist));
      else if(uCapa<4.5) col=mix(col,vec3(.006,.010,.02),smoothstep(300.,1500.,dist));
      gl_FragColor=vec4(col,1.); }`,
  });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o;
}

// Rociones de proa y salpicaduras: partículas sin estado, función del tiempo.
export function creaRocion() {
  const n = 900, a = new Float32Array(n * 4), p = new Float32Array(n * 3); for (let i = 0; i < n * 4; i++) a[i] = Math.random();
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aR', new THREE.BufferAttribute(a, 4));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uAlto: { value: 1000 }, uGolpe: { value: 0 }, uVel: MAR.uVel },
    vertexShader: `${GLSL} attribute vec4 aR; uniform float uAlto,uGolpe,uVel; varying float vA; void main(){ float vi=.7+aR.y*.7,t=fract(uT/vi+aR.x),T=t*vi,l=aR.z>.5?1.:-1.; float z0=mix(-6.2,-2.6,aR.w*aR.w); float bz=1.98*(1.-pow(clamp(-z0/6.6,0.,1.),2.3));
      vec3 q=vec3(l*(bz+.05),.15,z0); float f=.45+.55*uGolpe; q+=vec3(l*(1.2+2.2*aR.y),(1.6+3.2*fract(aR.x*17.))*f,1.6+fract(aR.w*31.)*1.5)*T; q.y-=4.9*T*T; vec4 mv=modelViewMatrix*vec4(q,1.); gl_Position=projectionMatrix*mv; vA=(1.-t)*smoothstep(0.,.1,t)*(uCapa<.5?0.:1.)*smoothstep(.15,.6,mix(1.,uVel,uJuego)); gl_PointSize=max(1.5,(.03+.07*fract(aR.z*53.)*(1.+t))*projectionMatrix[1][1]*uAlto/-mv.z); }`,
    fragmentShader: `${GLSL} varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.) discard; vec3 c=uCapa<3.5?vec3(.42,.5,.72):mix(vec3(.02,.03,.05),vec3(.95,.66,.36),uLuzB*.65); gl_FragColor=vec4(c,vA*(1.-r*r)*.6); }` });
  const o = new THREE.Points(g, m); o.frustumCulled = false; return o;
}
