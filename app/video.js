// Machinery Lab — transparent video export.
// VP9 with an alpha channel through WebCodecs, written to WebM by a small writer of our own
// (alpha travels in BlockAdditions, BlockAddID 1, as Chrome and libwebm expect), or a zip of PNG frames.

// ---------------------------------------------------------------- EBML / WebM
const te = new TextEncoder();
function idBytes(id) { const b = []; while (id > 0) { b.unshift(id & 0xff); id = Math.floor(id / 256); } return b; }
function sizeBytes(n) { const b = new Uint8Array(8); b[0] = 0x01; let v = n; for (let i = 7; i >= 1; i--) { b[i] = v & 0xff; v = Math.floor(v / 256); } return b; }
function uint(n) { const b = []; do { b.unshift(n & 0xff); n = Math.floor(n / 256); } while (n > 0); return new Uint8Array(b); }
function sint(n) { const b = new Uint8Array(2); new DataView(b.buffer).setInt16(0, n); return b; }
function f64(x) { const b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, x); return b; }
function cat(parts) { let n = 0; for (const p of parts) n += p.length; const o = new Uint8Array(n); let k = 0; for (const p of parts) { o.set(p, k); k += p.length; } return o; }
function el(id, payload) { const p = Array.isArray(payload) ? cat(payload) : payload; return cat([new Uint8Array(idBytes(id)), sizeBytes(p.length), p]); }
const str = (s) => te.encode(s);

function webmFile({ width, height, fps, chunks, durationMs }) {
  const header = el(0x1a45dfa3, [el(0x4286, uint(1)), el(0x42f7, uint(1)), el(0x42f2, uint(4)), el(0x42f3, uint(8)), el(0x4282, str('webm')), el(0x4287, uint(4)), el(0x4285, uint(2))]);
  const info = el(0x1549a966, [el(0x2ad7b1, uint(1000000)), el(0x4d80, str('Machinery Lab')), el(0x5741, str('Machinery Lab')), el(0x4489, f64(durationMs))]);
  const track = el(0xae, [el(0xd7, uint(1)), el(0x73c5, uint(1)), el(0x9c, uint(0)), el(0x86, str('V_VP9')), el(0x83, uint(1)), el(0x55ee, uint(1)), el(0x23e383, uint(Math.round(1e9 / fps))),
    el(0xe0, [el(0xb0, uint(width)), el(0xba, uint(height)), el(0x53c0, uint(1))])]);
  const tracks = el(0x1654ae6b, [track]);
  const clusters = [];
  let cur = null, base = 0, lastKey = 0;
  const flush = () => { if (cur) clusters.push(el(0x1f43b675, [el(0xe7, uint(base)), ...cur])); cur = null; };
  for (const c of chunks) {
    const t = Math.round(c.timestamp / 1000); // ms
    if (!cur || c.key || t - base > 30000) { flush(); cur = []; base = t; }
    const rel = t - base;
    const block = cat([new Uint8Array([0x81, (rel >> 8) & 0xff, rel & 0xff, 0x00]), c.data]);
    const parts = [el(0xa1, block)];
    if (!c.key) parts.push(el(0xfb, sint(-Math.max(1, Math.round(1000 / fps))))); // ReferenceBlock: the previous frame
    if (c.alpha && c.alpha.length) parts.push(el(0x75a1, [el(0xa6, [el(0xee, uint(1)), el(0xa5, c.alpha)])]));
    parts.push(el(0x9b, uint(Math.max(1, Math.round(1000 / fps)))));
    cur.push(el(0xa0, parts));
    if (c.key) lastKey = t;
  }
  flush();
  void lastKey;
  const segment = el(0x18538067, [info, tracks, ...clusters]);
  return cat([header, segment]);
}

// Colour and alpha are encoded as two VP9 streams of identical settings. The alpha stream carries the
// alpha values in its luma plane; WebM stores it beside each colour frame (BlockAdditional, ID 1).
const VP9 = (w, h, fps) => ({ codec: 'vp09.00.10.08', width: w, height: h, bitrate: Math.round(w * h * fps * 0.1), framerate: fps, latencyMode: 'quality' });
export async function alphaWebMSupported(w = 1280, h = 720, fps = 30) {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return false;
  try { const r = await VideoEncoder.isConfigSupported(VP9(w, h, fps)); return !!(r && r.supported); } catch { return false; }
}
// RGBA (straight alpha) → two I420 buffers: colour (BT.601 limited range) and alpha-in-luma.
function toI420(rgba, W, H, bg) {
  const ySize = W * H, cW = W >> 1, cH = H >> 1, cSize = cW * cH;
  const col = new Uint8Array(ySize + 2 * cSize), alp = new Uint8Array(ySize + 2 * cSize);
  const Yc = col.subarray(0, ySize), Uc = col.subarray(ySize, ySize + cSize), Vc = col.subarray(ySize + cSize);
  const R = new Float32Array(ySize), G = new Float32Array(ySize), B = new Float32Array(ySize);
  for (let i = 0, p = 0; i < ySize; i++, p += 4) {
    const a = rgba[p + 3];
    let r = rgba[p], g = rgba[p + 1], b = rgba[p + 2];
    if (a === 0) { r = bg[0]; g = bg[1]; b = bg[2]; } // straight alpha: only fully clear pixels need a fill colour
    R[i] = r; G[i] = g; B[i] = b;
    Yc[i] = Math.max(16, Math.min(235, Math.round(16 + (65.481 * r + 128.553 * g + 24.966 * b) / 255)));
    alp[i] = a;
  }
  for (let y = 0; y < cH; y++) for (let x = 0; x < cW; x++) {
    const i0 = 2 * y * W + 2 * x, ids = [i0, i0 + 1, i0 + W, i0 + W + 1];
    let r = 0, g = 0, b = 0;
    for (const i of ids) { r += R[i]; g += G[i]; b += B[i]; }
    r /= 4; g /= 4; b /= 4;
    Uc[y * cW + x] = Math.round(128 + (-37.797 * r - 74.203 * g + 112 * b) / 255);
    Vc[y * cW + x] = Math.round(128 + (112 * r - 93.786 * g - 18.214 * b) / 255);
  }
  alp.fill(128, ySize);
  return { col, alp };
}

// draw(i, ctx) paints frame i onto a transparent canvas; progress(f) gets 0…1.
export async function encodeWebM({ width, height, fps, count, draw, progress, signal, bg = [17, 17, 17] }) {
  width -= width % 2; height -= height % 2;
  const cv = document.createElement('canvas');
  cv.width = width; cv.height = height;
  const g = cv.getContext('2d', { alpha: true, willReadFrequently: true });
  const colour = [], alpha = new Map();
  let err = null;
  const mk = (sink) => new VideoEncoder({ output: (chunk) => { const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data); sink(chunk, data); }, error: (e) => { err = e; } });
  const encC = mk((c, data) => colour.push({ data, key: c.type === 'key', timestamp: c.timestamp }));
  const encA = mk((c, data) => alpha.set(c.timestamp, data));
  encC.configure(VP9(width, height, fps)); encA.configure(VP9(width, height, fps));
  for (let i = 0; i < count; i++) {
    if (signal && signal.aborted) { encC.close(); encA.close(); throw new DOMException('Cancelled', 'AbortError'); }
    if (err) throw err;
    g.clearRect(0, 0, width, height);
    draw(i, g);
    const { col, alp } = toI420(g.getImageData(0, 0, width, height).data, width, height, bg);
    const ts = Math.round((i * 1e6) / fps), dur = Math.round(1e6 / fps), key = i % (fps * 2) === 0;
    const init = { format: 'I420', codedWidth: width, codedHeight: height, timestamp: ts, duration: dur };
    const fc = new VideoFrame(col, init), fa = new VideoFrame(alp, init);
    encC.encode(fc, { keyFrame: key }); encA.encode(fa, { keyFrame: key });
    fc.close(); fa.close();
    while (encC.encodeQueueSize > 4 || encA.encodeQueueSize > 4) await new Promise((r) => setTimeout(r, 4));
    if (progress && i % 2 === 0) { progress(i / count); await new Promise((r) => setTimeout(r, 0)); }
  }
  await encC.flush(); await encA.flush();
  encC.close(); encA.close();
  if (err) throw err;
  colour.sort((a, b) => a.timestamp - b.timestamp);
  for (const c of colour) c.alpha = alpha.get(c.timestamp) || null;
  const bytes = webmFile({ width, height, fps, chunks: colour, durationMs: (count * 1000) / fps });
  return { blob: new Blob([bytes], { type: 'video/webm' }), alpha: colour.every((c) => c.alpha), frames: colour.length };
}

// ---------------------------------------------------------------- zip of PNG frames (store method)
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(d) { let c = 0xffffffff; for (let i = 0; i < d.length; i++) c = CRC[(c ^ d[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
export function zipFiles(files) {
  const parts = [], central = [];
  let off = 0;
  const dv = (n) => { const b = new Uint8Array(n); return [b, new DataView(b.buffer)]; };
  for (const f of files) {
    const name = te.encode(f.name), crc = crc32(f.data), sz = f.data.length;
    const [h, v] = dv(30);
    v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); v.setUint16(6, 0x0800, true); v.setUint16(8, 0, true);
    v.setUint16(10, 0, true); v.setUint16(12, 0x21, true); v.setUint32(14, crc, true); v.setUint32(18, sz, true); v.setUint32(22, sz, true); v.setUint16(26, name.length, true); v.setUint16(28, 0, true);
    parts.push(h, name, f.data);
    const [c, w] = dv(46);
    w.setUint32(0, 0x02014b50, true); w.setUint16(4, 20, true); w.setUint16(6, 20, true); w.setUint16(8, 0x0800, true); w.setUint16(10, 0, true);
    w.setUint16(12, 0, true); w.setUint16(14, 0x21, true); w.setUint32(16, crc, true); w.setUint32(20, sz, true); w.setUint32(24, sz, true); w.setUint16(28, name.length, true);
    w.setUint32(42, off, true);
    central.push(c, name);
    off += 30 + name.length + sz;
  }
  const cs = central.reduce((s, p) => s + p.length, 0);
  const [e, x] = dv(22);
  x.setUint32(0, 0x06054b50, true); x.setUint16(8, files.length, true); x.setUint16(10, files.length, true); x.setUint32(12, cs, true); x.setUint32(16, off, true);
  return new Blob([...parts, ...central, e], { type: 'application/zip' });
}
export async function encodePNGZip({ width, height, count, draw, progress, signal, base = 'frame' }) {
  const cv = document.createElement('canvas');
  cv.width = width; cv.height = height;
  const g = cv.getContext('2d', { alpha: true });
  const files = [];
  for (let i = 0; i < count; i++) {
    if (signal && signal.aborted) throw new DOMException('Cancelled', 'AbortError');
    g.clearRect(0, 0, width, height);
    draw(i, g);
    const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
    files.push({ name: `${base}_${String(i).padStart(4, '0')}.png`, data: new Uint8Array(await blob.arrayBuffer()) });
    if (progress) progress(i / count);
  }
  return zipFiles(files);
}
