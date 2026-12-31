// Cielo, lluvia, luz volumétrica, bloom y acabado de película.
import * as THREE from 'three';
import { U, GLSL } from './comun.js';
import { FARO } from './mundo.js';

export function creaCielo() {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...U },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `${GLSL} varying vec3 vD; void main(){ vec3 d=normalize(vD); float y=abs(d.y);
      if(uCapa<.5){ gl_FragColor=vec4(mix(vec3(.030,.050,.15),vec3(.012,.022,.085),smoothstep(0.,.5,y)),1.); return; }
      bool noc=uCapa>3.5; vec3 c=noc?mix(vec3(.010,.016,.028),vec3(.0022,.0042,.010),smoothstep(0.,.45,y)):mix(vec3(.060,.090,.21),vec3(.018,.030,.10),smoothstep(0.,.5,y));
      vec2 q=d.xz/(y+.13); float n=texture2D(uRuido,q*.045+uT*.0006).r*.6+texture2D(uRuido,q*.16-uT*.001).g*.4; float nb=smoothstep(.45,.8,n);
      c+=(noc?vec3(.008,.011,.017):vec3(.05,.06,.10))*nb*smoothstep(.0,.2,y); 
      vec2 g=vec2(atan(d.z,d.x)*110.,d.y*140.),ce=floor(g); float e=h21(ce); float es=step(.985,e)*smoothstep(.2,.0,length(fract(g)-.5))*(1.-nb)*smoothstep(.05,.25,y); c+=vec3(.7,.8,1.)*es*(noc?.28:.35)*(uCapa>4.5?.15:1.);
      if(noc) c+=vec3(.035,.018,.007)*uLuzP*exp(-y*9.)*smoothstep(.4,-.9,d.x);
      if(noc) c+=uJuego*vec3(.007,.013,.021)*(.35+smoothstep(.35,.0,y)); gl_FragColor=vec4(c,1.); }` });
  const o = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), m); o.frustumCulled = false; o.renderOrder = -10; return o;
}

export function creaLluvia() {
  const n = 5200, a = new Float32Array(n * 2 * 4), p = new Float32Array(n * 2 * 3); for (let i = 0; i < n; i++) { const r = [Math.random(), Math.random(), Math.random()]; a.set([...r, 0, ...r, 1], i * 8); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aR', new THREE.BufferAttribute(a, 4));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uCam: { value: new THREE.Vector3() }, uFoco: { value: new THREE.Vector3() }, uFocoD: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uDen: { value: 0 } },
    vertexShader: `${GLSL} attribute vec4 aR; uniform vec3 uCam,uFoco,uFocoD,uB; uniform float uDen; varying vec3 vC; void main(){ vec3 c=vec3(34.,22.,34.); vec3 v=vec3(-2.6,-13.,-1.6); vec3 q=aR.xyz*c+v*(1.+aR.x*.15)*uT; q=mod(q-uCam+c*.5,c)+uCam-c*.5; q+=v*aR.w*.045;
      vec3 l=q-uFoco; float d=length(l); float co=smoothstep(.70,.86,dot(l/d,uFocoD)); float e=length(q-uB); vec4 mz=mapa(q);
      vC=vec3(1.,.8,.52)*uLuzB*(co*26./(6.+d*d)+1.1/(2.+e*e*.35))+vec3(.012,.017,.024)*(1.+uJuego)+CALIDO*mz.r*uLuzP*.25; vC*=mix(.55,.3,uJuego)*smoothstep(1.2+uDen*1.8,4.+uDen*2.,length(q-uCam)); gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`,
    fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.); }' });
  const o = new THREE.LineSegments(g, m); o.frustumCulled = false; return o;
}

const VS = 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }';
export class Post {
  constructor(r) {
    this.r = r; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.es = new THREE.Scene(); this.es.add(this.q);
    const M = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false }), V = v => ({ value: v });
    this.mBr = M(`varying vec2 vU; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=vec3(0.); float w=0.; for(int i=0;i<4;i++){ vec3 s=min(texture2D(t,vU+(vec2(i&1,i>>1)-.5)*px*2.).rgb,vec3(14.)); float l=max(s.r,max(s.g,s.b)); float k=smoothstep(.55,1.5,l)/(1.+l*.15); c+=s*k; w+=1.; } gl_FragColor=vec4(c/w,1.); }`, { t: V(null), px: V(new THREE.Vector2()) });
    this.mBl = M(`varying vec2 vU; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=texture2D(t,vU).rgb*.227; c+=(texture2D(t,vU+d*1.385).rgb+texture2D(t,vU-d*1.385).rgb)*.316; c+=(texture2D(t,vU+d*3.231).rgb+texture2D(t,vU-d*3.231).rgb)*.0703; gl_FragColor=vec4(c,1.); }`, { t: V(null), d: V(new THREE.Vector2()) });
    this.mVo = M(`#include <packing>
      ${GLSL} varying vec2 vU; uniform sampler2D tDep,tSombra; uniform mat4 uInv,uMS; uniform vec3 uCam,uFoco,uFocoD,uFaro,uB; uniform float uSem;
      float hg(float c,float g){ return (1.-g*g)/pow(1.+g*g-2.*g*c,1.5)*.0796; }
      void main(){ float z=texture2D(tDep,vU).r; vec4 w=uInv*vec4(vU*2.-1.,z*2.-1.,1.); w/=w.w; vec3 d=w.xyz-uCam; float L=length(d); d/=L; L=min(L,1400.);
        float dn=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uSem); vec3 S=vec3(0.);
        float T=exp(-L*mix(.0021,.0015,uJuego));                                                                   // lo que deja pasar la niebla
        S+=vec3(.010,.019,.027)*(1.-T);
        // foco de cubierta: pasos cortos, con el mapa de sombras del barco
        if(uLuzB>0.){ float a=3.,b=min(L,42.),p=(b-a)/float(NF); if(p>0.) for(int i=0;i<NF;i++){ vec3 q=uCam+d*(a+(float(i)+dn)*p),l=q-uFoco; float r2=dot(l,l),r=sqrt(r2); l/=r; float co=smoothstep(.70,.80,dot(l,uFocoD)); 
            if(co>0.){ vec4 s=uMS*vec4(q,1.); s.xyz/=s.w; float so=step(s.z-.003,unpackRGBAToDepth(texture2D(tSombra,s.xy))); float n=.55+.9*texture2D(uRuido,q.xz*.05+vec2(uT*.02,q.y*.05)).g; S+=vec3(1.,.78,.48)*uLuzB*co*so*n*p*.085*hg(dot(l,-d),.45)/(1.+r2*.05); }
            float e=dot(q-uB,q-uB); S+=vec3(1.,.6,.27)*uLuzB*p*.0007/(1.+e*.045); } }
        // resplandor de las farolas en la niebla baja
        if(uLuzP>0.){ float a=30.,b=min(L,420.),p=(b-a)/float(NR); if(p>0.) for(int i=0;i<NR;i++){ float t=a+(float(i)+dn)*p; vec3 q=uCam+d*t; vec4 mz=mapa(q); S+=CALIDO*mz.r*exp(-max(q.y-mz.g*64.-3.,0.)*.12)*p*.0016*uLuzP*exp(-t*.0021); } }
        // haz del faro: cuatro destellos cada 24 s = cuatro lentes a 60 grados que giran 15 grados por segundo
        if(uLuzF>0.) for(int k=0;k<4;k++){ float an=uT*.2618+float(k)*1.0472; vec3 ax=vec3(cos(an),-.004,sin(an)),nk=vec3(-sin(an),0.,cos(an)); // cada haz se recorre solo cerca de su plano
            float de=dot(d,nk),s=de<0.?-1.:1.; de=s*max(abs(de),.035); float tc=dot(uFaro-uCam,nk)/de; float rc=max(dot(uCam+d*tc-uFaro,ax),0.); float an2=min((.10*rc+1.2)/abs(de),220.);
            float a=max(tc-an2,1.),b=min(tc+an2,L),p=(b-a)/float(NH); if(p<=0.) continue;
            for(int i=0;i<NH;i++){ float t=a+(float(i)+.25+dn*.5)*p; vec3 q=uCam+d*t,l=q-uFaro; float r=length(l),x=dot(l,ax); if(x<=0.) continue; float lat=dot(l,nk),el=l.y+.004*x; float sa=.040*x+.45,se=.026*x+.45;
              float f=exp(-lat*lat/(sa*sa)-el*el/(se*se)); if(f<.004) continue; l/=r;
              float so=1.; for(int m=1;m<5;m++){ vec3 o=mix(uFaro,q,float(m)*.22); if(r*float(m)*.22>9.) so*=smoothstep(-2.5,1.,o.y-mapa(o).b*64.); }
              float n=.45+1.1*texture2D(uRuido,q.xz*.012+vec2(uT*.01,q.y*.02)).r; S+=vec3(1.,.93,.76)*uLuzF*f*so*n*p*(.026+.17*hg(dot(l,-d),.62))*exp(-t*.0021)/(1.+r*.0065); } }
        gl_FragColor=vec4(S,T); }`, { ...U, tDep: V(null), tSombra: V(null), uInv: V(new THREE.Matrix4()), uMS: V(new THREE.Matrix4()), uCam: V(new THREE.Vector3()), uFoco: V(new THREE.Vector3()), uFocoD: V(new THREE.Vector3()), uFaro: V(FARO), uB: V(new THREE.Vector3()), uSem: V(0) }); this.pasos(false);
    this.mFi = M(`${GLSL} varying vec2 vU; uniform sampler2D tE,tD,tV,tB0,tB1,tB2,tS; uniform vec2 px,uNF; uniform float uSal,uAsp,uFund,uMoja;
      float lin(vec2 u){ float z=texture2D(tD,u).r*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x)); }
      vec3 toma(vec2 u){ vec3 c=texture2D(tE,u).rgb; if(uCapa>4.5){ vec4 v=texture2D(tV,u); c=c*v.a+v.rgb; } return c; }
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      vec3 srgb(vec3 c){ return mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c)); }
      void main(){ vec2 u=vU; float gota=0.,velo=0.;
        if(uCapa>5.5){ // gotas en la lente
          for(int k=0;k<3;k++){ float e=k==0?4.:k==1?7.:12.; vec2 g=vec2(u.x*uAsp,u.y)*e*1.5; float cx=floor(g.x); g.y+=uT*(k==2?0.:.045*(1.+h21(vec2(cx,k)))) *step(.6,h21(vec2(cx,float(k)+4.)))*e*.3; vec2 ce=floor(g); float a=h21(ce+float(k)*17.); if(a>(k==2?.86:.80)+uJuego*(.15-uMoja*.17)-uSal*.25){ vec2 p=fract(g)-.5-(vec2(h21(ce+5.),h21(ce+8.))-.5)*.5; float R=.10+.17*h21(ce+2.); p.y*=p.y>0.?.72:1.; float l=length(p); float m=smoothstep(R,R*.6,l); u-=p/e*m*1.25*(1.-l/R*.3); gota=max(gota,m); } }
          // la ola que salpica la cámara: lámina de agua que escurre
          if(uSal>0.){ vec2 q=vec2(vU.x*uAsp*1.6,vU.y*.7+(1.-uSal)*1.1); vec4 r=texture2D(uRuido,q*.55),r2=texture2D(uRuido,q*1.7); float b=smoothstep(.35,.75,r.r*.6+r2.g*.4)*uSal; u+=(vec2(r.g,r2.b)-.5)*.11*b; velo=b*uSal*.7; } }
        vec3 c;
        if(uCapa>5.5){ float z=lin(u),coc=clamp(smoothstep(32.,190.,z)*2.6+smoothstep(9.,4.,z)*3.,0.,3.5)+gota*2.+velo*5.; coc*=.00075*(1.-uJuego*.85); c=toma(u); float w=1.; for(int i=0;i<12;i++){ float a=float(i)*2.39996,r=sqrt((float(i)+.5)/12.); vec2 o=u+vec2(cos(a)/uAsp,sin(a))*r*coc; float zo=lin(o); float k=zo>z-6.||coc<.0001?1.:.15; c+=min(toma(o),vec3(6.))*k; w+=k; } c/=w; }
        else c=toma(u);
        if(uCapa>3.5){ vec3 b=texture2D(tB0,u).rgb*.42+texture2D(tB1,u).rgb*.38+texture2D(tB2,u).rgb*.42; c+=b*(uCapa>5.5?.44:uCapa>4.5?.58:.5); }
        if(uCapa>5.5){ c+=texture2D(tS,u).rgb*vec3(.55,.75,1.)*.30; c+=velo*vec3(.035,.038,.036)*(.6+uLuzB); c+=gota*.012;
          vec2 q=vU-.5; c*=mix(1.,smoothstep(.95,.22,length(q*vec2(1.05,.92))),.72);
          c=aces(c*1.2); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(c,c*vec3(.72,1.04,1.08)+vec3(0.,.006,.010),smoothstep(.38,.0,l)); c=mix(c,c*vec3(1.09,1.,.84),smoothstep(.25,.85,l)); c=mix(vec3(l),c,1.06);
          c=srgb(c); c=mix(c,c*c*(3.-2.*c),.32); float n=h21(floor(vU/px*.75)+fract(uT)*71.)-.5; c+=n*mix(.045,.022,uJuego)*(1.-l*.6); }
        else { if(uCapa>3.5) c=mix(c,1.-exp(-c*1.15),smoothstep(.3,1.,max(c.r,max(c.g,c.b)))); c=srgb(clamp(c,0.,1.)); c+=(h21(gl_FragCoord.xy)-.5)/255.; }
        gl_FragColor=vec4(c*uFund,1.); }`, { ...U, tE: V(null), tD: V(null), tV: V(null), tB0: V(null), tB1: V(null), tB2: V(null), tS: V(null), px: V(new THREE.Vector2()), uNF: V(new THREE.Vector2()), uSal: V(0), uAsp: V(.56), uFund: V(1), uMoja: V(0) });
  }
  pasos(ligero) { this.ligero = ligero; this.w = 0; this.mVo.defines = ligero ? { NF: 11, NR: 8, NH: 8 } : { NF: 20, NR: 16, NH: 14 }; this.mVo.needsUpdate = true; }
  tam(w, h) {
    if (this.w === w && this.h === h) return; this.w = w; this.h = h; Object.values(this.rt || {}).forEach(t => t.dispose());
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }, R = k => new THREE.WebGLRenderTarget(Math.max(4, w / k | 0), Math.max(4, h / k | 0), o);
    const e = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, samples: this.ligero ? 2 : 4 }); e.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    const ek = Math.min(1, 720 / h) * (this.ligero ? .6 : .8), esp = new THREE.WebGLRenderTarget(w * ek | 0, h * ek | 0, { ...o, depthBuffer: true });
    this.rt = { e, esp, v: R(3), a0: R(4), b0: R(4), a1: R(10), b1: R(10), a2: R(28), b2: R(28), s1: R(8), s2: R(8) };
  }
  pasa(m, a) { this.q.material = m; this.r.setRenderTarget(a); this.r.render(this.es, this.cam); }
  dif(src, a, b, dx, dy, n = 1) { for (let i = 0; i < n; i++) { this.mBl.uniforms.t.value = i ? b.texture : src; this.mBl.uniforms.d.value.set(dx / a.width, 0); this.pasa(this.mBl, a); this.mBl.uniforms.t.value = a.texture; this.mBl.uniforms.d.value.set(0, dy / a.height); this.pasa(this.mBl, b); } }
  fin(cam) {
    const { rt } = this, c = U.uCapa.value, f = this.mFi.uniforms;
    if (c > 4.5) { const v = this.mVo.uniforms; v.tDep.value = rt.e.depthTexture; v.uInv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); v.uCam.value.copy(cam.position); this.pasa(this.mVo, rt.v); }
    if (c > 3.5) {
      this.mBr.uniforms.t.value = rt.e.texture; this.mBr.uniforms.px.value.set(1 / this.w, 1 / this.h); this.pasa(this.mBr, rt.a0);
      if (c > 5.5) { this.mBl.uniforms.t.value = rt.a0.texture; for (const [s, d, k] of [[rt.a0, rt.s1, 2.2], [rt.s1, rt.s2, 5], [rt.s2, rt.s1, 9], [rt.s1, rt.s2, 13]]) { this.mBl.uniforms.t.value = s.texture; this.mBl.uniforms.d.value.set(k / d.width, 0); this.pasa(this.mBl, d); } }
      this.dif(rt.a0.texture, rt.a1, rt.b1, 1, 1, 2); this.dif(rt.b1.texture, rt.a2, rt.b2, 1, 1, 2);
      this.mBl.uniforms.t.value = rt.a0.texture; this.mBl.uniforms.d.value.set(1 / rt.b0.width, .7 / rt.b0.height); this.pasa(this.mBl, rt.b0);
    }
    f.tE.value = rt.e.texture; f.tD.value = rt.e.depthTexture; f.tV.value = rt.v.texture; f.tB0.value = rt.b0.texture; f.tB1.value = rt.b1.texture; f.tB2.value = rt.b2.texture; f.tS.value = rt.s2.texture;
    f.px.value.set(1 / this.w, 1 / this.h); f.uNF.value.set(cam.near, cam.far); f.uAsp.value = this.w / this.h; this.pasa(this.mFi, null);
  }
}
