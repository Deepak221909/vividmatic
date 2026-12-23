// WebGL2 picture engine: denoise, dehaze, local light, white balance, colour, LUT look, sharpen.
export const LOGS = ['Standard video', 'Apple Log', 'Sony S-Log3', 'Panasonic V-Log', 'Canon Log 3', 'DJI D-Log'];
export const ZERO = { exposure: 0, shadows: 0, highlights: 0, contrast: 0, blacks: 0, clarity: 0, dehaze: 0, warmth: 0, tint: 0, vibrance: 0, denoise: 0, sharpen: 0, vignette: 0, grain: 0 };

const VS = `#version 300 es
in vec2 p; out vec2 uv; uniform float uFlip;
void main(){ uv = p*.5+.5; if(uFlip>.5) uv.y=1.-uv.y; gl_Position=vec4(p,0,1); }`;
const HEAD = `#version 300 es
precision highp float; precision highp sampler3D;
in vec2 uv; out vec4 o;
uniform sampler2D uSrc; uniform int uRot, uLog; uniform vec2 uPx; uniform vec4 uWin;
const vec3 W=vec3(.2126,.7152,.0722);
vec2 suv(vec2 u){ u=uWin.xy+u*uWin.zw; if(uRot==90) return vec2(u.y,1.-u.x); if(uRot==180) return 1.-u; if(uRot==270) return vec2(1.-u.y,u.x); return u; }
float lg(float x){
  if(uLog==1){ float P=47.28711236*pow(.01+.05641088,2.); return x>=P? exp2((x-.69336945)/.08550479)-.00964052 : sqrt(max(x,0.)/47.28711236)-.05641088; }
  if(uLog==2) return x>=.16736? pow(10.,(x*1023.-420.)/261.5)*.19-.01 : (x*1023.-95.)*.01125/76.21029;
  if(uLog==3) return x<.181? (x-.125)/5.6 : pow(10.,(x-.598206)/.241514)-.00873;
  if(uLog==4) return x<.097465? -(pow(10.,(.12783901-x)/.36726845)-1.)/14.98325 : x<=.152779? (x-.12512219)/1.9754798 : (pow(10.,(x-.12240537)/.36726845)-1.)/14.98325;
  return x<=.14? (x-.0929)/6.025 : (pow(10.,3.89616*x-2.27752)-.0108)/.9892;
}
vec3 inp(vec3 c){
  if(uLog==0) return c;
  vec3 l=max(vec3(lg(c.r),lg(c.g),lg(c.b)),0.); float y=dot(l,W); l=max(mix(vec3(y),l,1.45),0.);
  l*=.95; l=(l*(2.51*l+.03))/(l*(2.43*l+.59)+.14); return pow(clamp(l,0.,1.),vec3(1./2.2));
}
vec3 tap(vec2 u){ return inp(texture(uSrc,suv(clamp(u,0.,1.))).rgb); }
`;
const F_SMALL = HEAD + `uniform vec2 uCell;
void main(){ float y=0.,y2=0.,d=0.; for(int i=0;i<16;i++){ vec2 q=(vec2(i%4,i/4)+.5)/4.-.5; vec3 c=tap(uv+q*uCell); float l=dot(c,W); y+=l; y2+=l*l; d+=min(c.r,min(c.g,c.b)); } o=vec4(y,y2,d,16.)/16.; }`;
const F_BLUR = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D uA; uniform vec2 uDir; uniform float uAB;
void main(){ vec4 s=vec4(0); float w=0.; for(int i=-7;i<=7;i++){ float g=exp(-float(i*i)/24.); s+=g*texture(uA,uv+uDir*float(i)); w+=g; } s/=w;
 if(uAB>.5){ float v=max(s.y-s.x*s.x,0.), a=v/(v+.012); s=vec4(a,s.x*(1.-a),s.z,1.);} o=s; }`;
const F_MAIN = HEAD + `
uniform sampler2D uAB; uniform sampler3D uLut; uniform float uLutN,uMix,uSplit,uBlk,uNoise,uSeed;
uniform float uExp,uSh,uHi,uCon,uCla,uHaze,uVib,uDn,uSp,uVig,uGr,uGs,uAA; uniform vec3 uWB;
float rnd(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){
  vec2 U=uv; bool raw=uv.x<uSplit;
  if(uSplit<-1.5){ raw=U.y<.5; U.y=fract(U.y*2.); } else if(uSplit<-.5){ raw=U.x<.5; U.x=fract(U.x*2.); }
  vec3 c0; if(uAA>.5){ vec2 a=uPx*.25; c0=.25*(texture(uSrc,suv(U+a)).rgb+texture(uSrc,suv(U-a)).rgb+texture(uSrc,suv(U+vec2(a.x,-a.y))).rgb+texture(uSrc,suv(U+vec2(-a.x,a.y))).rgb); } else c0=texture(uSrc,suv(U)).rgb;
  if(raw){ o=vec4(c0,1); return; }
  vec3 c=inp(c0); float Y0=dot(c,W); float near=Y0*2.,nw=2.; 
  // edge-aware denoise: brightness gently, colour speckle more strongly
  float sL=.006+uNoise*3.2*uDn, sC=.03+uNoise*6.*uDn; float yl=Y0,wl=1.; vec3 ch=c-Y0; float wc=1.; 
  for(int i=0;i<20;i++){ float fi=float(i)+.5; float r=sqrt(fi/20.)*4.5; float a=fi*2.39996; vec2 q=vec2(cos(a),sin(a))*r;
    vec3 t=tap(U+q*uPx); float ty=dot(t,W), d=ty-Y0;
    float gl=exp(-d*d/(2.*sL*sL))*exp(-r*r/9.); float gc=exp(-d*d/(2.*sC*sC));
    yl+=ty*gl; wl+=gl; ch+=(t-ty)*gc; wc+=gc; if(r<2.2){ near+=ty; nw+=1.; } }
  float Yd=mix(Y0,yl/wl,min(uDn*1.2,1.)); vec3 C=mix(c-Y0,ch/wc,min(uDn*1.4,1.));
  c=Yd+C;
  float hf=Y0-near/nw; float core=.004+uNoise*2.2; hf=sign(hf)*max(abs(hf)-core,0.); hf=clamp(hf,-.06,.06);
  vec2 pu=uWin.xy+U*uWin.zw; vec3 ab=texture(uAB,pu).xyz; float base=clamp(ab.x*Yd+ab.y,0.,1.);
  // haze
  float v=uHaze*.85*ab.z; c=(c-v)/(1.-v); base=max((base-v)/(1.-v),0.);
  // light
  float e=exp2(uExp/2.2); c=c*uWB*e; base*=e;
  float B=clamp(base,0.,1.6), nB=B; float ib=max(1.-B,0.);
  nB+=uSh*1.9*B*ib*ib*ib; nB-=uHi*.42*smoothstep(.5,1.,B)*(B-.45);
  float k=nB/max(B,.004); 
  float Yc=max(dot(c,W),0.); k*=clamp(pow((Yc+.03)/(base+.03),uCla*.55),.7,1.4);
  c=max(c,0.)*k;
  float Wm=max(1.,(e*(1.-.23*uHi)-.85)/.15), m=max(c.r,max(c.g,c.b));
  if(m>.85){ float t=(m-.85)/.15; float m2=min(.85+.15*t*(1.+t/(Wm*Wm))/(1.+t),1.); c=mix(c*(m2/m),min(c,1.),.25); }
  c=clamp((c-uBlk)/(1.-uBlk),0.,1.);
  c+=uCon*1.8*c*(1.-c)*(c-.42);
  // colour, easy on skin
  float y=dot(c,W), mx=max(c.r,max(c.g,c.b)), mn=min(c.r,min(c.g,c.b)), s=(mx-mn)/(mx+.05);
  float blue=smoothstep(.02,.2,c.b-c.r);
  float skin=smoothstep(.0,.12,c.r-c.g)*smoothstep(.0,.06,c.g-c.b)*(1.-smoothstep(.55,.8,s));
  c=mix(vec3(y),c,1.+uVib*(1.-s)*(1.-.5*skin)*(1.-.75*blue)*(1.-.6*uDn*(1.-smoothstep(.05,.25,y))));
  c=clamp(c+hf*uSp*2.6*mix(.5,1.,smoothstep(.04,.2,y)),0.,1.);
  if(uMix>0.) c=mix(c,texture(uLut,c*(uLutN-1.)/uLutN+.5/uLutN).rgb,uMix);
  if(uVig!=0.){ vec2 q=pu-.5; c*=1.-uVig*.75*smoothstep(.12,.55,dot(q,q)*1.15); }
  if(uGr>0.){ vec2 g=floor(gl_FragCoord.xy/uGs); float n=rnd(g+uSeed*3.)+rnd(g.yx+uSeed*5.+19.)-1.; float l=dot(c,W); c+=n*uGr*.13*(.35+2.6*l*(1.-l)); }
  c+=(rnd(gl_FragCoord.xy+uSeed)+rnd(gl_FragCoord.yx+uSeed+71.)-1.)/255.;
  o=vec4(c,1);
}`;

// packs the finished picture as broadcast (BT.709, video range) 4:2:0, so every app reads the colours the same way
const F_YUV = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D uP; uniform vec2 uS;
float Y(vec2 p){ return (16.+219.*dot(texture(uP,p/uS).rgb,vec3(.2126,.7152,.0722)))/255.; }
void main(){ vec2 f=floor(gl_FragCoord.xy); 
  if(f.y<uS.y){ float x=f.x*4.+.5, y=f.y+.5; o=vec4(Y(vec2(x,y)),Y(vec2(x+1.,y)),Y(vec2(x+2.,y)),Y(vec2(x+3.,y))); return; }
  float r=f.y-uS.y, v=step(uS.y*.25,r); r-=v*uS.y*.25; float h=step(uS.x*.125,f.x), x=(f.x-h*uS.x*.125)*4., y=(r*2.+h)*2.+1.; vec4 k;
  for(int i=0;i<4;i++){ vec3 c=texture(uP,vec2((x+float(i))*2.+1.,y)/uS).rgb; float l=dot(c,vec3(.2126,.7152,.0722)); k[i]=(128.+224.*(v>.5?(c.r-l)/1.5748:(c.b-l)/1.8556))/255.; } o=k; }`;

export class Engine {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) throw Error('This browser cannot run the video engine (WebGL 2 is missing).');
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw Error('This device cannot run the video engine.');
    this.canvas = canvas; this.lookN = 2;
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.small = this.prog(F_SMALL); this.blur = this.prog(F_BLUR); this.main = this.prog(F_MAIN);
    this.src = this.tex(); this.lut = gl.createTexture(); this.fb = gl.createFramebuffer();
    this.setLut({ n: 2, d: new Float32Array([0,0,0,1, 1,0,0,1, 0,1,0,1, 1,1,0,1, 0,0,1,1, 1,0,1,1, 0,1,1,1, 1,1,1,1]) });
    this.view = null; this.rot = 0; this.log = 0; this.noise = .004; this.seed = 0;
  }
  prog(fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) {
      const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error('Shader: ' + gl.getShaderInfoLog(h));
      gl.attachShader(p, h);
    }
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a] = gl.getUniformLocation(p, a); }
    return { p, u };
  }
  tex(filter) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter || gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    return t;
  }
  setLut({ n, d }) {
    const gl = this.gl; gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_3D, this.lut);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA16F, n, n, n, 0, gl.RGBA, gl.FLOAT, d);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.CLAMP_TO_EDGE);
    this.lookN = n; gl.activeTexture(gl.TEXTURE0);
  }
  // w,h are the picture's upright size
  upload(frame, w, h, rot = 0) {
    const gl = this.gl; this.w = w; this.h = h; this.rot = rot;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.src);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, frame);
    this.dirty = true;
  }
  use(P, w, h, flip, win) {
    const gl = this.gl, u = P.u; gl.useProgram(P.p); gl.viewport(0, 0, w, h);
    gl.uniform1f(u.uFlip, flip ? 1 : 0); gl.uniform1i(u.uSrc, 0); gl.uniform1i(u.uRot, this.rot); gl.uniform1i(u.uLog, this.log);
    if (u.uWin) gl.uniform4fv(u.uWin, win || [0, 0, 1, 1]);
    return u;
  }
  target(t) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); }
  prep() {
    if (!this.dirty) return; this.dirty = false;
    const gl = this.gl, s = Math.min(1, 200 / Math.max(this.w, this.h)), w = Math.max(8, Math.round(this.w * s)), h = Math.max(8, Math.round(this.h * s));
    if (this.sw !== w || this.sh !== h) {
      this.sw = w; this.sh = h; (this.pp || []).forEach(t => gl.deleteTexture(t));
      gl.activeTexture(gl.TEXTURE1);
      this.pp = [0, 1].map(() => { const t = this.tex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); return t; });
    }
    let u = this.use(this.small, w, h, false); gl.uniform2f(u.uCell, 1 / w, 1 / h);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.src); 
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
    this.target(this.pp[0]); gl.drawArrays(gl.TRIANGLES, 0, 3);
    u = this.use(this.blur, w, h, false); gl.uniform1i(u.uA, 1);
    [[0, 1, 1 / w, 0, 0], [1, 0, 0, 1 / h, 1], [0, 1, 1 / w, 0, 0], [1, 0, 0, 1 / h, 0]].forEach(([a, b, x, y, ab]) => {
      gl.bindTexture(gl.TEXTURE_2D, null); this.target(this.pp[b]); gl.bindTexture(gl.TEXTURE_2D, this.pp[a]);
      gl.uniform2f(u.uDir, x, y); gl.uniform1f(u.uAB, ab); gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
  }
  // v: settings 0..1 (or -1..1), mix: look strength, split: 0..1 share of the left side left untouched
  draw(v, mix = 0, split = 0, fbo = null) {
    const gl = this.gl; this.prep();
    const w = fbo ? fbo.w : this.canvas.width, h = fbo ? fbo.h : this.canvas.height;
    if (fbo) this.target(fbo.t); else gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const win = (fbo ? fbo.win : this.view) || [0, 0, 1, 1], u = this.use(this.main, w, h, !fbo, win), pw = this.w * win[2], ph = this.h * win[3];
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.pp[0]);
    gl.uniform1i(u.uAB, 1); gl.uniform1i(u.uLut, 2); gl.uniform1f(u.uLutN, this.lookN);
    // noise and detail live at source pixels; when shrinking, step by output pixels instead
    const step = Math.max(1, Math.min(pw / w, ph / h)); gl.uniform2f(u.uPx, step / pw, step / ph);
    const wt = v.warmth * .16, ti = v.tint * .1; let wb = [1 + wt + ti * .4, 1 - ti * .5, 1 - wt + ti * .4]; const n = wb[0] * .2126 + wb[1] * .7152 + wb[2] * .0722; wb = wb.map(x => x / n);
    gl.uniform3fv(u.uWB, wb);
    const set = { uMix: mix, uSplit: split, uBlk: v.blacks * .1, uNoise: this.noise / step, uSeed: this.seed, uExp: v.exposure * 1.5, uSh: v.shadows, uHi: v.highlights, uCon: v.contrast, uCla: v.clarity, uHaze: v.dehaze, uVib: v.vibrance, uDn: v.denoise, uSp: v.sharpen / Math.min(step, 2), uVig: v.vignette, uAA: step > 1.2 ? 1 : 0, uGr: fbo && !fbo.out ? 0 : v.grain, uGs: Math.max(1, Math.min(w, h) / 1080) };
    for (const k in set) gl.uniform1f(u[k], set[k]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  yuv(v, w, h) { // w a multiple of 8, h a multiple of 4
    const gl = this.gl; if (this.yw !== w || this.yh !== h) {
      this.yw = w; this.yh = h; this.pack ||= this.prog(F_YUV); gl.activeTexture(gl.TEXTURE3); this.rgbT = this.tex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB10_A2, w, h, 0, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV, null);
      this.yuvT = this.tex(gl.NEAREST); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w / 4, h * 1.5, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); this.buf = new Uint8Array(w * h * 1.5);
    }
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, null); this.draw(v, 1, 0, { t: this.rgbT, w, h, win: this.view, out: true });
    this.target(this.yuvT); gl.useProgram(this.pack.p); gl.viewport(0, 0, w / 4, h * 1.5); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.rgbT); gl.uniform1i(this.pack.u.uP, 3); gl.uniform2f(this.pack.u.uS, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.readPixels(0, 0, w / 4, h * 1.5, gl.RGBA, gl.UNSIGNED_BYTE, this.buf); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return this.buf;
  }
  // small readback, rows top first; win = [x,y,w,h] part of the picture
  read(w, h, v, mix = 0, win) {
    const gl = this.gl; gl.activeTexture(gl.TEXTURE3); const t = this.tex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    this.draw(v, mix, 0, { t, w, h, win }); const d = new Uint8ClampedArray(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, d);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteTexture(t); return d;
  }
  sampleNoise() { // typical pixel noise in the flattest patches
    const st = [], S = 48;
    for (let i = 0; i < 12; i++) {
      const x = .08 + .21 * (i % 4), y = .1 + .3 * ((i / 4) | 0), d = this.read(S, S, ZERO, 0, [x, y, S / this.w, S / this.h]);
      const Y = new Float32Array(S * S); let mean = 0; for (let j = 0; j < S * S; j++) { Y[j] = (d[j * 4] * .2126 + d[j * 4 + 1] * .7152 + d[j * 4 + 2] * .0722) / 255; mean += Y[j]; } mean /= S * S;
      let s = 0, n = 0; for (let r = 2; r < S - 2; r++) for (let c = 2; c < S - 2; c++) { const k = r * S + c; s += Math.abs(Y[k] * 4 - Y[k - 2] - Y[k + 2] - Y[k - 2 * S] - Y[k + 2 * S]); n++; }
      if (mean > .02 && mean < .97) st.push(s / n / 3.57);
    }
    st.sort((a, b) => a - b); return st.length ? st[Math.min(2, st.length - 1)] : .003;
  }
  free() { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}

// Reads a few frames' pixels and decides what the clip needs.
export function diagnose(frames, noise) {
  const Y = [], D = []; let sr = 0, sg = 0, sb = 0, sn = 0, ch = 0;
  for (const d of frames) for (let i = 0; i < d.length; i += 4) {
    const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, y = r * .2126 + g * .7152 + b * .0722, mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    Y.push(y); ch += mx - mn; D.push(mn);
    if (y > .15 && y < .9 && mx - mn < .14) { sr += r; sg += g; sb += b; sn++; }
  }
  const N = Y.length, q = (a, p) => a[Math.min(a.length - 1, (a.length * p) | 0)];
  // local floor: darkest value in each tile of mid-bright picture, high when a veil of haze sits over it
  const S = [...Y].sort((a, b) => a - b);
  const p1 = q(S, .01), p25 = q(S, .25), p50 = q(S, .5), p75 = q(S, .75), p99 = q(S, .99), dark = S.findIndex(y => y > .2) / N, dim = S.findIndex(y => y > .32) / N, bright = 1 - S.findIndex(y => y > .8) / N;
  ch /= N;
  return { p1, p25, p50, p75, p99, dark: Math.max(0, dark), dim: Math.max(0, dim), bright: S.at(-1) <= .8 ? 0 : bright, chroma: ch, noise, wb: sn > N * .06 ? [sr / sn, sg / sn, sb / sn] : null, night: p50 < .24 && p75 < .42, logish: p1 > .09 && p99 < .82 && ch < .085 };
}
export function hazeOf(d, w, h) { // share of textured tiles whose darkest pixel is still grey
  const T = 8, v = [];
  for (let ty = 0; ty + T <= h; ty += T) for (let tx = 0; tx + T <= w; tx += T) {
    let mn = 1, a = 0, a2 = 0; for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const i = ((ty + y) * w + tx + x) * 4, l = (d[i] * .2126 + d[i + 1] * .7152 + d[i + 2] * .0722) / 255; mn = Math.min(mn, Math.min(d[i], d[i + 1], d[i + 2]) / 255); a += l; a2 += l * l; }
    a /= T * T; const sd = Math.sqrt(Math.max(0, a2 / T / T - a * a)); if (sd > .035 && a > .2) v.push(mn);
  }
  if (v.length < 8) return 0; v.sort((a, b) => a - b); return v[v.length >> 1];
}
export function autoFix(x, haze) {
  const c = (v, a, b) => Math.round(Math.min(b, Math.max(a, v)) * 100) / 100, v = { ...ZERO }, n = x.night;
  v.shadows = n ? .32 : c(Math.max(x.dark, x.dim * .75) * 2 * (x.p75 > .5 ? 1.2 : 1), 0, .8);
  v.exposure = n ? .1 : c((.45 - x.p50) * .8, -.12, .3);
  v.highlights = c(x.bright * 1.6 + (x.p99 > .93 ? .2 : 0), 0, .7);
  v.blacks = c(x.p1 * 5 + (n ? .35 : .12), 0, .7);
  v.contrast = c(.12 + (.34 - (x.p75 - x.p25)) * .5, .08, .3);
  v.clarity = n ? .12 : .28;
  v.dehaze = haze > .17 ? c((haze - .12) * 2.1, 0, .5) : 0;
  v.denoise = c((x.noise - .003) * 80, .08, .85);
  v.sharpen = n ? .25 : .42;
  v.vibrance = c(.42 - x.chroma, .06, .34);
  if (x.wb) { const k = n ? .4 : .9; v.warmth = c((x.wb[2] - x.wb[0]) * 2 * k, -.3, .3); v.tint = c((x.wb[1] - (x.wb[0] + x.wb[2]) / 2) * 2 * k, -.2, .2); }
  const f = [], pc = k => Math.round(Math.abs(v[k]) * 100);
  if (v.shadows > .12) f.push([n ? 'Night scene, people in the dark' : 'Dark areas are hiding detail', 'Shadows lifted', pc('shadows')]);
  if (v.exposure > .05) f.push(['Picture is a little dark', 'Brightness raised', pc('exposure')]);
  if (v.exposure < -.05) f.push(['Picture is a little bright', 'Brightness lowered', pc('exposure')]);
  if (v.highlights > .12) f.push(['Bright areas are close to white', 'Highlights held back', pc('highlights')]);
  if (v.dehaze) f.push(['Grey haze over the view', 'Haze removed', pc('dehaze')]);
  if (v.denoise > .25) f.push(['Visible grain', 'Noise reduced', pc('denoise')]);
  if (Math.abs(v.warmth) > .05) f.push([v.warmth > 0 ? 'Colours lean blue' : 'Colours lean yellow', v.warmth > 0 ? 'Warmed up' : 'Cooled down', pc('warmth')]);
  if (Math.abs(v.tint) > .05) f.push([v.tint > 0 ? 'Colours lean green' : 'Colours lean pink', 'Tint corrected', pc('tint')]);
  f.push(['Texture and edges', 'Detail sharpened', pc('sharpen')]);
  if (v.vibrance > .1) f.push(['Soft colour', 'Colour enriched, skin protected', pc('vibrance')]);
  return { v, f };
}
