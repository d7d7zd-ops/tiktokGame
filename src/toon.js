// 全局材质：软糖玩具质感（顶点色 + 程序化玻璃反光 + 根部 AO + 边缘光 + 遮挡透视）
import * as THREE from 'three';

export const HOLE_STENCIL = 1;

// 所有材质共享的 uniform
export const U = {
  uTime: { value: 0 },
  uRing: { value: new THREE.Vector4(0, 0, 400, 0) }, // 安全区 圆心 xz、半径、是否启用
  uFocus: { value: new THREE.Vector4(0, 0, 0, 0) }, // 屏幕像素 xy、像素半径、视线深度：镜头目标前方的高楼会被打孔透视
};

const NOISE = /* glsl */`
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
`;

// aKind: 0 普通 1 可染色 2 玻璃 3 自发光 4 草 5 沙 6 地砖 7 水
export function toyMaterial({ ground = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0 });
  if (ground) {
    m.stencilWrite = true;
    m.stencilRef = HOLE_STENCIL;
    m.stencilFunc = THREE.NotEqualStencilFunc;
    m.roughness = 0.95;
  }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 aColor; attribute float aKind;
        #ifdef USE_INSTANCING
          attribute vec3 aTint;
        #endif
        varying vec3 vCol; varying float vKind; varying vec3 vW; varying vec3 vWN; varying float vKeep;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp_=vec4(transformed,1.); vec3 wn_=objectNormal; vCol=aColor; vKind=aKind; vKeep=1.;
        #ifdef USE_INSTANCING
          wp_=instanceMatrix*wp_; wn_=mat3(instanceMatrix)*wn_;
          vKeep=step(7.,aTint.r); if(aKind>.5&&aKind<1.5) vCol=aColor*(aTint-vec3(vKeep*8.,0.,0.));
        #endif
        vW=(modelMatrix*wp_).xyz; vec3 wm_=mat3(modelMatrix)*wn_; vWN=wm_/max(length(wm_),1e-4);`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vCol; varying float vKind; varying vec3 vW; varying vec3 vWN; varying float vKeep;
        uniform float uTime; uniform vec4 uFocus,uRing; ${NOISE}
        float bayer(vec2 p){ ivec2 q=ivec2(mod(p,4.)); int i=q.x+q.y*4;
          int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[i])+.5)/16.; }`)
      .replace('#include <clipping_planes_fragment>', ground ? '' : `
        if(vKeep<.5 && uFocus.z>0. && vW.y>5. && vViewPosition.z<uFocus.w){
          float k=smoothstep(uFocus.z*1.25,uFocus.z*.75,distance(gl_FragCoord.xy,uFocus.xy))
                 *smoothstep(5.,8.,vW.y);
          if(k*.86>bayer(gl_FragCoord.xy)) discard;
        }`)
      .replace('#include <color_fragment>', `
        diffuseColor.rgb*=vCol; int kd=int(vKind+.5); float glow=0.;
        if(kd==2){ // 卡通玻璃：天空渐变 + 斜向高光条
          float d=dot(vW,vec3(.55,.62,-.4));
          float st=smoothstep(.62,.66,fract(d*.16))-smoothstep(.86,.9,fract(d*.16));
          st+=smoothstep(.45,.49,fract(d*.16))-smoothstep(.53,.57,fract(d*.16));
          diffuseColor.rgb=mix(diffuseColor.rgb*.92,vec3(.78,.95,1.),st*.42+clamp(vW.y/60.,0.,.35));
        } else if(kd==3){ glow=1.; }
        ${ground ? `
        if(kd==4){ // 双色草地 + 小草簇
          float n=vnoise(vW.xz*.16)+.35*vnoise(vW.xz*.7);
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.22,1.14,.8),smoothstep(.62,.66,n));
          vec2 c=floor(vW.xz*1.1), f=fract(vW.xz*1.1)-.5; f-=(vec2(h21(c),h21(c+7.))-.5)*.6;
          diffuseColor.rgb*=1.-.13*step(.7,h21(c+3.))*(1.-smoothstep(.1,.13,length(f*vec2(1.,1.8))));
        } else if(kd==5){
          float n=vnoise(vW.xz*.22);
          diffuseColor.rgb*=mix(1.,.94,smoothstep(.5,.54,n));
          diffuseColor.rgb*=1.-.1*step(.86,h21(floor(vW.xz*1.6)));
        } else if(kd==6){ // 地砖
          vec2 g=vW.xz/1.5; vec2 f=abs(fract(g)-.5); vec2 w=fwidth(g);
          float l=max(smoothstep(.5-.03-w.x,.5-.03,f.x),smoothstep(.5-.03-w.y,.5-.03,f.y));
          float far=clamp(1.-max(w.x,w.y)*2.5,0.,1.);
          diffuseColor.rgb*=1.-.13*l*far; diffuseColor.rgb*=1.-.05*step(.6,h21(floor(g+.0)))*far;
        } else if(kd==7){
          float n=vnoise(vW.xz*.9+vec2(uTime*.5,uTime*.3))+vnoise(vW.xz*.9-vec2(uTime*.4,-uTime*.2)+9.);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.85,1.,1.),(smoothstep(1.16,1.2,n)-smoothstep(1.28,1.32,n))*.7);
        }` : `
        else if(kd==7){ diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),step(.7,vnoise(vec2(vW.x*3.+vW.z*3.,vW.y*2.+uTime*5.)))*.6); }
        // 根部 AO：往紫色压，不压成脏灰
        if(vW.y>-.2){ float ao=smoothstep(-.4,2.6,vW.y); diffuseColor.rgb*=mix(vec3(.66,.6,.78),vec3(1.),ao); }`}`)
      .replace('#include <opaque_fragment>', `
        outgoingLight+=diffuseColor.rgb*glow*.9;
        ${ground ? '' : `
        float fr=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.); fr=fr*fr*fr;
        outgoingLight+=vec3(.75,.85,1.)*fr*.22*clamp(vWN.y+.6,0.,1.);
        // 掉进洞里逐渐没入黑暗
        outgoingLight=mix(outgoingLight,vec3(.035,.012,.09),smoothstep(-.2,-9.,vW.y));`}
        if(uRing.w>.5){ float q=distance(vW.xz,uRing.xy)-uRing.z; float o=smoothstep(-.2,.6,q); vec3 gc=vec3(dot(outgoingLight,vec3(.3,.59,.11))); outgoingLight=mix(outgoingLight,gc*vec3(.78,.42,1.15)+vec3(.05,.0,.1),o*.78); ${ground ? 'outgoingLight+=vec3(1.,.25,.8)*(1.-smoothstep(0.,1.6,abs(q)))*.8;' : ''} }
        outgoingLight=min(max(outgoingLight,vec3(0.)),vec3(40.));
        #include <opaque_fragment>`);
  };
  return m;
}

// 海面：以圆角矩形距离场画浅滩、泡沫线
export function seaMaterial(half, radius) {
  const m = new THREE.ShaderMaterial({
    uniforms: { ...U, uHalf: { value: half }, uR: { value: radius }, uFog: { value: new THREE.Color('#bfe9f5') } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: /* glsl */`
      varying vec3 vW; uniform float uTime,uHalf,uR; uniform vec4 uRing; uniform vec3 uFog; ${NOISE}
      float sd(vec2 p){ vec2 q=abs(p)-uHalf+uR; return length(max(q,0.))+min(max(q.x,q.y),0.)-uR; }
      void main(){
        float d=sd(vW.xz); float n=vnoise(vW.xz*.09+uTime*.12);
        float e=d+(n-.5)*5.;
        vec3 c=mix(vec3(.20,.80,.78),vec3(.03,.50,.72),smoothstep(0.,16.,e));
        c=mix(c,vec3(.015,.33,.62),smoothstep(20.,75.,e));
        float w=1.3+sin(uTime*.9)*1.1;
        c=mix(c,vec3(1.),1.-smoothstep(w,w+.35,e));
        float w2=6.5+sin(uTime*.9-1.2)*1.4;
        c=mix(c,vec3(.75,1.,.98),(smoothstep(w2-.5,w2-.2,e)-smoothstep(w2+.1,w2+.5,e))*.65);
        float s=vnoise(vW.xz*vec2(.12,.3)+vec2(uTime*.25,0.))+.5*vnoise(vW.xz*vec2(.3,.6)-uTime*.2);
        c+=vec3(.10,.14,.13)*(smoothstep(1.02,1.05,s)-smoothstep(1.13,1.16,s))*smoothstep(8.,14.,e);
        if(uRing.w>.5) c=mix(c,vec3(dot(c,vec3(.3,.59,.11)))*vec3(.7,.45,1.1),smoothstep(0.,1.,distance(vW.xz,uRing.xy)-uRing.z)*.7);
        float dist=distance(cameraPosition,vW);
        gl_FragColor=vec4(mix(c,uFog,smoothstep(260.,800.,dist)),1.);
      }`,
  });
  m.stencilWrite = true; m.stencilRef = HOLE_STENCIL; m.stencilFunc = THREE.NotEqualStencilFunc;
  return m;
}
