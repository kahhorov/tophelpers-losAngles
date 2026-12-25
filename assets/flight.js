/* TopHelpers — the opening shot.
   Pictures of one scene, each with its own relief: the street with the truck, and the room inside it. Behind each of them lies a wider
   picture of the same place without the things that stand in front, so nothing tears while the camera drives from one into the other. WebGL2, no library. */
(() => {
  'use strict';

  /* where the camera stood for each picture: position in metres, lens (1 = sensor width), lens shift, nearest and farthest depth, shape */
  const WIDE = 16 / 9;
  const SHOTS = {
    street: { p: [-1.62, -8.3, 1.62], lens: .976471, sx: -.012, sy: .03, near: 3.6, far: 400, ar: WIDE, back: 0 },
    empty: { p: [-1.62, -8.3, 1.62], lens: .641026, sx: 0, sy: -.0128205, near: 3, far: 400, ar: WIDE, back: 1 },
    room: { p: [0, -1.62, 2.22], lens: .708333, sx: 0, sy: -.045, near: 1.4, far: 30, ar: WIDE, back: 0 },
    bare: { p: [0, -1.62, 2.22], lens: .609756, sx: 0, sy: .0365854, near: 1.4, far: 30, ar: 1300 / 1364, back: 1 },
  };

  const MESH_VS = `#version 300 es
  precision highp float; precision highp int;
  uniform highp sampler2D uDepth;
  uniform ivec2 uGrid;
  uniform vec3 uFrom, uTo;            // where the picture was taken from, where we look from now
  uniform vec4 uLens, uLensTo;        // lens, shift x, shift y, shape
  uniform vec2 uRange;                // 1/near, 1/far
  uniform vec4 uBox;                  // the 16:9 frame inside the canvas: left, top, width, height (0..1)
  uniform float uBack;                // the wider picture lies a hair behind
  uniform ivec2 uFirst;               // from the corner that speaks for a square to its first corner
  uniform vec2 uSize, uPix;           // the frame in canvas pixels: in this picture's shape, and as it is
  out vec2 vUv; out float vZ; out float vHole; flat out float vWhole;
  struct Spot { vec2 s; float z, zz, gone; };
  Spot spot(ivec2 g) {
    vec4 d = texelFetch(uDepth, g, 0);
    vec2 uv = vec2(g) / vec2(uGrid);
    float z = 1. / mix(uRange.y, uRange.x, (d.r * 65280. + d.g * 255.) / 65535.);
    vec3 q = uFrom + vec3((uv.x - .5 + uLens.y) / uLens.x * z, z, (uLens.z - (uv.y - .5) / uLens.w) / uLens.x * z) - uTo;
    return Spot(vec2(.5 - uLensTo.y + q.x / q.y * uLensTo.x, .5 + (uLensTo.z - q.z / q.y * uLensTo.x) * uLensTo.w), z, q.y, d.r + d.g > 0. ? 0. : 1.);
  }
  void main() {
    ivec2 g = ivec2(gl_VertexID % (uGrid.x + 1), gl_VertexID / (uGrid.x + 1));
    Spot m = spot(g);
    vec2 n = (uBox.xy + m.s * uBox.zw) * 2. - 1.;
    vHole = m.gone; vUv = vec2(g) / vec2(uGrid); vZ = m.zz; vWhole = 1.;
    ivec2 f = g + uFirst;
    if (uBack < .5 && f.x >= 0 && f.y >= 0 && f.x < uGrid.x && f.y < uGrid.y) {       // how far is this square pulled apart? 1 = as in the picture
      Spot a = spot(f), b = spot(f + ivec2(1, 0)), c = spot(f + ivec2(0, 1)), d = spot(f + ivec2(1, 1));
      float grow = .25 * (a.z / max(a.zz, .05) + b.z / max(b.zz, .05) + c.z / max(c.zz, .05) + d.z / max(d.zz, .05)) * uLensTo.x / uLens.x;
      vec2 own = uSize / vec2(uGrid) * grow, e = (d.s - a.s) * uPix, h = (c.s - b.s) * uPix;
      float wide = max(length((b.s - a.s) * uPix), length((d.s - c.s) * uPix)), high = max(length((c.s - a.s) * uPix), length((d.s - b.s) * uPix));
      vWhole = min(sqrt(own.x * own.y / max(abs(e.x * h.y - e.y * h.x) * .5, .001)), 1.2 * min(own.x / max(wide, .001), own.y / max(high, .001)));
    }
    float far = m.zz * (1. + uBack * .03) + uBack * .02;
    gl_Position = vec4(n.x * m.zz, -n.y * m.zz, ((far * 900.08 - 144.) / 899.92) * m.zz / far, m.zz);
  }`;

  /* a stretched bit of relief is a guess, not a picture: it is left out, and the wider picture shows through */
  const MESH_FS = `#version 300 es
  precision highp float;
  uniform sampler2D uImg;
  uniform float uBack;
  in vec2 vUv; in float vZ; in float vHole; flat in float vWhole;
  layout(location = 0) out vec4 o;
  layout(location = 1) out float oZ;
  void main() {
    if (vWhole < .45 || vHole > .001) discard;
    o = vec4(texture(uImg, vUv).rgb, uBack > .5 ? .5 : 1.);      // .5 marks the wider picture
    oZ = vZ;
  }`;

  const MIX_VS = `#version 300 es
  void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
  const MIX_FS = `#version 300 es
  precision highp float;
  uniform sampler2D uA, uB; uniform highp sampler2D uZa, uZb;
  uniform float uT;
  out vec4 o;
  void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    vec4 a = texelFetch(uA, p, 0), b = texelFetch(uB, p, 0);
    float za = texelFetch(uZa, p, 0).r, zb = texelFetch(uZb, p, 0).r;
    float w = smoothstep(.40, .84, uT);
    bool hasA = za > 0., hasB = zb > 0.;
    float wa = 1. - w, wb = w;
    if (hasA && hasB) {
      float t = .12 * min(za, zb), sure = a.a < .75 ? 1. : smoothstep(0., .06, uT);
      if (zb < za - t) wa *= 1. - sure, wb = max(wb, sure);       // what is nearer hides the rest
      else if (za < zb - t) wb = 0., wa = 1.;
      else if (b.a < .75 && a.a > .75) wb *= smoothstep(.55, .95, uT), wa = 1. - wb;
      else if (a.a < .75) wa *= .02;
    }
    if (!hasB) wa = 1., wb = 0.;
    if (!hasA) wa = 0., wb = 1.;
    o = vec4(hasA || hasB ? (a.rgb * wa + b.rgb * wb) / max(wa + wb, 1e-4) : vec3(.035, .05, .1), 1.);
  }`;

  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const RAW = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' };
  const load = async (src) => { const r = await fetch(src); if (!r.ok) throw new Error(src); const f = await r.blob(); return createImageBitmap(f, RAW).catch(() => createImageBitmap(f)); };          // opened off the main thread

  /** street, inside: addresses of the two pictures; data: the folder with the wider ones and the reliefs */
  async function flight(canvas, { street, inside, data }) {
    const names = ['empty', 'street', 'bare', 'room'];
    const pics = await Promise.all([data + 'empty-street.avif', street, data + 'empty-truck.avif', inside].map(load));
    const maps = await Promise.all(['street-depth', 'truck-depth', 'room-depth', 'inside-depth'].map((n) => load(`${data}${n}.png`)));
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('no WebGL2');
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('no float targets');
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');

    const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const side = gl.getExtension('KHR_parallel_shader_compile');
    const program = (vs, fs) => { const p = gl.createProgram(); gl.attachShader(p, shader(gl.VERTEX_SHADER, vs)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); return new Proxy({ p }, { get: (t, k) => (k in t ? t[k] : (t[k] = gl.getUniformLocation(p, k))) }); };
    const mesh = program(MESH_VS, MESH_FS), blend = program(MIX_VS, MIX_FS);
    for (const { p } of [mesh, blend]) {
      for (let i = 0; side && i < 120 && !gl.getProgramParameter(p, side.COMPLETION_STATUS_KHR); i++) await new Promise((r) => setTimeout(r, 25));
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'no program');
    }

    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    const texture = (img, sharp) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
      if (!sharp) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, sharp ? gl.NEAREST : gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, sharp ? gl.NEAREST : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (!sharp && aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      return t;
    };
    const pv = gl.getExtension('WEBGL_provoking_vertex'), first = !!pv; if (pv) pv.provokingVertexWEBGL(pv.FIRST_VERTEX_CONVENTION_WEBGL);
    const breathe = () => new Promise((r) => setTimeout(r));          // large uploads, one at a time: the page stays responsive

    // every picture is a sheet of triangles, bent by its relief
    const layers = [];
    for (let n = 0; n < 4; n++) {
      const m = maps[n], gw = m.width - 1, gh = m.height - 1, idx = new Uint32Array(gw * gh * 6);
      for (let j = 0, k = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const a = j * (gw + 1) + i, b = a + 1, c = a + gw + 1, d = c + 1; idx[k] = first ? c : a; idx[k + 1] = first ? b : c; idx[k + 2] = first ? a : b; idx[k + 3] = c; idx[k + 4] = d; idx[k + 5] = b; k += 6; }
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); gl.bindVertexArray(null);
      layers.push({ ...SHOTS[names[n]], gw, gh, vao, count: idx.length, img: texture(pics[n]), map: texture(m, true) });
      await breathe();
    }
    const plain = gl.createVertexArray(), origin = first ? [0, -1] : [-1, 0];

    const target = () => ({ fb: gl.createFramebuffer(), c: gl.createTexture(), z: gl.createTexture(), d: gl.createRenderbuffer() });
    const T = [target(), target()];
    let W = 0, H = 0;
    const size = (w, h) => {
      if (w === W && h === H) return;
      W = canvas.width = w; H = canvas.height = h;
      T.forEach((t) => {
        for (const [tex, fmt] of [[t.c, gl.RGBA8], [t.z, gl.R16F]]) {
          gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, fmt, w, h, 0, fmt === gl.RGBA8 ? gl.RGBA : gl.RED, fmt === gl.RGBA8 ? gl.UNSIGNED_BYTE : gl.HALF_FLOAT, null);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        }
        gl.bindRenderbuffer(gl.RENDERBUFFER, t.d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.c, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, t.z, 0);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, t.d); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      });
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('framebuffer');
    };

    /** t: 0 in the street .. 1 in the room; mx, my: how far the viewer leans (-1..1); box: the 16:9 frame at both ends */
    function draw(t, mx, my, boxA, boxB) {
      const a = SHOTS.street, b = SHOTS.room, lean = .03 + .09 * (1 - ease(t / .22)) + .07 * ease((t - .78) / .22);
      // straight at the opening first, then in: no wall is ever crossed
      const px = mix(a.p[0], b.p[0], Math.min(1, t * 1.12) ** .92), cam = [px + mx * lean, mix(a.p[1], b.p[1], t), mix(a.p[2], b.p[2], t) - my * lean * .55];
      const lens = 1 / mix(1 / a.lens, 1 / b.lens, t), sx = mix(a.sx, b.sx, t) - mx * lean * .012, sy = mix(a.sy, b.sy, t);
      const k = t * t * (3 - 2 * t), box = boxA.map((v, i) => mix(v, boxB[i], k));
      gl.useProgram(mesh.p); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.viewport(0, 0, W, H);       // seen from behind = no longer there
      gl.uniform3fv(mesh.uTo, cam); gl.uniform4f(mesh.uLensTo, lens, sx, sy, WIDE); gl.uniform4fv(mesh.uBox, box);
      gl.uniform1i(mesh.uImg, 0); gl.uniform1i(mesh.uDepth, 1);
      for (let i = 0; i < 2; i++) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, T[i].fb); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]); gl.clearBufferfv(gl.DEPTH, 0, [1]);
        if (!i && t >= .999) continue;
        for (let n = i * 2; n < i * 2 + 2; n++) {
          const s = layers[n];
          gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, s.img); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, s.map);
          gl.uniform3fv(mesh.uFrom, s.p); gl.uniform4f(mesh.uLens, s.lens, s.sx, s.sy, s.ar); gl.uniform2f(mesh.uRange, 1 / s.near, 1 / s.far); gl.uniform1f(mesh.uBack, s.back);
          gl.uniform2i(mesh.uGrid, s.gw, s.gh); gl.uniform2f(mesh.uSize, box[2] * W, box[2] * W / s.ar); gl.uniform2f(mesh.uPix, box[2] * W, box[3] * H); gl.uniform2iv(mesh.uFirst, origin);
          gl.bindVertexArray(s.vao); gl.drawElements(gl.TRIANGLES, s.count, gl.UNSIGNED_INT, 0);
        }
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.useProgram(blend.p); gl.bindVertexArray(plain);
      [T[0].c, T[1].c, T[0].z, T[1].z].forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); });
      gl.uniform1i(blend.uA, 0); gl.uniform1i(blend.uB, 1); gl.uniform1i(blend.uZa, 2); gl.uniform1i(blend.uZb, 3); gl.uniform1f(blend.uT, t);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    return { size, draw, gl };
  }

  window.THFlight = flight;
})();
