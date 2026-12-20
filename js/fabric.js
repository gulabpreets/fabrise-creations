/* Draws knitted fabric with WebGL: stitches, TPU film, water droplets and print.
   Renders only when something changes, so it costs nothing at rest. */
(function () {
  const VERT = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
  const FRAG = `
precision highp float;
uniform vec2 uRes, uLight;
uniform float uStitch, uKnit, uFilm, uPrint, uDrops, uPattern;

float hash(vec2 p){ p = fract(p*vec2(123.34, 345.45)); p += dot(p, p+34.345); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }

// Height of a stockinette stitch: two mirrored legs forming a V.
float knit(vec2 p){
  p.x += .05*(noise(p*.45)-.5); p.y += .12*(noise(p*.35+9.)-.5);
  float x = fract(p.x)-.5, ax = abs(x);
  float fy = fract(p.y*1.3 - ax*1.5)-.5;
  float a = (ax-.25)/.262, b = fy/.54;
  float body = sqrt(max(0., 1.-a*a)) * pow(max(0., 1.-b*b), .32);
  float ply = sin((a*1.5 + fy*5.5)*6.2831*.8)*.045;
  float fuzz = (noise(vec2(a*7., fy*5.)+floor(p)*7.)-.5)*.11;
  return body + (ply+fuzz)*body;
}

float leaf(vec2 p, vec2 b, float ang, float L, float w){
  p -= b; float c=cos(ang), s=sin(ang); vec2 q = vec2(c*p.x+s*p.y, -s*p.x+c*p.y);
  float t = q.x/L; if(t<=0.||t>=1.) return 0.;
  float hw = w*pow(sin(3.14159*pow(t,.8)), .85);
  float aa = .07;
  return (1.-smoothstep(-aa, aa, abs(q.y)-hw)) * mix(1., smoothstep(.02,.09,abs(q.y)), .55);
}

vec4 printed(vec2 p){
  vec3 col = vec3(1.); float m = 0.;
  if(uPattern < .5){
    for(int k=0;k<2;k++){
      float fk = float(k);
      vec2 q = p/13. + fk*.5, id = floor(q); vec2 f = (fract(q)-.5)*13.;
      float r = (hash(id+fk*17.)-.5)*1.5 + fk*2.6;
      f = mat2(cos(r),-sin(r),sin(r),cos(r))*f;
      f.x += .025*f.y*f.y;
      float s = (1.-smoothstep(.05,.16,abs(f.x)))*step(abs(f.y),4.1);
      float l = leaf(f, vec2(0.,3.6), 1.57, 2.1, .52);
      for(int i=0;i<4;i++){ float y=-3.+float(i)*1.75, L=2.75-float(i)*.28;
        l = max(l, leaf(f, vec2(0.,y), .75, L, .6)); l = max(l, leaf(f, vec2(0.,y+.7), 2.39, L, .6)); }
      vec3 c = k==0 ? vec3(.13,.36,.40) : vec3(.80,.50,.36);
      float mm = max(s,l); col = mix(col, c, mm); m = max(m, mm);
    }
  } else if(uPattern < 1.5){
    float x = abs(mod(p.x, 10.)-5.);
    m = 1.-smoothstep(0.,.1,x-1.1);
    m = max(m, 1.-smoothstep(0.,.1,abs(x-2.)-.16)); m = max(m, 1.-smoothstep(0.,.1,abs(x-2.8)-.1));
    col = vec3(.17,.27,.43);
  } else if(uPattern < 2.5){
    col = vec3(.93,.95,.94);
    for(int j=2;j>=-1;j--){
      float row = floor(p.y/4.)+float(j), off = mod(row,2.)*.5;
      float cx = (floor(p.x/8.-off)+.5+off)*8.;
      float d = length(p-vec2(cx, row*4.))/4.5;
      if(d<1.){
        vec3 tone = mix(vec3(.18,.45,.52), vec3(.72,.85,.84), hash(vec2(row,cx))*.75);
        float line = max(1.-smoothstep(0.,.02,abs(d-.95)-.04), max(1.-smoothstep(0.,.02,abs(d-.66)-.02), 1.-smoothstep(0.,.02,abs(d-.38)-.02)));
        col = mix(tone, vec3(.97), line); }
    }
    m = 1.;
  } else {
    col = vec3(.99,.92,.89); m = 1.;
    for(int k=0;k<2;k++){
      float fk = float(k);
      vec2 q = p/11. + fk*.5, id = floor(q); vec2 f = (fract(q)-.5)*11.;
      f += (vec2(hash(id+3.),hash(id+8.))-.5)*1.6;
      float an = atan(f.y,f.x)+hash(id+fk)*6.28, d = length(f);
      float R = (k==0?3.1:1.9)*(.72+.28*abs(cos(an*2.5)));
      vec3 pet = k==0 ? mix(vec3(.62,.20,.27), vec3(.84,.43,.42), d/3.1) : mix(vec3(.93,.66,.42), vec3(.98,.93,.88), d/1.9);
      col = mix(col, pet, 1.-smoothstep(-.1,.1,d-R));
      col = mix(col, vec3(.95,.80,.45), 1.-smoothstep(-.1,.1,d-(k==0?.65:.4)));
    }
  }
  return vec4(col, m);
}

float drapeAt(vec2 p){ return noise(p*.06)*.6 + noise(p*.025+4.); }

vec3 cloth(vec2 p, vec3 L, float film, float ink){
  float e = .045, h = knit(p);
  vec2 g = vec2(knit(p+vec2(e,0.))-h, knit(p+vec2(0.,e))-h)/e;
  g = clamp(g, -3., 3.)*mix(.42, .2, film);
  float dr = drapeAt(p);
  vec2 dg = vec2(drapeAt(p+vec2(1.,0.))-dr, drapeAt(p+vec2(0.,1.))-dr);
  vec3 n = normalize(vec3(-g - dg*4., 1.));
  float lit = clamp(dot(n, L), 0., 1.);
  float ao = mix(mix(.5,.74,film), 1., smoothstep(0., .75, h));
  vec4 pr = printed(p);
  vec3 alb = mix(vec3(.965,.975,.98), pr.rgb, pr.a*ink*.94);
  vec3 c = alb * mix(vec3(.66,.71,.74), vec3(1.10,1.09,1.08), lit*1.05) * mix(vec3(.86,.90,.93), vec3(1.), ao) * mix(.86,1.,ao);
  vec3 nf = normalize(vec3(-g*.35 - dg*9., 1.));
  float sp = pow(max(0., dot(nf, normalize(L+vec3(0.,0.,1.)))), 60.);
  return mix(c, c*vec3(.93,.975,.99)+sp*.22, film);
}

// Droplets on a jittered grid. Returns position inside the drop (-1..1), radius, and 1 when inside.
vec4 drop(vec2 p, float cell, float seed, float dens, float amount, vec2 sh, out float shade, out vec2 ctr){
  vec4 best = vec4(0.); shade = 0.; ctr = p; vec2 id = floor(p/cell);
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec2 c = id+vec2(float(i),float(j)); float r = hash(c+seed);
    if(r > dens) continue;
    vec2 o = (c+.5+(vec2(hash(c+seed+2.1),hash(c+seed+5.7))-.5)*.5)*cell;
    float R = cell*mix(.12,.36,pow(hash(c+seed+9.3),1.6))*smoothstep(r*.6, r*.6+.4, amount);
    if(R<.02) continue;
    vec2 d = (p-o)/R; float an = atan(d.y,d.x);
    float wob = 1.+.07*sin(an*2.+r*40.)+.04*sin(an*3.+r*90.); d /= wob;
    if(length(d)<1.) { best = vec4(d, R, 1.); ctr = o; }
    float ls = length((p-o-sh*R*.28)/R)/wob; shade = max(shade, 1.-smoothstep(.8,1.18,ls));
  }
  return best;
}

void main(){
  vec2 uv = gl_FragCoord.xy/uRes, p = gl_FragCoord.xy/uStitch;
  vec3 L = normalize(vec3(-.55+uLight.x*.5, .62+uLight.y*.4, .72));

  // Courses are formed one after another, stitch by stitch.
  float ax = abs(fract(p.x)-.5), row = floor(p.y*1.3-ax*1.5);
  float total = uRes.y/uStitch*1.3+1.;
  float made = row + floor(p.x)/(uRes.x/uStitch);
  if(made > uKnit*(total+2.)-1.5){ gl_FragColor = vec4(0.); return; }

  float edge = uFilm*1.25-.1 - (uv.x*.85+(1.-uv.y)*.15);
  float film = uFilm<=0. ? 0. : smoothstep(0.,.006,edge);
  float lip = uFilm<=0.||uFilm>=1. ? 0. : 1.-smoothstep(0.,.022,abs(edge-.006));
  float ink = uPrint<=0. ? 0. : smoothstep(0.,.01, uPrint*1.04-(1.-uv.y));

  vec2 q = p, lit2 = normalize(L.xy); vec4 d = vec4(0.); float sh = 0.;
  if(uDrops>0. && film>.5){
    float s1, s2; vec2 c1, c2;
    vec4 big = drop(p, 9., 1.7, .62, uDrops, -lit2, s1, c1);
    vec4 tiny = drop(p, 2.9, 31.3, .5, uDrops, -lit2, s2, c2);
    vec2 c = c1; d = big; if(big.w<.5){ d = tiny; c = c2; }
    sh = max(s1, s2*.8)*(1.-d.w);
    if(d.w>.5){ float l=length(d.xy); q = c + d.xy*d.z*(.62+.38*l*l*l); }
  }
  vec3 col = cloth(q, L, film, ink);
  col *= 1.-sh*.30*vec3(1.,.82,.72);
  if(d.w>.5){
    float l = length(d.xy), along = dot(d.xy, lit2);
    col *= mix(vec3(1.), vec3(.60,.74,.80), smoothstep(-.35,1.,along)*.75);
    col += vec3(.30,.32,.32)*smoothstep(.15,.95,-along)*(1.-smoothstep(.9,1.,l));
    col *= 1.-.32*smoothstep(.82,1.,l);
    vec2 hp = mat2(.75,.66,-.66,.75)*(d.xy-lit2*.52);
    col += (1.-smoothstep(.12,.2,length(hp*vec2(1.,1.9))))*.95;
  }
  col += lip*.28;
  gl_FragColor = vec4(clamp(col,0.,1.), 1.);
}`;

  const NAMES = ["uRes", "uLight", "uStitch", "uKnit", "uFilm", "uPrint", "uDrops", "uPattern"];

  window.createCloth = function (canvas, opts) {
    const gl = canvas.getContext("webgl", { alpha: true, antialias: false, powerPreference: "low-power" });
    if (!gl) return null;
    const uniforms = {};
    const state = Object.assign({ stitch: 24, knit: 1, film: 0, print: 0, drops: 0, pattern: 0, light: [0, 0] }, opts);
    let visible = false, queued = false, ready = false;

    function setup() {
      const program = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, src);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader));
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const a = gl.getAttribLocation(program, "a");
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      for (const n of NAMES) uniforms[n] = gl.getUniformLocation(program, n);
      return true;
    }

    function draw() {
      queued = false;
      if (!ready || !visible) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
      if (!w || !h) return;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      gl.uniform2f(uniforms.uRes, w, h);
      gl.uniform2f(uniforms.uLight, state.light[0], state.light[1]);
      gl.uniform1f(uniforms.uStitch, state.stitch * dpr);
      gl.uniform1f(uniforms.uKnit, state.knit);
      gl.uniform1f(uniforms.uFilm, state.film);
      gl.uniform1f(uniforms.uPrint, state.print);
      gl.uniform1f(uniforms.uDrops, state.drops);
      gl.uniform1f(uniforms.uPattern, state.pattern);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function request() { if (!queued) { queued = true; requestAnimationFrame(draw); } }

    ready = setup();
    if (!ready) return null;
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); ready = false; });
    canvas.addEventListener("webglcontextrestored", () => { ready = setup(); request(); });
    new ResizeObserver(request).observe(canvas);
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; request(); }, { rootMargin: "100px" }).observe(canvas);
    return { state, set(next) { Object.assign(state, next); request(); } };
  };
})();
