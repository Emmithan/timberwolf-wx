// Timberwolf Wx: Chase tab (made by make_charts.py; loaded the first time the Chase tab opens)
window.TW_CHASE = (D) => {
  const {$, IEM_TMS, LEVELS, LS, MODEL_TRY, SPC_CAT, STORM, analyze, barb, drawHodo, drawSkewT, esc, eventOf, hasUpper, kmBetween, motionOf, nws, profileAt, spcData, stormDetails, tfetch} = D;
  /*@CHASE*/
  // ---------- Chase tab: target finder, HRRR parameter maps, tap-anywhere forecast sounding ----------
  // chase/meta.json + chase/<field>.png are made every hour by the cloud (chase_data.py) from the newest HRRR run.
  // Each PNG holds every forecast hour of one field, stacked top to bottom; pixel -> value = o + s * pixel, 255 = no data.
  const CH = {day: 'today', metas: {}, spcOn: true, spcLayer: null, meta: null, img: {}, h: 0, field: 'stp', vec: 'sm', map: null, layer: null, vlayer: null, cur: null, vdat: null, play: null,
    origin: null, started: false, marks: [], snd: null, sndJ: new Map(), popupAt: null};
  const CH_F = {
    stp: {g: 'Composite', label: 'STP: tornado ingredients', vec: 'sm', stops: [[0.3, '#1c7ed6', 0], [0.5, '#4dabf7', .55], [1, '#51cf66', .7], [2, '#ffd43b', .75], [4, '#ff922b', .8], [6, '#f03e3e', .85], [10, '#cc5de8', .9]]},
    scp: {g: 'Composite', label: 'SCP: supercell ingredients', vec: 'sm', stops: [[0.5, '#1c7ed6', 0], [1, '#4dabf7', .55], [2, '#51cf66', .65], [4, '#ffd43b', .72], [8, '#ff922b', .8], [12, '#f03e3e', .85], [20, '#cc5de8', .9]]},
    mlcape: {g: 'Instability', label: 'MLCAPE (mixed layer)', vec: 'w10', stops: [[100, '#1971c2', 0], [250, '#1971c2', .5], [500, '#22b8cf', .6], [1000, '#51cf66', .65], [1500, '#fcc419', .7], [2000, '#ff922b', .75], [3000, '#f03e3e', .8], [4000, '#cc5de8', .85], [5000, '#f8f0fc', .9]]},
    sbcape: {g: 'Instability', label: 'SBCAPE (surface based)', vec: 'w10'}, mucape: {g: 'Instability', label: 'MUCAPE (most unstable)', vec: 'w850'},
    mlcin: {g: 'Instability', label: 'MLCIN (the cap)', vec: 'w10', stops: [[-300, '#212529', .8], [-150, '#343a40', .7], [-75, '#495057', .55], [-25, '#868e96', .35], [-10, '#adb5bd', 0]]},
    sbcin: {g: 'Instability', label: 'SBCIN (surface cap)', vec: 'w10'},
    lr75: {g: 'Instability', label: '700–500 mb lapse rate', vec: 'w500', stops: [[6, '#1971c2', 0], [6.5, '#22b8cf', .5], [7, '#51cf66', .6], [7.5, '#fcc419', .7], [8, '#ff922b', .75], [8.5, '#f03e3e', .8], [9.5, '#cc5de8', .85]]},
    srh1: {g: 'Wind shear', label: '0–1 km helicity (SRH)', vec: 'sm', stops: [[50, '#1971c2', 0], [100, '#22b8cf', .55], [150, '#51cf66', .62], [200, '#fcc419', .7], [300, '#ff922b', .76], [400, '#f03e3e', .82], [600, '#cc5de8', .88]]},
    srh3: {g: 'Wind shear', label: '0–3 km helicity (SRH)', vec: 'sm', stops: [[100, '#1971c2', 0], [150, '#22b8cf', .55], [250, '#51cf66', .62], [350, '#fcc419', .7], [450, '#ff922b', .76], [600, '#f03e3e', .82], [800, '#cc5de8', .88]]},
    shr6: {g: 'Wind shear', label: '0–6 km bulk shear', vec: 'shr6', stops: [[20, '#1971c2', 0], [30, '#22b8cf', .5], [40, '#51cf66', .6], [50, '#fcc419', .7], [60, '#ff922b', .75], [70, '#f03e3e', .8], [90, '#cc5de8', .85]]},
    shr1: {g: 'Wind shear', label: '0–1 km bulk shear', vec: 'w10', stops: [[10, '#1971c2', 0], [15, '#22b8cf', .5], [20, '#51cf66', .6], [25, '#fcc419', .7], [30, '#ff922b', .75], [40, '#f03e3e', .8], [50, '#cc5de8', .85]]},
    w850: {g: 'Wind shear', label: '850 mb wind (low-level jet)', vec: 'w850', stops: [[20, '#1971c2', 0], [25, '#22b8cf', .5], [35, '#51cf66', .6], [45, '#fcc419', .7], [55, '#ff922b', .75], [65, '#f03e3e', .8]]},
    w500: {g: 'Wind shear', label: '500 mb wind', vec: 'w500', stops: [[30, '#1971c2', 0], [40, '#22b8cf', .5], [50, '#51cf66', .6], [60, '#fcc419', .7], [75, '#ff922b', .75], [90, '#f03e3e', .8], [110, '#cc5de8', .85]]},
    td2: {g: 'Surface', label: 'Dew point', vec: 'w10', stops: [[30, '#8d6e63', .45], [45, '#bcaaa4', .4], [50, '#a9e34b', .55], [55, '#51cf66', .6], [60, '#2f9e44', .66], [65, '#1c7ed6', .72], [70, '#5f3dc4', .78], [75, '#cc5de8', .82]]},
    t2: {g: 'Surface', label: 'Temperature', vec: 'w10', stops: [[10, '#5f3dc4', .55], [32, '#4dabf7', .55], [50, '#51cf66', .55], [70, '#fcc419', .6], [85, '#ff922b', .65], [100, '#f03e3e', .7]]},
    lcl: {g: 'Surface', label: 'Cloud-base (LCL) height', vec: 'w10', stops: [[500, '#2f9e44', .72], [1000, '#51cf66', .62], [1500, '#fcc419', .52], [2000, '#ff922b', .42], [2500, '#e8590c', .3], [3500, '#868e96', .15]]},
    td850: {g: 'Surface', label: '850 mb dew point (moisture return)', vec: 'w850', stops: [[0, '#a9e34b', 0], [4, '#a9e34b', .5], [8, '#51cf66', .6], [12, '#2f9e44', .7], [16, '#1c7ed6', .76]]},
    refc: {g: 'Storms', label: 'Simulated radar', vec: 'sm', step: true, stops: [[15, '#04e9e7', 0], [20, '#019ff4', .7], [25, '#0300f4', .75], [30, '#02fd02', .8], [35, '#01c501', .8], [40, '#008e00', .85], [45, '#fdf802', .85], [50, '#e5bc00', .9], [55, '#fd9500', .9], [60, '#fd0000', .9], [65, '#d40000', .9], [70, '#f800fd', .9]]},
    hail: {g: 'Storms', label: 'Hail size at the ground', vec: 'sm', step: true, stops: [[0.5, '#a9e34b', .75], [1, '#fcc419', .8], [1.5, '#ff922b', .85], [2, '#f03e3e', .88], [2.75, '#cc5de8', .92], [4, '#f8f0fc', .95]]},
    gust: {g: 'Storms', label: 'Strongest wind gusts', vec: 'w10', stops: [[40, '#1971c2', 0], [50, '#22b8cf', .5], [58, '#fcc419', .65], [70, '#ff922b', .75], [80, '#f03e3e', .82], [100, '#cc5de8', .88]]},
    snowacc: {g: 'Winter', label: 'Snowfall total', vec: 'w10', stops: [[0.5, '#a5d8ff', 0], [1, '#a5d8ff', .5], [2, '#74c0fc', .6], [4, '#4dabf7', .68], [6, '#1c7ed6', .74], [8, '#5f3dc4', .8], [12, '#cc5de8', .85], [18, '#f8f0fc', .9]]},
    snowrate: {g: 'Winter', label: 'Snowfall rate', vec: 'w10', stops: [[0.05, '#a5d8ff', 0], [0.1, '#a5d8ff', .5], [0.25, '#74c0fc', .6], [0.5, '#4dabf7', .7], [1, '#1c7ed6', .78], [2, '#5f3dc4', .85], [3, '#cc5de8', .9]]},
    ptype: {g: 'Winter', label: 'Precipitation type', vec: 'w10', step: true, labels: {1: 'Rain', 2: 'Snow', 3: 'Sleet', 4: 'Freezing rain'},
      stops: [[1, '#40c057', .6], [2, '#4dabf7', .8], [3, '#cc5de8', .8], [4, '#f06595', .85]]},
    iceacc: {g: 'Winter', label: 'Ice (freezing rain) total', vec: 'w10', stops: [[0.01, '#fcc2d7', 0], [0.05, '#fcc2d7', .6], [0.1, '#f783ac', .7], [0.25, '#e64980', .8], [0.5, '#a61e4d', .88], [1, '#5c0a2b', .92]]},
    wchill: {g: 'Winter', label: 'Wind chill', vec: 'w10', stops: [[-40, '#f8f0fc', .8], [-25, '#cc5de8', .75], [-15, '#5f3dc4', .7], [0, '#1c7ed6', .65], [15, '#4dabf7', .55], [32, '#a5d8ff', .4], [40, '#a5d8ff', 0]]},
    vis: {g: 'Winter', label: 'Visibility (fog, blowing snow)', vec: 'w10', stops: [[0.25, '#e8590c', .75], [0.5, '#fd7e14', .65], [1, '#fcc419', .55], [3, '#ced4da', .3], [5, '#ced4da', 0]]},
    uh: {g: 'Storms', label: 'Updraft helicity (rotating storms)', vec: 'sm', step: true, stops: [[25, '#fcc419', .75], [50, '#ff922b', .82], [75, '#f03e3e', .88], [100, '#cc5de8', .92], [150, '#f8f0fc', .95]]},
  };
  CH_F.sbcape.stops = CH_F.mucape.stops = CH_F.mlcape.stops; CH_F.sbcin.stops = CH_F.mlcin.stops;
  const CH_VEC = {none: 'No arrows', sm: 'Storm motion (right mover)', shr6: '0–6 km shear vectors', w10: 'Surface wind', w850: '850 mb wind', w500: '500 mb wind'};
  const CH_QUICK = ['stp', 'scp', 'mlcape', 'mlcin', 'srh1', 'shr6', 'td2', 'refc', 'uh', 'hail', 'gust'];
  const CH_QUICK_W = ['snowacc', 'snowrate', 'ptype', 'iceacc', 'wchill', 'vis', 'refc', 'stp', 'mlcape'];
  const chWinter = m => !!(m && m.winter && ((m.winter.snow || []).length || (m.winter.ice || []).length)) || [11, 12, 1, 2, 3].includes(new Date().getMonth() + 1);
  const chTZ = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Chicago'; } catch (e) { return 'America/Chicago'; } })();
  const chT = (iso, o) => new Date(iso).toLocaleString('en-US', {timeZone: chTZ, ...o});
  const chHr = iso => chT(iso, {hour: 'numeric'});
  const chZone = iso => (chT(iso, {timeZoneName: 'short'}).split(' ').pop() || '');
  const chMi = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 7917.5 * Math.asin(Math.sqrt(x)); };
  const chDrive = mi => { const m = Math.round(mi * 1.2 / 58 * 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} m`; };
  const chHex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const chColor = (def, x) => { const S = def.stops; if (x < S[0][0]) return def.step ? null : S[0][2] ? [...chHex(S[0][1]), S[0][2]] : null;
    for (let k = 1; k < S.length; k++) if (x < S[k][0]) { if (def.step) return [...chHex(S[k - 1][1]), S[k - 1][2]];
      const f = (x - S[k - 1][0]) / (S[k][0] - S[k - 1][0]), a = chHex(S[k - 1][1]), b = chHex(S[k][1]); return [0, 1, 2].map(i => a[i] + f * (b[i] - a[i])).concat(S[k - 1][2] + f * (S[k][2] - S[k - 1][2])); }
    const L_ = S[S.length - 1]; return [...chHex(L_[1]), L_[2]]; };
  const chLut = k => { const m = CH.meta.fields[k], def = CH_F[k], lut = new Uint8ClampedArray(256 * 4);
    for (let b = 0; b < 255; b++) { const c = chColor(def, m.o + m.s * b); if (!c) continue; lut.set([c[0], c[1], c[2], Math.round(c[3] * 255)], b * 4); }
    return lut; };
  const chVal = (k, b) => b == null || b === 255 ? null : CH.meta.fields[k].o + CH.meta.fields[k].s * b;
  async function chImg(k) {
    if (CH.img[k]) return CH.img[k];
    const p = chDecode(`${CH.day === 'tomorrow' ? 'chase2' : 'chase'}/${k}.png?r=${encodeURIComponent(CH.meta.run)}`);
    CH.img[k] = p; p.catch(() => { delete CH.img[k]; }); return p;
  }
  async function chDecode(url) {
    {
      const r = await tfetch(url, {}, 45000); if (!r.ok) throw new Error(`map file ${r.status}`);
      const blob = await r.blob(); let src;
      if (window.createImageBitmap) { try { src = await createImageBitmap(blob, {premultiplyAlpha: 'none', colorSpaceConversion: 'none'}); } catch (e) { src = await createImageBitmap(blob); } }
      else src = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('bad image')); im.src = URL.createObjectURL(blob); });
      const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(src, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data, out = new Uint8Array(c.width * c.height); for (let i = 0; i < out.length; i++) out[i] = d[i * 4];
      return out; }
  }
  const chAt = (A, h, lat, lon) => {   // bilinear, in pixel units (null = no data)
    const G = CH.meta.grid, fx = (lon - G.lon_w) / G.d, fy = (G.lat_n - lat) / G.d; if (!A || fx < 0 || fy < 0 || fx > G.nx - 1 || fy > G.ny - 1) return null;
    const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(x0 + 1, G.nx - 1), y1 = Math.min(y0 + 1, G.ny - 1), wx = fx - x0, wy = fy - y0, b = h * G.ny * G.nx;
    const q = [A[b + y0 * G.nx + x0], A[b + y0 * G.nx + x1], A[b + y1 * G.nx + x0], A[b + y1 * G.nx + x1]];
    if (q.includes(255)) { const v = A[b + (wy < .5 ? y0 : y1) * G.nx + (wx < .5 ? x0 : x1)]; return v === 255 ? null : v; }
    return (q[0] * (1 - wx) + q[1] * wx) * (1 - wy) + (q[2] * (1 - wx) + q[3] * wx) * wy; };
  // ---- drawing ----
  function chDrawTile(cv, c) {
    const g = cv.getContext('2d'); g.clearRect(0, 0, 256, 256); const st = CH.cur; if (!st || !CH.meta) return;
    chPaint(g, c, st.arr, st.lut, CH.meta.grid, CH.h * CH.meta.grid.ny * CH.meta.grid.nx);
  }
  function chPaint(g, c, A, lut, G, base) {
    const n = 256 * Math.pow(2, c.z), id = g.createImageData(256, 256), d = id.data, NX = G.nx;
    const fxs = new Float32Array(256); for (let i = 0; i < 256; i++) fxs[i] = ((c.x * 256 + i + 0.5) / n * 360 - 180 - G.lon_w) / G.d;
    let any = false;
    for (let j = 0; j < 256; j++) {
      const yy = Math.PI - 2 * Math.PI * (c.y * 256 + j + 0.5) / n, fy = (G.lat_n - Math.atan(Math.sinh(yy)) * 180 / Math.PI) / G.d;
      if (fy < 0 || fy > G.ny - 1) continue; const y0 = Math.floor(fy), y1 = Math.min(y0 + 1, G.ny - 1), wy = fy - y0, r0 = base + y0 * NX, r1 = base + y1 * NX;
      for (let i = 0; i < 256; i++) { const fx = fxs[i]; if (fx < 0 || fx > NX - 1) continue;
        const x0 = fx | 0, x1 = x0 + 1 < NX ? x0 + 1 : x0, wx = fx - x0, a = A[r0 + x0], b = A[r0 + x1], e = A[r1 + x0], f = A[r1 + x1]; let v;
        if (a === 255 || b === 255 || e === 255 || f === 255) { v = A[(wy < .5 ? r0 : r1) + (wx < .5 ? x0 : x1)]; if (v === 255) continue; }
        else v = (a + (b - a) * wx) * (1 - wy) + (e + (f - e) * wx) * wy;
        const k = (v + 0.5 | 0) * 4; if (!lut[k + 3]) continue; const o = (j * 256 + i) * 4; d[o] = lut[k]; d[o + 1] = lut[k + 1]; d[o + 2] = lut[k + 2]; d[o + 3] = lut[k + 3]; any = true; } }
    if (any) g.putImageData(id, 0, 0);
  }
  function chArrow(g, x, y, u, v, col) {   // points where it's going; length grows with speed
    const sp = Math.hypot(u, v); if (sp < 3) return; const L_ = Math.min(34, 8 + sp * 0.45), ux = u / sp, uy = -v / sp, x2 = x + ux * L_, y2 = y + uy * L_;
    g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
    g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - ux * 8 - uy * 4.5, y2 - uy * 8 + ux * 4.5); g.lineTo(x2 - ux * 8 + uy * 4.5, y2 - uy * 8 - ux * 4.5); g.closePath(); g.fill(); }
  function chDrawVec(cv, c) {
    const g = cv.getContext('2d'); g.clearRect(0, 0, 256, 256); const V = CH.vdat; if (!V || !CH.meta) return;
    const G = CH.meta.grid, n = 256 * Math.pow(2, c.z), step = Math.max(1, Math.round(44 * 360 / n / G.d)), base = CH.h * G.ny * G.nx, pad = 40;
    const lonOf = px => px / n * 360 - 180, latOf = py => Math.atan(Math.sinh(Math.PI - 2 * Math.PI * py / n)) * 180 / Math.PI;
    const i0 = Math.max(0, Math.ceil((lonOf(c.x * 256 - pad) - G.lon_w) / G.d / step) * step), i1 = Math.min(G.nx - 1, Math.floor((lonOf(c.x * 256 + 256 + pad) - G.lon_w) / G.d));
    const j0 = Math.max(0, Math.ceil((G.lat_n - latOf(c.y * 256 - pad)) / G.d / step) * step), j1 = Math.min(G.ny - 1, Math.floor((G.lat_n - latOf(c.y * 256 + 256 + pad)) / G.d));
    const light = document.documentElement.classList.contains('light'), col = light ? '#111' : '#f8f9fa';
    g.shadowColor = light ? 'rgba(255,255,255,.9)' : 'rgba(0,0,0,.85)'; g.shadowBlur = 3;
    const mu = CH.meta.fields[V.k + '_u'], mv = CH.meta.fields[V.k + '_v'];
    for (let j = j0; j <= j1; j += step) for (let i = i0; i <= i1; i += step) {
      const bu = V.u[base + j * G.nx + i], bv = V.v[base + j * G.nx + i]; if (bu === 255 || bv === 255) continue;
      const u = mu.o + mu.s * bu, v = mv.o + mv.s * bv, lon = G.lon_w + i * G.d, lat = G.lat_n - j * G.d;
      const x = (lon + 180) / 360 * n - c.x * 256, y = (1 - Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) / Math.PI) / 2 * n - c.y * 256;
      if (V.k === 'sm' || V.k === 'shr6') chArrow(g, x, y, u, v, col);
      else barb(g, x, y, (Math.atan2(-u, -v) * 180 / Math.PI + 360) % 360, Math.hypot(u, v), col); }
  }
  const chRepaint = () => { [[CH.layer, chDrawTile], [CH.vlayer, chDrawVec]].forEach(([ly, fn]) => { if (!ly) return; for (const key in ly._tiles) { const t = ly._tiles[key]; fn(t.el, t.coords); } }); };
  // ---- controls ----
  const chValid = h => CH.meta.hours[h].valid;
  function chLegend() {
    const def = CH_F[CH.field], m = CH.meta.fields[CH.field], el = $('chLegend'); if (!el) return;
    const sw = def.stops.filter(s => s[2] > 0 || def.step).map(s => { const c = chColor(def, s[0] + (def.step ? 0.001 : 0)) || [0, 0, 0, 0];
      return `<span style="display:inline-flex;align-items:center;gap:4px;margin-right:10px;white-space:nowrap"><i style="display:inline-block;width:14px;height:12px;border-radius:3px;background:rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${Math.max(c[3], .35)})"></i>${def.labels ? def.labels[s[0]] : s[0]}</span>`; }).join('');
    el.innerHTML = `<b>${esc(def.label)}</b>${m.u ? ` (${m.u})` : ''}: ${sw}`;
  }
  function chTimeLabel() {
    const el = $('chTime'), s = $('chSlide'); if (!el) return; const hr = CH.meta.hours[CH.h];
    el.innerHTML = `<b>${chT(hr.valid, {weekday: 'short', hour: 'numeric'})} ${chZone(hr.valid)}</b> <span class="muted">· ${hr.f} h forecast</span>`; if (s) s.value = CH.h; }
  async function chSetField(k) {
    CH.field = k; $('chField').value = k;
    $('chQuick').querySelectorAll('[data-k]').forEach(b => b.classList.toggle('on', b.dataset.k === k));
    if (CH_F[k].vec && $('chVec').dataset.user !== '1') { CH.vec = CH_F[k].vec; $('chVec').value = CH.vec; chSetVec(CH.vec); }
    $('chNote').textContent = 'Loading map…';
    try { const arr = await chImg(k); if (CH.field !== k) return; CH.cur = {arr, lut: chLut(k)}; chLegend(); chRepaint(); $('chNote').textContent = ''; }
    catch (e) { $('chNote').textContent = `Couldn't load this map (${e.message}).`; }
  }
  async function chSetVec(k) {
    CH.vec = k; if (k === 'none' || !CH.meta.fields[k + '_u']) { CH.vdat = null; chRepaint(); return; }
    try { const [u, v] = await Promise.all([chImg(k + '_u'), chImg(k + '_v')]); if (CH.vec !== k) return; CH.vdat = {k, u, v}; chRepaint(); } catch (e) { CH.vdat = null; chRepaint(); }
  }
  const chSetHour = h => { CH.h = Math.max(0, Math.min(CH.meta.hours.length - 1, h)); chTimeLabel(); chRepaint(); if (CH.popupAt) chPopup(CH.popupAt); };
  const chStop = () => { if (CH.play) { clearInterval(CH.play); CH.play = null; const b = $('chPlay'); if (b) b.textContent = '▶'; } };
  // ---- tap the map: values here + sounding button ----
  const CH_POP = [['stp', 'STP', 1], ['scp', 'SCP', 1], ['sbcape', 'SBCAPE', 0], ['mlcape', 'MLCAPE', 0], ['mlcin', 'MLCIN', 0], ['srh1', '0–1 km SRH', 0], ['srh3', '0–3 km SRH', 0],
    ['shr6', '0–6 km shear', 0], ['lcl', 'LCL', 0], ['td2', 'Dew point', 0], ['refc', 'Sim. radar', 0], ['hail', 'Hail', 1], ['gust', 'Gusts', 0],
    ['snowacc', 'Snow total', 1], ['snowrate', 'Snow rate', 1], ['ptype', 'Precip', 0], ['iceacc', 'Ice total', 2], ['wchill', 'Wind chill', 0], ['vis', 'Visibility', 1]];
  const CH_ZERO_HIDE = new Set(['snowacc', 'snowrate', 'ptype', 'iceacc', 'hail']);
  async function chPopup(ll) {
    CH.popupAt = ll; const ks = CH_POP.map(r => r[0]).filter(k => CH.meta.fields[k]);
    let arrs; try { arrs = await Promise.all(ks.map(chImg)); } catch (e) { return; } if (CH.popupAt !== ll) return;
    const rows = ks.map((k, i) => { const v = chVal(k, chAt(arrs[i], CH.h, ll.lat, ll.lng)); const r = CH_POP.find(q => q[0] === k), u = CH.meta.fields[k].u;
      if (v == null || (CH_ZERO_HIDE.has(k) && v < (k === 'iceacc' ? 0.01 : 0.05))) return '';
      if (k === 'ptype') return `<tr><td>${r[1]}</td><td style="text-align:right"><b>${CH_F.ptype.labels[Math.round(v)] || '–'}</b></td></tr>`;
      return `<tr><td>${r[1]}</td><td style="text-align:right"><b>${v.toFixed(r[2])}</b> ${k === 'stp' || k === 'scp' ? '' : u}</td></tr>`; }).join('');
    const hr = CH.meta.hours[CH.h];
    const html = `<div style="min-width:190px"><div style="font-weight:700;margin-bottom:4px">${ll.lat.toFixed(2)}, ${ll.lng.toFixed(2)}</div>
      <div class="muted" style="font-size:12px;margin-bottom:4px">${chT(hr.valid, {weekday: 'short', hour: 'numeric'})} · HRRR</div>
      ${rows ? `<table style="font-size:12px;width:100%">${rows}</table>` : '<div class="muted">Outside the HRRR map.</div>'}
      <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap"><button class="btn" data-snd style="padding:4px 10px">📈 Sounding here</button>
      <a class="btn" style="padding:4px 10px;text-decoration:none" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${ll.lat.toFixed(4)},${ll.lng.toFixed(4)}">🧭 Directions</a></div></div>`;
    const pop = L.popup({maxWidth: 260, className: 'chpop'}).setLatLng(ll).setContent(html).openOn(CH.map);
    const b = pop.getElement() && pop.getElement().querySelector('[data-snd]'); if (b) b.onclick = () => chSounding(ll.lat, ll.lng, hr.valid, `${ll.lat.toFixed(2)}, ${ll.lng.toFixed(2)}`, true);
  }
  // ---- the map card ----
  function chBuildMap() {
    const box = $('chMaps'), m = CH.meta, groups = {};
    Object.keys(CH_F).filter(k => m.fields[k]).forEach(k => (groups[CH_F[k].g] = groups[CH_F[k].g] || []).push(k));
    box.innerHTML = chDaySwitch() + `<div class="simbar" id="chQuick" style="flex-wrap:wrap">${(chWinter(m) ? CH_QUICK_W : CH_QUICK).filter(k => m.fields[k]).map(k => `<button class="btn" data-k="${k}">${k === 'refc' ? 'Radar' : k === 'uh' ? 'UH' : k === 'hail' ? 'Hail' : k === 'gust' ? 'Gusts' : k === 'snowacc' ? '❄️ Snow total' : k === 'snowrate' ? 'Snow rate' : k === 'ptype' ? 'Precip type' : k === 'iceacc' ? '🧊 Ice' : k === 'wchill' ? 'Wind chill' : k === 'vis' ? 'Visibility' : k === 'td2' ? 'Dew pt' : k === 'shr6' ? 'Shear' : k === 'srh1' ? 'SRH 0–1' : k.toUpperCase()}</button>`).join('')}</div>
      <div class="simbar" style="flex-wrap:wrap"><select id="chField">${Object.entries(groups).map(([gname, ks]) => `<optgroup label="${gname}">${ks.map(k => `<option value="${k}">${esc(CH_F[k].label)}</option>`).join('')}</optgroup>`).join('')}</select>
        <button class="btn${CH.spcOn ? ' on' : ''}" id="chSpcBtn">⛈️ SPC risk</button>
        <select id="chVec">${Object.entries(CH_VEC).filter(([k]) => k === 'none' || m.fields[k + '_u']).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></div>
      <div id="chMap" style="height:min(560px,62vh);border-radius:10px;border:1px solid var(--line)"></div>
      <div class="simbar" style="margin-top:10px;flex-wrap:nowrap"><button class="btn" id="chPrev" aria-label="Previous hour">◀</button><button class="btn" id="chPlay" aria-label="Play">▶</button><button class="btn" id="chNext" aria-label="Next hour">▶|</button>
        <input type="range" id="chSlide" min="0" max="${m.hours.length - 1}" step="1" style="flex:1;min-width:80px"></div>
      <div id="chTime" style="margin-top:2px"></div>
      <div id="chLegend" class="muted" style="font-size:12px;margin-top:8px;line-height:1.9"></div>
      <div id="chNote" class="muted" style="font-size:12px"></div><div id="chSpcNote" class="muted" style="font-size:12px"></div>
      <div class="muted" style="font-size:12px;margin-top:6px">Tap anywhere for the numbers there and a forecast sounding. HRRR ${chT(m.run, {weekday: 'short', hour: 'numeric'})} ${chZone(m.run)} run (${m.run.slice(11, 13)}Z) · about 16 km grid ·
        STP and SCP are the fixed-layer versions. Arrows: ${esc(CH_VEC.sm.toLowerCase())} / shear point where they go; barbs show where wind comes from (kt).</div>`;
    const map = CH.map = L.map('chMap', {zoomControl: true, attributionControl: false, minZoom: 3, maxZoom: 10, maxBounds: [[17, -135], [56, -58]], maxBoundsViscosity: 0.8});
    map.fitBounds([[25, -124], [49, -67]]);
    L.tileLayer(TWMAP.base, {maxZoom: 16}).addTo(map);
    [['chFill', 380], ['chVecs', 430], ['chSpc', 440], ['labels', 650], ['chMarks', 660]].forEach(([p, z]) => { map.createPane(p); map.getPane(p).style.zIndex = z; if (p !== 'chMarks') map.getPane(p).style.pointerEvents = 'none'; });
    L.tileLayer(TWMAP.ref, {maxZoom: 16, pane: 'labels'}).addTo(map);
    const Grid = fn => L.GridLayer.extend({createTile(c) { const t = document.createElement('canvas'); t.width = t.height = 256; fn(t, c); return t; }});
    CH.layer = new (Grid(chDrawTile))({pane: 'chFill', opacity: 0.85, updateWhenZooming: false}).addTo(map);
    CH.vlayer = new (Grid(chDrawVec))({pane: 'chVecs', updateWhenZooming: false}).addTo(map);
    map.on('click', e => chPopup(e.latlng)); map.on('popupclose', () => { CH.popupAt = null; });
    chWireSwitch(box);
    $('chSpcBtn').onclick = () => { CH.spcOn = !CH.spcOn; $('chSpcBtn').classList.toggle('on', CH.spcOn); chSpc(); };
    $('chQuick').querySelectorAll('[data-k]').forEach(b => b.onclick = () => { CH.userField = true; chSetField(b.dataset.k); });
    $('chField').onchange = e => { CH.userField = true; chSetField(e.target.value); };
    $('chVec').onchange = e => { e.target.dataset.user = '1'; chSetVec(e.target.value); };
    $('chSlide').oninput = e => { chStop(); chSetHour(+e.target.value); };
    $('chPrev').onclick = () => { chStop(); chSetHour(CH.h - 1); }; $('chNext').onclick = () => { chStop(); chSetHour(CH.h + 1); };
    $('chPlay').onclick = () => { if (CH.play) return chStop(); $('chPlay').textContent = '⏸';
      CH.play = setInterval(() => chSetHour(CH.h + 1 >= CH.meta.hours.length ? 0 : CH.h + 1), 650); };
    chMarks(); chSpc();
  }
  function chMarks() {
    CH.marks.forEach(x => x.remove()); CH.marks = []; if (!CH.map) return;
    (CH.meta.targets || []).forEach((t, i) => { const mk = L.marker([t.lat, t.lon], {pane: 'chMarks', icon: L.divIcon({className: '', iconSize: [30, 30], iconAnchor: [15, 15],
        html: `<div style="width:30px;height:30px;border-radius:50%;background:rgba(15,23,32,.85);border:2px solid #ff9f1c;display:flex;align-items:center;justify-content:center;font-size:15px">🎯</div>`})})
      .bindTooltip(`Target ${i + 1}`, {direction: 'top', offset: [0, -14], className: 'simlbl'}).addTo(CH.map);
      mk.on('click', () => { chSetHour(Math.max(0, CH.meta.hours.findIndex(h => h.valid === t.best))); chPopup(L.latLng(t.lat, t.lon)); }); CH.marks.push(mk); });
    const o = CH.origin; if (o) CH.marks.push(L.circleMarker([o.lat, o.lon], {pane: 'chMarks', radius: 6, color: '#fff', weight: 2, fillColor: '#4dabf7', fillOpacity: 1})
      .bindTooltip(o.name, {direction: 'top', offset: [0, -6], className: 'simlbl'}).addTo(CH.map));
  }
  // ---- target finder ----
  function chOriginDefault() {
    const act = LS('tw_active'), p = D.places().find(q => q.id === act);
    return p ? {name: String(p.name).split(',')[0], lat: +p.lat, lon: +p.lon} : {name: 'Olathe', lat: 38.8814, lon: -94.8191};
  }
  const chDaySwitch = () => `<div class="simbar" style="margin-bottom:8px"><span class="seg" data-chday>${[['today', 'Today'], ['tomorrow', 'Tomorrow']]
    .map(([d, t]) => `<button data-d="${d}" class="${CH.day === d ? 'on' : ''}">${t}</button>`).join('')}</span></div>`;
  const chWireSwitch = box => box.querySelectorAll('[data-chday] [data-d]').forEach(b => b.onclick = () => chSwitch(b.dataset.d));
  async function chLoadMeta(day) {
    if (CH.metas[day] && Date.now() - CH.metas[day].t < 10 * 60e3) return CH.metas[day].m;
    const r = await tfetch(`${day === 'tomorrow' ? 'chase2' : 'chase'}/meta.json?t=${Math.floor(Date.now() / 120e3)}`, {cache: 'no-store'}, 20000);
    if (!r.ok) throw new Error(r.status === 404 ? 'not made yet' : `status ${r.status}`); const m = await r.json(); CH.metas[day] = {t: Date.now(), m}; return m;
  }
  async function chSwitch(day) {
    if (day === CH.day && CH.meta) return; let m;
    try { m = await chLoadMeta(day); }
    catch (e) { alert(day === 'tomorrow' ? `Tomorrow's chase maps aren't ready yet (${e.message}). They come from the HRRR's 48-hour runs, made 4 times a day.` : `Couldn't load today's chase maps (${e.message}).`); return; }
    chStop(); CH.day = day; CH.meta = m; CH.img = {}; CH.cur = null; CH.vdat = null; CH.popupAt = null;
    if (CH.map) { CH.map.remove(); CH.map = null; CH.spcLayer = null; CH.marks = []; }
    const t1 = (m.targets || [])[0], now = Date.now();
    CH.h = day === 'tomorrow' ? Math.max(0, t1 ? m.hours.findIndex(h => h.valid === t1.best) : m.hours.findIndex(h => Date.parse(h.valid) >= Date.parse((m.window || [m.hours[0].valid])[0])))
      : Math.max(0, m.hours.findIndex(h => Date.parse(h.valid) >= now - 30 * 60e3));
    if (!CH.userField && !(m.targets || []).length && chWinter(m) && m.fields.snowacc) CH.field = (m.winter && (m.winter.snow || []).length) || !(m.winter && (m.winter.ice || []).length) ? 'snowacc' : 'iceacc';
    chTargets(); chBuildMap(); chTimeLabel(); chSetField(m.fields[CH.field] ? CH.field : m.fields.stp ? 'stp' : Object.keys(m.fields)[0]);
    ['mlcape', 'srh1', 'shr6', 'scp'].forEach(k => { if (m.fields[k]) chImg(k).catch(() => { }); });
    if (t1) chSounding(t1.lat, t1.lon, t1.best, `${day === 'tomorrow' ? 'Tomorrow, target' : 'Target'} 1: ${(t1.near || {}).text || t1.lat + ', ' + t1.lon}`, false);
  }
  // SPC risk outlines over the HRRR maps (day 1 for today's maps, day 2 for tomorrow's)
  async function chSpc() {
    if (!CH.map) return; if (CH.spcLayer) { CH.spcLayer.remove(); CH.spcLayer = null; }
    const note = $('chSpcNote'); if (!CH.spcOn) { if (note) note.textContent = ''; return; }
    let j; try { j = await spcData(); } catch (e) { if (note) note.textContent = `SPC outlook didn't load (${e.message}).`; return; }
    const d = (j.days || {})[CH.day === 'tomorrow' ? '2' : '1'] || {}, fs = (d.cat || []).filter(f => SPC_CAT[f.p.LABEL] && SPC_CAT[f.p.LABEL].n >= 1).sort((a, b) => SPC_CAT[a.p.LABEL].n - SPC_CAT[b.p.LABEL].n);
    if (!CH.map) return; const grp = L.layerGroup();
    fs.forEach(f => { const c = SPC_CAT[f.p.LABEL];
      L.geoJSON(f.g, {pane: 'chSpc', interactive: false, style: {color: '#0f1720', weight: 5, opacity: 0.55, fill: false}}).addTo(grp);
      L.geoJSON(f.g, {pane: 'chSpc', interactive: false, style: {color: c.c, weight: 2.5, opacity: 1, fill: false}}).addTo(grp); });
    CH.spcLayer = grp.addTo(CH.map);
    if (note) note.innerHTML = fs.length ? `SPC Day ${CH.day === 'tomorrow' ? 2 : 1} outlook outlines: ${[...new Set(fs.map(f => f.p.LABEL))].map(l => `<b style="color:${SPC_CAT[l].c}">${SPC_CAT[l].name}</b>`).join(' · ')}` : `SPC Day ${CH.day === 'tomorrow' ? 2 : 1}: no severe risk areas.`;
  }
  function chWinterHtml(m, o) {
    const w = m.winter; if (!w || !chWinter(m)) return '';
    const by = `${chT(w.to, {weekday: 'short', hour: 'numeric'})} ${chZone(w.to)}`;
    const row = (p, i, kind) => `<div style="border:1px solid var(--line);border-radius:12px;padding:10px 14px;margin-bottom:8px">
        <div style="font-size:16px;font-weight:700">${kind === 'snow' ? '❄️' : '🧊'} ${kind === 'snow' ? `${p.amount}" of snow` : `${p.amount}" of ice`} · ${esc((p.near || {}).text || `${p.lat}, ${p.lon}`)}</div>
        <div class="muted" style="font-size:13px;margin:4px 0 8px">${p.peak_rate ? `Heaviest around ${chT(p.peak_at, {weekday: 'short', hour: 'numeric'})} at up to ${p.peak_rate}"/hr · ` : ''}${Math.round(chMi(o.lat, o.lon, p.lat, p.lon))} mi from ${esc(o.name)}</div>
        <button class="btn" data-wshow="${kind}:${i}">🗺️ Show on map</button></div>`;
    const snow = (w.snow || []).map((p, i) => row(p, i, 'snow')).join(''), ice = (w.ice || []).map((p, i) => row(p, i, 'ice')).join('');
    return `<h3 style="margin:14px 0 8px;font-size:16px">❄️ Winter weather by ${by}</h3>${snow || ice ? snow + ice :
      `<div class="muted" style="margin-bottom:8px">No big snow (2"+) or ice (0.1"+) in these maps.</div>`}
      <div class="muted" style="font-size:12px;margin-bottom:6px">Totals from the HRRR, counted from the first hour of these maps. Snow amounts depend a lot on the snow-to-liquid ratio; check your NWS office's forecast for the official numbers.</div>`;
  }
  // ---- "Do the models agree?": HRRR vs RRFS vs RAP for the next chase window (chase_cmp/, made by chase_compare.py) ----
  async function chCompare() {
    const box = $('chCmp'); if (!box) return; let j;
    try { const r = await tfetch(`chase_cmp/compare.json?t=${Math.floor(Date.now() / 120e3)}`, {cache: 'no-store'}, 20000); if (!r.ok) throw new Error(r.status === 404 ? 'not made yet' : `status ${r.status}`); j = await r.json(); }
    catch (e) { box.innerHTML = `<div class="muted">The model comparison isn't available yet (${esc(e.message)}).</div>`; return; }
    const when = `${chT(j.window[0], {weekday: 'short'})} ${chHr(j.window[0])}–${chHr(j.window[1])} ${chZone(j.window[1])}`;
    if (j.note) { box.innerHTML = `<div class="muted">${esc(j.note)} <span style="font-size:12px">(Chase window: ${when}.)</span></div>`; return; }
    const ic = /^Models agree/.test(j.verdict) ? '✅' : /roughly/.test(j.verdict) ? '🤏' : /disagree|Only/.test(j.verdict) ? '⚠️' : '😴';
    const names = Object.keys(j.models), COL = {HRRR: '#ff9f1c', RRFS: '#4dabf7', RAP: '#e377c2'};
    box.innerHTML = `<div style="font-size:17px;margin-bottom:10px">${ic} ${esc(j.verdict)}</div>
      <div style="overflow-x:auto"><table><tr><th style="text-align:left">Model</th><th style="text-align:left">Top target</th><th>Setup</th><th>Best</th></tr>${names.map(n => { const m = j.models[n], t = (m.targets || [])[0];
        return `<tr><td style="text-align:left"><b style="color:${COL[n] || 'var(--text)'}">${n}</b><br><span class="muted" style="font-size:12px">${m.res || ''}${m.run ? ` · ${m.run.slice(11, 13)}Z run` : ''}</span></td>
          <td style="text-align:left">${t ? esc((t.near || {}).text || `${t.lat}, ${t.lon}`) : `<span class="muted">${esc(m.note || 'No target')}</span>`}</td>
          <td>${t ? `${t.kind === 'tornado' ? 'STP' : 'SCP'} ${t.kind === 'tornado' ? t.stp ?? t.score : t.scp ?? t.score}` : '–'}</td><td>${t ? (t.from === t.to ? chHr(t.best) : `${chHr(t.from)}–${chHr(t.to)}`) : '–'}</td></tr>`; }).join('')}</table></div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;margin-top:12px">${names.map(n => `<div><div style="font-weight:700;color:${COL[n] || 'var(--text)'};margin-bottom:4px">${n}: highest STP</div>
        <div id="chCmp_${n}" style="height:240px;border-radius:10px;border:1px solid var(--line)"></div></div>`).join('')}</div>
      <div class="muted" style="font-size:12px;margin-top:6px">Each map shows the highest STP during the chase window (${when}); 🎯 = that model's targets. Move one map and the others follow.
        RRFS (3 km) replaced the NAM in Nov 2026; the RAP is coarser (13 km), so its STP looks smoother. When all three put the target in the same place, trust it more.</div>`;
    const maps = [], lut = (() => { const save = CH.meta; CH.meta = {fields: {stp: j.stp}}; const l = chLut('stp'); CH.meta = save; return l; })();
    let syncing = false;
    for (const n of names) {
      const el = $(`chCmp_${n}`); if (!el) continue;
      const map = L.map(el, {zoomControl: false, attributionControl: false, minZoom: 3, maxZoom: 9}); map.fitBounds([[25, -124], [49, -67]]);
      L.tileLayer(TWMAP.base, {maxZoom: 16}).addTo(map); map.createPane('cf'); map.getPane('cf').style.zIndex = 380; map.getPane('cf').style.pointerEvents = 'none';
      map.createPane('labels'); map.getPane('labels').style.zIndex = 650; map.getPane('labels').style.pointerEvents = 'none'; L.tileLayer(TWMAP.ref, {maxZoom: 16, pane: 'labels'}).addTo(map);
      chDecode(`chase_cmp/stp_${n}.png?m=${encodeURIComponent(j.made)}`).then(A => {
        new (L.GridLayer.extend({createTile(c) { const t = document.createElement('canvas'); t.width = t.height = 256; chPaint(t.getContext('2d'), c, A, lut, j.grid, 0); return t; }}))({pane: 'cf', opacity: 0.85}).addTo(map);
      }).catch(() => { });
      (j.models[n].targets || []).forEach((t, i) => L.marker([t.lat, t.lon], {icon: L.divIcon({className: '', iconSize: [22, 22], iconAnchor: [11, 11],
        html: `<div style="width:22px;height:22px;border-radius:50%;background:rgba(15,23,32,.85);border:2px solid ${COL[n] || '#ff9f1c'};font-size:11px;display:flex;align-items:center;justify-content:center">🎯</div>`})})
        .bindTooltip(`${n} #${i + 1}: ${(t.near || {}).text || ''}`, {direction: 'top', className: 'simlbl'}).addTo(map));
      map.on('move', () => { if (syncing) return; syncing = true; maps.forEach(o => { if (o !== map) o.setView(map.getCenter(), map.getZoom(), {animate: false}); }); syncing = false; });
      maps.push(map);
    }
  }
  function chTargets() {
    const box = $('chTarget'), m = CH.meta, o = CH.origin || (CH.origin = chOriginDefault());
    const age = (Date.now() - Date.parse(m.run)) / 3600e3;
    const win = m.window ? `${chT(m.window[0], {weekday: 'short'})} ${chHr(m.window[0])}–${chHr(m.window[1])} ${chZone(m.window[1])}` : 'the forecast';
    const card = (t, i) => {
      const mi = chMi(o.lat, o.lon, t.lat, t.lon), when = t.from === t.to ? `around ${chHr(t.best)}` : `${chHr(t.from)}–${chHr(t.to)}`;
      const sm = t.sm_dir != null ? `${compass((t.sm_dir + 180) % 360)} at ${t.sm_kt} kt` : null;
      const chip = (k, v, warn) => v == null ? '' : `<span class="tag${warn ? ' hot' : ''}">${k} <b>${v}</b></span>`;
      const flags = [t.storms ? `⛈️ HRRR makes storms nearby from about ${chHr(t.storms)}` : null, t.uh >= 75 ? `🌀 strong rotating updrafts in the HRRR (UH ${t.uh})` : null,
        t.capped ? '🧢 Strong cap: storms may not form at all' : null].filter(Boolean);
      return `<div style="border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin-bottom:10px">
        <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:baseline">
          <div style="font-size:17px;font-weight:700">🎯 ${i + 1}. ${esc((t.near || {}).text || `${t.lat}, ${t.lon}`)}</div>
          <div class="muted">${t.kind === 'tornado' ? 'Tornado setup' : 'Supercell setup'} · best <b style="color:var(--text)">${when}</b></div></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">${chip('STP', t.stp, t.stp >= 3)}${chip('SCP', t.scp, t.scp >= 10)}${chip('MLCAPE', t.mlcape)}${chip('MLCIN', t.mlcin, t.mlcin <= -75)}
          ${chip('0–1 SRH', t.srh1, t.srh1 >= 250)}${chip('0–6 shear', t.shr6 != null ? t.shr6 + ' kt' : null)}${t.hail >= 0.5 ? chip('Hail up to', t.hail + '"', t.hail >= 2) : ''}${t.gust >= 50 ? chip('Gusts to', t.gust + ' mph', t.gust >= 75) : ''}${chip('LCL', t.lcl != null ? t.lcl + ' m' : null)}${chip('Dew pt', t.td2 != null ? t.td2 + '°F' : null)}${sm ? chip('Storms move', sm) : ''}</div>
        ${flags.length ? `<div style="font-size:14px;margin-bottom:6px">${flags.join(' · ')}</div>` : ''}
        <div class="muted" style="font-size:13px;margin-bottom:8px">${Math.round(mi)} mi from ${esc(o.name)} · about ${chDrive(mi)} drive (straight-line estimate)</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn" data-show="${i}">🗺️ Show on map</button><button class="btn" data-snd="${i}">📈 Sounding</button>
          <a class="btn" style="text-decoration:none" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&origin=${o.lat},${o.lon}&destination=${t.lat},${t.lon}">🧭 Directions</a></div></div>`; };
    box.innerHTML = chDaySwitch() + `${age > (CH.day === 'tomorrow' ? 11 : 5) ? `<div class="muted" style="margin-bottom:8px;color:#ffb347">⚠️ These are from an older HRRR run (${Math.round(age)} hours ago); the cloud may have had trouble downloading newer ones.</div>` : ''}
      <div class="muted" style="margin-bottom:10px">Where the HRRR puts the best ingredients for tornadoes (STP) or supercells (SCP) during chase hours, ${win}, anywhere in the lower 48.</div>
      ${CH.day === 'tomorrow' ? `<div class="muted" style="font-size:12px;margin:-4px 0 10px">Tomorrow's guidance comes from the ${chT(m.run, {weekday: 'short', hour: 'numeric'})} ${chZone(m.run)} HRRR run (a day ahead: expect the target to shift).</div>` : ''}
      ${(m.targets || []).length ? m.targets.map(card).join('') : `<div style="font-size:16px;margin-bottom:8px">😴 ${esc(m.note || 'No clear target today.')}</div>`}
      ${chWinterHtml(m, o)}
      <div class="simbar" style="margin-top:6px"><span class="muted">Distances from <b style="color:var(--text)">${esc(o.name)}</b></span> <button class="btn" id="chGps">📍 Use my location</button></div>
      <div class="muted" style="font-size:12px;margin-top:6px">Model guidance, not a forecast of where storms will be: storms often form along boundaries the model misses. Check SPC outlooks and mesoscale discussions, follow National Weather Service warnings, and never drive into a storm's core or flooded roads.</div>`;
    chWireSwitch(box);
    box.querySelectorAll('[data-wshow]').forEach(b => b.onclick = () => { const [kind, i] = b.dataset.wshow.split(':'), p = m.winter[kind][+i];
      chSetHour(m.hours.length - 1); chSetField(kind === 'snow' ? 'snowacc' : 'iceacc'); CH.map.setView([p.lat, p.lon], 7);
      $('chMaps').scrollIntoView({behavior: 'smooth', block: 'start'}); setTimeout(() => chPopup(L.latLng(p.lat, p.lon)), 500); });
    box.querySelectorAll('[data-show]').forEach(b => b.onclick = () => { const t = m.targets[+b.dataset.show]; chSetHour(Math.max(0, m.hours.findIndex(h => h.valid === t.best)));
      if (t.kind === 'tornado') chSetField('stp'); else chSetField('scp');
      CH.map.setView([t.lat, t.lon], 7); $('chMaps').scrollIntoView({behavior: 'smooth', block: 'start'}); setTimeout(() => chPopup(L.latLng(t.lat, t.lon)), 500); });
    box.querySelectorAll('[data-snd]').forEach(b => b.onclick = () => { const t = m.targets[+b.dataset.snd]; chSounding(t.lat, t.lon, t.best, (t.near || {}).text || `${t.lat}, ${t.lon}`, true); });
    $('chGps').onclick = () => { if (!navigator.geolocation) return; $('chGps').textContent = '📍 Finding you…';
      navigator.geolocation.getCurrentPosition(pos => { CH.origin = {name: 'your location', lat: pos.coords.latitude, lon: pos.coords.longitude}; chTargets(); chMarks(); },
        () => { $('chGps').textContent = '📍 Location not allowed'; }, {timeout: 15000, maximumAge: 300e3}); };
  }
  // ---- tap-anywhere forecast sounding (HRRR through Open-Meteo, 21 pressure levels) ----
  async function chProfiles(lat, lon) {
    const key = `${lat.toFixed(2)},${lon.toFixed(2)}`, c = CH.sndJ.get(key); if (c && Date.now() - c.t < 20 * 60e3) return c.j;
    const vars = ['temperature_2m', 'dew_point_2m', 'surface_pressure', 'wind_speed_10m', 'wind_direction_10m'];
    LEVELS.forEach(L_ => ['temperature', 'relative_humidity', 'geopotential_height', 'wind_speed', 'wind_direction'].forEach(v => vars.push(`${v}_${L_}hPa`)));
    for (const id of MODEL_TRY.HRRR) {
      try { const r = await tfetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&models=${id}&hourly=${vars.join(',')}&wind_speed_unit=kn&timezone=GMT&forecast_days=2`, {}, 25000);
        if (!r.ok) continue; const j = await r.json(); if (!j.hourly || !hasUpper(j)) continue; CH.sndJ.set(key, {t: Date.now(), j}); return j; } catch (e) { }
    }
    throw new Error('no HRRR upper-air data came back for this spot');
  }
  const chVerdict = a => { const cape = Math.max(a.mlcape || 0, a.sbcape || 0);
    if (cape < 250 && (a.mucape || 0) < 500) return ['😴', 'Little instability: storms unlikely, or too weak to be severe.'];
    if ((a.mlcin ?? 0) <= -100) return ['🧢', 'Strong cap: storms may not form here unless a front, dryline or outflow breaks it.'];
    if ((a.stp || 0) >= 3) return ['🌪️', 'Strong tornado ingredients if a supercell forms here (STP 3+).'];
    if ((a.stp || 0) >= 1) return ['🌪️', 'Tornado ingredients in place if a supercell forms here (STP 1+).'];
    if ((a.scp || 0) >= 2) return ['⛈️', 'Supports supercells: large hail and damaging winds; tornado ingredients are weaker.'];
    if ((a.shear_0_6 || 0) < 30) return ['🌩️', 'Weak shear: pulse or multicell storms, mostly brief hail and gusty winds.'];
    return ['⛈️', 'Organized storms possible: watch for hail and damaging wind.']; };
  async function chSounding(lat, lon, iso, label, scroll) {
    const box = $('chSnd'); CH.snd = {lat, lon, label, iso}; if (scroll) box.closest('section').scrollIntoView({behavior: 'smooth', block: 'start'});
    box.innerHTML = `<div class="muted">Loading the HRRR sounding for ${esc(label)}…</div>`;
    let j; try { j = await chProfiles(lat, lon); } catch (e) { if (CH.snd && CH.snd.lat === lat) box.innerHTML = `<div class="muted">Couldn't load a sounding here (${esc(e.message)}).</div>`; return; }
    if (!CH.snd || CH.snd.lat !== lat || CH.snd.lon !== lon) return;
    const times = j.hourly.time.map(t => Date.parse(t + 'Z')).filter(t => t >= Date.now() - 2 * 3600e3);
    let k = times.reduce((b, t, i) => Math.abs(t - Date.parse(iso)) < Math.abs(times[b] - Date.parse(iso)) ? i : b, 0);
    box.innerHTML = `<div class="simbar" style="flex-wrap:wrap"><b>${esc(label)}</b> <button class="btn" id="chSP">◀</button><span id="chST"></span><button class="btn" id="chSN">▶</button>
        <a class="btn" style="text-decoration:none" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(4)},${lon.toFixed(4)}">🧭 Directions</a></div>
      <div id="chSV" style="font-size:16px;margin:4px 0 10px"></div>
      <div class="simwrap" style="grid-template-columns:minmax(0,600px) minmax(260px,1fr)">
        <div><canvas id="chSkew" style="width:100%;border-radius:10px;border:1px solid var(--line)"></canvas>
          <div class="muted" style="font-size:12px;margin-top:4px">Red = temperature · green = dew point · blue = wet bulb · dashed white = surface parcel · barbs = wind (kt)</div></div>
        <div class="simside"><canvas id="chHodo" style="width:100%;max-width:300px;border-radius:10px;border:1px solid var(--line)"></canvas>
          <div class="muted" style="font-size:12px">Hodograph (kt): red 0–1 km, green 1–3, yellow 3–6, blue 6–10 · circle = Bunkers right mover</div>
          <div style="overflow-x:auto"><table id="chSPar"></table></div></div></div>
      <div class="muted" style="font-size:12px;margin-top:6px">HRRR through <a href="https://open-meteo.com/" target="_blank" rel="noopener" style="color:#74c0fc">Open-Meteo</a> on 21 pressure levels, so there's less detail near the ground than in the full model. Numbers can differ a little from the map.</div>`;
    const draw = () => {
      const t = new Date(times[k]).toISOString(), pr = profileAt(j, t);
      $('chST').innerHTML = `<b>${chT(t, {weekday: 'short', hour: 'numeric'})} ${chZone(t)}</b>`;
      $('chSP').disabled = k <= 0; $('chSN').disabled = k >= times.length - 1;
      if (!pr) { $('chSPar').innerHTML = '<tr><td class="muted">No profile for this hour.</td></tr>'; return; }
      const a = analyze(pr.prof), v = chVerdict(a);
      $('chSV').innerHTML = `${v[0]} ${v[1]}`;
      drawSkewT($('chSkew'), [{prof: pr.prof, color: '#ff6b6b', width: 2.4, tw: a.tw, parcel: a.parcel}]);
      drawHodo($('chHodo'), pr.prof, a.rm, '#e6edf3');
      const f = (x, d = 0) => x == null || isNaN(x) ? '–' : (+x).toFixed(d), sev = (x, lo, hi) => x == null ? '' : x >= hi ? ' style="background:#5c1f24"' : x >= lo ? ' style="background:#4a3f12"' : '';
      $('chSPar').innerHTML = [
        ['SBCAPE / CIN', `${f(a.sbcape)} / ${f(a.sbcin)}`, sev(a.sbcape, 500, 2000)], ['MLCAPE / CIN', `${f(a.mlcape)} / ${f(a.mlcin)}`, sev(a.mlcape, 250, 1000)],
        ['MUCAPE', f(a.mucape), sev(a.mucape, 500, 2000)], ['SB / ML LCL', `${f(a.sb_lcl_m)} / ${f(a.ml_lcl_m)} m`, ''],
        ['700–500 lapse rate', `${f(cL(a.lr_700_500), 1)} ${UL}`, sev(a.lr_700_500, 7, 8)], ['0–3 km lapse rate', `${f(cL(a.lr_0_3km), 1)} ${UL}`, ''],
        ['0–1 / 0–6 km shear', `${f(a.shear_0_1)} / ${f(a.shear_0_6)} kt`, sev(a.shear_0_6, 35, 50)], ['0–1 / 0–3 km SRH', `${f(a.srh_0_1)} / ${f(a.srh_0_3)} m²/s²`, sev(a.srh_0_1, 100, 200)],
        ['Storm motion (right mover)', a.rm ? `from ${a.rm.dir}° at ${a.rm.kt} kt` : '–', ''], ['STP (fixed)', f(a.stp, 1), sev(a.stp, 0.5, 1)], ['SCP', f(a.scp, 1), sev(a.scp, 1, 4)],
        ['Precipitable water', `${f(a.pw_in, 2)}"`, '']
      ].map(([n, x, st]) => `<tr><td style="text-align:left">${n}</td><td${st}>${x}</td></tr>`).join('');
    };
    $('chSP').onclick = () => { if (k > 0) { k--; draw(); } }; $('chSN').onclick = () => { if (k < times.length - 1) { k++; draw(); } };
    try { draw(); } catch (e) { $('chSPar').innerHTML = `<tr><td class="muted">Couldn't draw this sounding (${esc(e.message)}).</td></tr>`; }
  }
  // ---- start (first time the Chase tab opens) ----
  async function chaseStart() {
    if (CH.started) { if (CH.map) setTimeout(() => CH.map.invalidateSize(), 60); return; } CH.started = true;
    try { CH.meta = await chLoadMeta('today'); }
    catch (e) { CH.started = false;
      const msg = `<div class="muted">The chase maps aren't available yet (${esc(e.message)}). The cloud makes them from each new HRRR run, every hour. <a href="#" data-retry style="color:#74c0fc">Try again</a></div>`;
      ['chTarget', 'chMaps'].forEach(id => { $(id).innerHTML = msg; $(id).querySelector('[data-retry]').onclick = ev => { ev.preventDefault(); chaseStart(); }; }); return; }
    const m = CH.meta; CH.meta = null; await chSwitch('today').catch(() => { }); if (!CH.meta) CH.meta = m;
    chCompare();
  }
  window.addEventListener('tw-tab', e => { if (e.detail === 'chase') chaseStart(); else chStop(); });
  if (document.body.classList.contains('tC')) setTimeout(chaseStart, 0);

  // ---------- Chase tab: live chase map (radar, warnings + intercepts, SPC watches & discussions, storm reports,
  //            satellite, surface obs, your GPS position) and the chase log ----------
  // Everything here loads straight from the source in the browser while the Chase tab is open:
  // NWS alerts (api.weather.gov), SPC watches / mesoscale discussions / storm reports / station obs (Iowa Environmental
  // Mesonet API), NEXRAD mosaic tiles (IEM), GOES-East imagery (NASA GIBS).
  const LIVE = {satPick: 'auto', obsSel: {}, loop: null, vel: null, ltgUrl: 0, map: null, on: {radar: true, vel: false, ltg: false, warn: true, watch: true, md: true, lsr: true, sat: false, obs: false}, lsrHours: 3, gps: null, watchId: null,
    follow: false, g: {}, data: {}, last: {}, timer: null, started: false, obs: {}, obsT: {}, logLayer: null, wake: null};
  const LV_SPEED = 45;     // chaser speed (mph, straight line) for intercept estimates
  const IEM_API = 'https://mesonet.agron.iastate.edu/api/1/';
  const lvMi = (a, b) => kmBetween(a, b) / 1.609;
  const lvBear = (a, b) => { const R = Math.PI / 180, y = Math.sin((b[1] - a[1]) * R) * Math.cos(b[0] * R), x = Math.cos(a[0] * R) * Math.sin(b[0] * R) - Math.sin(a[0] * R) * Math.cos(b[0] * R) * Math.cos((b[1] - a[1]) * R);
    return (Math.atan2(y, x) / R + 360) % 360; };
  const lvMove = (pt, deg, mi) => { const R = Math.PI / 180, d = mi * 1.609 / 6371, a = deg * R, la = pt[0] * R, lo = pt[1] * R;
    const la2 = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(a)), lo2 = lo + Math.atan2(Math.sin(a) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * Math.sin(la2));
    return [la2 / R, lo2 / R]; };
  const lvHere = () => LIVE.gps ? [LIVE.gps.lat, LIVE.gps.lon] : (CH.origin || (CH.origin = chOriginDefault()), [CH.origin.lat, CH.origin.lon]);
  const lvHereName = () => LIVE.gps ? 'you' : (CH.origin || {}).name || 'Olathe';
  const WARN_COL = {'Tornado Warning': '#e03131', 'Tornado Emergency': '#c2255c', 'Severe Thunderstorm Warning': '#f59f00', 'Flash Flood Warning': '#2f9e44', 'Flash Flood Emergency': '#2b8a3e', 'Extreme Wind Warning': '#e03131'};
  const LSR_KIND = [[/TORNADO/, '#e03131', '🌪️', 'Tornado'], [/FUNNEL|WALL CLOUD/, '#ff922b', '🌀', 'Funnel / wall cloud'], [/HAIL/, '#40c057', '🧊', 'Hail'],
    [/TSTM WND|MARINE TSTM/, '#339af0', '💨', 'Thunderstorm wind'], [/FLASH FLOOD/, '#2b8a3e', '🌊', 'Flash flood']];
  const lsrKind = t => LSR_KIND.find(k => k[0].test(t || ''));
  // where a warned storm is now, and how it moves (mph, toward-direction)
  const lvStorm = a => { const mv = motionOf(a); if (!mv) return null; const to = (mv.dir + 180) % 360, hrs = (Date.now() - mv.t) / 3600e3;
    const pts = mv.pts.map(p => lvMove(p, to, mv.mph * Math.max(0, hrs))); return {...mv, to, now: pts, pos: pts[0]}; };
  // earliest straight-line intercept at LV_SPEED, plus closest approach if you sit still
  const lvIntercept = (st, me) => {
    const R = Math.PI / 180, kx = 69.05 * Math.cos(me[0] * R), ky = 69.05, vx = Math.sin(st.to * R) * st.mph, vy = Math.cos(st.to * R) * st.mph;   // mph east / north
    const dx = (st.pos[1] - me[1]) * kx, dy = (st.pos[0] - me[0]) * ky, a = vx * vx + vy * vy - LV_SPEED * LV_SPEED, b = 2 * (dx * vx + dy * vy), c = dx * dx + dy * dy;
    let t = null; if (Math.abs(a) < 1e-6) t = b < 0 ? -c / b : null; else { const disc = b * b - 4 * a * c; if (disc >= 0) { const r = [(-b - Math.sqrt(disc)) / (2 * a), (-b + Math.sqrt(disc)) / (2 * a)].filter(x => x > 0); t = r.length ? Math.min(...r) : null; } }
    const v2 = vx * vx + vy * vy, tc = v2 > 0 ? -(dx * vx + dy * vy) / v2 : 0, miss = Math.hypot(dx + vx * tc, dy + vy * tc);
    return {dist: Math.sqrt(c), t, tc, miss, at: t != null ? [st.pos[0] + vy * t / ky, st.pos[1] + vx * t / kx] : null}; };
  const lvMins = h => { const m = Math.round(h * 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} m`; };
  function lvStormText(a) {
    const st = lvStorm(a); if (!st) return '';
    const me = lvHere(), x = lvIntercept(st, me), who = lvHereName(), bear = compass(lvBear(me, st.pos));
    const lines = [`📍 Storm is about <b>${Math.round(x.dist)} mi ${bear}</b> of ${who}, moving <b>${compass(st.to)} at ${st.mph} mph</b>`];
    if (st.mph >= 3 && x.tc > 0 && x.miss < 12) lines.push(`⏱️ Reaches ${who === 'you' ? 'you' : esc(who)} in about <b>${lvMins(x.tc)}</b> (passes within ${Math.max(1, Math.round(x.miss))} mi)`);
    else if (st.mph >= 3 && x.tc > 0) lines.push(`↔️ Passes about ${Math.round(x.miss)} mi from ${who === 'you' ? 'you' : esc(who)} in ${lvMins(x.tc)}`);
    lines.push(x.t != null ? `🚗 Earliest intercept: about <b>${lvMins(x.t)}</b> (straight line at ${LV_SPEED} mph; roads add time)` : `🚗 Can't catch it at ${LV_SPEED} mph from here: it's moving away too fast`);
    return lines.join('<br>'); }
  // ---- data ----
  const lvJson = async (url, ms = 20000) => { const r = await tfetch(url, {}, ms); if (!r.ok) throw new Error(`${r.status}`); return r.json(); };
  const LV_LOAD = {
    warn: () => nws(`https://api.weather.gov/alerts/active?status=actual&event=${encodeURIComponent('Tornado Warning,Severe Thunderstorm Warning,Flash Flood Warning,Extreme Wind Warning')}`, 20000)
      .then(j => (j.features || []).filter(a => a.geometry)),
    watch: () => lvJson(`${IEM_API}spc_watch_outline.geojson`).then(j => j.features || []),
    md: () => lvJson(`${IEM_API}nws/spc_mcd.geojson?hours=6`).then(j => (j.features || []).filter(f => !f.properties.expire || Date.parse(f.properties.expire) > Date.now())),
    lsr: () => { const e = new Date(), s = new Date(e - LIVE.lsrHours * 3600e3), z = d => d.toISOString().slice(0, 16) + 'Z';
      const seen = new Set();
      return Promise.all([[39.5, -110], [37.5, -84]].map(([la, lo]) => lvJson(`${IEM_API}nws/lsrs_by_point.geojson?lat=${la}&lon=${lo}&radius_miles=999&begints=${z(s)}&endts=${z(e)}`, 30000)
          .then(j => j.features || []).catch(() => null)))
        .then(parts => { if (parts.every(x => x === null)) throw new Error('failed');
          return parts.flat().filter(f => f && lsrKind(f.properties.typetext)).filter(f => { const p = f.properties, k = `${p.valid}|${p.lat}|${p.lon}|${p.typetext}`; if (seen.has(k)) return false; seen.add(k); return true; }); }); },
  };
  async function lvRefresh(force) {
    const now = Date.now(), status = [];
    await Promise.all(Object.keys(LV_LOAD).map(async k => {
      if (!LIVE.on[k]) return; if (!force && LIVE.last[k] && now - LIVE.last[k] < 110e3) return;
      try { LIVE.data[k] = await LV_LOAD[k](); LIVE.last[k] = Date.now(); delete LIVE.data[k + 'Err']; } catch (e) { LIVE.data[k + 'Err'] = e.message || 'failed'; } }));
    Object.keys(LV_LOAD).forEach(k => { if (LIVE.on[k] && LIVE.data[k + 'Err']) status.push(`${{warn: 'warnings', watch: 'watches', md: 'discussions', lsr: 'storm reports'}[k]} didn't load`); });
    lvDraw(); const u = $('lvUpd'); if (u) u.innerHTML = `Updated ${chT(new Date().toISOString(), {hour: 'numeric', minute: '2-digit'})}${status.length ? ` · <span style="color:#ffb347">${status.join(', ')}</span>` : ''}`;
  }
  // ---- drawing ----
  function lvDraw() {
    const map = LIVE.map; if (!map) return;
    ['warn', 'watch', 'md', 'lsr', 'track'].forEach(k => { if (LIVE.g[k]) { LIVE.g[k].remove(); delete LIVE.g[k]; } });
    const fc = fs => ({type: 'FeatureCollection', features: fs.filter(f => f && f.geometry).map(f => ({type: 'Feature', geometry: f.geometry, properties: f.properties || {}}))});
    if (LIVE.on.watch && LIVE.data.watch) LIVE.g.watch = L.geoJSON(fc(LIVE.data.watch), {pane: 'lvPoly', style: f => { const p = f.properties, tor = /TOR/i.test(p.type || p.phenomena || '');
        return {color: tor ? '#ff6b6b' : '#ffd43b', weight: p.is_pds ? 4 : 2.5, dashArray: '8 5', fill: true, fillOpacity: 0.05}; },
      onEachFeature: (f, l) => { const p = f.properties, n = p.number ?? p.num, tor = /TOR/i.test(p.type || p.phenomena || '');
        l.bindPopup(`<b>${tor ? '🔶 Tornado Watch' : '🔶 Severe Thunderstorm Watch'}${n != null ? ' #' + n : ''}</b>${p.is_pds ? ' <b style="color:#ff6b6b">PDS</b>' : ''}<br>
          ${p.expire ? `Until ${chT(p.expire, {weekday: 'short', hour: 'numeric', minute: '2-digit'})}` : ''}
          ${n != null ? `<br><a href="https://www.spc.noaa.gov/products/watch/ww${String(n).padStart(4, '0')}.html" target="_blank" rel="noopener">Read the SPC watch ↗</a>` : ''}`, {className: 'chpop'}); }}).addTo(map);
    if (LIVE.on.md && LIVE.data.md) LIVE.g.md = L.geoJSON(fc(LIVE.data.md), {pane: 'lvPoly', style: {color: '#4dabf7', weight: 2.5, dashArray: '3 5', fill: true, fillOpacity: 0.06},
      onEachFeature: (f, l) => { const p = f.properties, n = p.num;
        l.bindPopup(`<b>💬 Mesoscale Discussion #${n}</b><br>${esc(p.concerning || '')}<br>${p.watch_confidence != null ? `Chance of a watch: <b>${p.watch_confidence}%</b><br>` : ''}
          ${p.expire ? `Until ${chT(p.expire, {hour: 'numeric', minute: '2-digit'})}<br>` : ''}<a href="https://www.spc.noaa.gov/products/md/md${String(n).padStart(4, '0')}.html" target="_blank" rel="noopener">Read the discussion ↗</a>`, {className: 'chpop'}); }}).addTo(map);
    if (LIVE.on.warn && LIVE.data.warn) {
      const grp = L.layerGroup();
      LIVE.data.warn.slice().sort((a, b) => (a.properties.event === 'Tornado Warning') - (b.properties.event === 'Tornado Warning')).forEach(a => { try {
        const ev = eventOf(a), col = WARN_COL[ev] || '#f59f00';
        L.geoJSON({type: 'Feature', geometry: a.geometry, properties: {}}, {pane: 'lvWarn', style: {color: col, weight: ev.startsWith('Tornado') ? 3 : 2, fillColor: col, fillOpacity: ev.startsWith('Tornado') ? 0.22 : 0.12}})
          .bindPopup(() => `<div style="max-width:260px"><b style="color:${col}">${(STORM[ev] || {}).ic || '⚠️'} ${esc(ev)}</b><br><span class="muted">${esc(a.properties.senderName || '')} · until ${chT(a.properties.ends || a.properties.expires, {hour: 'numeric', minute: '2-digit'})}</span>
            <div style="margin-top:6px;line-height:1.5">${stormDetails(a, chTZ).join('<br>')}</div>${lvStormText(a) ? `<div style="margin-top:6px;line-height:1.5">${lvStormText(a)}</div>` : ''}</div>`, {className: 'chpop', maxWidth: 280}).addTo(grp);
        const st = lvStorm(a); if (st && st.mph >= 3 && !ev.startsWith('Flash')) {        // projected track: 15, 30, 45, 60 minutes
          const end = lvMove(st.pos, st.to, st.mph); L.polyline([st.pos, end], {pane: 'lvTrack', color: col, weight: 2, dashArray: '2 6', interactive: false}).addTo(grp);
          [15, 30, 45, 60].forEach(m => L.circleMarker(lvMove(st.pos, st.to, st.mph * m / 60), {pane: 'lvTrack', radius: 3, color: col, weight: 1, fillColor: '#fff', fillOpacity: 1, interactive: false})
            .bindTooltip(`${m}m`, {permanent: m === 60, direction: 'right', className: 'simlbl', offset: [4, 0]}).addTo(grp));
          L.circleMarker(st.pos, {pane: 'lvTrack', radius: 5, color: '#fff', weight: 2, fillColor: col, fillOpacity: 1, interactive: false}).addTo(grp); }
      } catch (e) { } });
      LIVE.g.warn = grp.addTo(map);
    }
    if (LIVE.on.lsr && LIVE.data.lsr) {
      const grp = L.layerGroup(), now = Date.now();
      LIVE.data.lsr.slice().sort((a, b) => Date.parse(a.properties.valid) - Date.parse(b.properties.valid)).forEach(f => { const p = f.properties, k = lsrKind(p.typetext), fresh = now - Date.parse(p.valid) < 30 * 60e3;
        L.circleMarker([p.lat ?? f.geometry.coordinates[1], p.lon ?? f.geometry.coordinates[0]], {pane: 'lvLsr', renderer: LIVE.cv, radius: k[3] === 'Tornado' ? 7 : 5, color: fresh ? '#fff' : '#0f1720', weight: fresh ? 2.5 : 1, fillColor: k[1], fillOpacity: 0.95})
          .bindPopup(`<b>${k[2]} ${esc(k[3])}${p.magnitude ? ` · ${p.magnitude}${p.unit === 'INCH' ? '"' : ' ' + esc((p.unit || '').toLowerCase())}` : ''}</b><br>${esc(p.city || '')}, ${esc(p.state || '')} · ${chT(p.valid, {hour: 'numeric', minute: '2-digit'})} (${ago(p.valid)})<br>
            <span class="muted">${esc(p.source || '')}</span>${p.remark ? `<div style="margin-top:4px;font-size:12px">${esc(String(p.remark).slice(0, 300))}</div>` : ''}`, {className: 'chpop', maxWidth: 260}).addTo(grp); });
      LIVE.g.lsr = grp.addTo(map);
    }
    try { lvLogDraw(); } catch (e) { } lvNear(); lvSpcList();
  }
  // nearby warned storms, closest first, with intercept times
  function lvNear() {
    const box = $('lvNear'); if (!box) return; const me = lvHere(), who = lvHereName();
    const list = (LIVE.data.warn || []).map(a => ({a, st: lvStorm(a)})).filter(x => x.st).map(x => ({...x, ev: eventOf(x.a), ix: lvIntercept(x.st, me)}))
      .filter(x => x.ix.dist <= 200 && !x.ev.startsWith('Flash')).sort((p, q) => (q.ev.startsWith('Tornado') - p.ev.startsWith('Tornado')) || p.ix.dist - q.ix.dist).slice(0, 6);
    if (!LIVE.on.warn) { box.innerHTML = ''; return; }
    box.innerHTML = `<h3 style="margin:14px 0 6px;font-size:15px">⚠️ Warned storms within 200 mi of ${who === 'you' ? 'you' : esc(who)}</h3>` + (list.length ? list.map(({a, st, ev, ix}) => {
      const col = WARN_COL[ev] || '#f59f00', q = a.properties.parameters || {}, tor = (q.tornadoDetection || [])[0];
      return `<div style="border-left:4px solid ${col};padding:6px 10px;margin-bottom:8px;background:rgba(127,127,127,.06);border-radius:6px;cursor:pointer" data-go="${st.pos[0].toFixed(3)},${st.pos[1].toFixed(3)}">
        <b>${(STORM[ev] || {}).ic || '⚠️'} ${esc(ev)}</b>${tor ? ` · <b style="color:${col}">${tor === 'OBSERVED' ? 'tornado confirmed' : tor.toLowerCase()}</b>` : ''} <span class="muted">· until ${chT(a.properties.ends || a.properties.expires, {hour: 'numeric', minute: '2-digit'})}</span><br>
        <span style="font-size:14px">${Math.round(ix.dist)} mi ${compass(lvBear(me, st.pos))} · moving ${compass(st.to)} at ${st.mph} mph · ${ix.t != null ? `intercept ≈ <b>${lvMins(ix.t)}</b>` : 'moving away too fast'}${st.mph >= 3 && ix.tc > 0 && ix.miss < 12 ? ` · <b style="color:${col}">reaches ${who === 'you' ? 'you' : esc(who)} in ${lvMins(ix.tc)}</b>` : ''}</span></div>`; }).join('')
      : `<div class="muted">None right now.</div>`) +
      `<div class="muted" style="font-size:12px">Intercept = straight-line time at ${LV_SPEED} mph from ${who === 'you' ? 'your GPS position' : esc(who) + ' (tap 📍 Track me to use your GPS)'}; real roads take longer. Approach supercells from the south or east, stay out of the hail core, and keep an escape route.</div>`;
    box.querySelectorAll('[data-go]').forEach(d => d.onclick = () => { const [la, lo] = d.dataset.go.split(',').map(Number); LIVE.follow = false; LIVE.map.setView([la, lo], 9); $('lvMap').scrollIntoView({behavior: 'smooth', block: 'center'}); });
  }
  function lvSpcList() {
    const box = $('lvSpc'); if (!box) return; const out = [];
    if (LIVE.on.md) (LIVE.data.md || []).forEach(f => { const p = f.properties; out.push(`💬 <a href="https://www.spc.noaa.gov/products/md/md${String(p.num).padStart(4, '0')}.html" target="_blank" rel="noopener" style="color:#74c0fc">MD #${p.num}</a> ${esc((p.concerning || '').toLowerCase())}${p.watch_confidence != null ? ` · watch chance ${p.watch_confidence}%` : ''}`); });
    if (LIVE.on.watch) (LIVE.data.watch || []).forEach(f => { const p = f.properties, n = p.number ?? p.num, tor = /TOR/i.test(p.type || p.phenomena || '');
      out.push(`🔶 ${n != null ? `<a href="https://www.spc.noaa.gov/products/watch/ww${String(n).padStart(4, '0')}.html" target="_blank" rel="noopener" style="color:#74c0fc">` : ''}${tor ? 'Tornado' : 'Severe T-storm'} Watch${n != null ? ' #' + n + '</a>' : ''}${p.is_pds ? ' <b style="color:#ff6b6b">PDS</b>' : ''}${p.expire ? ` until ${chT(p.expire, {hour: 'numeric', minute: '2-digit'})}` : ''}`); });
    const n = (LIVE.data.lsr || []).length, tor = (LIVE.data.lsr || []).filter(f => /TORNADO/.test(f.properties.typetext)).length;
    if (LIVE.on.lsr) out.push(`📍 ${n} storm report${n === 1 ? '' : 's'} in the last ${LIVE.lsrHours} h${tor ? ` (${tor} tornado${tor === 1 ? '' : 'es'})` : ''}`);
    box.innerHTML = out.length ? `<div style="line-height:1.8;font-size:14px">${out.join('<br>')}</div>` : '';
  }
  // ---- tile layers: radar, satellite, surface obs ----
  const lvRadarUrl = () => `${IEM_TMS}nexrad-n0q-900913/{z}/{x}/{y}.png?_=${Math.floor(Date.now() / 300e3)}`;
  const lvSunUp = (lat, lon) => { const d = new Date(), n = (d - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5, R = Math.PI / 180, dec = -23.44 * Math.cos(2 * Math.PI / 365 * (n + 10)) * R;
    const ha = ((d.getUTCHours() + d.getUTCMinutes() / 60 - 12) * 15 + lon) * R; return Math.asin(Math.sin(lat * R) * Math.sin(dec) + Math.cos(lat * R) * Math.cos(dec) * Math.cos(ha)) / R > 12; };
  // visible only when the sun is well up over the whole view (otherwise half the map goes dark at sunset), else infrared
  const lvSatKind = () => { if (LIVE.satPick !== 'auto') return LIVE.satPick; const b = LIVE.map.getBounds();
    return [[b.getNorth(), b.getWest()], [b.getNorth(), b.getEast()], [b.getSouth(), b.getWest()], [b.getSouth(), b.getEast()]].every(([la, lo]) => lvSunUp(la, lo)) ? 'visible' : 'infrared'; };
  const LV_STATES = {AL: [30.2, -88.5, 35, -84.9], AZ: [31.3, -114.8, 37, -109], AR: [33, -94.7, 36.5, -89.6], CA: [32.5, -124.5, 42, -114.1], CO: [37, -109.1, 41, -102], CT: [40.9, -73.8, 42.1, -71.8], DE: [38.4, -75.8, 39.9, -75], FL: [24.5, -87.7, 31, -80], GA: [30.4, -85.6, 35, -80.8], ID: [42, -117.3, 49, -111], IL: [36.9, -91.6, 42.5, -87], IN: [37.8, -88.1, 41.8, -84.8], IA: [40.4, -96.7, 43.5, -90.1], KS: [37, -102.1, 40, -94.6], KY: [36.5, -89.6, 39.2, -81.9], LA: [28.9, -94.1, 33, -88.8], ME: [43, -71.1, 47.5, -66.9], MD: [37.9, -79.5, 39.8, -75], MA: [41.2, -73.5, 42.9, -69.9], MI: [41.7, -90.5, 48.3, -82.4], MN: [43.5, -97.3, 49.4, -89.5], MS: [30.2, -91.7, 35, -88.1], MO: [36, -95.8, 40.6, -89.1], MT: [44.4, -116.1, 49, -104], NE: [40, -104.1, 43, -95.3], NV: [35, -120, 42, -114], NH: [42.7, -72.6, 45.3, -70.6], NJ: [38.9, -75.6, 41.4, -73.9], NM: [31.3, -109.1, 37, -103], NY: [40.5, -79.8, 45, -71.8], NC: [33.8, -84.3, 36.6, -75.4], ND: [45.9, -104.1, 49, -96.5], OH: [38.4, -84.9, 42, -80.5], OK: [33.6, -103, 37, -94.4], OR: [42, -124.6, 46.3, -116.5], PA: [39.7, -80.6, 42.3, -74.7], RI: [41.1, -71.9, 42, -71.1], SC: [32, -83.4, 35.2, -78.5], SD: [42.5, -104.1, 45.9, -96.4], TN: [35, -90.3, 36.7, -81.6], TX: [25.8, -106.7, 36.6, -93.5], UT: [37, -114.1, 42, -109], VT: [42.7, -73.5, 45, -71.5], VA: [36.5, -83.7, 39.5, -75.2], WA: [45.5, -124.8, 49, -116.9], WV: [37.2, -82.7, 40.7, -77.7], WI: [42.5, -92.9, 47.1, -86.8], WY: [41, -111.1, 45, -104]};
  async function lvObsLoad() {
    lvObsNote(); if (!LIVE.on.obs || !LIVE.map || LIVE.map.getZoom() < 6) return; const b = LIVE.map.getBounds();
    const want = Object.entries(LV_STATES).filter(([, x]) => x[0] < b.getNorth() && x[2] > b.getSouth() && x[1] < b.getEast() && x[3] > b.getWest()).map(([s]) => s)
      .filter(s => !LIVE.obsT[s] || Date.now() - LIVE.obsT[s] > 10 * 60e3);
    if (!want.length) return;
    await Promise.all(want.map(async s => { LIVE.obsT[s] = Date.now();
      try { const j = await lvJson(`${IEM_API}currents.geojson?networkclass=ASOS&state=${s}&minutes=90`, 30000);
        LIVE.obs[s] = (j.features || []).map(f => { const p = f.properties; return {id: p.station, la: p.lat ?? f.geometry.coordinates[1], lo: p.lon ?? f.geometry.coordinates[0],
          t: p.tmpf, d: p.dwpf, k: p.sknt, r: p.drct, g: p.gust}; }).filter(o => o.t != null); } catch (e) { LIVE.obsT[s] = Date.now() - 8 * 60e3; } }));
    LIVE.obsSel = {}; if (LIVE.g.obs) LIVE.g.obs.redraw();
  }
  const lvObsNote = () => { const n = $('lvObsNote'); if (n) n.textContent = LIVE.on.obs && LIVE.map && LIVE.map.getZoom() < 6 ? ' · Zoom in to see surface obs.' : ''; };
  // one plot per ~70 px across the whole map, so neighbors never overlap (works across tile edges)
  const lvObsPick = z => { if (LIVE.obsSel[z]) return LIVE.obsSel[z];
    const n = 256 * Math.pow(2, z), gap = z >= 9 ? 52 : z >= 8 ? 62 : 74, grid = new Map(), keep = [];
    Object.values(LIVE.obs).flat().forEach(o => { const px = (o.lo + 180) / 360 * n, py = (1 - Math.log(Math.tan(Math.PI / 4 + o.la * Math.PI / 360)) / Math.PI) / 2 * n;
      const cx = Math.floor(px / gap), cy = Math.floor(py / gap);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of grid.get(`${cx + i},${cy + j}`) || []) if (Math.abs(q.px - px) < gap && Math.abs(q.py - py) < gap * 0.8) return;
      const r = {o, px, py}; keep.push(r); const k = `${cx},${cy}`; (grid.get(k) || grid.set(k, []).get(k)).push(r); });
    return (LIVE.obsSel[z] = keep); };
  function lvDrawObs(cv, c) {
    const g = cv.getContext('2d'); g.clearRect(0, 0, 256, 256); if (!LIVE.on.obs || c.z < 6) return;
    const light = document.documentElement.classList.contains('light');
    g.font = 'bold 12px system-ui'; g.lineJoin = 'round';
    lvObsPick(c.z).forEach(({o, px, py}) => {
      const x = px - c.x * 256, y = py - c.y * 256; if (x < -40 || x > 296 || y < -40 || y > 296) return;
      const txt = (s, xx, yy, col) => { g.strokeStyle = light ? 'rgba(255,255,255,.9)' : 'rgba(0,0,0,.85)'; g.lineWidth = 3; g.strokeText(s, xx, yy); g.fillStyle = col; g.fillText(s, xx, yy); };
      g.textAlign = 'right'; txt(Math.round(o.t), x - 4, y - 3, light ? '#c92a2a' : '#ff8787'); if (o.d != null) txt(Math.round(o.d), x - 4, y + 12, light ? '#2b8a3e' : '#69db7c');
      g.shadowColor = light ? 'rgba(255,255,255,.9)' : 'rgba(0,0,0,.85)'; g.shadowBlur = 2;
      if (o.k != null && o.r != null) barb(g, x, y, o.r, o.k, light ? '#111' : '#f1f3f5'); else { g.fillStyle = light ? '#111' : '#f1f3f5'; g.beginPath(); g.arc(x, y, 2.5, 0, 7); g.fill(); }
      g.shadowBlur = 0; });
  }
  // WSR-88D sites in the lower 48 (IEM uses the 3-letter id; coordinates from the Py-ART site list)
  const NEXRAD = {ABR: [45.456, -98.413], ABX: [35.15, -106.823], AKQ: [36.984, -77.007], AMA: [35.233, -101.709], AMX: [25.611, -80.413], APX: [44.907, -84.72], ARX: [43.823, -91.191], ATX: [48.195, -122.494], BBX: [39.496, -121.632], BGM: [42.2, -75.985], BHX: [40.498, -124.292], BIS: [46.771, -100.76], BLX: [45.854, -108.606], BMX: [33.172, -86.77], BOX: [41.956, -71.138], BRO: [25.916, -97.419], BUF: [42.949, -78.737], BYX: [24.597, -81.703], CAE: [33.949, -81.119], CBW: [46.039, -67.807], CBX: [43.491, -116.234], CCX: [40.923, -78.004], CLE: [41.413, -81.86], CLX: [32.656, -81.042], CRI: [35.238, -97.46], CRP: [27.784, -97.511], CXX: [44.511, -73.166], CYS: [41.152, -104.806], DAX: [38.501, -121.677], DDC: [37.761, -99.968], DFX: [29.273, -100.28], DGX: [32.28, -89.984], DIX: [39.947, -74.411], DLH: [46.837, -92.21], DMX: [41.731, -93.723], DOX: [38.826, -75.44], DTX: [42.7, -83.472], DVN: [41.612, -90.581], DYX: [32.538, -99.254], EAX: [38.81, -94.264], EMX: [31.894, -110.63], ENX: [42.586, -74.064], EOX: [31.46, -85.459], EPZ: [31.873, -106.698], ESX: [35.701, -114.891], EVX: [30.564, -85.921], EWX: [29.704, -98.028], EYX: [35.098, -117.56], FCX: [37.024, -80.274], FDR: [34.362, -98.976], FDX: [34.635, -103.629], FFC: [33.363, -84.566], FSD: [43.588, -96.729], FSX: [34.574, -111.198], FTG: [39.787, -104.545], FWS: [32.573, -97.303], GGW: [48.206, -106.624], GJX: [39.062, -108.213], GLD: [39.367, -101.7], GRB: [44.498, -88.111], GRK: [30.722, -97.383], GRR: [42.894, -85.545], GSP: [34.883, -82.22], GWX: [33.897, -88.329], GYX: [43.891, -70.257], HDC: [30.519, -90.407], HDX: [33.076, -106.122], HGX: [29.472, -95.079], HNX: [36.314, -119.631], HPX: [36.737, -87.285], HTX: [34.931, -86.084], ICT: [37.654, -97.442], ICX: [37.591, -112.862], ILN: [39.42, -83.822], ILX: [40.151, -89.337], IND: [39.708, -86.28], INX: [36.175, -95.564], IWA: [33.289, -111.669], IWX: [41.409, -85.7], JAX: [30.484, -81.702], JGX: [32.675, -83.351], JKL: [37.591, -83.313], LBB: [33.654, -101.814], LCH: [30.125, -93.216], LGX: [47.116, -124.107], LIX: [30.337, -89.825], LNX: [41.958, -100.576], LOT: [41.604, -88.085], LRX: [40.74, -116.803], LSX: [38.699, -90.683], LTX: [33.989, -78.429], LVX: [37.975, -85.944], LWX: [38.976, -77.488], LZK: [34.836, -92.262], MAF: [31.943, -102.189], MAX: [42.081, -122.716], MBX: [48.392, -100.864], MHX: [34.776, -76.876], MKX: [42.968, -88.551], MLB: [28.113, -80.654], MOB: [30.679, -88.24], MPX: [44.849, -93.565], MQT: [46.531, -87.548], MRX: [36.168, -83.402], MSX: [47.041, -113.986], MTX: [41.263, -112.447], MUX: [37.155, -121.897], MVX: [47.528, -97.325], MXX: [32.537, -85.79], NKX: [32.919, -117.042], NQA: [35.345, -89.873], OAX: [41.32, -96.366], OHX: [36.247, -86.562], OKX: [40.866, -72.864], OTX: [47.681, -117.626], PAH: [37.068, -88.772], PBZ: [40.532, -80.218], PDT: [45.691, -118.853], POE: [31.155, -92.976], PUX: [38.459, -104.181], RAX: [35.665, -78.49], RGX: [39.754, -119.461], RIW: [43.066, -108.477], RLX: [38.312, -81.724], RTX: [45.715, -122.964], SFX: [43.106, -112.685], SGF: [37.235, -93.4], SHV: [32.451, -93.841], SJT: [31.371, -100.492], SOX: [33.818, -117.635], SRX: [35.291, -94.362], TBW: [27.705, -82.402], TFX: [47.46, -111.384], TLH: [30.398, -84.329], TLX: [35.333, -97.278], TWX: [38.997, -96.233], TYX: [43.756, -75.68], UDX: [44.125, -102.829], UEX: [40.321, -98.442], VAX: [30.89, -83.002], VBX: [34.838, -120.396], VNX: [36.741, -98.127], VTX: [34.412, -119.179], VWX: [38.26, -87.725], YUX: [32.495, -114.656]};
  const lvNearRadar = () => { const c = LIVE.map.getCenter(); let best = null, bd = 1e9;
    Object.entries(NEXRAD).forEach(([id, p]) => { const d = lvMi([c.lat, c.lng], p); if (d < bd) { bd = d; best = id; } }); return best; };
  const IEM_RAW = 'https://mesonet.agron.iastate.edu/c/tile.py/1.0.0/';
  const lvStamp = ms => new Date(ms).toISOString().replace(/[-:T]/g, '').slice(0, 12);
  // radar loop: the last hour of the national mosaic in 10-minute steps
  function lvLoopStart() {
    lvLoopStop(); const latest = Math.floor((Date.now() - 7 * 60e3) / 300e3) * 300e3, frames = [];
    for (let m = 60; m >= 0; m -= 10) { const ms = latest - m * 60e3;
      frames.push({ms, l: L.tileLayer(`${IEM_RAW}ridge::USCOMP-N0Q-${lvStamp(ms)}/{z}/{x}/{y}.png`, {pane: 'lvRadar', opacity: 0, maxNativeZoom: 10, maxZoom: 12}).addTo(LIVE.map)}); }
    if (LIVE.g.radar) LIVE.g.radar.setOpacity(0);
    let i = 0, hold = 0; const show = () => { frames.forEach((f, k) => f.l.setOpacity(k === i ? 0.72 : 0));
      const t = $('lvLoopT'); if (t) t.textContent = `Radar ${chT(new Date(frames[i].ms).toISOString(), {hour: 'numeric', minute: '2-digit'})}${i === frames.length - 1 ? ' (latest)' : ''}`; };
    show(); LIVE.loop = {frames, timer: setInterval(() => { if (i === frames.length - 1 && hold++ < 2) return; hold = 0; i = (i + 1) % frames.length; show(); }, 650)};
    const b = $('lvLoop'); if (b) { b.textContent = '⏸ Loop'; b.classList.add('on'); }
  }
  function lvLoopStop() {
    if (!LIVE.loop) return; clearInterval(LIVE.loop.timer); LIVE.loop.frames.forEach(f => f.l.remove()); LIVE.loop = null;
    if (LIVE.g.radar) LIVE.g.radar.setOpacity(0.72); const t = $('lvLoopT'); if (t) t.textContent = '';
    const b = $('lvLoop'); if (b) { b.textContent = '▶ Loop'; b.classList.remove('on'); }
  }
  // single-radar base velocity from the site nearest the middle of the map (green = toward the radar, red = away)
  function lvVel() {
    const want = LIVE.on.vel ? lvNearRadar() : null;
    if (LIVE.vel && LIVE.vel.id === want && Date.now() - LIVE.vel.t < 5 * 60e3) return;
    if (LIVE.vel) { LIVE.vel.l.remove(); LIVE.vel.m.remove(); LIVE.vel = null; }
    if (!want) { const n = $('lvVelNote'); if (n) n.textContent = ''; return; }
    const l = L.tileLayer(`${IEM_TMS}ridge::${want}-N0U-0/{z}/{x}/{y}.png?_=${Math.floor(Date.now() / 300e3)}`, {pane: 'lvRadar', opacity: 0.85, maxNativeZoom: 10, maxZoom: 12}).addTo(LIVE.map);
    const m = L.circleMarker(NEXRAD[want], {pane: 'lvMe', radius: 5, color: '#fff', weight: 2, fillColor: '#868e96', fillOpacity: 1}).bindTooltip(`K${want} radar`, {direction: 'top', className: 'simlbl'}).addTo(LIVE.map);
    LIVE.vel = {id: want, l, m, t: Date.now()};
    const n = $('lvVelNote'); if (n) n.innerHTML = ` · Velocity from <b>K${want}</b> (nearest radar to the map's middle): <b style="color:#51cf66">green</b> = toward the radar, <b style="color:#ff6b6b">red</b> = away. Tight red/green couplets mean rotation.`;
  }
  // lightning: NOAA nowCOAST strike density (last 15 minutes); falls back to the other nowCOAST address if tiles fail
  const LTG_URLS = ['https://nowcoast.noaa.gov/geoserver/lightning_detection/wms', 'https://nowcoast.noaa.gov/geoserver/observations/lightning_detection/ows'];
  function lvLtg(add) {
    if (LIVE.g.ltg) { LIVE.g.ltg.remove(); delete LIVE.g.ltg; } if (!add) return;
    let errs = 0; const l = L.tileLayer.wms(LTG_URLS[LIVE.ltgUrl % LTG_URLS.length], {layers: 'ldn_lightning_strike_density', format: 'image/png', transparent: true, version: '1.3.0',
      pane: 'lvLtg', opacity: 0.9, _: Math.floor(Date.now() / 300e3)});
    l.on('tileerror', () => { if (++errs === 4 && LIVE.ltgUrl < LTG_URLS.length - 1) { LIVE.ltgUrl++; lvLtg(true); } });
    LIVE.g.ltg = l.addTo(LIVE.map); LIVE.ltgT = Date.now();
  }
  function lvLayers() {
    const map = LIVE.map;
    if (LIVE.on.radar && !LIVE.g.radar) LIVE.g.radar = L.tileLayer(lvRadarUrl(), {pane: 'lvRadar', opacity: 0.72, maxNativeZoom: 10, maxZoom: 12}).addTo(map);
    if (!LIVE.on.radar && LIVE.g.radar) { LIVE.g.radar.remove(); delete LIVE.g.radar; lvLoopStop(); }
    const lb = $('lvLoop'); if (lb) lb.style.display = LIVE.on.radar ? '' : 'none';
    lvVel(); if (LIVE.on.ltg !== !!LIVE.g.ltg) lvLtg(LIVE.on.ltg);
    if (LIVE.on.sat && !LIVE.g.sat) { LIVE.satKind = lvSatKind();
      const t = new Date(Math.floor((Date.now() - 40 * 60e3) / 600e3) * 600e3).toISOString().slice(0, 19) + 'Z', vis = LIVE.satKind === 'visible';
      LIVE.g.sat = L.tileLayer(vis ? `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/GOES-East_ABI_Band2_Red_Visible_1km/default/${t}/GoogleMapsCompatible_Level7/{z}/{y}/{x}.png`
        : `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/GOES-East_ABI_Band13_Clean_Infrared/default/${t}/GoogleMapsCompatible_Level6/{z}/{y}/{x}.png`,
        {pane: 'lvSat', opacity: 0.8, maxNativeZoom: vis ? 7 : 6, maxZoom: 12}).addTo(map); LIVE.satT = Date.now(); }
    const sp = $('lvSatPick'); if (sp) sp.style.display = LIVE.on.sat ? '' : 'none';
    if (!LIVE.on.sat && LIVE.g.sat) { LIVE.g.sat.remove(); delete LIVE.g.sat; }
    if (LIVE.on.obs && !LIVE.g.obs) { LIVE.g.obs = new (L.GridLayer.extend({createTile(c) { const t = document.createElement('canvas'); t.width = t.height = 256; lvDrawObs(t, c); return t; }}))({pane: 'lvObs'}).addTo(map); lvObsLoad(); }
    if (!LIVE.on.obs && LIVE.g.obs) { LIVE.g.obs.remove(); delete LIVE.g.obs; }
    const note = $('lvSatNote'); if (note) note.textContent = LIVE.on.sat ? ` · Satellite: GOES-East ${LIVE.satKind} (NASA GIBS), about 30–40 minutes behind.` : '';
  }
  // ---- GPS ----
  function lvGpsDraw() {
    if (!LIVE.map || !LIVE.gps) return; const ll = [LIVE.gps.lat, LIVE.gps.lon];
    if (!LIVE.g.me) { LIVE.g.me = L.layerGroup().addTo(LIVE.map); }
    LIVE.g.me.clearLayers();
    L.circle(ll, {pane: 'lvMe', radius: Math.min(LIVE.gps.acc || 50, 2000), color: '#4dabf7', weight: 1, fillOpacity: 0.12, interactive: false}).addTo(LIVE.g.me);
    L.circleMarker(ll, {pane: 'lvMe', radius: 8, color: '#fff', weight: 3, fillColor: '#1c7ed6', fillOpacity: 1}).bindTooltip('You', {direction: 'top', offset: [0, -8], className: 'simlbl'}).addTo(LIVE.g.me);
    if (LIVE.gps.head != null && LIVE.gps.spd > 2) L.polyline([ll, lvMove(ll, LIVE.gps.head, 1.5 * Math.pow(2, 9 - LIVE.map.getZoom()))], {pane: 'lvMe', color: '#1c7ed6', weight: 4, interactive: false}).addTo(LIVE.g.me);
    if (LIVE.follow) LIVE.map.panTo(ll, {animate: true});
  }
  function lvGpsStart(cb) {
    if (!navigator.geolocation) { alert('This browser has no location access.'); return; }
    if (LIVE.watchId != null) { if (cb) cb(); return; }
    const btn = $('lvGps'); if (btn) btn.textContent = '📍 Finding you…';
    let first = true;
    LIVE.watchId = navigator.geolocation.watchPosition(p => {
      const c = p.coords; LIVE.gps = {lat: c.latitude, lon: c.longitude, acc: c.accuracy, head: c.heading, spd: c.speed, t: p.timestamp};
      if (first) { first = false; LIVE.follow = true; LIVE.map.setView([c.latitude, c.longitude], Math.max(LIVE.map.getZoom(), 8)); lvNear(); if (cb) cb(); }
      lvGpsDraw(); lvLogPoint(); lvLogStats(); lvBtns();
    }, e => { lvGpsStop(); const b = $('lvGps'); if (b) b.textContent = e.code === 1 ? '📍 Location blocked' : '📍 No GPS fix'; }, {enableHighAccuracy: true, maximumAge: 10e3, timeout: 30e3});
    lvBtns();
  }
  function lvGpsStop() { if (LIVE.watchId != null) navigator.geolocation.clearWatch(LIVE.watchId); LIVE.watchId = null; LIVE.gps = null; LIVE.follow = false; if (LIVE.g.me) { LIVE.g.me.remove(); delete LIVE.g.me; } lvBtns(); lvNear(); }
  function lvBtns() {
    const b = $('lvGps'), f = $('lvFollow'); if (!b) return;
    b.textContent = LIVE.watchId != null ? (LIVE.gps ? '📍 Tracking you' : '📍 Finding you…') : '📍 Track me'; b.classList.toggle('on', LIVE.watchId != null);
    f.style.display = LIVE.gps ? '' : 'none'; f.classList.toggle('on', LIVE.follow);
  }
  // ---- chase log (this device only) ----
  const LOGK = 'tw_chaselog';
  const logGet = () => { const x = LS(LOGK); return x && typeof x === 'object' ? {active: x.active || null, past: Array.isArray(x.past) ? x.past : []} : {active: null, past: []}; };
  const logSet = x => { for (let k = 0; k < 25; k++) { try { localStorage.setItem(LOGK, JSON.stringify(x)); return true; } catch (e) { if (!x.past.length) return false; x.past.pop(); } } return false; };
  const logMiles = pts => { let m = 0; for (let i = 1; i < pts.length; i++) m += lvMi([pts[i - 1][1], pts[i - 1][2]], [pts[i][1], pts[i][2]]); return m; };
  const LOG_TAGS = [['🌪️', 'Tornado'], ['🌀', 'Rotation'], ['☁️', 'Wall cloud'], ['🧊', 'Hail'], ['💨', 'Wind'], ['⛈️', 'Structure'], ['📝', 'Note']];
  function lvLogPoint() {
    const x = logGet(); if (!x.active || !LIVE.gps) return; const pts = x.active.pts, last = pts[pts.length - 1], now = Date.now();
    if (LIVE.gps.acc > 200) return;
    if (last && (now - last[0] < 30e3 || lvMi([last[1], last[2]], [LIVE.gps.lat, LIVE.gps.lon]) < 0.12) && now - last[0] < 300e3) return;
    pts.push([now, +LIVE.gps.lat.toFixed(5), +LIVE.gps.lon.toFixed(5)]); logSet(x); lvLogDraw(); lvLogStats();
  }
  async function lvWake(on) {
    try { if (on && 'wakeLock' in navigator && document.visibilityState === 'visible' && !LIVE.wake) { LIVE.wake = await navigator.wakeLock.request('screen'); LIVE.wake.addEventListener('release', () => { LIVE.wake = null; }); }
      if (!on && LIVE.wake) { await LIVE.wake.release(); LIVE.wake = null; } } catch (e) { }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && logGet().active) lvWake(true); });
  function lvLogDraw() {
    if (!LIVE.map) return; if (LIVE.logLayer) { LIVE.logLayer.remove(); LIVE.logLayer = null; }
    const x = logGet(), show = x.active || (LIVE.showPast != null ? x.past.find(p => p.id === LIVE.showPast) : null); if (!show) return;
    const grp = L.layerGroup(), ll = show.pts.map(p => [p[1], p[2]]);
    if (ll.length > 1) L.polyline(ll, {pane: 'lvTrack', color: '#ff9f1c', weight: 4, opacity: 0.9}).addTo(grp);
    (show.notes || []).forEach(n => { if (n.lat == null) return; L.marker([n.lat, n.lon], {pane: 'lvMe', icon: L.divIcon({className: '', iconSize: [24, 24], iconAnchor: [12, 12],
        html: `<div style="font-size:18px;line-height:24px;text-align:center;filter:drop-shadow(0 1px 2px #000)">${n.ic}</div>`})})
      .bindPopup(`<b>${n.ic} ${esc(n.tag)}</b> · ${chT(new Date(n.t).toISOString(), {hour: 'numeric', minute: '2-digit'})}${n.text ? `<br>${esc(n.text)}` : ''}`, {className: 'chpop'}).addTo(grp); });
    LIVE.logLayer = grp.addTo(LIVE.map);
  }
  const gpx = c => `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Timberwolf Wx" xmlns="http://www.topografix.com/GPX/1/1">\n` +
    (c.notes || []).filter(n => n.lat != null).map(n => `<wpt lat="${n.lat}" lon="${n.lon}"><time>${new Date(n.t).toISOString()}</time><name>${esc(n.tag)}</name>${n.text ? `<desc>${esc(n.text)}</desc>` : ''}</wpt>`).join('\n') +
    `\n<trk><name>Chase ${new Date(c.start).toISOString().slice(0, 10)}</name><trkseg>\n${c.pts.map(p => `<trkpt lat="${p[1]}" lon="${p[2]}"><time>${new Date(p[0]).toISOString()}</time></trkpt>`).join('\n')}\n</trkseg></trk>\n</gpx>\n`;
  // ---- chase recap: a shareable picture of the route, your notes and the storm reports near you during the chase ----
  async function lvRecapData(c) {
    const pts = c.pts.map(p => [p[1], p[2]]).concat((c.notes || []).filter(n => n.lat != null).map(n => [n.lat, n.lon]));
    if (!pts.length) return {pts, reps: [], err: null};
    const cla = pts.reduce((a, p) => a + p[0], 0) / pts.length, clo = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    const rad = Math.min(999, Math.ceil(Math.max(...pts.map(p => lvMi([cla, clo], p))) + 30)), z = ms => new Date(ms).toISOString().slice(0, 16) + 'Z';
    try { const j = await lvJson(`${IEM_API}nws/lsrs_by_point.geojson?lat=${cla.toFixed(3)}&lon=${clo.toFixed(3)}&radius_miles=${rad}&begints=${z(c.start - 15 * 60e3)}&endts=${z(c.end + 15 * 60e3)}`, 30000);
      const step = Math.max(1, Math.floor(pts.length / 400)), samp = pts.filter((_, i) => i % step === 0);
      const reps = (j.features || []).map(f => { const q = f.properties; return {...q, la: q.lat ?? f.geometry.coordinates[1], lo: q.lon ?? f.geometry.coordinates[0], k: lsrKind(q.typetext)}; })
        .filter(r => r.k).map(r => ({...r, mi: Math.min(...samp.map(p => lvMi(p, [r.la, r.lo])))})).filter(r => r.mi <= 25).sort((a, b) => Date.parse(a.valid) - Date.parse(b.valid));
      return {pts, reps, err: null}; } catch (e) { return {pts, reps: [], err: e.message || 'failed'}; }
  }
  function lvRecapImage(c, d) {
    const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
    g.fillStyle = '#0f1720'; g.fillRect(0, 0, W, H);
    const day = chT(new Date(c.start).toISOString(), {weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'});
    g.fillStyle = '#ff9f1c'; g.font = 'bold 54px system-ui, sans-serif'; g.fillText('🌪️ Chase recap', 60, 100);
    g.fillStyle = '#e6edf3'; g.font = '34px system-ui, sans-serif'; g.fillText(day, 60, 152);
    const miles = logMiles(c.pts), dur = lvMins((c.end - c.start) / 3600e3), tors = d.reps.filter(r => /TORNADO/.test(r.typetext)).length;
    const stats = [[dur, 'on the road'], [`${miles.toFixed(0)} mi`, 'driven'], [String((c.notes || []).length), 'notes'], [String(d.reps.length), tors ? `reports (${tors} tornado)` : 'storm reports nearby']];
    stats.forEach(([v, l], i) => { const x = 60 + i * 245; g.fillStyle = '#17212c'; g.fillRect(x, 190, 225, 120); g.fillStyle = '#e6edf3'; g.font = 'bold 40px system-ui, sans-serif'; g.fillText(v, x + 18, 250);
      g.fillStyle = '#8ea0b4'; g.font = '22px system-ui, sans-serif'; g.fillText(l, x + 18, 290); });
    // map box: route, reports, notes (simple projection with a scale bar)
    const bx = 60, by = 350, bw = W - 120, bh = 640; g.fillStyle = '#131c26'; g.fillRect(bx, by, bw, bh); g.strokeStyle = '#263445'; g.lineWidth = 2; g.strokeRect(bx, by, bw, bh);
    const all = d.pts.concat(d.reps.map(r => [r.la, r.lo]));
    if (all.length) {
      let la0 = Math.min(...all.map(p => p[0])), la1 = Math.max(...all.map(p => p[0])), lo0 = Math.min(...all.map(p => p[1])), lo1 = Math.max(...all.map(p => p[1]));
      const kx = Math.cos((la0 + la1) / 2 * Math.PI / 180), span = Math.max((la1 - la0), (lo1 - lo0) * kx * bh / bw, 0.15) * 1.25, cla = (la0 + la1) / 2, clo = (lo0 + lo1) / 2;
      const sc = bh / span, X = lo => bx + bw / 2 + (lo - clo) * kx * sc, Y = la => by + bh / 2 - (la - cla) * sc;
      g.save(); g.beginPath(); g.rect(bx, by, bw, bh); g.clip();
      g.strokeStyle = 'rgba(142,160,180,.12)'; g.lineWidth = 1; const gs = span > 3 ? 1 : span > 1 ? 0.5 : 0.25;
      for (let la = Math.ceil((cla - span) / gs) * gs; la < cla + span; la += gs) { g.beginPath(); g.moveTo(bx, Y(la)); g.lineTo(bx + bw, Y(la)); g.stroke(); }
      for (let lo = Math.ceil((clo - span / kx) / gs) * gs; lo < clo + span / kx; lo += gs) { g.beginPath(); g.moveTo(X(lo), by); g.lineTo(X(lo), by + bh); g.stroke(); }
      d.reps.forEach(r => { g.fillStyle = r.k[1]; g.beginPath(); g.arc(X(r.lo), Y(r.la), /TORNADO/.test(r.typetext) ? 13 : 9, 0, 7); g.fill(); g.strokeStyle = '#0f1720'; g.lineWidth = 2; g.stroke(); });
      if (c.pts.length > 1) { g.strokeStyle = '#ff9f1c'; g.lineWidth = 7; g.lineJoin = g.lineCap = 'round'; g.beginPath(); c.pts.forEach((p, i) => i ? g.lineTo(X(p[2]), Y(p[1])) : g.moveTo(X(p[2]), Y(p[1]))); g.stroke(); }
      if (c.pts.length) { [[c.pts[0], '#51cf66', 'Start'], [c.pts[c.pts.length - 1], '#ff6b6b', 'End']].forEach(([p, col, t]) => { g.fillStyle = col; g.beginPath(); g.arc(X(p[2]), Y(p[1]), 12, 0, 7); g.fill();
        g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#e6edf3'; g.font = 'bold 24px system-ui, sans-serif'; g.fillText(t, X(p[2]) + 16, Y(p[1]) - 10); }); }
      g.font = '40px system-ui, sans-serif'; g.textAlign = 'center'; (c.notes || []).filter(n => n.lat != null).forEach(n => g.fillText(n.ic, X(n.lon), Y(n.lat) + 14)); g.textAlign = 'left';
      const mi = [1, 2, 5, 10, 20, 50, 100].find(m => m * sc / 69.05 > 90) || 100, px = mi * sc / 69.05;      // scale bar
      g.restore(); g.fillStyle = '#e6edf3'; g.fillRect(bx + 24, by + bh - 34, px, 6); g.font = '22px system-ui, sans-serif'; g.fillText(`${mi} mi`, bx + 24, by + bh - 44);
    } else { g.fillStyle = '#8ea0b4'; g.font = '30px system-ui, sans-serif'; g.fillText('No GPS points were saved on this chase.', bx + 40, by + bh / 2); }
    // what you saw / what was reported
    let y = 1040; g.font = 'bold 28px system-ui, sans-serif'; g.fillStyle = '#e6edf3'; g.fillText('Your notes', 60, y); g.fillText('Reports near your route', 560, y);
    g.font = '24px system-ui, sans-serif'; const T = ms => chT(new Date(ms).toISOString(), {hour: 'numeric', minute: '2-digit'}), cut = (t, n) => t.length > n ? t.slice(0, n - 1) + '…' : t;
    (c.notes || []).slice(0, 7).forEach((n, i) => { g.fillStyle = '#c9d3de'; g.fillText(cut(`${n.ic} ${T(n.t)} ${n.tag}${n.text ? ': ' + n.text : ''}`, 34), 60, y + 40 + i * 36); });
    if (!(c.notes || []).length) { g.fillStyle = '#8ea0b4'; g.fillText('None', 60, y + 40); }
    d.reps.slice(0, 7).forEach((r, i) => { g.fillStyle = '#c9d3de'; g.fillText(cut(`${r.k[2]} ${T(Date.parse(r.valid))} ${r.k[3]}${r.magnitude ? ' ' + r.magnitude + (r.unit === 'INCH' ? '"' : '') : ''}, ${r.city || ''}`, 36), 560, y + 40 + i * 36); });
    if (!d.reps.length) { g.fillStyle = '#8ea0b4'; g.fillText(d.err ? "Couldn't load reports" : 'None within 25 mi', 560, y + 40); }
    g.fillStyle = '#ff9f1c'; g.font = 'bold 26px system-ui, sans-serif'; g.fillText('Timberwolf Wx', 60, H - 40);
    g.fillStyle = '#8ea0b4'; g.font = '22px system-ui, sans-serif'; g.textAlign = 'right'; g.fillText('Storm reports: NWS via Iowa Environmental Mesonet', W - 60, H - 40); g.textAlign = 'left';
    return cv;
  }
  async function lvRecap(id, box) {
    const c = logGet().past.find(p => p.id === id); if (!c) return; box.innerHTML = '<div class="muted">Building your recap and checking storm reports near your route…</div>';
    const d = await lvRecapData(c), cv = lvRecapImage(c, d), url = cv.toDataURL('image/png'), name = `chase-recap-${new Date(c.start).toISOString().slice(0, 10)}.png`;
    box.innerHTML = `<img src="${url}" alt="Chase recap" style="width:100%;max-width:540px;border-radius:12px;border:1px solid var(--line);display:block;margin:8px 0">
      <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn" data-rshare>📤 Share</button><a class="btn" style="text-decoration:none" download="${name}" href="${url}">⬇️ Save image</a></div>
      ${d.reps.length ? `<div style="margin-top:8px;font-size:14px;line-height:1.7">${d.reps.map(r => `${r.k[2]} <b>${esc(r.k[3])}</b>${r.magnitude ? ' ' + r.magnitude + (r.unit === 'INCH' ? '"' : ' ' + esc((r.unit || '').toLowerCase())) : ''} · ${esc(r.city || '')}, ${esc(r.state || '')} · ${chT(r.valid, {hour: 'numeric', minute: '2-digit'})} <span class="muted">(${Math.round(r.mi)} mi from your route)</span>`).join('<br>')}</div>` : ''}`;
    const sb = box.querySelector('[data-rshare]');
    sb.onclick = async () => { try { const blob = await (await fetch(url)).blob(), file = new File([blob], name, {type: 'image/png'});
      if (navigator.canShare && navigator.canShare({files: [file]})) await navigator.share({files: [file], title: 'Chase recap'}); else { sb.textContent = 'Sharing not supported here: use Save image'; } } catch (e) { } };
  }
  const logStatsTxt = a => `${lvMins((Date.now() - a.start) / 3600e3)} · ${logMiles(a.pts).toFixed(1)} mi driven · ${a.pts.length} GPS points · ${(a.notes || []).length} notes${LIVE.gps ? '' : ' · <b style="color:#ffb347">waiting for GPS</b>'}`;
  const lvLogStats = () => { const a = logGet().active, el = $('logStats'); if (a && el) el.innerHTML = logStatsTxt(a); };
  function lvLogUi() {
    const box = $('chLog'); if (!box) return; const x = logGet(), a = x.active;
    const dur = (s, e) => lvMins((e - s) / 3600e3);
    const noteList = ns => (ns || []).slice().reverse().map(n => `<div style="font-size:14px;padding:3px 0">${n.ic} <b>${esc(n.tag)}</b> <span class="muted">${chT(new Date(n.t).toISOString(), {hour: 'numeric', minute: '2-digit'})}</span>${n.text ? ` · ${esc(n.text)}` : ''}</div>`).join('');
    box.innerHTML = (a ? `<div style="border:1px solid #ff9f1c;border-radius:12px;padding:12px 14px;margin-bottom:12px">
        <div style="font-size:16px;font-weight:700">🔴 Chasing since ${chT(new Date(a.start).toISOString(), {hour: 'numeric', minute: '2-digit'})}</div>
        <div class="muted" id="logStats" style="margin:4px 0 10px">${logStatsTxt(a)}</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">${LOG_TAGS.map(([ic, t]) => `<button class="btn" data-tag="${t}" data-ic="${ic}">${ic} ${t}</button>`).join('')}</div>
        <input id="logTxt" maxlength="200" placeholder="Optional note (hail size, what you saw…), then tap a button" style="width:100%;margin-top:8px;background:var(--bg);color:var(--text);border:1px solid var(--line);border-radius:8px;padding:8px 10px;font-size:15px">
        ${(a.notes || []).length ? `<div style="margin-top:8px">${noteList(a.notes)}</div>` : ''}
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px"><button class="btn" id="logEnd">⏹ End chase</button></div></div>`
      : `<div class="simbar"><button class="btn" id="logStart" style="font-weight:700">▶ Start a chase log</button></div>
        <div class="muted" style="font-size:13px;margin-bottom:12px">Records your route and quick notes (tornado, wall cloud, hail…) on this device only. Keep the app open: phones pause GPS when the screen is off, so the screen stays on while you log.</div>`) +
      (x.past.length ? `<h3 style="margin:6px 0;font-size:15px">Past chases</h3>` + x.past.map(c => `<details style="border:1px solid var(--line);border-radius:10px;padding:8px 12px;margin-bottom:8px">
          <summary style="cursor:pointer"><b>${chT(new Date(c.start).toISOString(), {weekday: 'short', month: 'short', day: 'numeric'})}</b> <span class="muted">· ${dur(c.start, c.end)} · ${logMiles(c.pts).toFixed(0)} mi · ${(c.notes || []).length} notes</span></summary>
          ${noteList(c.notes) || '<div class="muted">No notes.</div>'}<div data-recapbox="${c.id}"></div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"><button class="btn" data-recap="${c.id}">📋 Recap</button><button class="btn" data-showlog="${c.id}">🗺️ Show on map</button><button class="btn" data-gpx="${c.id}">⬇️ GPX</button><button class="btn" data-del="${c.id}">🗑️ Delete</button></div></details>`).join('') : '');
    const st = $('logStart'); if (st) st.onclick = () => { const y = logGet(); y.active = {start: Date.now(), pts: [], notes: []}; logSet(y); LIVE.showPast = null; lvGpsStart(); lvWake(true); lvLogUi(); lvLogPoint(); lvLogDraw(); };
    const en = $('logEnd'); if (en) en.onclick = () => { if (!confirm('End this chase? It will be saved under Past chases.')) return; const y = logGet(); if (!y.active) return;
      const c = {...y.active, id: String(y.active.start), end: Date.now()}; y.active = null; if (c.pts.length || c.notes.length) y.past.unshift(c); y.past = y.past.slice(0, 20);
      if (!logSet(y)) alert("This device's storage is full, so the chase couldn't be saved."); lvWake(false); lvLogUi(); lvLogDraw();
      const det = $('chLog').querySelector('details'); if (det && y.past[0] && y.past[0].id === c.id) { det.open = true; lvRecap(c.id, det.querySelector(`[data-recapbox="${c.id}"]`)); } };
    box.querySelectorAll('[data-tag]').forEach(b => b.onclick = () => { const y = logGet(); if (!y.active) return; const t = $('logTxt').value.trim().slice(0, 200);
      y.active.notes.push({t: Date.now(), tag: b.dataset.tag, ic: b.dataset.ic, text: t, lat: LIVE.gps ? +LIVE.gps.lat.toFixed(5) : null, lon: LIVE.gps ? +LIVE.gps.lon.toFixed(5) : null});
      logSet(y); lvLogUi(); lvLogDraw(); });
    box.querySelectorAll('[data-recap]').forEach(b => b.onclick = () => lvRecap(b.dataset.recap, box.querySelector(`[data-recapbox="${b.dataset.recap}"]`)));
    box.querySelectorAll('[data-showlog]').forEach(b => b.onclick = () => { LIVE.showPast = b.dataset.showlog; lvLogDraw(); const c = logGet().past.find(p => p.id === LIVE.showPast);
      if (c && c.pts.length) { LIVE.follow = false; LIVE.map.fitBounds(c.pts.map(p => [p[1], p[2]]), {padding: [30, 30]}); } $('lvMap').scrollIntoView({behavior: 'smooth', block: 'center'}); });
    box.querySelectorAll('[data-gpx]').forEach(b => b.onclick = () => { const c = logGet().past.find(p => p.id === b.dataset.gpx); if (!c) return;
      const a2 = document.createElement('a'); a2.href = URL.createObjectURL(new Blob([gpx(c)], {type: 'application/gpx+xml'})); a2.download = `chase-${new Date(c.start).toISOString().slice(0, 10)}.gpx`;
      document.body.appendChild(a2); a2.click(); setTimeout(() => { URL.revokeObjectURL(a2.href); a2.remove(); }, 1000); });
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { if (!confirm('Delete this chase for good?')) return; const y = logGet(); y.past = y.past.filter(p => p.id !== b.dataset.del);
      logSet(y); if (LIVE.showPast === b.dataset.del) LIVE.showPast = null; lvLogUi(); lvLogDraw(); });
  }
  // ---- the live map card ----
  function liveStart() {
    if (LIVE.started) { if (LIVE.map) { setTimeout(() => LIVE.map.invalidateSize(), 60); lvRefresh(); } return; } LIVE.started = true;
    const box = $('chLive'), L_ON = [['radar', '📡 Radar'], ['vel', '🌀 Velocity'], ['ltg', '⚡ Lightning'], ['warn', '⚠️ Warnings'], ['watch', '🔶 Watches'], ['md', '💬 Discussions'], ['lsr', '📍 Reports'], ['sat', '🛰️ Satellite'], ['obs', '🌡️ Surface obs']];
    box.innerHTML = `<div class="simbar" id="lvLayers" style="flex-wrap:wrap">${L_ON.map(([k, t]) => `<button class="btn${LIVE.on[k] ? ' on' : ''}" data-l="${k}">${t}</button>`).join('')}</div>
      <div class="simbar" style="flex-wrap:wrap"><button class="btn" id="lvLoop">▶ Loop</button><span id="lvLoopT" style="font-weight:600"></span><button class="btn" id="lvGps">📍 Track me</button><button class="btn" id="lvFollow" style="display:none">🎯 Follow</button>
        <select id="lvSatPick" style="display:none" title="Satellite picture"><option value="auto">🛰️ Auto (visible by day)</option><option value="visible">🛰️ Visible</option><option value="infrared">🛰️ Infrared</option></select>
        <select id="lvHrs" title="Storm reports from the last…">${[1, 3, 6, 12, 24].map(h => `<option value="${h}"${h === LIVE.lsrHours ? ' selected' : ''}>Reports: last ${h} h</option>`).join('')}</select>
        <span class="muted" id="lvUpd" style="font-size:13px">Loading…</span></div>
      <div id="lvMap" style="height:min(600px,66vh);border-radius:10px;border:1px solid var(--line)"></div>
      <div class="muted" style="font-size:12px;margin-top:6px;line-height:1.6">Warnings: <b style="color:#e03131">tornado</b> · <b style="color:#f59f00">severe t-storm</b> · <b style="color:#2f9e44">flash flood</b> (dotted line = where the storm heads in the next hour) ·
        Watches: dashed <b style="color:#ff6b6b">red</b> = tornado, <b style="color:#ffd43b">yellow</b> = severe · <b style="color:#4dabf7">blue</b> = SPC discussion · Reports: <b style="color:#e03131">●</b> tornado <b style="color:#ff922b">●</b> funnel <b style="color:#40c057">●</b> hail <b style="color:#339af0">●</b> wind (white ring = last 30 min)
        <span id="lvSatNote"></span><span id="lvObsNote" style="color:#ffb347"></span><span id="lvVelNote"></span><span id="lvLtgNote"></span><br>Obs: <b style="color:#ff8787">temperature</b> over <b style="color:#69db7c">dew point</b> (°F) with wind barbs (kt). Refreshes every 2 minutes while this tab is open.</div>
      <div id="lvNear"></div><div id="lvSpc" style="margin-top:10px"></div>`;
    const map = LIVE.map = L.map('lvMap', {zoomControl: true, attributionControl: false, minZoom: 3, maxZoom: 12});
    map.fitBounds([[25, -124], [49, -67]]);
    L.tileLayer(TWMAP.base, {maxZoom: 16}).addTo(map);
    [['lvSat', 330], ['lvRadar', 360], ['lvLtg', 370], ['lvPoly', 400], ['lvWarn', 410], ['lvObs', 440], ['lvTrack', 450], ['labels', 460], ['lvLsr', 620], ['lvMe', 640]].forEach(([p, z]) => {
      map.createPane(p); map.getPane(p).style.zIndex = z; if (['lvSat', 'lvRadar', 'lvLtg', 'lvObs', 'labels', 'lvTrack'].includes(p)) map.getPane(p).style.pointerEvents = 'none'; });
    L.tileLayer(TWMAP.ref, {maxZoom: 16, pane: 'labels'}).addTo(map);
    LIVE.cv = L.canvas({pane: 'lvLsr', padding: 0.3});
    map.on('dragstart', () => { if (LIVE.follow) { LIVE.follow = false; lvBtns(); } });
    map.on('moveend', () => { if (LIVE.on.obs) lvObsLoad(); else lvObsNote(); });
    $('lvLayers').querySelectorAll('[data-l]').forEach(b => b.onclick = () => { const k = b.dataset.l; LIVE.on[k] = !LIVE.on[k]; b.classList.toggle('on', LIVE.on[k]);
      if (k === 'vel' && LIVE.on.vel && LIVE.map.getZoom() < 7) LIVE.map.setZoom(7);
      const ln = $('lvLtgNote'); if (ln) ln.textContent = LIVE.on.ltg ? ' · Lightning: strike density over the last 15 minutes (NOAA nowCOAST, from NLDN/GLD360).' : '';
      lvLayers(); lvRefresh(); });
    $('lvLoop').onclick = () => LIVE.loop ? lvLoopStop() : lvLoopStart();
    map.on('moveend', () => { if (LIVE.on.vel) lvVel(); });
    $('lvGps').onclick = () => { if (LIVE.watchId != null) { if (logGet().active) { alert('GPS stays on while a chase log is running. End the chase to stop tracking.'); return; } lvGpsStop(); } else lvGpsStart(); };
    $('lvFollow').onclick = () => { LIVE.follow = !LIVE.follow; lvBtns(); if (LIVE.follow) lvGpsDraw(); };
    $('lvSatPick').onchange = e => { LIVE.satPick = e.target.value; if (LIVE.g.sat) { LIVE.g.sat.remove(); delete LIVE.g.sat; } lvLayers(); };
    map.on('moveend', () => { if (LIVE.g.sat && LIVE.satPick === 'auto' && lvSatKind() !== LIVE.satKind) { LIVE.g.sat.remove(); delete LIVE.g.sat; lvLayers(); } });
    $('lvHrs').onchange = e => { LIVE.lsrHours = +e.target.value; LIVE.last.lsr = 0; lvRefresh(); };
    lvLayers(); lvRefresh(true); lvLogUi(); lvLogDraw();
    if (logGet().active) { lvGpsStart(); lvWake(true); }
    LIVE.timer = setInterval(() => { if (!document.body.classList.contains('tC') || document.visibilityState !== 'visible') return;
      lvRefresh(); if (LIVE.g.radar) LIVE.g.radar.setUrl(lvRadarUrl());
      if (LIVE.loop && Date.now() - LIVE.loop.frames[LIVE.loop.frames.length - 1].ms > 17 * 60e3) lvLoopStart();
      if (LIVE.vel) { LIVE.vel.t = 0; lvVel(); } if (LIVE.g.ltg && Date.now() - LIVE.ltgT > 5 * 60e3) lvLtg(true);
      if (LIVE.g.sat && Date.now() - LIVE.satT > 10 * 60e3) { LIVE.g.sat.remove(); delete LIVE.g.sat; lvLayers(); }
      if (logGet().active) lvLogStats(); }, 60e3);
  }
  window.addEventListener('tw-tab', e => { if (e.detail === 'chase') liveStart(); else if (LIVE.loop) lvLoopStop(); });
  if (document.body.classList.contains('tC')) setTimeout(liveStart, 0);

};
