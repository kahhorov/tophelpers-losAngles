/* TopHelpers living photos. Every picture on the page is a normal <img>: that is what search engines, screen readers and
   old browsers get. On top of it WebGL 2 draws the same file again with a depth map, so the picture becomes a window:
   it follows the pointer and the scroll, leaves move, water glitters, and people can step out of the frame. No libraries.
   Files in assets/photos/: <name>.webp the picture, depth/<name>.webp how near everything is, depth/<name>-life.webp what moves
   (red leaves, green water, blue lamps). Pictures with people also have cut/<name>.webp, the people alone, and behind/<name>.webp,
   what they cover; their depth file holds two maps, the people above and everything behind them below. */
(() => {
  'use strict';
  const { min, max, abs, sin, exp, hypot, round, ceil } = Math;
  const clamp = (v, a, b) => min(b, max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const DIR = 'assets/photos/';
  // Pages opened straight from a folder may not hand their pictures to WebGL: those get the CSS version.
  const TH = window.THPhoto = { supported: location.protocol !== 'file:' && !!(window.WebGL2RenderingContext && window.createImageBitmap) };
  if (!TH.supported) return;

  /* ---------- shaders ---------- */
  const VS = `#version 300 es
out vec2 vQ;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vQ=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0.,1.);}`;
  const FS = (two) => `#version 300 es
precision highp float;precision highp int;
struct Shot{vec4 m,b;vec3 eye;vec2 o;float f,k,two;int n;};       // picture on the canvas, its box, eye and push-in, vanishing point, depth of the frame, shadow of the people on the page, are there people, steps
uniform vec2 uS;uniform vec4 uF;uniform float uR,uA,uT,uM;
uniform Shot A;uniform sampler2D aP,aD,aC,aL,aF;
${two ? 'uniform Shot B;uniform sampler2D bP,bD,bC,bL,bF;' : ''}
in vec2 vQ;out vec4 o;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float in01(vec2 p,float e){vec2 a=smoothstep(vec2(0.),vec2(e),p)*smoothstep(vec2(0.),vec2(e),1.-p);return a.x*a.y;}
float sd(vec2 p,vec4 f,float r){vec2 q=abs(p-.5*(f.xy+f.zw))-.5*(f.zw-f.xy)+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
vec3 pic(sampler2D P,vec2 p,vec2 x,vec2 y){                          // four looks inside a dot, and one around it to sharpen by: as clear as the still picture, and nothing glitters when it moves
  vec2 a=x*.5,b=y*.5;vec3 c=.25*(textureGrad(P,p+.125*x+.375*y,a,b).rgb+textureGrad(P,p-.375*x+.125*y,a,b).rgb+textureGrad(P,p-.125*x-.375*y,a,b).rgb+textureGrad(P,p+.375*x-.125*y,a,b).rgb);
  return clamp(c+(c-textureGrad(P,p,x*2.,y*2.).rgb)*.85,0.,1.);
}
vec2 at(Shot s,vec2 u,float t){float k=t-s.f;return s.o+(u-s.o)*(1.-s.eye.z*k)+s.eye.xy*k;}
float near(Shot s,sampler2D D,vec2 p,float h){return textureLod(D,s.two>.5?vec2(p.x,(clamp(p.y,.004,.996)+h)*.5):p,0.).r;}
vec3 walk(Shot s,sampler2D D,vec2 u,float h,int n){               // from the front to the back until the picture is met, then a closer look at that place
  float a=1.,g=0.,t=1.,d=0.;
  for(int i=0;i<=n;i++){t=1.-float(i)/float(n);d=near(s,D,at(s,u,t),h);if(d>=t)break;a=t;g=d;}
  for(int i=0;i<3;i++){float q=.5*(a+t),e=near(s,D,at(s,u,q),h);if(e>=q){t=q;d=e;}else{a=q;g=e;}}
  t=mix(a,t,clamp((a-g)/max(a-g+d-t,1e-4),0.,1.));return vec3(at(s,u,t),t);
}
vec4 draw(Shot s,sampler2D P,sampler2D D,sampler2D C,sampler2D L,sampler2D F,vec2 x,out float z){
  vec2 u=(x-s.m.xy)*s.m.zw,gx=dFdx(u),gy=dFdy(u);
  vec3 w=walk(s,D,u,1.,s.n);vec2 p=w.xy;z=w.z;
  vec3 l=textureLod(L,p,0.).rgb;float glow=0.;
  if(l.r>.03){float v=.62+.38*sin(uT*.43+p.x*3.);p+=l.r*v*vec2(sin(uT*1.25+p.y*14.+p.x*6.)*.0032+sin(uT*3.7+p.x*70.+p.y*50.)*.0007,cos(uT*1.05+p.x*16.)*.0017);}
  if(l.g>.05){vec2 q=vec2(p.x*58.,p.y*430.);float n=vn(q+vec2(uT*.6,-uT*1.2)),k=vn(q*vec2(1.9,1.4)+vec2(-uT*.9,uT*.9));p+=l.g*vec2((n-.5)*.0042,(k-.5)*.0016);glow=l.g*smoothstep(.46,.86,n*k*1.4);}
  vec3 c=pic(P,p,gx,gy);
  if(s.two>.5){vec4 q=textureLod(F,p,0.);c=mix(c,q.rgb,q.a);}
  c+=glow*(dot(c,vec3(.3,.6,.1))*.48+.02)*vec3(.94,1.,1.04);
  if(l.b>.04){float q=h1(floor(p*vec2(300.,200.)));c*=1.+l.b*(.10+.55*sin(uT*(.8+2.6*q)+q*60.));}
  vec4 m=vec4(0.);vec3 v=vec3(0.);
  if(s.two>.5){                                                      // the people: their own layer, so their outline stays clean
    v=walk(s,D,u,0.,max(6,s.n/2));m=textureGrad(C,v.xy,gx,gy);
    if(m.a>.93)m.rgb=mix(m.rgb,pic(P,v.xy,gx,gy)*m.a,smoothstep(.93,1.,m.a));
    c=m.rgb+c*(1.-m.a);z=mix(z,v.z,m.a);
  }
  float d=sd(x,uF,uR),i=1.-smoothstep(-.6*uA,.6*uA,d);
  if(i>.999||s.two<.5)return vec4(c,1.)*i;
  m*=(1.-smoothstep(-.6*uA,.6*uA,sd(x,s.b,uR)))*in01(v.xy,.004);       // the picture is mirrored past its edges: right inside the frame, but nobody may appear twice outside it
  vec4 g=step(1.,vec4(uF.xy-s.b.xy,s.b.zw-uF.zw));                    // they throw a soft shadow on the page, but only on the sides where somebody steps out
  vec2 r=x-clamp(x,uF.xy+uR,uF.zw-uR),e=min(x-s.b.xy,s.b.zw-x),k=at(s,u-vec2(.012,.020),.8);r*=r;
  float q=textureLod(C,k,4.4).a*in01(k,.03)*.30*s.k*exp(-max(d,0.)*.018)*(1.-m.a)*dot(r/max(r.x+r.y,1e-3),mix(g.xy,g.zw,step(uF.xy+uF.zw,x*2.)))*smoothstep(0.,16.,min(e.x,e.y));
  return mix(m+vec4(vec3(.05,.16,.28)*q,q),vec4(c,1.),i);
}
void main(){
  vec2 x=vQ*uS;float z;vec4 a=draw(A,aP,aD,aC,aL,aF,x,z);
  ${two ? `float w;vec4 b=draw(B,bP,bD,bC,bL,bF,x,w);
  float e=.20,n=(vn(x*.018)-.5)*.16,t=uM*(1.+2.*e)-e;     // the far end of the old picture goes first, the people in front last
  a=mix(a,b,smoothstep(z-e,z+e,t+n*(1.-abs(uM*2.-1.))));` : ''}
  o=a;
}`;
  /* ---------- one drawing surface ---------- */
  class Painter {
    constructor(canvas) {
      const gl = this.gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, powerPreference: 'high-performance' });
      if (!gl) throw new Error('WebGL2 is not available');
      this.canvas = canvas; this.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
      this.later = gl.getExtension('KHR_parallel_shader_compile'); this.vao = gl.createVertexArray();
      this.none = this.texture(new Uint8Array(4)); this.lost = false;
      const t = this.texture(new Uint8Array(4)); this.dot = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.dot); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      canvas.addEventListener('webglcontextlost', () => { this.lost = true; });
      this.one = this.program(false);
    }
    /* compiled in the background where the browser can do that; `made` tells when it may be used */
    program(two) {
      const gl = this.gl, p = gl.createProgram(), u = {};
      const parts = [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS(two)]].map(([t, s]) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); return x; });
      gl.linkProgram(p);
      const made = (async () => {
        while (this.later && !gl.isContextLost() && !gl.getProgramParameter(p, this.later.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 12));
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || parts.map((x) => gl.getShaderInfoLog(x)).join('\n') || 'WebGL was lost');
        for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a] = gl.getUniformLocation(p, a); }
        gl.useProgram(p); ['aP', 'aD', 'aC', 'aL', 'aF', 'bP', 'bD', 'bC', 'bL', 'bF'].forEach((n, i) => { if (u[n]) gl.uniform1i(u[n], i); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, this.none); });
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.dot); gl.viewport(0, 0, 1, 1); gl.bindVertexArray(this.vao); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null);   // one dot out of sight: the driver does its share now, not during a scroll
      })();
      return { p, u, made };
    }
    /* for two pictures at once, needed only when one gives way to the next */
    pair() { return (this.two = this.two || this.program(true)).made; }
    texture(src, { mips = false, one = false } = {}) {
      const gl = this.gl, t = gl.createTexture(), T = gl.TEXTURE_2D; gl.bindTexture(T, t);
      if (src instanceof Uint8Array) gl.texImage2D(T, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, src);
      else gl.texImage2D(T, 0, one ? gl.R8 : gl.RGBA, one ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);   // a glance past the edge sees the picture go on, not streaks
      gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      if (mips) { gl.generateMipmap(T); if (this.aniso) gl.texParameterf(T, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); }
      return t;
    }
    shot(u, n, s, first) {
      const gl = this.gl; gl.uniform4fv(u[n + '.m'], s.map); gl.uniform4fv(u[n + '.b'], s.box); gl.uniform3fv(u[n + '.eye'], s.eye); gl.uniform2fv(u[n + '.o'], s.at); gl.uniform1f(u[n + '.f'], s.focus); gl.uniform1f(u[n + '.k'], s.out); gl.uniform1f(u[n + '.two'], s.tex.c ? 1 : 0); gl.uniform1i(u[n + '.n'], s.steps);
      [s.tex.p, s.tex.d, s.tex.c, s.tex.l, s.tex.f].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + first + i); gl.bindTexture(gl.TEXTURE_2D, t || this.none); });
    }
    /* x, y, dw, dh: where, in dots (from the bottom left); w, h: the same size in css pixels */
    draw(x, y, dw, dh, w, h, time, a, b = null, m = 0) {
      const gl = this.gl, two = !!b, { p, u } = two ? this.two : this.one;
      gl.viewport(x, y, dw, dh); gl.useProgram(p); gl.bindVertexArray(this.vao);
      gl.uniform2f(u.uS, w, h); gl.uniform4fv(u.uF, a.frame); gl.uniform1f(u.uR, a.radius); gl.uniform1f(u.uA, w / dw); gl.uniform1f(u.uT, time); if (u.uM) gl.uniform1f(u.uM, m);
      this.shot(u, 'A', a, 0); if (two) this.shot(u, 'B', b, 5);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }

  /* ---------- one picture ---------- */
  const get = async (url, o) => { const r = await fetch(url, { cache: 'force-cache' }); if (!r.ok) throw new Error(url + ' ' + r.status); return createImageBitmap(await r.blob(), o); };
  class Shot {
    constructor(el) {
      this.el = el; this.name = el.dataset.ph; this.img = el.querySelector('.ph-i'); this.cut = el.querySelector('.ph-c'); this.life = 'life' in el.dataset;
      this.focus = +(el.dataset.focus || .5); this.power = +(el.dataset.power || 1); this.phase = [...this.name].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7) / 100;
      this.eye = [0, 0, 0]; this.out = 0; this.tex = null; this.state = 0;
    }
    /* everything in css pixels, seen from the corner of the canvas; `box` is the canvas, `el` the frame in it */
    place(c, box, el, radius) {
      const fx = box.w - c.offsetWidth, fy = box.h - c.offsetHeight, x0 = -c.offsetLeft, y0 = -c.offsetTop, frame = [x0, y0, x0 + el.clientWidth + fx, y0 + el.clientHeight + fy];      // offset sizes are whole numbers, the box has the rest
      const w = this.el.querySelector('.ph-w'), bx = frame[0] + w.offsetLeft, by = frame[1] + w.offsetTop, bw = w.offsetWidth + fx, bh = w.offsetHeight + fy;
      const cs = getComputedStyle(this.img), [px, py] = cs.objectPosition.split(' ').map((v) => parseFloat(v) / 100), zoom = new DOMMatrixReadOnly(cs.transform).a;   // style.css shows every picture a little larger than its frame, so there is something to see when it turns
      const iw = this.img.naturalWidth || 4, ih = this.img.naturalHeight || 3, s = max(bw / iw, bh / ih) * zoom, dw = iw * s, dh = ih * s, x = bx + (bw - dw) * px, y = by + (bh - dh) * py;
      this.frame = frame; this.radius = radius; this.box = [bx, by - clamp(frame[1] - by, 0, 16), bx + bw, by + bh];   // 16px of air above, so that a head that moves is never cut (.ph-g in style.css has the same)
      this.map = [x, y, 1 / dw, 1 / dh]; this.ratio = iw / ih; this.wide = dw;
      this.at = [((frame[0] + frame[2]) / 2 - x) / dw, ((frame[1] + frame[3]) / 2 - y) / dh];
    }
    /* where the eye is (-1..1 both ways) and how far it has walked in; `reach` is the travel between front and back in css pixels */
    look(x, y, z, reach, scale, detail = 1) {
      const k = reach * this.power / this.wide; this.eye = [x * k, y * k * this.ratio, z];
      this.steps = round(clamp((reach * this.power * hypot(x, y) + abs(z) * this.wide * .5) * scale / 2.4, 8, 30) * detail);     // about one step for every two dots of travel
    }
    async load(P) {
      if (this.state) return this.wait;
      this.state = 1;
      return this.wait = (async () => {
        const im = this.img; if (!(im.complete && im.naturalWidth)) { im.loading = 'eager'; await im.decode(); }
        const c = this.cut; if (c && !(c.complete && c.naturalWidth)) { c.loading = 'eager'; await c.decode(); }
        // read again from the cache: pictures that come as files are unpacked outside the main thread, <img> elements are not
        const [p, d, k, l, f] = await Promise.all([get(im.currentSrc || im.src), get(`${DIR}depth/${this.name}.webp`), c && get(c.currentSrc || c.src, { premultiplyAlpha: 'premultiply' }), this.life && get(`${DIR}depth/${this.name}-life.webp`), c && get(`${DIR}behind/${this.name}.webp`, { premultiplyAlpha: 'none' })]);
        if (P.lost) return;
        this.tex = { p: P.texture(p, { mips: true }), d: P.texture(d, { one: true }), c: k && P.texture(k, { mips: true }), l: l && P.texture(l), f: f && P.texture(f) };
        [p, d, k, l, f].forEach((b) => b && b.close()); this.state = 2;
      })().catch((e) => { this.state = 3; if (!P.lost) console.info('photo stays still:', this.name, e.message); });
    }
    free(P) { if (this.state !== 2) return; Object.values(this.tex).forEach((t) => t && P.gl.deleteTexture(t)); this.tex = null; this.state = 0; this.wait = null; }
  }

  /* the eye: the pointer, wherever it is on the screen */
  const eye = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { eye.tx = e.clientX / innerWidth * 2 - 1; eye.ty = e.clientY / innerHeight * 2 - 1; } }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { eye.tx = eye.ty = 0; });

  /* The exact box of a canvas: css pixels with their fractions, and the dots of the screen it covers. A canvas that is even one dot
     off is stretched by the browser, and a stretched picture is a soft one. */
  const sizes = new ResizeObserver((es) => es.forEach((e) => { const d = e.devicePixelContentBoxSize, c = e.target; c._box = { w: e.contentRect.width, h: e.contentRect.height, dw: d ? d[0].inlineSize : 0, dh: d ? d[0].blockSize : 0 }; c._sized(); }));
  const watch = (c, then) => { c._sized = then; try { sizes.observe(c, { box: 'device-pixel-content-box' }); } catch (err) { sizes.observe(c); } };
  const dots = (c, scale) => { const b = c._box, own = abs(b.dw - b.w * scale) < 1.6 && abs(b.dh - b.h * scale) < 1.6, w = own ? b.dw : round(b.w * scale), h = own ? b.dh : round(b.h * scale); if (c.width !== w) c.width = w; if (c.height !== h) c.height = h; };

  /* A loop that runs only while somebody needs it. Slow machines get fewer drawings, never fewer dots than an ordinary screen has:
     a calm picture is still a good picture, a blurred one is not. A step down stays only if it helped (battery savers hold every
     page at 30 a second), and a machine that cannot follow at all goes back to the still pictures. */
  const loop = (draw, busy, cap) => {
    const GEAR = [[1, cap, 1], [2, cap, 1], [2, 1.5, 1], [3, 1.5, .6]];      // draw every n-th time, most dots per css pixel, share of the steps
    let raf = 0, last = 0, sum = 0, n = 0, clock = 0, beat = 0, rest = 0, gear = 0, was = 0, before = 0, settled = false;
    const L = { off: false, get scale() { return min(devicePixelRatio || 1, GEAR[gear][1]); }, get detail() { return GEAR[gear][2]; }, wake() { if (!raf && !L.off && !document.hidden && busy()) raf = requestAnimationFrame(tick); } };
    const judge = (ms) => {
      if (before) { const helped = ms < before * .87; before = 0; if (!helped) { gear = was; settled = true; } return; }
      if (ms < 22) return;
      if (gear < 3) { before = ms; was = gear; gear += gear === 1 && (devicePixelRatio || 1) <= 1.5 ? 2 : 1; } else { settled = true; if (ms > 70) { L.off = true; L.stop(); } }
    };
    const tick = (now) => {
      raf = 0; const gap = last ? now - last : 16; last = now; rest += min(50, gap);
      if (++beat >= GEAR[gear][0]) {
        const dt = rest / 1000; clock += dt; beat = rest = 0;
        eye.x += (eye.tx - eye.x) * min(1, dt * 4.2); eye.y += (eye.ty - eye.y) * min(1, dt * 4.2);
        draw(clock, dt);
      }
      if (!settled && gap < 180 && clock > 2.5) { sum += gap; if (++n === 50) { const ms = sum / n; sum = n = 0; judge(ms); } }
      if (busy()) L.wake(); else last = 0;
    };
    document.addEventListener('visibilitychange', () => { last = 0; L.wake(); });
    return L;
  };

  /* ---------- the big picture at the top: several shots, one canvas ---------- */
  TH.stage = (root) => {
    const canvas = root.querySelector('.ph-g'), P = new Painter(canvas), shots = [...root.querySelectorAll('[data-ph]')].map((el) => new Shot(el));
    let cur = shots[0], next = null, m = 0, box = null, stay = 0, seen = true, scale = 0;
    const fit = () => {
      if (box === canvas._box && scale === L.scale) return true; if (!canvas._box || !canvas._box.w) return false;
      box = canvas._box; scale = L.scale; dots(canvas, scale); const r = parseFloat(getComputedStyle(root).borderTopLeftRadius) || 0;
      [cur, next].forEach((s) => s && s.place(canvas, box, root, r)); return true;
    };
    const L = loop((t, dt) => {
      if (!fit()) return; stay += dt;
      const reach = clamp(root.offsetWidth * .052, 18, 44), away = clamp(scrollY / (root.offsetHeight + 160), 0, 1);
      // it takes over exactly where the still picture stands, then takes a step towards the reader and settles
      const up = smooth(0, 1.6, t), x = (eye.x + .34 * sin(t * .42)) * up, y = (eye.y * .8 + .26 * sin(t * .31 + 1)) * up + away * .9;
      if (next) { m = min(1, m + dt / 1.5); }
      const e = m * m * (3 - 2 * m);
      cur.look(x, y, (.02 + min(stay, 9) * .006 + .10 * (1 - smooth(1.6, 4.6, t))) * up + away * .12 + e * .14, reach, scale, L.detail); cur.out = up * (1 - smooth(.1, .75, e));
      if (next) { next.look(x, y, .02 - (1 - e) * .14, reach, scale, L.detail); next.out = smooth(.45, 1, e); }
      P.gl.disable(P.gl.BLEND); P.draw(0, 0, canvas.width, canvas.height, box.w, box.h, t, cur, next, e);
      if (next && m === 1) { const old = cur; cur = next; next = null; m = 0; stay = 0; old.free(P); }
    }, () => seen && !P.lost && cur.state === 2, innerWidth < 1024 ? 2.25 : 2);
    const relay = () => { box = null; L.wake(); };
    watch(canvas, relay); L.stop = () => root.classList.remove('is-live');
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; L.wake(); }).observe(root);
    canvas.addEventListener('webglcontextlost', () => root.classList.remove('is-live'));
    return {
      ready: Promise.all([cur.load(P), P.one.made]).then(() => { if (cur.state !== 2) throw new Error('no picture'); relay(); root.classList.add('is-live'); }),
      load: (i) => Promise.all([shots[i].load(P), P.pair()]),
      /* resolves when the picture is on its way in; false if it cannot be shown here */
      async to(i) { const s = shots[i]; if (L.off) return false; if (s === cur || next) return !next; await Promise.all([s.load(P), P.pair()]); if (s.state !== 2 || next) return false; next = s; m = 0; box = null; L.wake(); return true; },
    };
  };

  /* ---------- all the smaller pictures: drawn on one hidden sheet, then handed to their own canvas ---------- */
  TH.cards = (els) => {
    const sheet = document.createElement('canvas'), P = new Painter(sheet), gl = P.gl;
    const items = els.map((el) => {
      const s = new Shot(el), c = document.createElement('canvas'); c.className = 'ph-g'; c.setAttribute('aria-hidden', 'true'); el.append(c);
      return Object.assign(s, { c, g: c.getContext('2d'), on: false, hot: 0, hx: 0, hy: 0, x: 0, y: 0, born: 0, age: 0, since: 0, turn: 0, size: null, card: el.closest('[data-card], .say, .post, .city') || el });
    });
    const of = new Map(items.map((s) => [s.el, s]));
    const fit = (s) => {
      const c = s.c; if (!c._box || !c._box.w) return false; if (s.size === c._box && s.scale === L.scale) return true;
      s.size = c._box; s.scale = L.scale; dots(c, s.scale); s.place(c, s.size, s.el, parseFloat(getComputedStyle(s.el).borderTopLeftRadius) || 0); return true;
    };
    let moved = 0, able = false; addEventListener('scroll', () => { moved = 8; L.wake(); }, { passive: true });
    const L = loop((t, dt) => {
      moved = max(0, moved - 1);
      const quick = moved || abs(eye.tx - eye.x) + abs(eye.ty - eye.y) > .02, list = items.filter((s) => s.on && s.state === 2 && fit(s) && (quick || s.hot > .02 || s.born < 2.4 || (s.turn ^= 1)));
      if (!list.length) return;
      for (const s of list) { const r = s.el.getBoundingClientRect(); s.cx = (r.left + r.width / 2) / innerWidth * 2 - 1; s.cy = (r.top + r.height / 2) / innerHeight * 2 - 1; }
      let X = 0, Y = 0, row = 0; const W = 2560;
      for (const s of list) { const w = s.c.width, h = s.c.height; if (X + w > W) { X = 0; Y += row + 2; row = 0; } s.sx = X; s.sy = Y; X += w + 2; row = max(row, h); }
      const H = Y + row; if (sheet.width < W || sheet.height < H) { sheet.width = W; sheet.height = max(sheet.height, ceil(H / 256) * 256); }
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.BLEND);
      for (const s of list) {
        if (!s.shown && !s.born && performance.now() - s.since > 120) s.born = 9;      // the reader has already seen the still picture: no entrance, just go on from there
        const held = s.card.classList.contains('is-held') ? 1 : 0; s.born += dt; s.age += dt; s.hot += (held - s.hot) * min(1, dt * 7);
        const cs = held && s.card.style; if (cs) { s.hx = (parseFloat(cs.getPropertyValue('--mx')) || 50) / 50 - 1; s.hy = (parseFloat(cs.getPropertyValue('--my')) || 50) / 50 - 1; }
        const tx = mix(clamp(eye.x * .75 - s.cx * .22, -1, 1), s.hx * 1.25, s.hot) + .24 * sin(t * .55 + s.phase), ty = mix(clamp(eye.y * .3 - s.cy * .95, -1.1, 1.1), s.hy, s.hot) + .16 * sin(t * .43 + s.phase * 2);
        const up = s.born < 9 ? 1 : smooth(0, 1, s.age); s.x += (tx * up - s.x) * min(1, dt * 9); s.y += (ty * up - s.y) * min(1, dt * 9);
        const come = 1 - (1 - clamp(s.born / 1.9, 0, 1)) ** 3; s.out = smooth(.2, 1, come) * up;
        s.look(s.x, s.y, .03 * up + s.hot * .09 - (1 - come) * (s.tex.c ? .24 : .08), clamp(s.size.w * .075, 12, 34), s.scale, L.detail);
        P.draw(s.sx, sheet.height - s.sy - s.c.height, s.c.width, s.c.height, s.size.w, s.size.h, t, s);
      }
      for (const s of list) { const w = s.c.width, h = s.c.height; s.g.globalCompositeOperation = 'copy'; s.g.drawImage(sheet, s.sx, s.sy, w, h, 0, 0, w, h); if (!s.shown) { s.shown = true; s.el.classList.toggle('is-now', s.born < 9); s.el.classList.add('is-live'); } }
    }, () => able && !P.lost && items.some((s) => s.on && s.state === 2), 2);
    const still = () => items.forEach((s) => s.el.classList.remove('is-live', 'is-now')); L.stop = still;
    /* one picture at a time is unpacked, the nearest first; pictures far away give their memory back */
    let working = false; const near = new Set();
    const work = async () => {
      if (working || P.lost || L.off) return; working = true;
      for (;;) { const s = [...near].filter((v) => !v.state).sort((a, b) => abs(a.el.getBoundingClientRect().top - innerHeight / 2) - abs(b.el.getBoundingClientRect().top - innerHeight / 2))[0]; if (!s) break; await s.load(P); s.size = null; L.wake(); }
      working = false;
    };
    const far = new IntersectionObserver((es) => { es.forEach((e) => { const s = of.get(e.target); if (e.isIntersecting) near.add(s); else { near.delete(s); s.free(P); s.age = 0; if (s.shown) { s.shown = false; s.el.classList.remove('is-live', 'is-now'); } } }); work(); }, { rootMargin: '90% 60%' });
    const on = new IntersectionObserver((es) => { es.forEach((e) => { const s = of.get(e.target); s.on = e.isIntersecting; s.since = performance.now(); }); L.wake(); }, { rootMargin: '4%' });
    items.forEach((s) => { far.observe(s.el); on.observe(s.el); });
    items.forEach((s) => watch(s.c, () => { s.size = null; L.wake(); })); addEventListener('resize', () => { items.forEach((s) => { s.size = null; }); L.wake(); });
    sheet.addEventListener('webglcontextlost', still);
    return { ready: P.one.made.then(() => { able = true; L.wake(); }), wake: () => L.wake(), items };
  };
})();
