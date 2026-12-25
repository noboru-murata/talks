/* dr-core.js — 次元縮約のデモ (lab.html) の計算の部分 (2026-12-10)
 *
 * ブラウザでも Node でも動く (外部のライブラリなし)．データの生成，距離，固有値の計算，
 * 各手法 (PCA，カーネル PCA，古典的 MDS，SMACOF，Sammon，非計量 MDS (Kruskal と Taguchi–Oono)，Isomap，LLE，Laplacian 固有写像，
 * 拡散写像，t-SNE，UMAP，自己符号化器) と評価の指標 (近傍の一致，trustworthiness，continuity，順位相関，stress)．
 * 各手法は { snaps: [Y, …], Y, info } を返す．Y は n × 2 の配列の配列．反復のある手法は途中の配置を snaps に残す．
 * SMACOF・Sammon・非計量 MDS・t-SNE・測地距離・拡散の距離は llm_atlas の demo/mds.html の実装を写して手を入れた．
 */
// 計算の全部を 1 つの関数に包む．DR.source はその文字列で，lab.html が Blob にして Web Worker の中でも同じ計算を動かす
// (file:// では別ファイルの Worker を読めないため．2026-12-25)．だからこの関数の外の変数は使わない．
const DR_FACTORY = function () {
'use strict';
const DR = {};

// ============================================================ 乱数
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function gauss(r) { const u = 1 - r(), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
DR.mulberry32 = mulberry32; DR.gauss = gauss;

// ============================================================ データ
// 返す値: { X (n × p), p, cls (区分の番号 | null), tval (連続の色の値 | null), intr (固有の座標 n × 2 | null), label, note }
DR.DATASETS = {
  swiss:   { name: 'スイスロール', p: 3 },
  scurve:  { name: 'S 字の曲面', p: 3 },
  mix3:    { name: '混合正規 (3 次元，10 個)', p: 3 },
  noisymix:{ name: '混合正規 + 雑音の軸', p: 3 },
  sizes:   { name: '大きさと間隔の違う塊 (10 次元)', p: 10 },
  rings:   { name: '絡んだ 2 つの輪', p: 3 },
  sphere:  { name: '球面', p: 3 },
  gnoise:  { name: '正規の雑音 (10 次元)', p: 10 },
};
DR.makeData = function (kind, n, noise, seed) {
  const r = mulberry32(seed * 7919 + 101), R = s => gauss(r) * s;
  const X = [], cls = [], tval = [], intr = [];
  let label = '', note = '', hasCls = false, hasT = false, hasIntr = false, p = 3;
  if (kind === 'swiss') {
    hasT = hasIntr = true; label = '巻きに沿った位置';
    note = '2 次元の長方形を巻いた曲面．点の色は巻きに沿った位置 (固有の座標の一つ)．';
    for (let i = 0; i < n; i++) { const t = 1.5 * Math.PI * (1 + 2 * r()), h = 21 * r(); X.push([t * Math.cos(t), h, t * Math.sin(t)]); tval.push(t); intr.push([t * Math.sqrt(1 + t * t) / 2 + Math.asinh(t) / 2, h]); }
  } else if (kind === 'scurve') {
    hasT = hasIntr = true; label = 'S に沿った位置';
    note = '2 次元の長方形を S 字に曲げた曲面．点の色は S に沿った位置．';
    for (let i = 0; i < n; i++) { const t = 3 * Math.PI * (r() - .5), h = 2 * r(); X.push([Math.sin(t), h, Math.sign(t) * (Math.cos(t) - 1)]); tval.push(t); intr.push([t, h]); }
  } else if (kind === 'mix3' || kind === 'noisymix') {
    hasCls = true; label = '塊 (混合の成分)';
    const d = kind === 'mix3' ? 3 : 2, K = 10, rc = mulberry32(369369 + (kind === 'mix3' ? 0 : 1));
    const comps = [];
    for (let c = 0; c < K; c++) {
      const mu = Array.from({ length: d }, () => 25 * rc());
      const A = Array.from({ length: d }, () => Array.from({ length: d }, () => gauss(rc)));
      // Σ = AᵀA + I の平方根の代わりに L = A + I を使う (形は似た楕円体)
      comps.push({ mu, L: A.map((row, i) => row.map((v, j) => v * .7 + (i === j ? 1 : 0))) });
    }
    for (let i = 0; i < n; i++) {
      const c = i % K, z = Array.from({ length: d }, () => gauss(r)), cm = comps[c];
      const x = cm.mu.map((m, a) => m + cm.L[a].reduce((s, v, b) => s + v * z[b], 0));
      if (kind === 'noisymix') { hasIntr = true; intr.push([x[0], x[1]]); x.push(R(10)); }
      X.push(x); cls.push(c);
    }
    note = kind === 'mix3' ? '3 次元の 10 個の正規分布の混合 (元の講演の例)．点の色は成分．'
      : '2 次元の 10 個の正規分布の混合に，標準偏差 10 の雑音の軸を足した 3 次元のデータ (元の講演の例)．分散の大きい雑音の軸が構造を隠す．';
  } else if (kind === 'sizes') {
    hasCls = true; p = 10; label = '塊';
    note = '10 次元の 3 つの塊．A と B は近く (中心の距離 6)，C は遠い (40)．広がりは A が 3，B が 0.5，C が 1．';
    const cen = [[0], [6], [40]], sd = [3, .5, 1];
    for (let i = 0; i < n; i++) { const c = i % 3; const x = Array.from({ length: 10 }, (_, a) => (a === 0 ? cen[c][0] : 0) + R(sd[c])); X.push(x); cls.push(c); }
  } else if (kind === 'rings') {
    hasCls = true; label = '輪';
    note = '鎖のように絡んだ 2 つの輪．平面に置けば必ずどこかで重なるか切れる．';
    for (let i = 0; i < n; i++) { const c = i % 2, th = 2 * Math.PI * r(); const x = c === 0 ? [Math.cos(th), Math.sin(th), 0] : [1 + Math.cos(th), 0, Math.sin(th)]; X.push(x); cls.push(c); tval.push(th); }
  } else if (kind === 'sphere') {
    hasT = true; label = '高さ (緯度)';
    note = '球面の上に一様な点．切り開かずに平面に置くことはできない．';
    for (let i = 0; i < n; i++) { const z = 2 * r() - 1, th = 2 * Math.PI * r(), s = Math.sqrt(1 - z * z); X.push([s * Math.cos(th), s * Math.sin(th), z]); tval.push(z); }
  } else if (kind === 'gnoise') {
    hasT = true; p = 10; label = '第 1 座標';
    note = '10 次元の標準正規分布．構造は何も無い．';
    for (let i = 0; i < n; i++) { const x = Array.from({ length: 10 }, () => gauss(r)); X.push(x); tval.push(x[0]); }
  }
  if (noise > 0 && kind !== 'gnoise') {
    // 雑音はデータの広がりに比べた割合
    const sc = spread(X);
    X.forEach(x => { for (let a = 0; a < x.length; a++) x[a] += R(noise * sc); });
  }
  return { X, p: X[0].length, cls: hasCls ? cls : null, tval: hasT ? tval : null, intr: hasIntr ? intr : null, label, note };
};
function spread(X) { const p = X[0].length, n = X.length; let s = 0; for (let a = 0; a < p; a++) { let m = 0; X.forEach(x => m += x[a]); m /= n; X.forEach(x => s += (x[a] - m) ** 2); } return Math.sqrt(s / n / p); }

DR.parseCSV = function (text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim() !== '');
  const sep = lines[0].includes('\t') ? '\t' : ',';
  const head = lines[0].split(sep).map(s => s.trim());
  const rows = lines.slice(1).map(l => l.split(sep).map(s => s.trim()));
  const numCols = head.map((_, j) => rows.every(r => r[j] !== undefined && r[j] !== '' && isFinite(+r[j])));
  const labCol = head.findIndex((h, j) => !numCols[j]);
  const cols = head.map((_, j) => j).filter(j => numCols[j]);
  const X = rows.map(r => cols.map(j => +r[j]));
  let cls = null;
  if (labCol >= 0) { const m = new Map(); cls = rows.map(r => { const v = r[labCol]; if (!m.has(v)) m.set(v, m.size); return m.get(v); }); }
  return { X, p: cols.length, cls, tval: cls ? null : X.map(x => x[0]), intr: null, label: labCol >= 0 ? head[labCol] : head[cols[0]], note: 'CSV (' + rows.length + ' 行，数値の列 ' + cols.length + ')．' };
};

// ============================================================ 行列の道具
const sq = v => v * v;
function zeros(n, m) { return Array.from({ length: n }, () => new Float64Array(m)); }
DR.pairDist = function (X) {
  const n = X.length, p = X[0].length, D = zeros(n, n);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { let s = 0; for (let a = 0; a < p; a++) s += sq(X[i][a] - X[j][a]); D[i][j] = D[j][i] = Math.sqrt(s); }
  return D;
};
function knnOf(D, k) {
  return D.map((row, i) => { const idx = []; for (let j = 0; j < row.length; j++) if (j !== i) idx.push(j); idx.sort((a, b) => row[a] - row[b]); return idx.slice(0, k); });
}
DR.knnOf = knnOf;
// 対称行列の固有値分解 (Jacobi．小さい行列用)．値の大きい順
function jacobiEig(A0) {
  const n = A0.length, A = A0.map(r => Float64Array.from(r)), V = zeros(n, n);
  for (let i = 0; i < n; i++) V[i][i] = 1;
  for (let sweep = 0; sweep < 100; sweep++) {
    let off = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += A[i][j] * A[i][j];
    if (off < 1e-22) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (Math.abs(A[p][q]) < 1e-300) continue;
      const th = (A[q][q] - A[p][p]) / (2 * A[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < n; k++) { const akp = A[k][p], akq = A[k][q]; A[k][p] = c * akp - s * akq; A[k][q] = s * akp + c * akq; }
      for (let k = 0; k < n; k++) { const apk = A[p][k], aqk = A[q][k]; A[p][k] = c * apk - s * aqk; A[q][k] = s * apk + c * aqk; }
      for (let k = 0; k < n; k++) { const vkp = V[k][p], vkq = V[k][q]; V[k][p] = c * vkp - s * vkq; V[k][q] = s * vkp + c * vkq; }
    }
  }
  const ord = [...Array(n).keys()].sort((a, b) => A[b][b] - A[a][a]);
  return { vals: ord.map(i => A[i][i]), vecs: ord.map(i => Float64Array.from(V, row => row[i])) };
}
DR.jacobiEig = jacobiEig;
// Lanczos 法 (完全な再直交化) で大きい順に k 個の固有対．matvec(v) → Av
function lanczosTop(matvec, n, k, seed) {
  const m = Math.min(n, Math.max(4 * k + 20, 60)), r = mulberry32(seed || 7);
  const Q = [], al = [], be = [];
  let q = new Float64Array(n).map(() => r() - .5); let nq = Math.hypot(...q); q = q.map(v => v / nq);
  let bprev = 0, qprev = new Float64Array(n);
  for (let j = 0; j < m; j++) {
    Q.push(q);
    const w = matvec(q);
    const a = dot(w, q); al.push(a);
    for (let i = 0; i < n; i++) w[i] -= a * q[i] + bprev * qprev[i];
    for (let pass = 0; pass < 2; pass++) for (const u of Q) { const c = dot(w, u); for (let i = 0; i < n; i++) w[i] -= c * u[i]; }
    const b = Math.hypot(...w);
    if (j === m - 1 || b < 1e-12) break;
    be.push(b); qprev = q; bprev = b; q = w.map(v => v / b);
  }
  const s = Q.length, T = zeros(s, s);
  for (let i = 0; i < s; i++) { T[i][i] = al[i]; if (i < s - 1) T[i][i + 1] = T[i + 1][i] = be[i]; }
  const e = jacobiEig(T), vals = [], vecs = [];
  for (let c = 0; c < Math.min(k, s); c++) {
    const y = e.vecs[c], v = new Float64Array(n);
    for (let j = 0; j < s; j++) { const yj = y[j], Qj = Q[j]; for (let i = 0; i < n; i++) v[i] += yj * Qj[i]; }
    const nv = Math.hypot(...v); vals.push(e.vals[c]); vecs.push(v.map(x => x / nv));
  }
  return { vals, vecs };
}
DR.lanczosTop = lanczosTop;
function dot(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }
const denseMatvec = A => v => { const n = A.length, w = new Float64Array(n); for (let i = 0; i < n; i++) { const Ai = A[i]; let s = 0; for (let j = 0; j < n; j++) s += Ai[j] * v[j]; w[i] = s; } return w; };
// Cholesky 分解と解法 (対称正定値)
function cholesky(A) {
  const n = A.length, L = zeros(n, n);
  for (let j = 0; j < n; j++) {
    let s = A[j][j]; const Lj = L[j]; for (let k = 0; k < j; k++) s -= Lj[k] * Lj[k];
    if (s <= 0) s = 1e-12; const d = Math.sqrt(s); Lj[j] = d;
    for (let i = j + 1; i < n; i++) { const Li = L[i]; let t = A[i][j]; for (let k = 0; k < j; k++) t -= Li[k] * Lj[k]; Li[j] = t / d; }
  }
  return L;
}
function cholSolve(L, b) {
  const n = L.length, y = new Float64Array(n), x = new Float64Array(n);
  for (let i = 0; i < n; i++) { let s = b[i]; const Li = L[i]; for (let k = 0; k < i; k++) s -= Li[k] * y[k]; y[i] = s / Li[i]; }
  for (let i = n - 1; i >= 0; i--) { let s = y[i]; for (let k = i + 1; k < n; k++) s -= L[k][i] * x[k]; x[i] = s / L[i][i]; }
  return x;
}
// 小さい順に k 個 (逆反復: (A + εI)⁻¹ の大きい固有値)
function smallestEigs(A, k, eps, seed) {
  const n = A.length, B = A.map((r, i) => { const b = Float64Array.from(r); b[i] += eps; return b; });
  const L = cholesky(B), e = lanczosTop(v => cholSolve(L, v), n, k, seed);
  return { vals: e.vals.map(m => 1 / m - eps), vecs: e.vecs };
}
DR.smallestEigs = smallestEigs;
function center2(Y) { const n = Y.length; let a = 0, b = 0; Y.forEach(y => { a += y[0]; b += y[1]; }); a /= n; b /= n; return Y.map(y => [y[0] - a, y[1] - b]); }
DR.center2 = center2;

// ============================================================ 線形の方法
DR.pca = function (X) {
  const n = X.length, p = X[0].length, mu = new Float64Array(p);
  X.forEach(x => x.forEach((v, a) => mu[a] += v / n));
  const C = zeros(p, p);
  X.forEach(x => { for (let a = 0; a < p; a++) for (let b = a; b < p; b++) C[a][b] += (x[a] - mu[a]) * (x[b] - mu[b]) / n; });
  for (let a = 0; a < p; a++) for (let b = 0; b < a; b++) C[a][b] = C[b][a];
  const e = jacobiEig(C), tr = e.vals.reduce((s, v) => s + v, 0);
  const proj = (x, c) => { let s = 0; for (let a = 0; a < p; a++) s += (x[a] - mu[a]) * e.vecs[c][a]; return s; };
  const Y = X.map(x => [proj(x, 0), proj(x, 1)]);
  const Y3 = X.map(x => [proj(x, 0), proj(x, 1), p > 2 ? proj(x, 2) : 0]);
  return { Y, snaps: [Y], Y3, info: { explained: (e.vals[0] + (e.vals[1] || 0)) / tr, vals: e.vals } };
};
function doubleCenter(D2) {
  const n = D2.length, rm = new Float64Array(n); let gm = 0;
  for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < n; j++) s += D2[i][j]; rm[i] = s / n; gm += rm[i]; }
  gm /= n; const B = zeros(n, n);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) B[i][j] = -.5 * (D2[i][j] - rm[i] - rm[j] + gm);
  return B;
}
DR.cmds = function (D) {
  const n = D.length, B = doubleCenter(D.map(r => r.map(v => v * v)));
  const e = lanczosTop(denseMatvec(B), n, 2, 11);
  let tr = 0; for (let i = 0; i < n; i++) tr += B[i][i];
  const Y = Array.from({ length: n }, (_, i) => [e.vecs[0][i] * Math.sqrt(Math.max(e.vals[0], 0)), e.vecs[1][i] * Math.sqrt(Math.max(e.vals[1], 0))]);
  return { Y, snaps: [Y], info: { explained: (e.vals[0] + e.vals[1]) / tr } };
};
DR.kpca = function (X, D, opt) {
  const n = D.length; const med = medianOff(D), sig = (opt.sigma || 1) * med;
  const K = D.map(r => r.map(v => Math.exp(-v * v / (2 * sig * sig))));
  // 中心化: K̃ = HKH
  const rm = K.map(r => r.reduce((s, v) => s + v, 0) / n), gm = rm.reduce((s, v) => s + v, 0) / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) K[i][j] = K[i][j] - rm[i] - rm[j] + gm;
  const e = lanczosTop(denseMatvec(K), n, 2, 13);
  const Y = Array.from({ length: n }, (_, i) => [e.vecs[0][i] * Math.sqrt(Math.max(e.vals[0], 0)), e.vecs[1][i] * Math.sqrt(Math.max(e.vals[1], 0))]);
  return { Y, snaps: [Y], info: { sigma: sig } };
};
function medianOff(D) { const v = []; const n = D.length, st = Math.max(1, Math.floor(n / 150)); for (let i = 0; i < n; i += st) for (let j = i + 1; j < n; j += st) v.push(D[i][j]); v.sort((a, b) => a - b); return v[v.length >> 1]; }

// ============================================================ 距離を保存する方法
function mapDist(Y) { const n = Y.length, d = zeros(n, n); for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) d[i][j] = d[j][i] = Math.hypot(Y[i][0] - Y[j][0], Y[i][1] - Y[j][1]) || 1e-9; return d; }
DR.mapDist = mapDist;
function guttman(Y, T) {
  const n = Y.length, d = mapDist(Y), Z = Array.from({ length: n }, () => [0, 0]);
  for (let i = 0; i < n; i++) { let bi = 0; for (let j = 0; j < n; j++) if (j !== i) { const b = -T[i][j] / d[i][j]; bi -= b; Z[i][0] += b * Y[j][0]; Z[i][1] += b * Y[j][1]; } Z[i][0] += bi * Y[i][0]; Z[i][1] += bi * Y[i][1]; Z[i][0] /= n; Z[i][1] /= n; }
  return Z;
}
DR.smacof = function (D, Y0, opt) {
  const iters = opt.iters || 100; let Y = Y0.map(p => p.slice()); const snaps = [Y];
  for (let t = 0; t < iters; t++) { Y = guttman(Y, D); if (t % 2 === 1 || t === iters - 1) snaps.push(Y); }
  return { Y, snaps, info: {} };
};
DR.sammon = function (D, Y0, opt) {
  const n = D.length, iters = opt.iters || 100; let Y = Y0.map(p => p.slice()); const snaps = [Y]; let c = 0;
  D.forEach((r, i) => { for (let j = i + 1; j < n; j++) c += r[j]; });
  for (let t = 0; t < iters; t++) {
    const d = mapDist(Y), Z = Y.map(p => p.slice());
    for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) {
      let g = 0, h = 0;
      for (let j = 0; j < n; j++) { if (j === i) continue; const dl = Math.max(D[i][j], 1e-9), dd = d[i][j], diff = Y[i][k] - Y[j][k];
        g += (dl - dd) / (dl * dd) * diff; h += 1 / (dl * dd) * ((dl - dd) - diff * diff / dd * (1 + (dl - dd) / dd)); }
      g *= -2 / c; h *= -2 / c; Z[i][k] = Y[i][k] - .3 * g / Math.abs(h || 1e-9);
    }
    Y = Z; if (t % 2 === 1 || t === iters - 1) snaps.push(Y);
  }
  return { Y, snaps, info: {} };
};
function pava(y) { const v = [], w = []; for (let i = 0; i < y.length; i++) { v.push(y[i]); w.push(1); while (v.length > 1 && v[v.length - 2] > v[v.length - 1]) { const a = v.pop(), wa = w.pop(); const b = v.pop(), wb = w.pop(); v.push((a * wa + b * wb) / (wa + wb)); w.push(wa + wb); } } const out = []; v.forEach((x, k) => { for (let m = 0; m < w[k]; m++) out.push(x); }); return out; }
DR.nmds = function (D, Y0, opt) {
  const n = D.length, iters = opt.iters || 60, P = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) P.push([i, j, D[i][j]]);
  P.sort((a, b) => a[2] - b[2]);
  let Y = Y0.map(p => p.slice()); const snaps = [Y];
  for (let t = 0; t < iters; t++) {
    const d = mapDist(Y), dh = pava(P.map(q => d[q[0]][q[1]]));
    let s = 0; dh.forEach(v => { s += v * v; }); const k = Math.sqrt(dh.length / s);
    const T = zeros(n, n); P.forEach((q, m) => { T[q[0]][q[1]] = T[q[1]][q[0]] = dh[m] * k; });
    Y = guttman(Y, T); if (t % 2 === 1 || t === iters - 1) snaps.push(Y);
  }
  return { Y, snaps, info: {} };
};

// 順位 (大きい方から 0, 1, …)．値と番号を 1 つの数に詰めて数の並べ替え 1 回で求める (同じ値は番号の順)
function ranksDesc(v, out) {
  const M = v.length, SH = 524288; let mx = 0;
  for (let i = 0; i < M; i++) if (v[i] > mx) mx = v[i];
  const key = new Float64Array(M), q = 8589934591 / (mx || 1);
  for (let i = 0; i < M; i++) key[i] = Math.floor((mx - v[i]) * q) * SH + i;
  key.sort();
  for (let k = 0; k < M; k++) out[key[k] % SH] = k;
  return out;
}
// Kendall の K = Σ_{α<β} sign[(a_α − a_β)(b_α − b_β)] (一致 − 不一致)．a で並べて b の転倒数を併合整列で数える (O(M log M))
DR.kendallK = function (a, b) {
  const M = a.length, ra = ranksDesc(a, new Uint32Array(M));
  let arr = new Float64Array(M), tmp = new Float64Array(M), inv = 0;
  for (let i = 0; i < M; i++) arr[M - 1 - ra[i]] = b[i];   // a の小さい順に b を並べる
  for (let w = 1; w < M; w *= 2) {
    for (let lo = 0; lo < M; lo += 2 * w) {
      const mid = Math.min(lo + w, M), hi = Math.min(lo + 2 * w, M); let i = lo, j = mid, k = lo;
      while (i < mid && j < hi) { if (arr[i] <= arr[j]) tmp[k++] = arr[i++]; else { tmp[k++] = arr[j++]; inv += mid - i; } }
      while (i < mid) tmp[k++] = arr[i++]; while (j < hi) tmp[k++] = arr[j++];
    }
    [arr, tmp] = [tmp, arr];
  }
  return M * (M - 1) / 2 - 2 * inv;
};
// 正しく置けた点の数の見積もり N' ≈ √(2 (2K)^{1/2}) (Taguchi–Oono 2005)
DR.effectiveN = function (D, Y) {
  const n = D.length, a = [], b = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { a.push(D[i][j]); b.push(Math.hypot(Y[i][0] - Y[j][0], Y[i][1] - Y[j][1])); }
  const K = DR.kendallK(Float64Array.from(a), Float64Array.from(b));
  return { K, nprime: K > 0 ? Math.min(n, Math.sqrt(2 * Math.sqrt(2 * K))) : 0 };
};
// 順位を直接比べる非計量 MDS (Taguchi–Oono 2005 の付録 1)．単調回帰の値を使わない．
// n: 非類似度の大きい方からの順位，T: 地図の距離の順位．C = T − n として δx_i = s Σ_j C_ij (x_i − x_j)/|x_i − x_j|，各段で Σ|x_i|² = 1．
// 位置エネルギー Δ = Σ C² が十分小さくなるまで (ここでは決めた回数)．s = step × N⁻³ (論文は step = 0.1．デモの既定は 0.3 と 80 回．0.1 なら 200 回ほどで同じ所に収まる)
DR.tonmds = function (D, Y0, opt) {
  const n = D.length, iters = opt.iters || 80, step = opt.step || .3, s = step / (n * n * n);
  const I = [], J = [], dv = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { I.push(i); J.push(j); dv.push(D[i][j]); }
  const M = I.length, nr = ranksDesc(Float64Array.from(dv), new Uint32Array(M)), T = new Uint32Array(M), L = new Float64Array(M);
  let Y;
  if (opt.init === 'pca') Y = Y0.map(p => p.slice());
  else { const r = mulberry32(opt.seed || 1); Y = Array.from({ length: n }, () => [r() - .5, r() - .5]); }
  const norm = Y => { const c = center2(Y); let t = 0; c.forEach(y => { t += y[0] * y[0] + y[1] * y[1]; }); t = Math.sqrt(t) || 1; return c.map(y => [y[0] / t, y[1] / t]); };
  Y = norm(Y); const snaps = [Y]; const deltas = [];
  for (let t = 0; t < iters; t++) {
    for (let m = 0; m < M; m++) L[m] = Math.hypot(Y[I[m]][0] - Y[J[m]][0], Y[I[m]][1] - Y[J[m]][1]) || 1e-12;
    ranksDesc(L, T);
    const F = Y.map(() => [0, 0]); let del = 0;
    for (let m = 0; m < M; m++) {
      const C = T[m] - nr[m]; if (!C) continue; del += C * C;
      const i = I[m], j = J[m], ux = (Y[i][0] - Y[j][0]) / L[m], uy = (Y[i][1] - Y[j][1]) / L[m];
      F[i][0] += C * ux; F[i][1] += C * uy; F[j][0] -= C * ux; F[j][1] -= C * uy;
    }
    Y = norm(Y.map((y, i) => [y[0] + s * F[i][0], y[1] + s * F[i][1]]));
    deltas.push(del);
    if (t % 4 === 3 || t === iters - 1) snaps.push(Y);
  }
  // Δ を独立な順位の場合の期待値 (M³ − M)/6 で割った値 (0 なら完全に一致．1 なら無相関と同じ程度)
  const e = DR.effectiveN(D, Y);
  return { Y, snaps, info: { delta: deltas[deltas.length - 1] / ((M * M * M - M) / 6), K: e.K, nprime: e.nprime } };
};

// ============================================================ 近傍のグラフを使う方法
DR.geodesic = function (D, k) {
  const n = D.length, nb = knnOf(D, k), adj = Array.from({ length: n }, () => []);
  nb.forEach((js, i) => js.forEach(j => { adj[i].push([j, D[i][j]]); adj[j].push([i, D[i][j]]); }));
  const G = Array.from({ length: n }, () => new Float64Array(n).fill(Infinity));
  for (let s = 0; s < n; s++) {
    const dist = G[s]; dist[s] = 0; const heap = [[0, s]];
    const push = x => { heap.push(x); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    while (heap.length) { const [d, u] = pop(); if (d > dist[u]) continue; for (const [v, w] of adj[u]) if (d + w < dist[v]) { dist[v] = d + w; push([dist[v], v]); } }
  }
  let mx = 0, broken = 0; G.forEach(r => r.forEach(v => { if (isFinite(v) && v > mx) mx = v; }));
  G.forEach(r => { for (let j = 0; j < n; j++) if (!isFinite(r[j])) { r[j] = mx * 1.2; broken++; } });
  return { G, broken: broken / 2, nb };
};
DR.isomap = function (D, opt) {
  const g = DR.geodesic(D, opt.k || 10), r = DR.cmds(g.G);
  r.info.broken = g.broken; r.info.graph = g.nb; return r;
};
DR.lle = function (X, D, opt) {
  const n = X.length, p = X[0].length, k = opt.k || 10, reg = opt.reg || 1e-3, nb = knnOf(D, k);
  const M = zeros(n, n);
  const W = nb.map((js, i) => {
    const Z = js.map(j => X[j].map((v, a) => v - X[i][a]));
    const C = zeros(k, k); let tr = 0;
    for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) { let s = 0; for (let c = 0; c < p; c++) s += Z[a][c] * Z[b][c]; C[a][b] = s; }
    for (let a = 0; a < k; a++) tr += C[a][a];
    for (let a = 0; a < k; a++) C[a][a] += reg * (tr || 1);
    const w = cholSolve(cholesky(C), new Float64Array(k).fill(1)); const sw = w.reduce((s, v) => s + v, 0);
    return Array.from(w, v => v / sw);
  });
  // M = (I − W)ᵀ(I − W)
  for (let i = 0; i < n; i++) {
    const js = nb[i], w = W[i];
    M[i][i] += 1;
    for (let a = 0; a < k; a++) { M[i][js[a]] -= w[a]; M[js[a]][i] -= w[a]; }
    for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) M[js[a]][js[b]] += w[a] * w[b];
  }
  const e = smallestEigs(M, 3, 1e-9 * n + 1e-12, 17);
  const Y = Array.from({ length: n }, (_, i) => [e.vecs[1][i] * Math.sqrt(n), e.vecs[2][i] * Math.sqrt(n)]);
  return { Y, snaps: [Y], info: { vals: e.vals, graph: nb } };
};
function heatGraph(D, k) {
  const n = D.length, nb = knnOf(D, k), W = zeros(n, n); let t = 0, c = 0;
  nb.forEach((js, i) => js.forEach(j => { t += D[i][j] ** 2; c++; })); t /= c;
  nb.forEach((js, i) => js.forEach(j => { const w = Math.exp(-(D[i][j] ** 2) / t); W[i][j] = W[j][i] = w; }));
  return { W, nb };
}
function spectral(W, seed) {
  // 正規化した Laplacian I − D^{-1/2} W D^{-1/2} の小さい固有ベクトル → D^{-1/2} v
  const n = W.length, dg = W.map(r => r.reduce((s, v) => s + v, 0)), is = dg.map(v => 1 / Math.sqrt(v || 1e-12));
  const L = zeros(n, n);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) L[i][j] = (i === j ? 1 : 0) - is[i] * W[i][j] * is[j];
  const e = smallestEigs(L, 4, 1e-8, seed || 19);
  let comp = 0; e.vals.forEach(v => { if (v < 1e-6) comp++; });
  const pick = [1, 2];
  const Y = Array.from({ length: n }, (_, i) => pick.map(c => e.vecs[c][i] * is[i]));
  return { Y, vals: e.vals, comp };
}
DR.le = function (D, opt) {
  const g = heatGraph(D, opt.k || 10), s = spectral(g.W, 19);
  const sc = Math.sqrt(D.length);
  const Y = s.Y.map(y => [y[0] * sc, y[1] * sc]);
  return { Y, snaps: [Y], info: { vals: s.vals, disconnected: s.comp > 1, graph: g.nb } };
};
DR.diffmap = function (D, opt) {
  const n = D.length, k = opt.k || 10, t = opt.t || 1, nb = knnOf(D, k);
  const ks = nb.map((js, i) => D[i][js[js.length - 1]] || 1);
  const K = zeros(n, n);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) K[i][j] = Math.exp(-(D[i][j] ** 2) / (ks[i] * ks[j]));
  // α = 1 の正規化 (密度の影響を除く)
  const q = K.map(r => r.reduce((s, v) => s + v, 0));
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) K[i][j] /= q[i] * q[j];
  const dg = K.map(r => r.reduce((s, v) => s + v, 0)), is = dg.map(v => 1 / Math.sqrt(v));
  const S = zeros(n, n);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) S[i][j] = is[i] * K[i][j] * is[j];
  const e = lanczosTop(denseMatvec(S), n, 3, 23);
  const Y = Array.from({ length: n }, (_, i) => [1, 2].map(c => Math.pow(e.vals[c], t) * e.vecs[c][i] * is[i] * Math.sqrt(n)));
  return { Y, snaps: [Y], info: { vals: e.vals, graph: nb } };
};

// ============================================================ 近傍を確率で表す方法
DR.tsneP = function (D, perp) {
  const n = D.length, Pm = zeros(n, n), H = Math.log(perp);
  for (let i = 0; i < n; i++) {
    let lo = 0, hi = Infinity, beta = 1 / (medianRow(D[i]) ** 2 || 1);
    for (let it = 0; it < 80; it++) {
      let s = 0, sh = 0; const dmin = minOff(D[i], i);
      for (let j = 0; j < n; j++) if (j !== i) { const v = Math.exp(-(D[i][j] ** 2 - dmin * dmin) * beta); Pm[i][j] = v; s += v; sh += (D[i][j] ** 2 - dmin * dmin) * v; }
      const ent = Math.log(s) + beta * sh / s;
      if (Math.abs(ent - H) < 1e-5 || it === 79) { for (let j = 0; j < n; j++) Pm[i][j] /= s; break; }
      if (ent > H) { lo = beta; beta = isFinite(hi) ? (beta + hi) / 2 : beta * 2; } else { hi = beta; beta = (beta + lo) / 2; }
    }
  }
  const P = zeros(n, n);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) P[i][j] = Math.max((Pm[i][j] + Pm[j][i]) / (2 * n), 1e-12);
  return P;
};
function medianRow(r) { const v = Array.from(r).filter(x => x > 0).sort((a, b) => a - b); return v[v.length >> 1]; }
function minOff(r, i) { let m = Infinity; for (let j = 0; j < r.length; j++) if (j !== i && r[j] < m) m = r[j]; return m; }
DR.tsne = function (D, Yinit, opt) {
  const n = D.length, iters = opt.iters || 750, P = DR.tsneP(D, opt.perp || 30), exag = opt.exag || 12;
  // 初期値: 与えた配置 (PCA など) を第 1 軸の標準偏差が 1e-4 になるよう縮める (Kobak–Linderman 2021)．乱数なら同じ大きさの正規乱数
  let Y;
  if (opt.init === 'random') { const r = mulberry32(opt.seed || 1); Y = Array.from({ length: n }, () => [gauss(r) * 1e-4, gauss(r) * 1e-4]); }
  else { const Yc = center2(Yinit), sd = Math.sqrt(Yc.reduce((s, y) => s + y[0] * y[0], 0) / n) || 1; Y = Yc.map(y => [y[0] / sd * 1e-4, y[1] / sd * 1e-4]); }
  const lr = Math.max(n / exag, 50);
  const V = Y.map(() => [0, 0]), G = Y.map(() => [1, 1]); const snaps = [Y.map(p => p.slice())];
  const Q = zeros(n, n);
  for (let t = 0; t < iters; t++) {
    const ex = t < 250 ? exag : 1, mom = t < 250 ? .5 : .8;
    let Z = 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const q = 1 / (1 + (Y[i][0] - Y[j][0]) ** 2 + (Y[i][1] - Y[j][1]) ** 2); Q[i][j] = Q[j][i] = q; Z += 2 * q; }
    for (let i = 0; i < n; i++) {
      let g0 = 0, g1 = 0;
      for (let j = 0; j < n; j++) { if (j === i) continue; const q = Q[i][j], m = (ex * P[i][j] - q / Z) * q; g0 += m * (Y[i][0] - Y[j][0]); g1 += m * (Y[i][1] - Y[j][1]); }
      const g = [4 * g0, 4 * g1];
      for (let k = 0; k < 2; k++) { G[i][k] = Math.sign(g[k]) !== Math.sign(V[i][k]) ? G[i][k] + .2 : Math.max(G[i][k] * .8, .01); V[i][k] = mom * V[i][k] - lr * G[i][k] * g[k]; }
    }
    Y = Y.map((p, i) => [p[0] + V[i][0], p[1] + V[i][1]]);
    Y = center2(Y);
    if (t % 10 === 9 || t === iters - 1) snaps.push(Y.map(p => p.slice()));
  }
  // KL 情報量
  let Z = 0, kl = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) Z += 1 / (1 + (Y[i][0] - Y[j][0]) ** 2 + (Y[i][1] - Y[j][1]) ** 2);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) { const q = 1 / (1 + (Y[i][0] - Y[j][0]) ** 2 + (Y[i][1] - Y[j][1]) ** 2) / Z; kl += P[i][j] * Math.log(P[i][j] / Math.max(q, 1e-300)); }
  return { Y, snaps, info: { kl } };
};
// UMAP の曲線 1/(1 + a d^{2b}) の a, b を min_dist に合わせる (spread = 1)
DR.umapAB = function (minDist) {
  const xs = [], ys = []; for (let i = 1; i <= 300; i++) { const x = i * 3 / 300; xs.push(x); ys.push(x < minDist ? 1 : Math.exp(-(x - minDist))); }
  const err = (a, b) => { let s = 0; for (let i = 0; i < xs.length; i++) s += (1 / (1 + a * Math.pow(xs[i], 2 * b)) - ys[i]) ** 2; return s; };
  let best = [1, 1], be = Infinity, ra = [0.05, 10], rb = [0.2, 2.5];
  for (let lvl = 0; lvl < 5; lvl++) {
    for (let i = 0; i <= 30; i++) for (let j = 0; j <= 30; j++) {
      const a = ra[0] * Math.pow(ra[1] / ra[0], i / 30), b = rb[0] + (rb[1] - rb[0]) * j / 30, e = err(a, b);
      if (e < be) { be = e; best = [a, b]; }
    }
    ra = [best[0] / Math.pow(ra[1] / ra[0], 1 / 15), best[0] * Math.pow(ra[1] / ra[0], 1 / 15)];
    const w = (rb[1] - rb[0]) / 15; rb = [Math.max(.05, best[1] - w), best[1] + w];
  }
  return best;
};
DR.umapGraph = function (D, k) {
  const n = D.length, nb = knnOf(D, k), target = Math.log2(k), W = new Map();
  const key = (i, j) => i < j ? i * n + j : j * n + i;
  const w1 = nb.map((js, i) => {
    const rho = D[i][js[0]]; let lo = 0, hi = Infinity, sig = 1;
    for (let it = 0; it < 64; it++) {
      let s = 0; js.forEach(j => { s += Math.exp(-Math.max(0, D[i][j] - rho) / sig); });
      if (Math.abs(s - target) < 1e-5) break;
      if (s > target) { hi = sig; sig = (lo + hi) / 2; } else { lo = sig; sig = isFinite(hi) ? (lo + hi) / 2 : sig * 2; }
    }
    return js.map(j => [j, Math.exp(-Math.max(0, D[i][j] - rho) / sig)]);
  });
  // 対称化 w = a + b − ab (ファジィ集合の和)
  const A = new Map();
  w1.forEach((row, i) => row.forEach(([j, w]) => { A.set(i * n + j, w); }));
  w1.forEach((row, i) => row.forEach(([j, w]) => { const b = A.get(j * n + i) || 0; W.set(key(i, j), w + b - w * b); }));
  const edges = []; W.forEach((w, kk) => { edges.push([Math.floor(kk / n), kk % n, w]); });
  return { edges, nb };
};
DR.umap = function (D, opt) {
  const n = D.length, k = opt.k || 15, epochs = opt.epochs || 300, negRate = opt.neg || 5, md = opt.minDist == null ? .1 : opt.minDist;
  const [a, b] = DR.umapAB(md), r = mulberry32(opt.seed || 1);
  const g = DR.umapGraph(D, k);
  // 初期値: 同じグラフのスペクトル埋め込み (Laplacian 固有写像) を範囲 10 に．乱数も選べる
  let Y;
  if (opt.init === 'random') Y = Array.from({ length: n }, () => [20 * r() - 10, 20 * r() - 10]);
  else {
    const W = zeros(n, n); g.edges.forEach(([i, j, w]) => { W[i][j] = W[j][i] = w; });
    let s = spectral(W, 29).Y; let mx = 0; s.forEach(y => { mx = Math.max(mx, Math.abs(y[0]), Math.abs(y[1])); });
    Y = s.map(y => [y[0] / mx * 10 + (r() - .5) * 1e-3, y[1] / mx * 10 + (r() - .5) * 1e-3]);
  }
  const E = g.edges, wmax = Math.max(...E.map(e => e[2]));
  const eps = E.map(e => wmax / e[2]), next = eps.slice(), negEps = eps.map(v => v / negRate), nextNeg = negEps.slice();
  const snaps = [Y.map(p => p.slice())], clip = v => Math.max(-4, Math.min(4, v));
  for (let ep = 1; ep <= epochs; ep++) {
    const alpha = 1 - (ep - 1) / epochs;
    for (let e = 0; e < E.length; e++) {
      if (next[e] > ep) continue;
      for (const [i, j] of [[E[e][0], E[e][1]], [E[e][1], E[e][0]]]) {   // 対称のグラフなので両向き
        const yi = Y[i], yj = Y[j], dx = yi[0] - yj[0], dy = yi[1] - yj[1], d2 = dx * dx + dy * dy;
        if (d2 > 0) {
          const c = (-2 * a * b * Math.pow(d2, b - 1)) / (1 + a * Math.pow(d2, b));
          const gx = clip(c * dx), gy = clip(c * dy);
          yi[0] += alpha * gx; yi[1] += alpha * gy; yj[0] -= alpha * gx; yj[1] -= alpha * gy;
        }
        const nneg = Math.floor((ep - nextNeg[e]) / negEps[e]);
        for (let s = 0; s < Math.max(0, nneg); s++) {
          const m = Math.floor(r() * n); if (m === i) continue;
          const ym = Y[m], ex = yi[0] - ym[0], ey = yi[1] - ym[1], e2 = ex * ex + ey * ey;
          const c = e2 > 0 ? 2 * b / ((.001 + e2) * (1 + a * Math.pow(e2, b))) : 0;
          yi[0] += alpha * (c > 0 ? clip(c * ex) : 4); yi[1] += alpha * (c > 0 ? clip(c * ey) : 4);
        }
      }
      next[e] += eps[e]; nextNeg[e] += Math.max(0, Math.floor((ep - nextNeg[e]) / negEps[e])) * negEps[e];
    }
    if (ep % 5 === 0 || ep === epochs) snaps.push(Y.map(p => p.slice()));
  }
  return { Y: Y.map(p => p.slice()), snaps, info: { a, b, edges: E.length, graph: g.nb } };
};

// ============================================================ 写像を学ぶ方法 (自己符号化器)
// p → h (tanh) → 2 (線形) → h (tanh) → p (線形)．入力は列ごとに標準化．全データで Adam
DR.autoencoder = function (X, opt) {
  const n = X.length, p = X[0].length, h = opt.hidden || 32, epochs = opt.epochs || 300, lr = opt.lr || .005, lin = opt.act === 'linear', bs = opt.batch || 32;
  const r = mulberry32(opt.seed || 3);
  const mu = new Float64Array(p);
  X.forEach(x => x.forEach((v, a) => mu[a] += v / n));
  // 中心化し，全体の尺度だけをそろえる (列ごとに標準化すると部分空間が PCA と変わる)
  let tot = 0; X.forEach(x => x.forEach((v, a) => { tot += (v - mu[a]) ** 2 / (n * p); }));
  const sc = Math.sqrt(tot) || 1, Xs = X.map(x => Float64Array.from(x, (v, a) => (v - mu[a]) / sc));
  // 層: 0: p→h (活性化)，1: h→2 (線形．符号)，2: 2→h (活性化)，3: h→p (線形．復元)．重みは行優先の平らな配列
  const dims = [[h, p], [2, h], [h, 2], [p, h]], acts = [true, false, true, false];
  const W = dims.map(([o, i]) => { const s = Math.sqrt(2 / (o + i)); return Float64Array.from({ length: o * i }, () => gauss(r) * s); });
  const B = dims.map(([o]) => new Float64Array(o));
  const gW = dims.map(([o, i]) => new Float64Array(o * i)), gB = dims.map(([o]) => new Float64Array(o));
  const mW = gW.map(a => new Float64Array(a.length)), vW = gW.map(a => new Float64Array(a.length));
  const mB = gB.map(a => new Float64Array(a.length)), vB = gB.map(a => new Float64Array(a.length));
  const Z = [null, ...dims.map(([o]) => new Float64Array(o))], dl = dims.map(([o]) => new Float64Array(o)), dIn = dims.map(([, i]) => new Float64Array(i));
  const forward = x => {
    Z[0] = x;
    for (let k = 0; k < 4; k++) {
      const [o, i] = dims[k], w = W[k], b = B[k], zin = Z[k], zo = Z[k + 1];
      for (let q = 0; q < o; q++) { let s = b[q]; const off = q * i; for (let c = 0; c < i; c++) s += w[off + c] * zin[c]; zo[q] = acts[k] && !lin ? Math.tanh(s) : s; }
    }
  };
  const code = () => Xs.map(x => { forward(x); return [Z[2][0], Z[2][1]]; });
  const snaps = [code()]; let loss = 0; const b1 = .9, b2 = .999, every = Math.max(1, Math.round(epochs / 60));
  const order = [...Array(n).keys()]; let step = 0;
  for (let ep = 1; ep <= epochs; ep++) {
    for (let a = n - 1; a > 0; a--) { const b = Math.floor(r() * (a + 1)); [order[a], order[b]] = [order[b], order[a]]; }
    loss = 0;
    for (let st = 0; st < n; st += bs) {
      const m = Math.min(bs, n - st);
      gW.forEach(a => a.fill(0)); gB.forEach(a => a.fill(0));
      for (let s = st; s < st + m; s++) {
        const x = Xs[order[s]]; forward(x);
        const out = Z[4], d3 = dl[3];
        for (let a = 0; a < p; a++) { const e = out[a] - x[a]; loss += e * e; d3[a] = 2 * e / (m * p); }
        for (let k = 3; k >= 0; k--) {
          const [o, i] = dims[k], w = W[k], gw = gW[k], gb = gB[k], zin = Z[k], zo = Z[k + 1], d = dl[k];
          if (acts[k] && !lin) for (let q = 0; q < o; q++) d[q] *= 1 - zo[q] * zo[q];
          const nd = k > 0 ? dl[k - 1] : dIn[0]; nd.fill(0);
          for (let q = 0; q < o; q++) { const dq = d[q]; if (dq === 0) continue; gb[q] += dq; const off = q * i; for (let c = 0; c < i; c++) { gw[off + c] += dq * zin[c]; nd[c] += w[off + c] * dq; } }
        }
      }
      step++;
      const c1 = 1 - Math.pow(b1, step), c2 = 1 - Math.pow(b2, step);
      for (let k = 0; k < 4; k++) {
        const w = W[k], g = gW[k], mm = mW[k], v = vW[k];
        for (let c = 0; c < w.length; c++) { mm[c] = b1 * mm[c] + (1 - b1) * g[c]; v[c] = b2 * v[c] + (1 - b2) * g[c] * g[c]; w[c] -= lr * (mm[c] / c1) / (Math.sqrt(v[c] / c2) + 1e-8); }
        const b = B[k], gb = gB[k], mb = mB[k], vb = vB[k];
        for (let c = 0; c < b.length; c++) { mb[c] = b1 * mb[c] + (1 - b1) * gb[c]; vb[c] = b2 * vb[c] + (1 - b2) * gb[c] * gb[c]; b[c] -= lr * (mb[c] / c1) / (Math.sqrt(vb[c] / c2) + 1e-8); }
      }
    }
    loss /= n * p;
    if (ep % every === 0 || ep === epochs) snaps.push(code());
  }
  return { Y: snaps[snaps.length - 1], snaps, info: { loss } };
};

// ============================================================ 評価
// R: 基準の距離 (元の空間か固有の座標)．Y: 配置．k: 近傍の数
DR.rankMatrix = function (D) {
  const n = D.length, Rk = Array.from({ length: n }, () => new Int32Array(n));
  for (let i = 0; i < n; i++) { const idx = [...Array(n).keys()].filter(j => j !== i).sort((a, b) => D[i][a] - D[i][b]); idx.forEach((j, r) => { Rk[i][j] = r + 1; }); }
  return Rk;
};
DR.metrics = function (R, Rrank, Y, k) {
  const n = R.length, d = mapDist(Y), dRank = DR.rankMatrix(d);
  let hit = 0, tw = 0, ct = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if (i === j) continue;
    const ro = Rrank[i][j], rm = dRank[i][j];
    if (ro <= k && rm <= k) hit++;
    if (rm <= k && ro > k) tw += ro - k;     // 地図では近いが元では遠い (信頼できない近傍)
    if (ro <= k && rm > k) ct += rm - k;     // 元では近いが地図では遠い (切れた近傍)
  }
  const z = 2 / (n * k * (2 * n - 3 * k - 1));
  // stress (尺度を最適にそろえた後) と Spearman の順位相関 (全ての組)
  let ab = 0, bb = 0, aa = 0; const xs = [], ys = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { ab += R[i][j] * d[i][j]; bb += d[i][j] ** 2; aa += R[i][j] ** 2; xs.push(R[i][j]); ys.push(d[i][j]); }
  const sc = ab / bb; let s = 0;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) s += (R[i][j] - sc * d[i][j]) ** 2;
  const rank = v => { const o = v.map((_, i) => i).sort((p, q) => v[p] - v[q]), r = new Float64Array(v.length); o.forEach((i, m) => { r[i] = m; }); return r; };
  const rx = rank(xs), ry = rank(ys), mm = (xs.length - 1) / 2; let sxy = 0, sxx = 0;
  for (let i = 0; i < xs.length; i++) { sxy += (rx[i] - mm) * (ry[i] - mm); sxx += (rx[i] - mm) ** 2; }
  return { knn: hit / (n * k), trust: 1 - z * tw, cont: 1 - z * ct, stress: Math.sqrt(s / aa), rho: sxy / sxx, scale: sc };
};
// 2 次元の直交 Procrustes: Y を回転・鏡映して Ref に合わせる行列 (2 × 2)
DR.procrustes = function (Y, Ref) {
  const Yc = center2(Y), Rc = center2(Ref); let a = 0, b = 0, c = 0, d = 0;
  for (let i = 0; i < Yc.length; i++) { a += Yc[i][0] * Rc[i][0]; b += Yc[i][0] * Rc[i][1]; c += Yc[i][1] * Rc[i][0]; d += Yc[i][1] * Rc[i][1]; }
  // M = YᵀR = [[a b] [c d]]．回転 (行列式 +1) と鏡映 (−1) のうち tr(QᵀM) の大きい方
  const thR = Math.atan2(b - c, a + d), vR = Math.hypot(a + d, b - c);
  const thF = Math.atan2(b + c, a - d), vF = Math.hypot(a - d, b + c);
  if (vR >= vF) { const cs = Math.cos(thR), sn = Math.sin(thR); return [[cs, sn], [-sn, cs]]; }
  const cs = Math.cos(thF), sn = Math.sin(thF); return [[cs, sn], [sn, -cs]];
};

// ============================================================ 手法の一覧
DR.METHODS = {
  pca:     { name: 'PCA', group: '線形', params: [] },
  kpca:    { name: 'カーネル PCA', group: '線形', params: [['sigma', '幅 (距離の中央値の倍)', 1, .1, 3, .1]] },
  cmds:    { name: '古典的 MDS', group: '距離', params: [] },
  smacof:  { name: '計量 MDS (SMACOF)', group: '距離', params: [['iters', '反復', 100, 10, 300, 10]] },
  sammon:  { name: 'Sammon 写像', group: '距離', params: [['iters', '反復', 100, 10, 300, 10]] },
  nmds:    { name: '非計量 MDS', group: '距離', params: [['iters', '反復', 60, 10, 200, 10]] },
  tonmds:  { name: '非計量 MDS (順位．Taguchi–Oono)', group: '距離', params: [['iters', '反復', 80, 20, 600, 20], ['step', '刻み s·N³', .3, .05, .5, .05], ['init', '初期値', 'random', ['random', 'pca']]] },
  isomap:  { name: 'Isomap', group: '近傍のグラフ', params: [['k', '近傍の数 k', 8, 3, 60, 1]] },
  lle:     { name: 'LLE', group: '近傍のグラフ', params: [['k', '近傍の数 k', 12, 4, 60, 1]] },
  le:      { name: 'Laplacian 固有写像', group: '近傍のグラフ', params: [['k', '近傍の数 k', 10, 3, 60, 1]] },
  diffmap: { name: '拡散写像', group: '近傍のグラフ', params: [['k', '尺度の近傍 k', 10, 3, 60, 1], ['t', '拡散の時間 t', 1, 1, 64, 1]] },
  tsne:    { name: 't-SNE', group: '確率', params: [['perp', 'perplexity', 30, 2, 150, 1], ['iters', '反復', 750, 300, 1500, 50], ['init', '初期値', 'pca', ['pca', 'random']]] },
  umap:    { name: 'UMAP', group: '確率', params: [['k', '近傍の数 k', 15, 3, 100, 1], ['minDist', 'min_dist', .1, 0, 1, .05], ['epochs', '反復 (epoch)', 300, 50, 800, 50], ['init', '初期値', 'spectral', ['spectral', 'random']]] },
  ae:      { name: '自己符号化器', group: '写像', params: [['hidden', '隠れ層の幅', 32, 4, 64, 1], ['epochs', '反復 (epoch)', 300, 20, 1000, 20], ['act', '活性化', 'tanh', ['tanh', 'linear']]] },
};
DR.run = function (method, ctx, opt) {
  // ctx: { X, D, pca }
  const o = Object.assign({}, opt);
  switch (method) {
    case 'pca': return ctx.pca;
    case 'kpca': return DR.kpca(ctx.X, ctx.D, o);
    case 'cmds': return DR.cmds(ctx.D);
    case 'smacof': return DR.smacof(normD(ctx), ctx.pca.Y.map(y => y.map(v => v / ctx.scale)), o);
    case 'sammon': return DR.sammon(normD(ctx), ctx.pca.Y.map(y => y.map(v => v / ctx.scale)), o);
    case 'nmds': return DR.nmds(normD(ctx), ctx.pca.Y.map(y => y.map(v => v / ctx.scale)), o);
    case 'tonmds': return DR.tonmds(normD(ctx), ctx.pca.Y, o);
    case 'isomap': return DR.isomap(ctx.D, o);
    case 'lle': return DR.lle(ctx.X, ctx.D, o);
    case 'le': return DR.le(ctx.D, o);
    case 'diffmap': return DR.diffmap(ctx.D, o);
    case 'tsne': return DR.tsne(ctx.D, ctx.pca.Y, o);
    case 'umap': return DR.umap(ctx.D, o);
    case 'ae': return DR.autoencoder(ctx.X, o);
  }
  throw new Error('unknown method ' + method);
};
function normD(ctx) { if (!ctx.Dn) ctx.Dn = ctx.D.map(r => r.map(v => v / ctx.scale)); return ctx.Dn; }
DR.context = function (X) {
  const D = DR.pairDist(X), pca = DR.pca(X);
  let s = 0, c = 0; D.forEach((r, i) => { for (let j = i + 1; j < r.length; j++) { s += r[j] * r[j]; c++; } });
  return { X, D, pca, scale: Math.sqrt(s / c) };
};

// ============================================================ 1 件の計算 (Worker と，Worker が使えないときの画面の側で共通)
// q: { dkey, kind, n, noise, seed, csv, m, opt, Y, ref, k }．Y があれば配置は計算せず評価だけ．store: データごとの距離と順位の控え (Map)
// 返す値: { r (配置．Y を渡したときは null)，mt (評価) }
DR.refOf = (ref, d) => ref !== 'orig' && d.intr ? 'intr' : 'orig';   // 基準の距離: auto と intr は固有の座標 (無ければ元の空間)
DR.job = function (q, store) {
  let e = store.get(q.dkey);
  if (!e) {
    const d = q.csv || DR.makeData(q.kind, q.n, q.noise, q.seed);
    e = { d, ctx: DR.context(d.X), refs: {} }; store.set(q.dkey, e);
    if (store.size > 3) store.delete(store.keys().next().value);
  }
  const ref = DR.refOf(q.ref, e.d);
  if (!e.refs[ref]) { const R = ref === 'intr' ? DR.pairDist(e.d.intr) : e.ctx.D; e.refs[ref] = { R, Rrank: DR.rankMatrix(R) }; }
  const { R, Rrank } = e.refs[ref], r = q.Y ? null : DR.run(q.m, e.ctx, q.opt), Y = q.Y || r.Y;
  const mt = DR.metrics(R, Rrank, Y, q.k); mt.nprime = DR.effectiveN(R, Y).nprime; mt.k = q.k;
  return { r, mt };
};
return DR;
};

(function (root) {
  const DR = DR_FACTORY();
  DR.source = '(' + DR_FACTORY + ')()';
  if (typeof module !== 'undefined' && module.exports) module.exports = DR; else root.DR = DR;
})(this);
