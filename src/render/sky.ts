// Full-screen sky: three-stop gradient + sun glow, drawn first (no depth). Far city layers come in M2.
import * as THREE from 'three';

export class Sky {
  mesh: THREE.Mesh;
  u = {
    uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uBot: { value: new THREE.Color() },
    uSun: { value: new THREE.Color() }, uSunPos: { value: new THREE.Vector2(0.3, 0.4) }, uAspect: { value: 1 }, uExposure: { value: 1 },
  };
  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const m = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: this.u, depthTest: false, depthWrite: false,
      vertexShader: `out vec2 vP; void main(){ vP = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.9999, 1.0); }`,
      fragmentShader: `precision highp float; out highp vec4 oC; in vec2 vP; uniform vec3 uTop, uMid, uBot, uSun; uniform vec2 uSunPos; uniform float uAspect, uExposure;
        vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
        void main(){
          float y = vP.y;
          vec3 c = y < 0.45 ? mix(uBot, uMid, smoothstep(0.0, 0.45, y)) : mix(uMid, uTop, smoothstep(0.45, 1.0, y));
          vec2 d = (vP - uSunPos) * vec2(uAspect, 1.0); float r = length(d);
          c += uSun * (exp(-r * 9.0) * 1.2 + exp(-r * 2.5) * 0.25);
          c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0 * 2.0;
          oC = vec4(pow(aces(c * uExposure), vec3(1.0 / 2.2)), 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = -10;
  }
}
