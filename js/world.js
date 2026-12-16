// Penjanaan peta (data petak) + mesh rupa bumi, air dan langit.
import * as THREE from 'three';
import { N, B, E } from './data.js';

export const T = { LAND: 0, WATER: 1, HILL: 2, SAND: 3 };

export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function makeNoise(seed) {
  const r = rng(seed), P = new Uint8Array(512), G = [];
  for (let i = 0; i < 256; i++) { P[i] = i; const a = r() * Math.PI * 2; G.push([Math.cos(a), Math.sin(a)]); }
  for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [P[i], P[j]] = [P[j], P[i]]; }
  for (let i = 0; i < 256; i++) P[i + 256] = P[i];
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const n2 = (x, y) => {
    const X = Math.floor(x), Y = Math.floor(y), xf = x - X, yf = y - Y, xi = X & 255, yi = Y & 255;
    const g = (h, dx, dy) => { const v = G[h & 255]; return v[0] * dx + v[1] * dy; };
    const aa = P[P[xi] + yi], ab = P[P[xi] + yi + 1], ba = P[P[xi + 1] + yi], bb = P[P[xi + 1] + yi + 1];
    const u = fade(xf), v = fade(yf);
    const x1 = g(aa, xf, yf) + u * (g(ba, xf - 1, yf) - g(aa, xf, yf));
    const x2 = g(ab, xf, yf - 1) + u * (g(bb, xf - 1, yf - 1) - g(ab, xf, yf - 1));
    return x1 + v * (x2 - x1);
  };
  return (x, y, oct = 4) => { let s = 0, a = 0.5, f = 1, m = 0; for (let i = 0; i < oct; i++) { s += a * n2(x * f, y * f); m += a; a *= 0.5; f *= 2; } return s / m; };
}

// Jana data peta untuk seluruh dunia E x E. Kembalikan {terr, hill, tree, seed}
export function generateMap(map) {
  const nz = makeNoise(map.seed), nz2 = makeNoise(map.seed * 3 + 11), r = rng(map.seed * 7 + 1);
  const terr = new Uint8Array(E * E), tree = new Uint8Array(E * E);
  const c = E / 2;
  for (let z = 0; z < E; z++) for (let x = 0; x < E; x++) {
    const i = z * E + x, gx = x - B, gz = z - B, inG = gx >= 0 && gz >= 0 && gx < N && gz < N;
    const n = nz(x * 0.045, z * 0.045, 5), n2 = nz2(x * 0.08, z * 0.08, 3);
    let t = T.LAND;
    if (map.kind === 'island') {
      const dx = (x + 0.5 - c) / (N * 0.6), dz = (z + 0.5 - c) / (N * 0.56);
      const d = Math.sqrt(dx * dx + dz * dz);
      const f = 1 - d + n * 0.55;
      if (f < 0.02) t = T.WATER; else if (f < 0.09) t = T.SAND;
      else if (f > 0.82 && n2 > -0.05) t = T.HILL;
      // teluk kecil
      const lx = (x - c - 14) / 7, lz = (z - c + 10) / 5;
      if (lx * lx + lz * lz < 1 && f > 0.1) t = T.WATER;
    } else if (map.kind === 'river') {
      const rc = c + Math.sin(z * 0.075) * 11 + n * 10, w = 2.1 + n2 * 0.8;
      const dd = Math.abs(x + 0.5 - rc);
      const lx = (x - c + 17) / 7.5, lz = (z - c - 15) / 5.5;
      if (dd < w || lx * lx + lz * lz < 1 + n * 0.6) t = T.WATER;
      else if (dd < w + 0.9) t = T.SAND;
      const edge = Math.max(Math.abs(x + 0.5 - c), Math.abs(z + 0.5 - c)) / (N / 2);
      if (t === T.LAND && (edge > 1.02 + n * 0.25 || (n2 > 0.42 && n > 0.1))) t = T.HILL;
      // sungai terus ke luar peta
      if (!inG && dd < w) t = T.WATER;
    } else if (map.kind === 'archipelago') {
      let f = -1; for (const [ox, oz, rr] of [[0, 0, 15], [-21, -8, 10], [18, -13, 11], [-8, 19, 11], [20, 15, 9], [-24, 14, 7]]) { const dx = (x + 0.5 - c - ox) / rr, dz = (z + 0.5 - c - oz) / rr; f = Math.max(f, 1 - Math.hypot(dx, dz) + n * 0.5); }
      if (f < 0.04) t = T.WATER; else if (f < 0.12) t = T.SAND; else if (f > 0.85 && n2 > 0.0) t = T.HILL;
    } else if (map.kind === 'delta') {
      const sea = c + N * 0.3 + n * 7; if (z > sea) t = T.WATER; else if (z > sea - 2) t = T.SAND;
      else { for (const k of [-0.22, 0.02, 0.26]) { const rc = c + N * k + Math.sin(z * 0.09 + k * 9) * 4 + n * 5; if (Math.abs(x + 0.5 - rc) < 1.5 + (z - c) * 0.02) { t = T.WATER; break; } }
        if (t === T.LAND && !inG && (x < B - 3 || x > B + N + 2)) t = T.HILL; }
    } else if (map.kind === 'plains') {
      for (const [ox, oz, rr] of [[-15, -9, 6], [14, 11, 7], [3, -18, 4]]) { const dx = (x + 0.5 - c - ox) / rr, dz = (z + 0.5 - c - oz) / (rr * 0.8); if (dx * dx + dz * dz < 1 + n * 0.5) t = T.WATER; }
      const edge = Math.max(Math.abs(x + 0.5 - c), Math.abs(z + 0.5 - c)) / (N / 2); if (t === T.LAND && edge > 1.05 + n * 0.3) t = T.HILL;
    } else if (map.kind === 'peninsula') {
      const w = N * 0.36 - Math.max(0, (z - c)) * 0.55; const dx = Math.abs(x + 0.5 - c);
      if (dx > w + n * 6 || z > c + N * 0.42 + n * 4) t = T.WATER; else if (dx > w - 2 + n * 6 || z > c + N * 0.42 - 2 + n * 4) t = T.SAND;
      else if (t === T.LAND && z < c - N * 0.3 + n2 * 6) t = T.HILL;
    } else if (map.kind === 'highland') {
      const edge = Math.max(Math.abs(x + 0.5 - c), Math.abs(z + 0.5 - c)) / (N / 2);
      if (n > 0.18 && n2 > -0.1) t = T.HILL; if (Math.hypot(x - c + 9, z - c - 6) < 6 + n * 4) t = T.WATER; if (!inG || edge > 1.0) t = n > -0.1 ? T.HILL : T.LAND;
    } else { // bay
      const coast = c + N * 0.28 + Math.sin(x * 0.09) * 5 + n * 12;
      const bx = (x - c + 6) / 13, bz = (z - coast + 4) / 10;
      if (z > coast || bx * bx + bz * bz < 1) t = T.WATER;
      else if (z > coast - 1.6 || bx * bx + bz * bz < 1.35) t = T.SAND;
      const mnt = c - N * 0.3 + Math.sin(x * 0.11) * 6 + n2 * 9;
      if (t === T.LAND && (z < mnt || (n > 0.3 && n2 > 0.2))) t = T.HILL;
      if (t === T.LAND && !inG && (x < B - 2 || x > B + N + 1)) t = T.HILL;
    }
    terr[i] = t;
    if (t === T.LAND && n2 > (inG ? 0.22 : 0.0) && r() < 0.85) tree[i] = 1 + ((r() * 3) | 0);
    if (t === T.HILL && r() < 0.6) tree[i] = 1 + ((r() * 3) | 0);
    if (t === T.SAND && r() < (map.kind === 'island' ? 0.22 : 0.06)) tree[i] = 9; // pokok kelapa
  }
  // Pastikan pusat peta ada tanah untuk bermula
  for (let z = c - 4; z < c + 4; z++) for (let x = c - 4; x < c + 4; x++) { const i = z * E + x; if (terr[i] !== T.WATER) { terr[i] = T.LAND; tree[i] = 0; } }
  return { terr, tree };
}

// Jarak (dalam petak) dari setiap petak ke jenis tertentu
function distTo(terr, pred) {
  const d = new Float32Array(E * E).fill(1e9), q = [];
  for (let i = 0; i < E * E; i++) if (pred(terr[i])) { d[i] = 0; q.push(i); }
  for (let h = 0; h < q.length; h++) {
    const i = q[h], x = i % E, z = (i / E) | 0;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= E || nz >= E) continue;
      const j = nz * E + nx; if (d[j] > d[i] + 1) { d[j] = d[i] + 1; q.push(j); }
    }
  }
  return d;
}

// Bina mesh rupa bumi (resolusi 2 bucu setiap petak)
export function buildTerrain(map, terr) {
  const nz = makeNoise(map.seed + 99);
  const dLand = distTo(terr, (t) => t !== T.WATER), dFlat = distTo(terr, (t) => t !== T.HILL);
  const tileH = (i) => {
    const t = terr[i];
    if (t === T.WATER) return -0.55 - Math.min(dLand[i], 6) * 0.32;
    if (t === T.HILL) { const x = i % E, z = (i / E) | 0; return 0.5 + Math.min(dFlat[i], 9) * (0.9 + 0.6 * nz(x * 0.1, z * 0.1, 2)) + nz(x * 0.2, z * 0.2, 3) * 1.4; }
    return 0;
  };
  const th = new Float32Array(E * E); for (let i = 0; i < E * E; i++) th[i] = tileH(i);
  const C = E + 1, ch = new Float32Array(C * C);
  for (let z = 0; z <= E; z++) for (let x = 0; x <= E; x++) {
    let flat = false, wet = false, s = 0, k = 0;
    for (const [dx, dz] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) {
      const tx = x + dx, tz = z + dz; if (tx < 0 || tz < 0 || tx >= E || tz >= E) continue;
      const i = tz * E + tx, t = terr[i];
      if (t === T.LAND || t === T.SAND) flat = true; if (t === T.WATER) wet = true;
      s += th[i]; k++;
    }
    ch[z * C + x] = flat ? (wet ? -0.22 : 0) : s / Math.max(k, 1);
  }
  const R = 2, V = E * R + 1, pos = new Float32Array(V * V * 3), col = new Float32Array(V * V * 3);
  const half = N / 2 + B;
  const grass = new THREE.Color('#5d9b3a'), grass2 = new THREE.Color('#82b347'), dry = new THREE.Color('#a9b65a');
  const sand = new THREE.Color('#e8d59e'), rock = new THREE.Color('#8a8577'), dirt = new THREE.Color('#6f6a4b');
  const deep = new THREE.Color('#1e5a6b'), shallow = new THREE.Color('#c9c08a'), tmp = new THREE.Color();
  const H = (x, z) => { // bilinear dari bucu
    const fx = Math.min(Math.max(x, 0), E - 0.0001), fz = Math.min(Math.max(z, 0), E - 0.0001);
    const x0 = Math.floor(fx), z0 = Math.floor(fz), u = fx - x0, v = fz - z0;
    const a = ch[z0 * C + x0], b = ch[z0 * C + x0 + 1], c2 = ch[(z0 + 1) * C + x0], d = ch[(z0 + 1) * C + x0 + 1];
    return (a * (1 - u) + b * u) * (1 - v) + (c2 * (1 - u) + d * u) * v;
  };
  for (let vz = 0; vz < V; vz++) for (let vx = 0; vx < V; vx++) {
    const x = vx / R, z = vz / R, k = vz * V + vx;
    let h = H(x, z);
    const ti = Math.min(Math.floor(z), E - 1) * E + Math.min(Math.floor(x), E - 1), t = terr[ti];
    if (h > 0.05) h += nz(x * 0.6, z * 0.6, 2) * 0.35 * Math.min(h / 2, 1);
    pos[k * 3] = x - half; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z - half;
    const n = nz(x * 0.15, z * 0.15, 3);
    if (h < -0.05) tmp.copy(shallow).lerp(deep, Math.min(-h / 2.2, 1));
    else if (t === T.SAND) tmp.copy(sand).lerp(dry, Math.max(0, n) * 0.3);
    else if (h > 0.3) { tmp.copy(grass).lerp(dirt, Math.min(h / 7, 0.6)); if (h > 5 + n * 3) tmp.lerp(rock, Math.min((h - 5) / 4, 0.8)); }
    else tmp.copy(grass).lerp(grass2, 0.5 + n).lerp(dry, Math.max(0, -n) * 0.6);
    col[k * 3] = tmp.r; col[k * 3 + 1] = tmp.g; col[k * 3 + 2] = tmp.b;
  }
  const idx = [];
  for (let z = 0; z < V - 1; z++) for (let x = 0; x < V - 1; x++) { const a = z * V + x, b = a + 1, c2 = a + V, d = c2 + 1; idx.push(a, c2, b, b, c2, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.name = 'terrain';
  return { mesh, heightAt: H, half };
}

// Air beranimasi (gelombang + fresnel + kilauan matahari)
export function buildWater() {
  const u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0.5, 0.8, 0.3) }, uSky: { value: new THREE.Color('#9fd3ff') },
    uDeep: { value: new THREE.Color('#0b5e7a') }, uShal: { value: new THREE.Color('#2fb3c4') }, uNight: { value: 0 }, uRain: { value: 0 },
  }]);
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, fog: true, depthWrite: false,
    vertexShader: `varying vec3 vW; varying vec2 vUv; #include <fog_pars_vertex>
      void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition; #include <fog_vertex> }`.replace(/#include <(\w+)>/g, '\n#include <$1>\n'),
    fragmentShader: `uniform float uTime,uNight,uRain; uniform vec3 uSun,uSky,uDeep,uShal; varying vec3 vW; varying vec2 vUv;
      #include <fog_pars_fragment>
      float w(vec2 p,float t){return sin(p.x*1.3+t)*0.5+sin(p.y*1.7-t*1.2)*0.5+sin((p.x+p.y)*2.9+t*1.7)*0.25+sin((p.x-p.y)*4.3-t*2.1)*0.12;}
      void main(){ vec2 p=vW.xz; float t=uTime;
        float e=0.05; float h=w(p,t); vec3 n=normalize(vec3(-(w(p+vec2(e,0.),t)-h)/e*0.08,1.0,-(w(p+vec2(0.,e),t)-h)/e*0.08));
        vec3 V=normalize(cameraPosition-vW); float fr=pow(1.0-max(dot(n,V),0.0),3.0);
        vec3 c=mix(uShal,uDeep,0.55+0.25*sin(p.x*0.05)*sin(p.y*0.05));
        c=mix(c,uSky,fr*0.65);
        vec3 Hh=normalize(normalize(uSun)+V); float sp=pow(max(dot(n,Hh),0.0),120.0)*(1.0-uNight)*(1.0-uRain*0.7);
        c+=vec3(1.0,0.95,0.8)*sp*1.6;
        c*=mix(1.0,0.28,uNight);
        gl_FragColor=vec4(c,0.82+fr*0.15);
        #include <fog_fragment>
      }`,
  });
  const g = new THREE.PlaneGeometry(E * 6, E * 6, 1, 1); g.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(g, mat); mesh.position.y = -0.12; mesh.renderOrder = 1; mesh.name = 'water';
  return mesh;
}

// Langit: kecerunan + matahari + bulan + bintang + awan
export function buildSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTop: { value: new THREE.Color('#3f86d8') }, uHor: { value: new THREE.Color('#bfe3ff') }, uSun: { value: new THREE.Vector3(0, 1, 0) },
      uNight: { value: 0 }, uTime: { value: 0 }, uCloud: { value: 0.45 }, uSunCol: { value: new THREE.Color('#fff2c8') } },
    vertexShader: `varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uTop,uHor,uSun,uSunCol; uniform float uNight,uTime,uCloud; varying vec3 vD;
      float hs(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,45.164)))*43758.5453);}
      float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);float a=hs(vec3(i,1.)),b=hs(vec3(i+vec2(1,0),1.)),c=hs(vec3(i+vec2(0,1),1.)),d=hs(vec3(i+vec2(1,1),1.));return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
      float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p*=2.03;a*=.5;}return s;}
      void main(){ vec3 d=normalize(vD); float y=max(d.y,0.0);
        vec3 c=mix(uHor,uTop,pow(y,0.55));
        vec3 s=normalize(uSun); float sd=max(dot(d,s),0.0);
        c+=uSunCol*(pow(sd,900.0)*3.0+pow(sd,12.0)*0.25)*(1.0-uNight);
        float md=max(dot(d,-s),0.0); c+=vec3(0.85,0.9,1.0)*pow(md,2200.0)*2.0*uNight;
        vec3 sp=floor(d*420.0); float st=step(0.9975,hs(sp))*uNight*smoothstep(0.0,0.3,y); c+=vec3(st);
        if(d.y>0.0){ vec2 cp=d.xz/(d.y+0.12)*1.3+vec2(uTime*0.012,uTime*0.004); float cl=smoothstep(1.0-uCloud,1.15-uCloud*0.5,fbm(cp));
          vec3 cc=mix(vec3(1.0,0.98,0.95),vec3(0.16,0.18,0.24),uNight); cc=mix(cc,c*0.8+0.2,0.25);
          c=mix(c,cc,cl*smoothstep(0.0,0.25,y)*0.9); }
        gl_FragColor=vec4(c,1.0); }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), mat); mesh.name = 'sky'; mesh.frustumCulled = false;
  return mesh;
}
