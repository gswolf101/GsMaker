// Shaders de pós-processamento (WebGL): rodam sobre a imagem final do palco e na exportação.
// FX.apply(canvas2d, cfg) troca o conteúdo do canvas pela imagem com os efeitos; cfg = { chave: 0..1 }.
const FX = (() => {
  // chave, nome, dica
  const LIST = [
    ['bloom', 'Brilho (bloom)', 'Luzes fortes vazam e brilham'],
    ['rays', 'Raios de luz', 'Feixes saindo de cima à direita'],
    ['grade', 'Cinema (azul e laranja)', 'Sombras azuladas, luzes alaranjadas'],
    ['warm', 'Quente (pôr do sol)', 'Tom alaranjado'],
    ['cold', 'Frio (noite)', 'Tom azulado'],
    ['noir', 'Preto e branco', ''],
    ['sepia', 'Sépia', 'Foto antiga'],
    ['poster', 'Poucas cores', 'Reduz as cores, visual de quadrinho'],
    ['gb', 'Game Boy', 'Paleta verde de 4 tons'],
    ['pix', 'Pixelado', 'Pixels grandes'],
    ['crt', 'TV de tubo (CRT)', 'Linhas, curvatura e grade de cores'],
    ['chroma', 'Cores separadas (VHS)', 'Aberração cromática'],
    ['tilt', 'Miniatura (tilt-shift)', 'Desfoca em cima e embaixo'],
    ['sharp', 'Nitidez', ''],
    ['vig', 'Vinheta', 'Escurece os cantos'],
    ['grain', 'Granulado', 'Ruído de filme'],
  ];
  const PRESETS = {
    'Nenhum': {},
    'Cinema': { grade: 0.8, vig: 0.45, grain: 0.2, bloom: 0.25 },
    'Sonho': { bloom: 0.8, rays: 0.45, warm: 0.25, vig: 0.2 },
    'Pôr do sol': { warm: 0.7, rays: 0.5, bloom: 0.4, vig: 0.4 },
    'Noite fria': { cold: 0.7, vig: 0.6, bloom: 0.3, grain: 0.15 },
    'Neon': { bloom: 0.9, chroma: 0.3, grade: 0.5, vig: 0.3 },
    'TV antiga': { crt: 0.9, chroma: 0.35, grain: 0.3, vig: 0.4 },
    'VHS': { chroma: 0.8, grain: 0.45, crt: 0.35, warm: 0.15 },
    'Pixel art': { pix: 0.45, poster: 0.35, sharp: 0.2 },
    'Game Boy': { gb: 1, pix: 0.35 },
    'Preto e branco': { noir: 1, grain: 0.25, vig: 0.4 },
    'Foto antiga': { sepia: 0.9, grain: 0.35, vig: 0.55 },
    'Miniatura': { tilt: 0.9, grade: 0.25, sharp: 0.3 },
  };
  const KEYS = LIST.map(x => x[0]);
  const active = cfg => !!cfg && KEYS.some(k => cfg[k] > 0);

  const VS = 'attribute vec2 p; varying vec2 uv; void main(){ uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }';
  const FS = `precision highp float;
varying vec2 uv; uniform sampler2D t; uniform vec2 res; uniform float time;
uniform float bloom, rays, grade, warm, cold, noir, sepia, poster, gb, pix, crt, chroma, tilt, sharp, vig, grain;
float lum(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }
vec4 tx(vec2 q){ return texture2D(t, clamp(q, 0., 1.)); }
void main(){
  vec2 q = uv; float mask = 1.;
  if (crt > 0.) { // curvatura da tela
    vec2 c = q * 2. - 1.; c *= 1. + dot(c, c) * .09 * crt; q = c * .5 + .5;
    if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) { gl_FragColor = vec4(0., 0., 0., 1.); return; }
  }
  if (pix > 0.) { float s = max(1., floor(pix * 22. * res.y / 720.)); vec2 g = res / s; q = (floor(q * g) + .5) / g; }
  vec2 px = 1. / res;
  vec4 col = tx(q);
  if (chroma > 0.) { float o = chroma * 7. * px.x; col.r = tx(q + vec2(o, 0.)).r; col.b = tx(q - vec2(o, 0.)).b; col.g = tx(q + vec2(0., o * .35)).g * .5 + col.g * .5; }
  if (tilt > 0.) { // desfoque que cresce longe do meio
    float k = smoothstep(.12, .5, abs(q.y - .5)) * tilt * 9.; vec4 a = col; float n = 1.;
    for (int i = 0; i < 12; i++) { float f = float(i) / 12. * 6.2832; vec2 d = vec2(cos(f), sin(f)) * px * k * (.4 + float(i) / 12.); a += tx(q + d); n += 1.; }
    col = a / n;
  }
  if (sharp > 0.) { vec4 b = (tx(q + vec2(px.x, 0.)) + tx(q - vec2(px.x, 0.)) + tx(q + vec2(0., px.y)) + tx(q - vec2(0., px.y))) * .25; col.rgb += (col.rgb - b.rgb) * sharp * 2.5; }
  if (bloom > 0.) {
    vec3 acc = vec3(0.); float w = 0.;
    for (int i = 0; i < 24; i++) {
      float f = float(i); float a = f * 2.39996, r = sqrt((f + .5) / 24.) * (.012 + .03 * bloom) * res.y;
      vec3 s = tx(q + vec2(cos(a), sin(a)) * r * px).rgb; float b = smoothstep(.45, 1., lum(s));
      acc += s * b; w += 1.;
    }
    col.rgb += acc / w * bloom * 2.2;
  }
  if (rays > 0.) {
    vec2 L = vec2(.78, .22); vec2 d = (L - q) / 28.; vec2 s = q; vec3 acc = vec3(0.); float dec = 1.;
    for (int i = 0; i < 28; i++) { s += d; vec3 c = tx(s).rgb; acc += c * smoothstep(.62, 1., lum(c)) * dec; dec *= .955; }
    col.rgb += acc / 28. * rays * 1.8 * vec3(1., .92, .75);
  }
  vec3 c = col.rgb;
  if (grade > 0.) { float l = lum(c); c = mix(c, c * mix(vec3(.75, .95, 1.2), vec3(1.2, 1., .8), smoothstep(.15, .8, l)), grade); c = mix(c, (c - .5) * 1.12 + .5, grade * .6); }
  if (warm > 0.) c *= mix(vec3(1.), vec3(1.18, 1., .78), warm);
  if (cold > 0.) c = mix(c, c * vec3(.72, .9, 1.25) * .92, cold);
  if (sepia > 0.) c = mix(c, vec3(lum(c)) * vec3(1.2, 1., .75), sepia);
  if (noir > 0.) c = mix(c, vec3(lum(c)), noir);
  if (poster > 0.) { float n = mix(32., 3., poster); c = mix(c, floor(c * n + .5) / n, min(1., poster * 3.)); }
  if (gb > 0.) {
    float l = lum(c); vec3 g = l < .25 ? vec3(.06, .22, .06) : l < .5 ? vec3(.19, .38, .19) : l < .75 ? vec3(.55, .67, .06) : vec3(.61, .74, .06);
    if (l >= .75) g = vec3(.78, .86, .35); c = mix(c, g, gb);
  }
  if (crt > 0.) {
    float sl = .78 + .22 * sin(q.y * res.y * 3.14159); c *= mix(1., sl, crt);
    float m = mod(floor(q.x * res.x), 3.); c *= mix(vec3(1.), vec3(m < 1. ? 1.15 : .88, m >= 1. && m < 2. ? 1.15 : .88, m >= 2. ? 1.15 : .88), crt * .6);
    c *= 1. + .04 * sin(time * 9. + q.y * 6.) * crt;
  }
  if (vig > 0.) { vec2 d = uv - .5; c *= 1. - smoothstep(.25, .8, length(d * vec2(1., .9))) * vig * 1.1; }
  if (grain > 0.) c += (hash(floor(uv * res / max(1., res.y / 720.))) - .5) * grain * .45;
  gl_FragColor = vec4(c, col.a);
}`;

  let gl, cv, prog, tex, loc = {}, failed = false;
  function init() {
    cv = document.createElement('canvas');
    gl = cv.getContext('webgl', { premultipliedAlpha: false, alpha: true, preserveDrawingBuffer: true, antialias: false });
    if (!gl) { failed = true; return; }
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    try {
      prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    } catch (e) { console.warn('FX:', e); failed = true; return; }
    gl.useProgram(prog);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    for (const n of ['res', 'time', 't', ...KEYS]) loc[n] = gl.getUniformLocation(prog, n);
  }
  let time = 0;
  function apply(canvas, cfg) {
    if (!active(cfg) || failed) return false;
    if (!gl) init();
    if (failed) return false;
    const w = canvas.width, h = canvas.height;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.uniform1i(loc.t, 0); gl.uniform2f(loc.res, w, h); gl.uniform1f(loc.time, api.time);
    for (const k of KEYS) gl.uniform1f(loc[k], Math.max(0, Math.min(1, +cfg[k] || 0)));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    const g = canvas.getContext('2d');
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'copy'; g.drawImage(cv, 0, 0); g.restore();
    return true;
  }
  const api = { LIST, PRESETS, KEYS, active, apply, time: 0 };
  return api;
})();
