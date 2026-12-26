/* Personagens do Kart Online (pilotos/cN.json): malha com ossos, usada aqui de pé, correndo e segurando a arma (Tiro) ou com a camisa do time (Futebol). */
import * as T from "../comum/three/three.module.min.js";
export const ALTURA = 112;
const PAI = [-1, 0, 1, 1, 3, 4, 1, 6, 7, 0, 9, 10, 0, 12, 13, 2, 0, 16, 17, 18];   // quadril, tronco, cabeça, braço esq. (3), braço dir. (3), perna esq. (3), perna dir. (3), pálpebras, rabo (4)
const pedidos = [];

async function abrir(n) {
  const r = await fetch(new URL(`pilotos/c${n}.json`, import.meta.url)); if (!r.ok) throw new Error("personagem " + n);
  const t = atob((await r.json())[0].b64), d = Uint8Array.from(t, c => c.charCodeAt(0)), tam = new DataView(d.buffer).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(d.subarray(4, 4 + tam)));
  const g0 = 4 + tam, g1 = g0 + h.geo, e = new Uint8Array(await new Response(new Blob([d.subarray(g0, g1)]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer());
  const nv = h.nv, nt = h.nt; let a = 0;
  const ler = p => { const u = new Uint16Array(nv * p); for (let i = 0; i < u.length; i++) u[i] = e[a + i] | e[a + nv * p + i] << 8; a += nv * p * 2; const o = new Int32Array(nv * p); for (let x = 0; x < p; x++) { let s = 0; for (let i = 0; i < nv; i++) { const c = u[x * nv + i]; s += c >> 1 ^ -(c & 1); o[i * p + x] = s; } } return o; };
  const p = ler(3), w = ler(2), pos = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), osso = new Uint8Array(nv * 4), peso = new Uint8Array(nv * 4);
  for (let i = 0; i < nv; i++) { for (let k = 0; k < 3; k++) pos[i * 3 + k] = h.mn[k] + p[i * 3 + k] / 4095 * (h.mx[k] - h.mn[k]); uv[i * 2] = w[i * 2] / 4095; uv[i * 2 + 1] = w[i * 2 + 1] / 4095; osso[i * 4] = e[a + i]; osso[i * 4 + 1] = e[a + nv + i]; const v = Math.round(e[a + 2 * nv + i] * 255 / 63); peso[i * 4 + 1] = v; peso[i * 4] = 255 - v; }
  /* que parte do corpo é camisa (tronco e braço de cima) e calção (quadril e coxa) */
  const parte = new Uint8Array(nv * 2), CAMISA = [1, 3, 6], CALCAO = [0, 9, 12]; for (let i = 0; i < nv; i++) for (let k = 0; k < 2; k++) { const o = osso[i * 4 + k], q = peso[i * 4 + k]; if (CAMISA.includes(o)) parte[i * 2] = Math.min(255, parte[i * 2] + q); if (CALCAO.includes(o)) parte[i * 2 + 1] = Math.min(255, parte[i * 2 + 1] + q); }
  a += 3 * nv; const idx = new Uint16Array(nt * 3); let maior = -1; for (let i = 0; i < nt * 3; i++) { const v = maior + 1 - (e[a + i] | e[a + nt * 3 + i] << 8); idx[i] = v; if (v > maior) maior = v; }
  /* normais suaves, juntando os vértices repetidos nas emendas */
  const juntos = new Map(), de = new Int32Array(nv), s = new Float32Array(nv * 3), nor = new Float32Array(nv * 3);
  for (let i = 0; i < nv; i++) { const k = p[i * 3] * 16777216 + p[i * 3 + 1] * 4096 + p[i * 3 + 2]; if (!juntos.has(k)) juntos.set(k, i); de[i] = juntos.get(k); }
  for (let i = 0; i < idx.length; i += 3) { const [A, B, C] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3], m = [0, 1, 2].map(k => pos[B + k] - pos[A + k]), q = [0, 1, 2].map(k => pos[C + k] - pos[A + k]), c = [m[1] * q[2] - m[2] * q[1], m[2] * q[0] - m[0] * q[2], m[0] * q[1] - m[1] * q[0]]; for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) s[de[idx[i + j]] * 3 + k] += c[k]; }
  for (let i = 0; i < nv; i++) { const f = de[i] * 3, l = Math.hypot(s[f], s[f + 1], s[f + 2]) || 1; for (let k = 0; k < 3; k++) nor[i * 3 + k] = s[f + k] / l; }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("normal", new T.BufferAttribute(nor, 3)); g.setAttribute("uv", new T.BufferAttribute(uv, 2)); g.setAttribute("skinIndex", new T.BufferAttribute(osso, 4)); g.setAttribute("skinWeight", new T.BufferAttribute(peso, 4, true)); g.setAttribute("parte", new T.BufferAttribute(parte, 2, true)); g.setIndex(new T.BufferAttribute(idx, 1)); g.boundingSphere = new T.Sphere(new T.Vector3(0, 8, 0), 34);
  const img = new Image(); img.src = URL.createObjectURL(new Blob([d.subarray(g1, g1 + h.tex)], { type: "image/webp" })); await img.decode(); URL.revokeObjectURL(img.src);
  const tex = new T.Texture(img); tex.flipY = false; tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4; tex.needsUpdate = true;
  return { h, g, mat: new T.MeshLambertMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: .32, color: 0xd9d9d9 }) };
}
const carregar = n => pedidos[n] = pedidos[n] || abrir(n).catch(e => { pedidos[n] = null; throw e; });

/* material com uniforme: { camisa: textura (metade esquerda = frente, direita = costas), calcao: cor } */
function vestir(d, roupa) {
  const m = d.mat.clone(), topo = d.h.J[2][1]; m.customProgramCacheKey = () => "uniforme";
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uCamisa: { value: roupa.camisa }, uCalcao: { value: new T.Color(roupa.calcao) }, uAlto: { value: new T.Vector2(-.5, topo) } });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 parte; varying vec2 vParte; varying vec3 vRepouso;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvParte = parte; vRepouso = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D uCamisa; uniform vec3 uCalcao; uniform vec2 uAlto; varying vec2 vParte; varying vec3 vRepouso;\nvec4 tecido() { float a = clamp((vRepouso.y - uAlto.x) / (uAlto.y - uAlto.x), .01, .99), z = clamp(vRepouso.z / 16., -.48, .48); vec3 c = texture2D(uCamisa, vec2(vRepouso.x > 0. ? (.5 - z) * .5 : .5 + (.5 + z) * .5, a)).rgb; float t = vParte.x + vParte.y; return vec4(vParte.y > vParte.x ? uCalcao : c, step(.5, t)); }")
      .replace("#include <map_fragment>", "#include <map_fragment>\nvec4 tec = tecido(); diffuseColor.rgb = mix(diffuseColor.rgb, tec.rgb * diffuse, tec.a);").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance = mix(totalEmissiveRadiance, tec.rgb * emissive * .5, tec.a);");
  };
  return m;
}

const BAIXO = new T.Vector3(0, -1, 0), v = new T.Vector3();
export function criarBoneco(n, arma, roupa) {
  const raiz = new T.Group(), corpo = new T.Group(); raiz.add(corpo); let ossos = null, h = null, fase = 0, passo = 0;
  carregar(n).then(d => {
    h = d.h; ossos = PAI.map((p, i) => { const b = new T.Bone(), o = p < 0 ? [0, 0, 0] : h.J[p]; b.position.set(h.J[i][0] - o[0], h.J[i][1] - o[1], h.J[i][2] - o[2]); return b; });
    PAI.forEach((p, i) => { if (p >= 0) ossos[p].add(ossos[i]); });
    const m = new T.SkinnedMesh(d.g, roupa ? vestir(d, roupa) : d.mat); m.add(ossos[0]); m.updateMatrixWorld(true); /* antes de prender a malha */ m.bind(new T.Skeleton(ossos)); m.castShadow = true; m.frustumCulled = false;
    const e = ALTURA / (h.topo - h.pe); corpo.scale.setScalar(e); corpo.position.y = -h.pe * e; corpo.add(m); if (arma) { ossos[1].add(arma); arma.position.set(10.2, h.J[3][1] - h.J[1][1] - 1.2, 2.1); } if (roupa) { const c = m; raiz.userData.soltar = () => c.material.dispose(); }
  }).catch(e => console.warn(e.message));
  const braco = (i, x, y, z) => { v.set(x, y, z).normalize(); ossos[i].quaternion.setFromUnitVectors(BAIXO, v); };
  return {
    raiz, arma,
    /* futebol. vel: 0 a 1; chute: 1 no toque, caindo até 0; festa: comemorando; segura: goleiro com a bola */
    jogar(dt, vel, chute, festa, segura) {
      if (!ossos) return; passo += (Math.min(1, vel) - passo) * Math.min(1, dt * 12); fase += dt * 12.5; const s = Math.sin(fase), agora = performance.now(); ossos[15].scale.setScalar(agora % 3700 < 120 ? 1 : .001);
      ossos[0].rotation.y = 0; ossos[1].rotation.y = s * .12 * passo; ossos[1].rotation.z = -.14 * passo + chute * .2; ossos[2].rotation.z = .1 * passo;
      ossos[0].position.y = h.J[0][1] + Math.abs(Math.cos(fase)) * .8 * passo + (festa ? Math.abs(Math.sin(agora / 170)) * 5 : Math.sin(agora / 500) * .08);
      for (const [q, k] of [[9, s], [12, -s]]) { ossos[q].rotation.z = k * .95 * passo; ossos[q + 1].rotation.z = -(.12 + Math.max(0, -k * .5 + .5) * 1.25) * passo; }
      if (chute > 0) { const k = 1 - chute; ossos[12].rotation.z = k < .25 ? -.5 : 1.35 * Math.sin(Math.min(1, (k - .25) / .5) * Math.PI * .6); ossos[13].rotation.z = k < .25 ? -.9 : 0; }
      if (festa) { braco(3, .15, 1, -.55); braco(6, .15, 1, .55); } else if (segura) { braco(3, 1, -.15, .35); braco(6, 1, -.15, -.35); } else { braco(3, -s * .95 * passo + .1, -1, -.3); braco(6, s * .95 * passo + .1, -1, .3); }
    },
    /* frente e lado: velocidade em relação a onde o personagem olha, de -1 a 1 */
    animar(dt, frente, lado, inc, coice) {
      if (!ossos) return; const anda = Math.min(1, Math.hypot(frente, lado)); passo += (anda - passo) * Math.min(1, dt * 12); fase += dt * 11.5 * (frente < -.2 ? -1 : 1);
      ossos[15].scale.setScalar(performance.now() % 3700 < 120 ? 1 : .001); const s = Math.sin(fase), giro = Math.abs(frente) > .15 || Math.abs(lado) > .15 ? Math.atan2(-lado * (frente < -.2 ? -1 : 1), Math.abs(frente) + .001) * .7 : 0;
      ossos[0].rotation.y += (giro - ossos[0].rotation.y) * Math.min(1, dt * 10); ossos[1].rotation.y = -ossos[0].rotation.y; ossos[1].rotation.z = -.07 * passo * Math.sign(frente || 1);
      ossos[0].position.y = h.J[0][1] + Math.abs(Math.cos(fase)) * .7 * passo + Math.sin(performance.now() / 500) * .08;
      for (const [q, k] of [[9, s], [12, -s]]) { ossos[q].rotation.z = k * .85 * passo; ossos[q + 1].rotation.z = -(.15 + Math.max(0, -k * .5 + .5) * 1.1) * passo; }
      const y = Math.tan(inc) - .06, r = -coice * .8; braco(6, 1, y, -.14); braco(3, 1, y - .02, .5); ossos[2].rotation.z = inc * .6;
      arma.rotation.z = inc + coice * .12; arma.position.x = 10.2 * Math.cos(inc) + r; arma.position.y = h.J[3][1] - h.J[1][1] - .9 + Math.sin(inc) * 10;
    }
  };
}
