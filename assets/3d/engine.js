/* TopHelpers 3D: a small WebGL2 renderer for the brand models. No libraries.
   models.js holds the meshes (deflated) and the logo atlas, so everything also works from file://. */
(() => {
  'use strict';
  const RAW = window.TH3D;
  const TH = window.TH3 = { supported: !!(RAW && window.WebGL2RenderingContext && window.DecompressionStream) };
  if (!TH.supported) return;

  /* ---------- maths (column-major, z is up) ---------- */
  const { sin, cos, tan, PI, min, max, hypot, abs, floor, round, sqrt } = Math;
  const clamp = (v, a, b) => min(b, max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mul = (a, b) => {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  };
  const persp = (fov, asp, n, f, sx = 0, sy = 0) => { const k = 1 / tan(fov / 2); return new Float32Array([k / asp, 0, 0, 0, 0, k, 0, 0, -sx, -sy, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); };
  const ortho = (w, h, n, f) => new Float32Array([1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]);
  const norm = (v) => { const l = hypot(...v) || 1; return v.map((x) => x / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const look = (e, t, u = [0, 0, 1]) => {
    const f = norm([t[0] - e[0], t[1] - e[1], t[2] - e[2]]), r = norm(cross(f, u)), v = cross(r, f);
    return new Float32Array([r[0], v[0], -f[0], 0, r[1], v[1], -f[1], 0, r[2], v[2], -f[2], 0, -dot(r, e), -dot(v, e), dot(f, e), 1]);
  };
  /* camera orbiting a target: yaw 45 deg looks from +x -y, like every model on the page */
  const orbit = ({ t = [0, 0, 0], yaw = PI / 4, pitch = .6, dist = 60, fov = .4, asp = 1, sx = 0, sy = 0 }) => {
    const eye = [t[0] + dist * cos(pitch) * sin(yaw), t[1] - dist * cos(pitch) * cos(yaw), t[2] + dist * sin(pitch)];
    return { eye, vp: mul(persp(fov, asp, max(.5, dist * .12), dist * 4 + 60, sx, sy), look(eye, t)) };
  };
  const project = (vp, p) => { const w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15]; return [(vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12]) / w * .5 + .5, .5 - (vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13]) / w * .5, w]; };
  const lin = (c) => (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
  const hex = (h) => [0, 2, 4].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255));
  const rng = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  /* ---------- palette: the names used by the models, plus the ground ---------- */
  const NAMES = [...RAW.names, 'road', 'mark', 'water', 'sand', 'curb'];
  const HEX = [...RAW.pal, 'D3E1F6', 'FFFFFF', '8DB8F5', 'F6EAF6', 'FFFFFF'];
  const C = Object.fromEntries(NAMES.map((n, i) => [n, hex(HEX[i])]));
  const ID = Object.fromEntries(NAMES.map((n, i) => [n, i]));
  const PALETTE = new Float32Array(32 * 3); NAMES.forEach((n, i) => PALETTE.set(C[n], i * 3));

  /* ---------- models ---------- */
  const MODELS = {};
  TH.ready = (async () => {
    const bin = Uint8Array.from(atob(RAW.z), (c) => c.charCodeAt(0));
    const buf = new Uint8Array(await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    let o = 0;
    const r16 = (n, A) => { const a = new A(n); let v = 0; for (let i = 0; i < n; i++) { v = v + buf[o + i] + (buf[o + n + i] << 8) & 65535; a[i] = v; } o += n * 2; return a; };
    const r8 = (n) => { const a = new Uint8Array(n); let v = 0; for (let i = 0; i < n; i++) { v = v + buf[o + i] & 255; a[i] = v; } o += n; return a; };
    for (const [name, [nv, ni, scale, lo, hi]] of Object.entries(RAW.m)) {
      const p = [r16(nv, Int16Array), r16(nv, Int16Array), r16(nv, Int16Array)], c = r8(nv), a = r8(nv), n = [r8(nv), r8(nv), r8(nv)], idx = r16(ni, Uint16Array);
      const s = new Int16Array(nv * 6), b = new Uint8Array(s.buffer);
      for (let i = 0; i < nv; i++) { s[i * 6] = p[0][i]; s[i * 6 + 1] = p[1][i]; s[i * 6 + 2] = p[2][i]; b[i * 12 + 6] = c[i]; b[i * 12 + 7] = a[i]; b[i * 12 + 8] = n[0][i]; b[i * 12 + 9] = n[1][i]; b[i * 12 + 10] = n[2][i]; }
      MODELS[name] = { vb: b, ib: idx, q: 1 / scale, lo, hi };
    }
    RAW.z = null;
    const img = new Image(); img.src = RAW.atlas; await img.decode(); RAW.atlas = null;
    try { TH.atlas = await createImageBitmap(img, { premultiplyAlpha: 'none' }); } catch { TH.atlas = img; }      // ready to upload, nothing left to decode
  })();

  /* a mesh built in code (ground, map pieces), in the same vertex format */
  class Build {
    constructor(q = 1 / 256) { this.q = q; this.v = []; this.i = []; }
    vert(p, n, c, a = 255) { const k = 1 / this.q; this.v.push([round(p[0] * k), round(p[1] * k), round(p[2] * k), c, a, round(n[0] * 127), round(n[1] * 127), round(n[2] * 127)]); return this.v.length - 1; }
    poly(pts, z, c, n = [0, 0, 1]) { const b = pts.map((p) => this.vert([p[0], p[1], z], n, c)); for (let k = 1; k < b.length - 1; k++) this.i.push(b[0], b[k], b[k + 1]); }
    wall(pts, z0, z1, c) {
      const N = pts.length, nor = pts.map((p, k) => { const a = pts[(k + N - 1) % N], b = pts[(k + 1) % N]; return norm([b[1] - a[1], a[0] - b[0], 0]); });
      const r = pts.map((p, k) => [this.vert([p[0], p[1], z0], nor[k], c), this.vert([p[0], p[1], z1], nor[k], c)]);
      r.forEach((a, k) => { const b = r[(k + 1) % N]; this.i.push(a[0], b[0], b[1], a[0], b[1], a[1]); });
    }
    /* any simple outline, concave too: ears are cut off one by one */
    fill(pts, z, c) {
      const b = pts.map((p) => this.vert([p[0], p[1], z], [0, 0, 1], c)), x = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]), I = pts.map((_, i) => i);
      for (let g = 0; I.length > 2 && g < 4000; g++) {
        const n = I.length, k = g % n, i = I[(k + n - 1) % n], j = I[k], l = I[(k + 1) % n], A = pts[i], P = pts[j], Q = pts[l]; if (x(A, P, Q) <= 1e-9) continue;
        if (I.some((m) => { const V = pts[m]; return V !== A && V !== P && V !== Q && x(A, P, V) >= 0 && x(P, Q, V) >= 0 && x(Q, A, V) >= 0; })) continue; this.i.push(b[i], b[j], b[l]); I.splice(k, 1);
      }
    }
    /* hard-edged extrusion of any outline; made counter-clockwise first */
    shape(pts, z0, z1, top, side = top) {
      let a = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; }); const P = a < 0 ? [...pts].reverse() : pts;
      P.forEach((p, i) => { const q = P[(i + 1) % P.length], n = norm([q[1] - p[1], p[0] - q[0], 0]), v = [this.vert([p[0], p[1], z0], n, side, 175), this.vert([q[0], q[1], z0], n, side, 175), this.vert([q[0], q[1], z1], n, side), this.vert([p[0], p[1], z1], n, side)]; this.i.push(v[0], v[1], v[2], v[0], v[2], v[3]); });
      this.fill(P, z1, top);
    }
    facet(p, c) { const u = p[1].map((v, i) => v - p[0][i]), w = p[2].map((v, i) => v - p[0][i]), n = norm(cross(u, w)), b = p.map((v) => this.vert(v, n, c)); for (let k = 1; k < b.length - 1; k++) this.i.push(b[0], b[k], b[k + 1]); }
    slab(pts, z0, z1, top, side = top) { this.wall(pts, z0, z1, side); this.poly(pts, z1, top); }
    rect(x0, y0, x1, y1, z, c) { this.poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z, c); }
    done(name) {
      const s = new Int16Array(this.v.length * 6), b = new Uint8Array(s.buffer);
      this.v.forEach((v, i) => { s[i * 6] = v[0]; s[i * 6 + 1] = v[1]; s[i * 6 + 2] = v[2]; b[i * 12 + 6] = v[3]; b[i * 12 + 7] = v[4]; b[i * 12 + 8] = v[5]; b[i * 12 + 9] = v[6]; b[i * 12 + 10] = v[7]; });
      return { name, vb: b, ib: this.v.length > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), q: this.q };
    }
  }
  const rrect = (x, y, hw, hh, r, n = 5) => { const o = []; [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sy], k) => { for (let i = 0; i <= n; i++) { const a = PI / 2 * (k + i / n); o.push([x + sx * (hw - r) + r * cos(a), y + sy * (hh - r) + r * sin(a)]); } }); return o; };

  /* ---------- shaders ---------- */
  const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DShadow;\n';
  const VS = `${HEAD}
layout(location=0) in vec3 aP;layout(location=1) in vec2 aC;layout(location=2) in vec3 aN;
layout(location=3) in vec4 iA;layout(location=4) in vec4 iB;layout(location=5) in vec4 iC;layout(location=6) in vec4 iD;
uniform mat4 uVP;uniform float uQ,uT;uniform vec2 uSw;uniform vec3 uPal[32];
out vec3 vW,vN,vC;out float vA;flat out int vK;
void main(){
  float k=iD.w<0.?1.:clamp((uT-iD.w)/.95,0.,1.),b=k-1.;               // grow out of the ground, with a small overshoot
  vec3 p=aP*uQ*vec3(vec2(mix(.7,1.,k)),1.+b*b*(2.2*b+1.2))*step(.001,k);
  p.xy+=uSw.x*p.z*p.z*vec2(sin(uSw.y+iA.w*.35+iB.w*.2),cos(uSw.y*.83+iB.w*.3));
  vW=vec3(dot(iA,vec4(p,1.)),dot(iB,vec4(p,1.)),dot(iC,vec4(p,1.)));
  vN=vec3(dot(iA.xyz,aN),dot(iB.xyz,aN),dot(iC.xyz,aN));
  vK=int(aC.x+.5);vC=vK==0?iD.rgb:vK==1?iD.rgb*.62:uPal[vK];vA=aC.y/255.;
  gl_Position=uVP*vec4(vW,1.);
}`;
  const LIGHT = `
uniform vec3 uEye,uSun;uniform sampler2DShadow uSh;uniform mat4 uL;uniform vec3 uShp;   // texel, spread, bias
uniform sampler2D uHt;uniform vec4 uHr;uniform float uAO;
uniform vec4 uFog;uniform vec2 uDir;uniform float uAl;                                      // focus xy, start, end ; view direction ; overall alpha
float shade(vec3 w,vec3 n){
  vec3 q=(uL*vec4(w+n*uShp.z,1.)).xyz*.5+.5;if(q.z>1.||min(q.x,q.y)<0.||max(q.x,q.y)>1.)return 1.;
  vec2 e=uShp.xx*uShp.y;float s=texture(uSh,q)+texture(uSh,vec3(q.xy+vec2(2.,2.)*e,q.z))+texture(uSh,vec3(q.xy+vec2(-2.,2.)*e,q.z))+texture(uSh,vec3(q.xy+vec2(2.,-2.)*e,q.z))+texture(uSh,vec3(q.xy+vec2(-2.,-2.)*e,q.z));
  if(s<.001||s>4.999)return s*.2;                                                                // fully lit or fully dark: five taps are enough
  s=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++)s+=texture(uSh,vec3(q.xy+vec2(x,y)*e,q.z));return s/25.;
}
vec3 lit(vec3 c,vec3 w,vec3 n,float ao,int k){
  vec3 V=normalize(uEye-w);float nl=max(dot(n,uSun),0.),nv=max(dot(n,V),0.),s=nl>0.?shade(w,n):0.;
  if(uAO>0.){float h=texture(uHt,(w.xy-uHr.xy)*uHr.zw).r*4.;ao*=1.-uAO*mix(.42,1.,max(n.z,0.))*smoothstep(.0,2.6,h-w.z);}
  vec3 a=mix(vec3(.60,.67,.83),vec3(.66,.735,.89),n.z*.5+.5)*mix(vec3(.26,.38,.62),vec3(1.),ao),d=vec3(.52,.49,.44)*nl*s;
  vec3 o=c*(a+d);
  float sp=pow(max(dot(n,normalize(uSun+V)),0.),36.)*s;
  if(k==20||k==21){vec3 r=reflect(-V,n);float f=.16+.62*pow(1.-nv,3.);o=mix(o,mix(vec3(.30,.44,.72),vec3(.86,.93,1.),smoothstep(-.35,.75,r.z)),f)+sp*.5;}
  else o+=sp*.07+pow(1.-nv,4.)*.05*ao;
  return o;
}
float veil(vec3 w){vec2 d=w.xy-uFog.xy;float f=dot(d,uDir);return uAl*(1.-smoothstep(uFog.z,uFog.w,max(f,length(d)*.86)));}
vec3 gam(vec3 c){return pow(clamp(c,0.,1.),vec3(1./2.2));}`;
  const FS = `${HEAD}
in vec3 vW,vN,vC;in float vA;flat in int vK;uniform float uClock;uniform vec3 uShore;out vec4 o;${LIGHT}
void main(){
  vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 c=vC;
  if(vK==27){
    float mp=step(uShore.x,-500.);vec2 p=vW.xy*mix(.62,1.9,mp);float e=vW.x-uShore.x-uShore.y*sin(vW.y*uShore.z+.6)-.5*sin(vW.y*.31),k=uClock*.55;
    float a=sin(p.x*1.25+1.9*sin(p.y*.8+k)+k*.6)+sin(p.y*1.4+1.7*sin(p.x*.7-k*.8)-k*.4),b=sin(p.x*2.3-1.5*sin(p.y*1.5-k)-k)+sin(p.y*2.1+1.6*sin(p.x*1.3+k));
    c=mix(vec3(.66,.86,1.),c,smoothstep(.2,9.,e));
    c+=vec3(.20,.16,.06)*mix(1.,.55,mp)*(.75*smoothstep(.20,.0,abs(a))+.5*smoothstep(.16,.0,abs(b)));
    float f=1.05+.42*sin(uClock*.7+vW.y*.22);c=mix(c,vec3(1.),.75*smoothstep(.13,.0,abs(e-f))+.35*smoothstep(.10,.0,abs(e-f-1.1)));
  }
  float a=veil(vW);if(a<.004)discard;
  o=vec4(gam(lit(c,vW,n,vA,vK))*a,a);
}`;
  const VS_D = VS.replace('out vec3 vW,vN,vC;out float vA;flat out int vK;', 'out vec3 vW;vec3 vN,vC;float vA;int vK;');
  const FS_D = `${HEAD}in vec3 vW;void main(){}`;
  const FS_H = `${HEAD}in vec3 vW;out vec4 o;void main(){o=vec4(clamp(vW.z,0.,4.)/4.);}`;
  const VS_Q = `${HEAD}out vec2 vU;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vU=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
  const FS_B = `${HEAD}in vec2 vU;uniform sampler2D uTx;uniform vec2 uStep;out vec4 o;void main(){float s=0.,w=0.;for(int i=-9;i<=9;i++){float g=exp(-float(i*i)/34.);s+=g*texture(uTx,vU+uStep*float(i)).r;w+=g;}o=vec4(s/w);}`;
  const VS_T = `${HEAD}layout(location=0) in vec3 aP;layout(location=1) in vec2 aU;layout(location=2) in vec3 aN;uniform mat4 uVP;out vec3 vW,vN;out vec2 vU;void main(){vW=aP;vN=aN;vU=aU;gl_Position=uVP*vec4(aP,1.);}`;
  const FS_T = `${HEAD}in vec3 vW,vN;in vec2 vU;uniform sampler2D uTx;uniform float uMul;out vec4 o;${LIGHT}
void main(){vec4 t=texture(uTx,vU,-.6);if(t.a<.01)discard;if(uMul>.5){o=vec4(mix(vec3(1.),t.rgb/max(t.a,.01),t.a*uAl),1.);return;}float a=veil(vW)*t.a;o=vec4(gam(lit(pow(t.rgb,vec3(2.2)),vW,normalize(vN),1.,0))*a,a);}`;
  const FS_G = `${HEAD}in vec3 vW,vN;in vec2 vU;uniform float uK;out vec4 o;${LIGHT}
void main(){
  float r=length(vU),n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,s=0.;vec3 q=(uL*vec4(vW,1.)).xyz*.5+.5;
  for(int i=0;i<28;i++){float k=sqrt((float(i)+.5)/28.)*uShp.y,t=float(i)*2.39996+n;s+=texture(uSh,vec3(q.xy+vec2(cos(t),sin(t))*k*uShp.x,q.z));}
  float a=(1.-s/28.)*uK*(1.-smoothstep(.55,1.,r))*uAl;o=vec4(vec3(.07,.24,.46)*a,a);
}`;

  /* ---------- renderer ---------- */
  class Renderer {
    constructor(canvas, { shadow = 2048 } = {}) {
      const gl = this.gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
      if (!gl) throw new Error('WebGL2 is not available');
      this.canvas = canvas; this.models = {}; this.size = shadow; this.float = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
      const start = ([v, f]) => {
        const p = gl.createProgram();
        [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(([t, s]) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); p['s' + t] = x; });
        gl.linkProgram(p); return p;
      };
      const finish = (p) => {
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || gl.getShaderInfoLog(p['s' + gl.VERTEX_SHADER]) + gl.getShaderInfoLog(p['s' + gl.FRAGMENT_SHADER]));
        const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); }
        return { p, u };
      };
      [this.main, this.depth, this.heightP, this.blur, this.tex, this.catcher] = [[VS, FS], [VS_D, FS_D], [VS_D, FS_H], [VS_Q, FS_B], [VS_T, FS_T], [VS_T, FS_G]].map(start).map(finish);
      this.shadowA = this.shadowTarget(shadow); this.shadowB = this.shadowTarget(shadow);
      this.dbuf = gl.createBuffer(); this.dvao = gl.createVertexArray(); gl.bindVertexArray(this.dvao); gl.bindBuffer(gl.ARRAY_BUFFER, this.dbuf);
      [[0, 3, 0], [1, 2, 12], [2, 3, 20]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 32, o); });
      this.empty = gl.createVertexArray(); gl.bindVertexArray(null);
      this.blank = this.texture(1, 1, gl.R8, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([0]));
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); this.atlas();
    }
    texture(w, h, i, f, t, d = null) { const gl = this.gl, x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, f, t, d); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v)); return x; }
    shadowTarget(n) {
      const gl = this.gl, t = this.texture(n, n, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { t, f };
    }
    atlas() {
      if (this.logos) return this.logos;
      const gl = this.gl; this.logos = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.logos); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, TH.atlas); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 8); return this.logos;
    }
    mesh(m) {
      const src = typeof m === 'string' ? MODELS[m] : m, key = typeof m === 'string' ? m : m.name; if (this.models[key]) return this.models[key];
      const gl = this.gl, vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, src.vb, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, src.ib, gl.STATIC_DRAW);
      return this.models[key] = { vb, ib, n: src.ib.length, q: src.q, type: src.ib.BYTES_PER_ELEMENT === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT };
    }
    /* instances: 16 floats each = three matrix rows + colour + delay */
    batch(m, count, data = null) {
      const gl = this.gl, k = this.mesh(m), vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, k.vb);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 12, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.UNSIGNED_BYTE, false, 12, 6); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.BYTE, true, 12, 8);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data || count * 64, data ? gl.STATIC_DRAW : gl.DYNAMIC_DRAW);
      for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(3 + i); gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(3 + i, 1); }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, k.ib); gl.bindVertexArray(null); return { k, vao, buf, n: count, data: data || new Float32Array(count * 16) };
    }
    update(b) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, b.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, b.data, 0, b.n * 16); }
    draw(P, list) { const gl = this.gl; for (const b of list) { if (!b.n || b.hide) continue; gl.uniform1f(P.u.uQ, b.k.q); gl.uniform2f(P.u.uSw, b.sway || 0, this.time || 0); gl.bindVertexArray(b.vao); gl.drawElementsInstanced(gl.TRIANGLES, b.k.n, b.k.type, 0, b.n); } }
    /* sun looking at `at`, covering `r` units around it */
    sun(dir, at, r) { this.sunDir = norm(dir); this.shr = r; const e = at.map((v, i) => v + this.sunDir[i] * r * 2); this.L = mul(ortho(r, r, 1, r * 4), look(e, at, abs(this.sunDir[2]) > .98 ? [0, 1, 0] : [0, 0, 1])); }
    shadowPass(list, t, target = this.shadowA, clear = true) {
      const gl = this.gl, P = this.depth; gl.bindFramebuffer(gl.FRAMEBUFFER, target.f); gl.viewport(0, 0, this.size, this.size); if (clear) gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2.2, 4);
      gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uVP, false, this.L); gl.uniform1f(P.u.uT, t); this.draw(P, list); gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    copyShadow() { const gl = this.gl, n = this.size; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.shadowA.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.shadowB.f); gl.blitFramebuffer(0, 0, n, n, 0, 0, n, n, gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    /* blurred top-down height map: darkens the foot of buildings and narrow streets */
    heights(list, x, y, r, n = 768) {
      const gl = this.gl, I = this.float ? gl.R16F : gl.R8, T = this.float ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, mk = () => { const t = this.texture(n, n, I, gl.RED, T), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f }; };
      const a = mk(), b = mk(), rb = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, a.f); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, n, n); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
      const P = this.heightP; gl.viewport(0, 0, n, n); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uVP, false, mul(ortho(r, r, 1, 200), look([x, y, 100], [x, y, 0], [0, 1, 0]))); gl.uniform1f(P.u.uT, 1e3); this.draw(P, list);
      gl.disable(gl.DEPTH_TEST); gl.useProgram(this.blur.p); gl.bindVertexArray(this.empty); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(this.blur.u.uTx, 0);
      for (const [s, d, u, v] of [[a, b, 1, 0], [b, a, 0, 1]]) { gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); gl.bindTexture(gl.TEXTURE_2D, s.t); gl.uniform2f(this.blur.u.uStep, u / n, v / n); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.enable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteTexture(b.t); gl.deleteFramebuffer(b.f); gl.deleteFramebuffer(a.f); gl.deleteRenderbuffer(rb); this.ht = { t: a.t, r: [x - r, y - r, .5 / r, .5 / r] };
    }
    light(P, cam, o) {
      const gl = this.gl, u = P.u; gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniform3fv(u.uEye, cam.eye); gl.uniform3fv(u.uSun, o.sun || this.sunDir); gl.uniformMatrix4fv(u.uL, false, this.L); gl.uniform3f(u.uShp, 1 / this.size, o.spread ?? 1.4, o.bias ?? .05);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, (o.shadow || this.shadowA).t); gl.uniform1i(u.uSh, 1); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.ht ? this.ht.t : this.blank); gl.uniform1i(u.uHt, 2);
      gl.uniform4fv(u.uHr, this.ht ? this.ht.r : [0, 0, 0, 0]); gl.uniform1f(u.uAO, this.ht ? (o.ao ?? .6) : 0); gl.uniform4fv(u.uFog, o.fog || [0, 0, 1e4, 1e5]); gl.uniform2fv(u.uDir, o.dir || [0, 0]); gl.uniform1f(u.uAl, o.alpha ?? 1);
    }
    begin(x, y, w, h, clear = true) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(x, y, w, h); if (clear) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); } }
    meshes(list, cam, o = {}) { const gl = this.gl, P = this.main; gl.useProgram(P.p); this.light(P, cam, o); gl.uniform3fv(P.u.uPal, PALETTE); gl.uniform1f(P.u.uT, o.t ?? 1e3); gl.uniform1f(P.u.uClock, o.clock ?? 0); gl.uniform3fv(P.u.uShore, o.shore || [0, 0, 0]); this.draw(P, list); }
    quads(P, verts, cam, o) { const gl = this.gl; gl.useProgram(P.p); this.light(P, cam, o); if (P === this.tex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.atlas()); gl.uniform1i(P.u.uTx, 0); gl.uniform1f(P.u.uMul, o.mul ? 1 : 0); } else gl.uniform1f(P.u.uK, o.k ?? .4); gl.bindVertexArray(this.dvao); gl.bindBuffer(gl.ARRAY_BUFFER, this.dbuf); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.DYNAMIC_DRAW); gl.enable(gl.BLEND); if (o.mul) gl.blendFuncSeparate(gl.DST_COLOR, gl.ZERO, gl.ZERO, gl.ONE); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, verts.length / 8); gl.depthMask(true); gl.disable(gl.BLEND); }
    /* the panels collected by `panel`: white lettering first, then the printed logos */
    prints(q, cam, o) { if (q.length) this.quads(this.tex, new Float32Array(q), cam, o); if (q.mul && q.mul.length) this.quads(this.tex, new Float32Array(q.mul), cam, { ...o, mul: true }); }
  }

  /* one instance: position, turn about z, scale, colour, delay, and an optional nose/roll for vehicles */
  const put = (a, i, x, y, z, rz = 0, s = 1, c = C.white, d = -1, rx = 0, ry = 0) => {
    const [sx, sy, sz] = s.length ? s : [s, s, s], cz = cos(rz), sn = sin(rz), cy = cos(ry), sy2 = sin(ry), cx = cos(rx), sx2 = sin(rx), o = i * 16;
    a[o] = cz * cy * sx; a[o + 1] = (cz * sy2 * sx2 - sn * cx) * sy; a[o + 2] = (cz * sy2 * cx + sn * sx2) * sz; a[o + 3] = x;
    a[o + 4] = sn * cy * sx; a[o + 5] = (sn * sy2 * sx2 + cz * cx) * sy; a[o + 6] = (sn * sy2 * cx - cz * sx2) * sz; a[o + 7] = y;
    a[o + 8] = -sy2 * sx; a[o + 9] = cy * sx2 * sy; a[o + 10] = cy * cx * sz; a[o + 11] = z; a[o + 12] = c[0]; a[o + 13] = c[1]; a[o + 14] = c[2]; a[o + 15] = d;
  };
  /* logo panels on both sides of a truck standing at instance i of `a` */
  const panel = (out, a, i, name, { x = -.72, y = .822, z = 1.55, w = 2.45, h = 0 } = {}) => {
    const r = RAW.rects[name], o = i * 16, u0 = r[0] / 1280, v0 = r[1] / 1024, u1 = (r[0] + r[2]) / 1280, v1 = (r[1] + r[3]) / 1024; h = h || w * r[3] / r[2];
    const P = (lx, ly, lz) => [a[o] * lx + a[o + 1] * ly + a[o + 2] * lz + a[o + 3], a[o + 4] * lx + a[o + 5] * ly + a[o + 6] * lz + a[o + 7], a[o + 8] * lx + a[o + 9] * ly + a[o + 10] * lz + a[o + 11]];
    if (name !== 'logo-white') out = out.mul = out.mul || [];
    for (const s of [-1, 1]) {
      const n = norm([a[o + 1] * s, a[o + 5] * s, a[o + 9] * s]), q = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
      for (const [kx, kz] of q) { const p = P(x - kx * s * w / 2, s * y, z + kz * h / 2); out.push(...p, kx < 0 ? u0 : u1, kz < 0 ? v1 : v0, ...n); }
    }
  };
  Object.assign(TH, { Renderer, Build, MODELS, C, ID, put, panel, orbit, project, rrect, rng, hex, mix, clamp, smooth, norm });
})();
