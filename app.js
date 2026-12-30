'use strict';

/* =========================================================
 * 旅プラン — 候補 → 旅程タイムライン(複数案) → 費用比較
 * ========================================================= */

/* ---------- utils ---------- */
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10);
const load = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
/* 旅程や設定は必ず保存する。いっぱいなら、取り直せる検索結果・ルートの控えを消して空ける */
function storeSafe(k, v) {
  if (store(k, v)) return;
  for (const [ck, cache] of [[K.flights, flightCache], [K.routes, routeCache]]) {
    localStorage.removeItem(ck);
    for (const x in cache) delete cache[x];
    if (store(k, v)) return;
  }
  setTimeout(() => toast('⚠️ 保存できませんでした。メニュー →「データを書き出す」でバックアップを取ってください', 10000), 0);
}
const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };
const APP_VERSION = '2026.12.30-k'; // 更新したら変える(メニューに表示して、新しい版が読まれているか確認できるように)
const clone = o => JSON.parse(JSON.stringify(o));

const K = { key: 'tp.key', data: 'tp.data', settings: 'tp.settings', routes: 'tp.routes', ui: 'tp.ui', flights: 'tp.flights' };

const LEGS = {
  flight: { icon: '✈️', label: '飛行機' },
  drive:  { icon: '🚗', label: 'レンタカー・車' },
  train:  { icon: '🚆', label: '鉄道' },
  bus:    { icon: '🚌', label: 'バス' },
  other:  { icon: '📦', label: 'その他' },
};
const MODES = {
  WALK:    { icon: '🚶', label: '徒歩' },
  TRANSIT: { icon: '🚇', label: '電車・バス' },
  DRIVE:   { icon: '🚗', label: '車' },
};
const CTYPES = { stop: { icon: '📍', label: '経由地' }, spot: { icon: '●', label: 'スポット' } };
const CURS = [{ v: 'USD', l: '$ ドル' }, { v: 'JPY', l: '¥ 円' }];
const COL = { accent: '#0f766e', must: '#dc2626', gray: '#71717a', leg: '#7c3aed', stop: '#2563eb', lodge: '#0891b2' };
const WEEK = ['日', '月', '火', '水', '木', '金', '土'];

/* 主要空港(IATA, 緯度, 経度) — 経由地から最寄り空港を自動で選ぶのに使う */
const AIRPORTS = [
  ['NRT', 35.772, 140.393], ['HND', 35.549, 139.780], ['KIX', 34.432, 135.230], ['ITM', 34.786, 135.438],
  ['NGO', 34.858, 136.805], ['FUK', 33.586, 130.451], ['CTS', 42.775, 141.692], ['OKA', 26.196, 127.646],
  ['ATL', 33.641, -84.428], ['LAX', 33.942, -118.409], ['BUR', 34.201, -118.359], ['LGB', 33.818, -118.152],
  ['SNA', 33.676, -117.868], ['ONT', 34.056, -117.601], ['ORD', 41.974, -87.907], ['MDW', 41.787, -87.752],
  ['DFW', 32.900, -97.040], ['DAL', 32.847, -96.852], ['DEN', 39.856, -104.674], ['JFK', 40.641, -73.778],
  ['LGA', 40.777, -73.874], ['EWR', 40.690, -74.175], ['SFO', 37.621, -122.379], ['OAK', 37.713, -122.220],
  ['SJC', 37.364, -121.929], ['SEA', 47.450, -122.309], ['LAS', 36.084, -115.154], ['MCO', 28.431, -81.308],
  ['MIA', 25.796, -80.287], ['FLL', 26.074, -80.151], ['CLT', 35.214, -80.947], ['PHX', 33.434, -112.012],
  ['TUS', 32.116, -110.941], ['FLG', 35.139, -111.671], ['IAH', 29.990, -95.337], ['HOU', 29.645, -95.279],
  ['BOS', 42.366, -71.010], ['MSP', 44.885, -93.222], ['DTW', 42.216, -83.355], ['PHL', 39.874, -75.242],
  ['SLC', 40.790, -111.979], ['BWI', 39.177, -76.668], ['IAD', 38.953, -77.457], ['DCA', 38.851, -77.040],
  ['SAN', 32.734, -117.193], ['TPA', 27.976, -82.533], ['PDX', 45.590, -122.595], ['HNL', 21.325, -157.925],
  ['OGG', 20.899, -156.431], ['KOA', 19.739, -156.046], ['ANC', 61.174, -149.996], ['STL', 38.750, -90.375],
  ['BNA', 36.126, -86.677], ['AUS', 30.198, -97.666], ['SAT', 29.534, -98.470], ['MSY', 29.993, -90.258],
  ['ABQ', 35.040, -106.609], ['ELP', 31.807, -106.378], ['SMF', 38.695, -121.591], ['FAT', 36.776, -119.718],
  ['RNO', 39.499, -119.768], ['RDU', 35.880, -78.788], ['PIT', 40.492, -80.233], ['CLE', 41.406, -81.854],
  ['CMH', 39.998, -82.892], ['IND', 39.717, -86.294], ['MCI', 39.298, -94.714], ['OKC', 35.393, -97.601],
  ['MEM', 35.042, -89.977], ['JAX', 30.494, -81.688], ['RSW', 26.536, -81.755], ['SAV', 32.128, -81.202],
  ['CHS', 32.899, -80.041], ['MKE', 42.947, -87.897], ['BOI', 43.564, -116.223], ['JAC', 43.607, -110.738],
  ['BZN', 45.778, -111.153], ['GEG', 47.620, -117.534], ['YVR', 49.197, -123.182], ['YYZ', 43.678, -79.625],
  ['YUL', 45.471, -73.741], ['CUN', 21.037, -86.877], ['MEX', 19.436, -99.072],
];

/* ---------- state ---------- */
let apiKey = load(K.key, '');
const settings = Object.assign(
  { rate: 150, rateDate: '', rateManual: false, gas: 3.6, mpg: 30, dailyDefault: 60, flightProxy: '' },
  load(K.settings, {})
);

function newPlan(name) { return { id: uid(), name, stops: [], daily: { amount: settings.dailyDefault, cur: 'USD' } }; }
function newStop(candId, legMode = 'flight', nights = 1) {
  return {
    id: uid(), candId, nights, lodging: null, spots: [], mode: 'WALK',
    leg: { mode: legMode, date: '', cost: 0, cur: legMode === 'flight' ? 'JPY' : 'USD', note: '', flight: null },
  };
}
function defaultData() { return { v: 2, tripName: 'アメリカ旅行', candidates: [], plans: [newPlan('A案')] }; }
function migrate(d) {
  if (!d || !Array.isArray(d.candidates)) return defaultData();
  d.candidates.forEach(c => { c.type ||= 'spot'; });
  d.plans = (d.plans || []).map(p => (Array.isArray(p.stops) ? p : newPlan(p.name || 'A案')));
  if (!d.plans.length) d.plans = [newPlan('A案')];
  d.v = 2;
  return d;
}

let data = migrate(load(K.data, null));
const ui = Object.assign({ tab: 'plan', planId: null, stop: -1 }, load(K.ui, {}));
if (typeof ui.stop !== 'number') ui.stop = -1;
if (ui.tab !== 'compare') ui.tab = 'plan';

const saveData = () => storeSafe(K.data, data);
const saveSettings = () => storeSafe(K.settings, settings);
const saveUi = () => store(K.ui, ui);

function curPlan() {
  let p = data.plans.find(x => x.id === ui.planId);
  if (!p) { p = data.plans[0]; ui.planId = p.id; }
  if (ui.stop >= p.stops.length) ui.stop = -1;
  return p;
}
const candById = id => data.candidates.find(c => c.id === id);
const stopPlace = s => candById(s.candId);
const spotsOf = s => s.spots.map(candById).filter(Boolean);

/* ---------- format ---------- */
const toJPY = (amount, cur) => (cur === 'JPY' ? amount : amount * settings.rate);
const fmtJPY = n => '¥' + Math.round(n).toLocaleString('ja-JP');
const fmtUSD = n => '$' + (Math.round(n * 100) / 100).toLocaleString('en-US');
const fmtMoney = (a, cur) => (cur === 'JPY' ? fmtJPY(a) : fmtUSD(a));
const moneyFromApi = m => ({ amount: Number(m.units || 0) + (m.nanos || 0) / 1e9, cur: m.currencyCode || 'USD' });
const fmtMi = m => (m / 1609.344).toFixed(m < 16093 ? 1 : 0) + ' mi';
const fmtDur = s => {
  const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60);
  return h ? `${h}時間${m ? m + '分' : ''}` : `${m}分`;
};
const gasCost = m => (m / 1609.344) / (settings.mpg || 30) * settings.gas;
const PRICE = { PRICE_LEVEL_FREE: '無料', PRICE_LEVEL_INEXPENSIVE: '$', PRICE_LEVEL_MODERATE: '$$', PRICE_LEVEL_EXPENSIVE: '$$$', PRICE_LEVEL_VERY_EXPENSIVE: '$$$$' };
const dayNum = s => (s ? Math.round(Date.parse(s + 'T00:00:00Z') / 86400000) : null);
const fmtDate = s => {
  if (!s) return '';
  const d = new Date(s + 'T00:00:00Z');
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}(${WEEK[d.getUTCDay()]})`;
};
const hhmm = t => (t || '').slice(11, 16);
function kmBetween(a, b) {
  const R = 6371, rad = x => x * Math.PI / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function nearestAirports(pl) {
  if (!pl) return [];
  const d = AIRPORTS.map(([c, lat, lng]) => [c, kmBetween(pl, { lat, lng })]).sort((a, b) => a[1] - b[1]);
  const best = d[0][1];
  return d.filter(x => x[1] <= Math.max(best + 50, 0) && (x[1] <= 120 || x === d[0])).slice(0, 3).map(x => x[0]);
}

// 空港コードのリストに、近く(既定200km以内)の空港を足す
function withNearby(codes, km = 200) {
  const list = codes.split(',').filter(Boolean);
  const pts = list.map(c => AIRPORTS.find(a => a[0] === c)).filter(Boolean);
  const add = AIRPORTS.filter(([c, lat, lng]) => !list.includes(c) && pts.some(([, la, ln]) => kmBetween({ lat: la, lng: ln }, { lat, lng }) <= km))
    .map(a => a[0]).slice(0, 4);
  return [...list, ...add].join(',');
}

/* ---------- ダイアログの外側をクリック(タップ)したら閉じる ---------- */
document.querySelectorAll('dialog').forEach(d => {
  let downOut = false;
  const outside = e => {
    const r = d.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  // 押した場所と離した場所の両方が外側のときだけ(文字の選択などで誤って閉じないように)
  d.addEventListener('pointerdown', e => { downOut = e.target === d && outside(e); });
  d.addEventListener('click', e => {
    if (downOut && e.target === d && outside(e)) d.close('');
    downOut = false;
  });
});

/* ---------- toast ---------- */
let toastTimer;
function toast(msg, ms = 3000, action = null) {
  const t = $('#toast');
  t.textContent = msg; t.hidden = false;
  if (action) {
    const b = document.createElement('button');
    b.className = 'toast-btn'; b.textContent = action.label;
    b.onclick = () => { t.hidden = true; action.fn(); };
    t.append(b);
  }
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), ms);
}

/* =========================================================
 * Google APIs
 * ========================================================= */
async function searchPlaces(q) {
  // 地図の表示範囲を優先。取れない・広すぎるときはアメリカ本土を優先(指定しないと日本の近所が出る)
  const US = { low: { latitude: 24, longitude: -125 }, high: { latitude: 50, longitude: -66 } };
  let rect = US;
  const b = map?.getBounds();
  if (b) {
    const sw = b.getSouthWest(), ne = b.getNorthEast();
    if (sw.lng() < ne.lng() && ne.lng() - sw.lng() < 60) {
      rect = { low: { latitude: sw.lat(), longitude: sw.lng() }, high: { latitude: ne.lat(), longitude: ne.lng() } };
    }
  }
  const body = { textQuery: q, languageCode: 'ja', regionCode: 'US', maxResultCount: 8, locationBias: { rectangle: rect } };
  const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    referrerPolicy: 'no-referrer-when-downgrade', // APIキーのウェブサイト制限と照合できるよう、ページのURLを全部送る
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location,places.priceLevel,places.rating,places.types',
    },
    body: JSON.stringify(body),
  });
  const j = await res.json();
  if (!res.ok) throw new Error(j.error?.message || `HTTP ${res.status}`);
  return (j.places || []).map(p => ({
    pid: p.id,
    name: p.displayName?.text || '(名称なし)',
    addr: p.formattedAddress || '',
    lat: p.location.latitude,
    lng: p.location.longitude,
    price: p.priceLevel || '',
    rating: p.rating || 0,
    types: p.types || [],
  }));
}
const STOP_TYPES = ['locality', 'administrative_area_level_1', 'administrative_area_level_2', 'airport', 'international_airport', 'lodging', 'colloquial_area', 'sublocality', 'postal_town'];
const guessType = r => ((r.types || []).some(t => STOP_TYPES.includes(t)) ? 'stop' : 'spot');

const routeCache = load(K.routes, {});
const routeErr = {};
const routePending = {};
const routeKey = (mode, a, b, tolls) =>
  `${mode}${tolls ? '+T' : ''}|${a.lat.toFixed(5)},${a.lng.toFixed(5)}|${b.lat.toFixed(5)},${b.lng.toFixed(5)}`;

function getRoute(mode, a, b, tolls = false) {
  const k = routeKey(mode, a, b, tolls);
  if (routeCache[k]) return routeCache[k];
  if (routeErr[k]) return routeErr[k];
  if (!routePending[k] && apiKey) {
    routePending[k] = fetchRoute(mode, a, b, tolls)
      .then(r => { routeCache[k] = r; store(K.routes, routeCache); })
      .catch(e => { console.warn('route', e); routeErr[k] = { error: String(e.message || e) }; })
      .finally(() => { delete routePending[k]; scheduleRender(); });
  }
  return undefined;
}

async function fetchRoute(mode, a, b, tolls) {
  const ll = p => ({ location: { latLng: { latitude: p.lat, longitude: p.lng } } });
  const body = { origin: ll(a), destination: ll(b), travelMode: mode, languageCode: 'ja', units: 'IMPERIAL' };
  let mask = 'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline';
  if (mode === 'DRIVE' && tolls) {
    body.routingPreference = 'TRAFFIC_AWARE';
    body.extraComputations = ['TOLLS'];
    mask += ',routes.travelAdvisory.tollInfo';
  }
  if (mode === 'TRANSIT') mask += ',routes.travelAdvisory.transitFare';
  const res = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
    method: 'POST',
    referrerPolicy: 'no-referrer-when-downgrade',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': apiKey, 'X-Goog-FieldMask': mask },
    body: JSON.stringify(body),
  });
  const j = await res.json();
  if (!res.ok) throw new Error(j.error?.message || `HTTP ${res.status}`);
  const r = j.routes?.[0];
  if (!r) return { none: true };
  const out = { m: r.distanceMeters || 0, s: parseInt(r.duration, 10) || 0, poly: r.polyline?.encodedPolyline || '' };
  const toll = r.travelAdvisory?.tollInfo?.estimatedPrice?.[0];
  if (toll) out.toll = moneyFromApi(toll);
  const fare = r.travelAdvisory?.transitFare;
  if (fare) out.fare = moneyFromApi(fare);
  return out;
}

function routeText(r) {
  if (!r) return '計算中…';
  if (r.error) return 'ルートを取得できませんでした';
  if (r.none) return 'ルートが見つかりません';
  return `${fmtMi(r.m)} · ${fmtDur(r.s)}`;
}

/* 為替レート(Frankfurter / ECB、キー不要) */
async function refreshRate(force = false) {
  const today = new Date().toISOString().slice(0, 10);
  if (!force && (settings.rateManual || settings.rateDate === today)) return;
  for (const u of ['https://api.frankfurter.dev/v1/latest?base=USD&symbols=JPY', 'https://api.frankfurter.app/latest?from=USD&to=JPY']) {
    try {
      const j = await (await fetch(u)).json();
      if (j.rates?.JPY) {
        Object.assign(settings, { rate: j.rates.JPY, rateDate: j.date || today, rateManual: false });
        saveSettings(); scheduleRender();
        if (force) toast(`1ドル = ${j.rates.JPY.toFixed(2)}円 に更新しました`);
        return;
      }
    } catch {}
  }
  if (force) toast('為替レートを取得できませんでした');
}

/* =========================================================
 * フライト検索(SerpApi Google Flights、Cloudflare Worker経由)
 * ========================================================= */
const CLASSES = { 1: 'エコノミー', 2: 'プレエコ', 3: 'ビジネス', 4: 'ファースト' };
const CLS_SHORT = { 1: 'エコ', 2: 'プレエコ', 3: 'ビジ', 4: 'ファ' };
function clsFromText(t) {
  t = String(t || '').toLowerCase();
  if (!t) return null;
  if (/premium|プレミアム/.test(t)) return 2;
  if (/first|ファースト/.test(t)) return 4;
  if (/business|ビジネス/.test(t)) return 3;
  if (/economy|エコノミー/.test(t)) return 1;
  return null;
}
const normNum = s => String(s || '').replace(/\s/g, '').toUpperCase();
const FLIGHT_SORTS = { price: '安い順', dur: '所要時間が短い順', stops: '乗り継ぎが少ない順', dep: '出発が早い順', arr: '到着が早い順' };

// アライアンス(加盟は変わることがあるので目安。検索時はGoogle側の絞り込みも併用)
const ALLIANCES = { STAR_ALLIANCE: 'スターアライアンス', ONEWORLD: 'ワンワールド', SKYTEAM: 'スカイチーム' };
const ALLIANCE_MEMBERS = {
  STAR_ALLIANCE: 'A3 AC CA AI NZ NH OZ OS AV SN CM OU MS ET BR LO LH ZH SQ SA LX TP TG TK UA',
  ONEWORLD: 'AA AS BA CX AY IB JL MH QF QR AT RJ UL FJ WY',
  SKYTEAM: 'AR AM UX AF CI MU DL GA KQ KL KE ME SV RO VN VS MF SK',
};
const ALLIANCE_OF = {};
for (const [a, list] of Object.entries(ALLIANCE_MEMBERS)) list.split(' ').forEach(c => (ALLIANCE_OF[c] = a));
const allianceOf = flightNo => ALLIANCE_OF[normNum(flightNo).slice(0, 2)] || '';
// アライアンスのバッジ(公式ロゴではなく、色分けした目印)
const ALLIANCE_BADGE = { STAR_ALLIANCE: ['★', 'スター'], ONEWORLD: ['◎', 'ワンワールド'], SKYTEAM: ['◆', 'スカイチーム'] };
function allianceBadges(f) {
  const as = [...new Set((f.segs || []).map(s => allianceOf(s.num) || 'NONE'))];
  if (as.length === 1 && as[0] === 'NONE') return '';
  return `<div class="al-badges">${as.map(a => a === 'NONE'
    ? '<span class="al al-none">アライアンスなし含む</span>'
    : `<span class="al al-${a.toLowerCase()}">${ALLIANCE_BADGE[a][0]} ${ALLIANCE_BADGE[a][1]}</span>`).join('')}</div>`;
}

// Google側の結果で、区間によってクラスが違う(例: プレエコで検索したが国内線区間だけエコノミー)
function mixedNote(f) {
  const segs = f.segs || [];
  const cs = segs.map(s => s.cls).filter(Boolean);
  if (segs.length < 2 || new Set(cs).size < 2) return '';
  return 'クラス混在: ' + segs.map(s => `${s.from}→${s.to} ${CLASSES[s.cls] || s.clsText || '?'}`).join(' / ');
}

// 便の行程の詳細(区間・乗り継ぎ・機材など)
function flightDetailHTML(f, { showCls = true } = {}) {
  const segs = f.segs || [];
  if (!segs.length) return '<p class="sub">この便は詳しい行程が保存されていません。もう一度「便を変える」で選び直すと見られます。</p>';
  const day0 = segs[0].dep.slice(0, 10);
  const t = s => `${hhmm(s)}${s.slice(0, 10) !== day0 ? `<small>(${fmtDate(s.slice(0, 10))})</small>` : ''}`;
  const rows = segs.map((s, n) => {
    const cls = f.segCls ? CLASSES[f.segCls[n]] : showCls ? (CLASSES[s.cls] || s.clsText) : '';
    const facts = [s.plane, cls, s.legroom && `足元 ${s.legroom}`].filter(Boolean);
    const lay = f.lay[n];
    return `
      <li class="itin-seg">
        <div class="itin-pt"><b>${t(s.dep)}</b><span>${esc(s.from)}</span><span class="sub">${esc(s.fromName)}</span></div>
        <div class="itin-fly">
          ${s.logo ? `<img src="${esc(s.logo)}" alt="" width="20" height="20" loading="lazy">` : ''}
          <div>
            <div>${esc(`${s.airline} ${s.num}`)} · ${fmtDur(s.mins * 60)}${s.overnight ? ' · 夜行便' : ''}</div>
            ${facts.length ? `<div class="sub">${esc(facts.join(' · '))}</div>` : ''}
            ${s.ext.length ? `<div class="itin-ext">${s.ext.map(x => `<span>${esc(x)}</span>`).join('')}</div>` : ''}
            ${s.delayed ? '<div class="warn-txt">⚠️ 30分以上遅れることが多い便</div>' : ''}
          </div>
        </div>
        <div class="itin-pt"><b>${t(s.arr)}</b><span>${esc(s.to)}</span><span class="sub">${esc(s.toName)}</span></div>
      </li>
      ${n < segs.length - 1 && lay ? `<li class="itin-lay">🔁 ${esc(lay.name || lay.id)} で乗り継ぎ ${fmtDur(lay.mins * 60)}${lay.overnight ? '(夜越し)' : ''}${lay.self ? '・自分で乗り継ぎ(荷物を受け取って預け直し)' : ''}${lay.mins < 60 ? ' ⚠️ 短め' : ''}</li>` : ''}`;
  }).join('');
  const foot = [`所要 ${fmtDur(f.mins * 60)}`, f.co2 ? `CO₂ 約${Math.round(f.co2 / 1000)}kg` : '', ...(f.notes || [])].filter(Boolean);
  return `<ol class="itin">${rows}</ol><p class="sub">${esc(foot.join(' · '))}</p>`;
}
function openFlightDetail(L) {
  const dlg = $('#flightDlg');
  dlg.innerHTML = `<div class="sheet-head"><h3>✈️ 便の行程</h3><button class="icon-btn" data-fl="close" aria-label="閉じる">✕</button></div>
    <p class="sub">${esc(flightSummary(L))}${L.cost ? ' · ' + fmtMoney(num(L.cost), L.cur) : ''}</p>
    ${flightDetailHTML(L.flight)}`;
  dlg.onclick = e => { if (e.target.closest('[data-fl="close"]')) dlg.close(); };
  dlg.showModal();
}
/* =========================================================
 * ホテル検索(SerpApi Google Hotels、Cloudflare Worker経由)
 * ========================================================= */
const addDaysISO = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const HOTEL_SORTS = { price: '安い順', rating: '評価が高い順', reviews: '口コミが多い順', dist: '近い順', cls: 'ランクが高い順' };
const HOTEL_SERVER_SORT = { price: 3, rating: 8, reviews: 13 };

function openHotelSearch(p, i) {
  dateCtx = { p, i };
  const dlg = $('#flightDlg');
  const s = p.stops[i], pl = stopPlace(s), n = nightsOf(p, i);
  const cin0 = (i > 0 && s.leg.date) || '';
  const cout0 = p.stops[i + 1]?.leg.date || (cin0 && n.n ? addDaysISO(cin0, n.n) : '');
  const hc = Object.assign({ maxPrice: 0, rating: '', classes: [], freeCancel: false, sort: 'price', km: 0 }, settings.hotelCond);
  const st = { list: [], next: '', params: null, sort: hc.sort, km: hc.km, nights: 0 };
  const condOn = !!(hc.maxPrice || hc.rating || hc.classes.length || hc.freeCancel || hc.km);

  dlg.innerHTML = `
    <div class="sheet-head"><h3>🛏 ${esc(pl?.name || '')} のホテル</h3><button class="icon-btn" data-fl="close" aria-label="閉じる">✕</button></div>
    <form class="fl-form" id="htForm">
      <label class="f"><span>エリア・キーワード</span><input name="q" value="${esc(pl?.name || '')}" autocomplete="off" placeholder="例: Phoenix downtown"></label>
      <div class="f-row2">
        <label class="f"><span>チェックイン</span><input type="date" name="cin" value="${esc(cin0)}"></label>
        <label class="f"><span>チェックアウト</span><input type="date" name="cout" value="${esc(cout0)}"></label>
      </div>
      <details class="fl-cond" ${condOn ? 'open' : ''}><summary>条件をしぼる${condOn ? '(設定あり)' : ''}</summary>
        <div class="f"><span>1泊の予算の上限</span>
          <div class="range"><input type="number" name="maxPrice" value="${hc.maxPrice || ''}" min="0" step="1000" inputmode="numeric" placeholder="上限なし" style="width:9em"> 円まで</div></div>
        <label class="f"><span>評価</span><select name="rating">
          ${[['', '指定なし'], ['7', '3.5以上'], ['8', '4.0以上'], ['9', '4.5以上']].map(([v, l]) => `<option value="${v}" ${hc.rating === v ? 'selected' : ''}>${l}</option>`).join('')}
        </select></label>
        <div class="f"><span>ホテルのランク(複数選べます)</span>
          <div class="cls-pick">${[2, 3, 4, 5].map(c => `<label><input type="checkbox" name="hcls" value="${c}" ${hc.classes.includes(c) ? 'checked' : ''}><span>${c}つ星</span></label>`).join('')}</div></div>
        <label class="f"><span>${esc(pl?.name || '経由地')}からの距離</span><select name="km">
          ${[[0, '指定なし'], [1, '1km以内'], [3, '3km以内'], [5, '5km以内'], [10, '10km以内'], [30, '30km以内']].map(([v, l]) => `<option value="${v}" ${hc.km === v ? 'selected' : ''}>${l}</option>`).join('')}
        </select></label>
        <label class="f check"><input type="checkbox" name="freeCancel" ${hc.freeCancel ? 'checked' : ''}><span>無料キャンセルできる所だけ</span></label>
      </details>
      <div class="btn-row">
        <button class="primary" type="submit">検索 <small>(検索1回分)</small></button>
        <a class="text-btn" id="ghLink" target="_blank" rel="noopener" href="#">Google Hotelsで開く ↗</a>
      </div>
    </form>
    <p class="sub" id="htStatus">${settings.flightProxy ? '' : '⚠️ アプリ内で検索するには、メニュー →「設定」で中継URLを入れてください。'}</p>
    <ul class="fl-results ht-results" id="htResults"></ul>`;

  const form = $('#htForm', dlg);
  const status = m => ($('#htStatus', dlg).textContent = m);
  const ghUrl = () => `https://www.google.com/travel/hotels?hl=ja&curr=JPY&q=${encodeURIComponent(form.q.value.trim())}${form.cin.value ? `&dates=${form.cin.value},${form.cout.value}` : ''}`;
  const syncLink = () => ($('#ghLink', dlg).href = ghUrl());
  form.addEventListener('input', syncLink); syncLink();

  const hotelTotal = h => h.total ?? (h.night != null ? h.night * Math.max(1, st.nights) : null);
  const distKm = h => (pl && h.lat != null ? kmBetween(pl, { lat: h.lat, lng: h.lng }) : null);
  const render = () => {
    let list = st.list.slice();
    if (st.km) list = list.filter(h => { const d = distKm(h); return d == null || d <= st.km; });
    if (hc.maxPrice) list = list.filter(h => h.night == null || h.night <= hc.maxPrice);
    const inf = (v, d = Infinity) => (v == null || v === 0 ? d : v);
    const key = {
      price: h => inf(h.night),
      rating: h => -h.rating,
      reviews: h => -h.reviews,
      dist: h => distKm(h) ?? Infinity,
      cls: h => -h.cls,
    }[st.sort];
    list.sort((a, b) => (key(a) - key(b)) || (inf(a.night) - inf(b.night)));
    const lo = Math.min(...list.map(h => inf(h.night)));
    $('#htResults', dlg).innerHTML = (list.length > 1 ? `<li class="sort-bar"><label>並べ替え <select name="htSort">${Object.entries(HOTEL_SORTS).map(([v, l]) =>
      `<option value="${v}" ${st.sort === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label></li>` : '')
      + list.map(h => {
        const k = st.list.indexOf(h);
        const d = distKm(h);
        const meta = [h.cls ? '★'.repeat(h.cls) : '', h.rating ? `評価 ${h.rating}${h.reviews ? `(${h.reviews.toLocaleString()}件)` : ''}` : '', d != null ? `${d < 10 ? d.toFixed(1) : Math.round(d)}km` : '', h.type === 'vacation rental' ? '貸別荘・民泊' : ''].filter(Boolean);
        return `<li class="multi ht-item">
          <div class="fl-main">
            ${h.img ? `<img class="ht-img" src="${esc(h.img)}" alt="" width="64" height="64" loading="lazy">` : '<span class="kind">🛏</span>'}
            <div class="info">
              <div class="name">${esc(h.name)}</div>
              <div class="meta">${esc(meta.join(' · '))}</div>
              ${h.amenities.length ? `<div class="itin-ext">${h.amenities.slice(0, 4).map(a => `<span>${esc(a)}</span>`).join('')}</div>` : ''}
            </div>
            ${h.night != null
              ? `<button type="button" class="rule-pick ${h.night === lo ? 'lowest' : ''}" data-hpick="${k}">${fmtJPY(hotelTotal(h))}<small>${st.nights}泊の合計 · これにする</small></button>`
              : `<button type="button" class="chip-btn" data-hpick="${k}">価格不明 · これにする</button>`}
          </div>
          <details class="itin-box"><summary>詳細</summary>
            <div class="ht-detail">
              ${h.total != null && st.nights ? `<div>合計 <b>${fmtJPY(h.total)}</b>(${st.nights}泊) · 1泊あたり ${fmtJPY(h.night ?? h.total / st.nights)}${h.nightNoTax != null && h.nightNoTax !== h.night ? ` · 税・手数料抜きは1泊 ${fmtJPY(h.nightNoTax)}` : ''}</div>` : ''}
              ${h.checkIn || h.checkOut ? `<div class="sub">チェックイン ${esc(h.checkIn || '—')} / チェックアウト ${esc(h.checkOut || '—')}</div>` : ''}
              ${h.prices.length ? `<div class="ht-prices">${h.prices.map(x => `<span>${esc(x.source)} <b>${fmtJPY(x.night)}</b></span>`).join('')}</div>` : ''}
              ${h.amenities.length > 4 ? `<div class="itin-ext">${h.amenities.slice(4).map(a => `<span>${esc(a)}</span>`).join('')}</div>` : ''}
              ${h.desc ? `<div class="sub">${esc(h.desc)}</div>` : ''}
              ${h.link ? `<a class="text-btn" href="${esc(h.link)}" target="_blank" rel="noopener">ホテルのサイト ↗</a>` : ''}
            </div>
          </details>
        </li>`;
      }).join('')
      + (st.next ? '<li class="sort-bar"><button type="button" class="chip-btn" data-hmore>もっと見る(検索1回分)</button></li>' : '');
  };

  const run = async more => {
    status('検索中…');
    try {
      const j = await hotelApi(more ? { ...st.params, next_page_token: st.next } : st.params);
      st.list = more ? [...st.list, ...j.properties] : j.properties;
      st.next = j.next;
      const hidden = st.list.length;
      render();
      const shown = $('#htResults', dlg).querySelectorAll('.ht-item').length;
      status(shown ? `${shown}件${hidden > shown ? `(条件に合わない${hidden - shown}件を除外)` : ''} · 価格は全泊の合計・税込みの目安` : '条件に合うホテルが見つかりませんでした。条件やキーワードを変えてみてください。');
    } catch (err) {
      status('検索できませんでした: ' + err.message);
    }
  };

  form.addEventListener('submit', e => {
    e.preventDefault();
    const q = form.q.value.trim(), cin = form.cin.value, cout = form.cout.value;
    if (!q || !cin || !cout) { status('エリア・チェックイン・チェックアウトを入れてください'); return; }
    if (cout <= cin) { status('チェックアウトはチェックインより後の日にしてください'); return; }
    Object.assign(hc, {
      maxPrice: num(form.maxPrice.value), rating: form.rating.value,
      classes: [...form.querySelectorAll('[name="hcls"]:checked')].map(x => +x.value),
      freeCancel: form.freeCancel.checked, km: +form.km.value,
    });
    st.km = hc.km;
    settings.hotelCond = { ...hc, sort: st.sort }; saveSettings();
    st.nights = Math.round((new Date(cout) - new Date(cin)) / 864e5);
    st.params = {
      q, check_in_date: cin, check_out_date: cout,
      ...(HOTEL_SERVER_SORT[st.sort] ? { sort_by: HOTEL_SERVER_SORT[st.sort] } : {}),
      ...(hc.maxPrice ? { max_price: hc.maxPrice } : {}),
      ...(hc.rating ? { rating: hc.rating } : {}),
      ...(hc.classes.length ? { hotel_class: hc.classes.join(',') } : {}),
      ...(hc.freeCancel ? { free_cancellation: 'true' } : {}),
    };
    $('#htResults', dlg).innerHTML = '';
    run(false);
  });

  dlg.onchange = e => {
    if (e.target.name !== 'htSort') return;
    st.sort = e.target.value; settings.hotelCond = { ...hc, sort: st.sort }; saveSettings();
    render();
  };
  dlg.onclick = e => {
    if (e.target.closest('[data-fl="close"]')) { dlg.close(); return; }
    if (e.target.closest('[data-hmore]')) { run(true); return; }
    const b = e.target.closest('[data-hpick]');
    if (!b) return;
    const h = st.list[+b.dataset.hpick];
    const note = [h.cls ? `${h.cls}つ星` : '', h.rating ? `評価${h.rating}` : ''].filter(Boolean).join('・');
    dlg.close();
    placeHotel(p, i, { name: h.name, lat: h.lat, lng: h.lng }, {
      cost: hotelTotal(h) ?? 0, cur: 'JPY', sum: true, note,
      hotel: { link: h.link, img: h.img, rating: h.rating, reviews: h.reviews, cls: h.cls, total: h.total, cin: st.params.check_in_date, cout: st.params.check_out_date },
    }, st.params.check_in_date, st.params.check_out_date);
  };
  dlg.showModal();
}

/* =========================================================
 * 日程の最適化(いちばん安い日程を探す)
 *  1. 飛行機の区間ごとに、Google Flightsの価格カレンダーを1回ずつ取得(1区間=検索1回)
 *  2. 出発日 × 各経由地の泊数 のすべての組み合わせを端末の中で計算(検索なし)
 *  3. (任意)上位の日程だけ、まとめ買い(周遊)の実際の価格を確認
 * ========================================================= */
const calendarApi = params => serpApi({ engine: 'google_flights_calendar', ...params }, j => ({
  proxy_version: j.proxy_version,
  prices: (j.prices || []).filter(x => x.price != null).map(x => ({ d: x.outbound_date, p: x.price, low: !!x.low_price })),
}));
const STOPS_OPTS = [['0', '指定なし'], ['1', '直行のみ'], ['2', '乗り継ぎ1回まで'], ['3', '乗り継ぎ2回まで']];
const dayDiff = (a, b) => Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 864e5);

function openOptimizer(p) {
  dateCtx = { p, i: 1 };
  const dlg = $('#flightDlg');
  const last = p.stops.length - 1;
  const flights = p.stops.map((s, k) => k).filter(k => k > 0 && p.stops[k].leg.mode === 'flight');
  if (p.stops.length < 2) { toast('旅程に経由地を2つ以上入れてください'); return; }
  if (!flights.length) { toast('飛行機の区間がありません。区間の移動手段を「飛行機」にしてください'); return; }
  const name = k => stopPlace(p.stops[k])?.name || '';
  const legName = k => `${name(k - 1)} → ${name(k)}`;

  // 前回の設定(この案ごと)
  const d1 = p.stops[1]?.leg.date || '';
  const o = Object.assign({
    start: d1, end: p.stops[last].leg.date || '', minDays: 0, maxDays: 0, lodge: 15000,
    stops: '0', alliances: [], verify: 3, nights: {}, cls: {}, codes: {},
    pair: flights.length >= 2 && flights[0] === 1 && flights[flights.length - 1] === last ? `${flights[0]}-${flights[flights.length - 1]}` : '',
  }, p.opt);
  const mid = p.stops.map((s, k) => k).filter(k => k > 0 && k < last);
  mid.forEach(k => {
    const s = p.stops[k];
    if (!o.nights[s.id]) { const n = nightsOf(p, k).n || autoNights(p, k).n || 1; o.nights[s.id] = [Math.max(0, n - 1), n + 1]; }
  });
  const pairs = [];
  for (let x = 0; x < flights.length; x++) for (let y = x + 1; y < flights.length; y++) pairs.push(`${flights[x]}-${flights[y]}`);

  dlg.innerHTML = `
    <div class="sheet-head"><h3>📅 いちばん安い日程を探す</h3><button class="icon-btn" data-fl="close" aria-label="閉じる">✕</button></div>
    <p class="sub">期間と泊数の幅を決めると、出発日と各地の泊数のすべての組み合わせから、費用が安い順に並べます。</p>
    <form class="fl-form" id="opForm">
      <div class="f-row2">
        <label class="f"><span>出発できる最初の日</span><input type="date" name="start" value="${esc(o.start)}"></label>
        <label class="f"><span>帰ってくる最後の日</span><input type="date" name="end" value="${esc(o.end)}"></label>
      </div>
      <div class="f"><span>旅行の日数(空欄なら制限なし)</span>
        <div class="range"><input type="number" name="minDays" value="${o.minDays || ''}" min="1" inputmode="numeric" placeholder="—"> 日 〜
        <input type="number" name="maxDays" value="${o.maxDays || ''}" min="1" inputmode="numeric" placeholder="—"> 日</div></div>

      <h4 class="op-h">経由地の泊数の幅</h4>
      ${mid.map(k => { const s = p.stops[k], [a, b] = o.nights[s.id]; return `
        <div class="op-row"><span class="op-name"><span class="num stop">${k + 1}</span>${esc(name(k))}</span>
          <span class="range"><input type="number" name="nmin-${s.id}" value="${a}" min="0" inputmode="numeric"> 〜 <input type="number" name="nmax-${s.id}" value="${b}" min="0" inputmode="numeric"> 泊</span></div>`; }).join('')}
      <div class="f"><span>宿をまだ決めていない経由地の宿代の目安(1泊)</span>
        <div class="range"><input type="number" name="lodge" value="${o.lodge}" min="0" step="1000" inputmode="numeric" style="width:9em"> 円</div></div>

      <h4 class="op-h">飛行機の区間</h4>
      ${flights.map(k => { const c = legCodes(p, k); const cc = o.codes[p.stops[k].id] || c; return `
        <div class="op-leg">
          <div class="op-name">✈️ ${esc(legName(k))}</div>
          <div class="op-leg-f">
            <input name="from-${k}" value="${esc(cc.from)}" autocapitalize="characters" aria-label="出発空港">→
            <input name="to-${k}" value="${esc(cc.to)}" autocapitalize="characters" aria-label="到着空港">
            <select name="cls-${k}" aria-label="座席クラス">${Object.entries(CLASSES).map(([v, l]) => `<option value="${v}" ${+(o.cls[p.stops[k].id] || 1) === +v ? 'selected' : ''}>${l}</option>`).join('')}</select>
          </div>
        </div>`; }).join('')}
      <label class="f"><span>乗り継ぎ</span><select name="stops">${STOPS_OPTS.map(([v, l]) => `<option value="${v}" ${o.stops === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <div class="f"><span>アライアンス(指定なしなら全社)</span>
        <div class="cls-pick">${Object.entries(ALLIANCES).map(([v, n]) => `<label><input type="checkbox" name="alliance" value="${v}" ${o.alliances.includes(v) ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></div>
      ${pairs.length ? `<label class="f"><span>1枚で買う区間(オープンジョー・周遊)</span><select name="pair">
        <option value="">なし(それぞれ片道で買う)</option>
        ${pairs.map(v => { const [a, b] = v.split('-').map(Number); return `<option value="${v}" ${o.pair === v ? 'selected' : ''}>${esc(legName(a))} + ${esc(legName(b))}</option>`; }).join('')}
      </select></label>
      <label class="f"><span>上位の日程を、1枚で買った場合の実際の価格で確かめる</span><select name="verify">
        ${[[0, 'しない'], [3, '上位3つ'], [5, '上位5つ']].map(([v, l]) => `<option value="${v}" ${+o.verify === v ? 'selected' : ''}>${l}</option>`).join('')}
      </select></label>` : ''}
      <div class="btn-row"><button class="primary" type="submit">探す <small id="opCount"></small></button></div>
    </form>
    <p class="sub" id="opStatus">${settings.flightProxy ? '' : '⚠️ メニュー →「設定」で検索の中継URLを入れてください。'}</p>
    <div id="opResults"></div>`;

  const form = $('#opForm', dlg);
  const status = m => ($('#opStatus', dlg).textContent = m);
  const count = () => {
    const pair = form.pair?.value, v = pair ? +form.verify.value : 0;
    $('#opCount', dlg).textContent = `(検索 約${flights.length + v}回分)`;
  };
  form.addEventListener('input', count); form.addEventListener('change', count); count();

  let st = null; // 計算結果

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const start = form.start.value, end = form.end.value;
    if (!start || !end || end <= start) { status('出発できる最初の日と、帰ってくる最後の日を入れてください'); return; }
    // 入力を読む
    const cfg = {
      start, end, minDays: num(form.minDays.value), maxDays: num(form.maxDays.value), lodge: num(form.lodge.value),
      stops: form.stops.value, alliances: [...form.querySelectorAll('[name="alliance"]:checked')].map(x => x.value),
      pair: form.pair?.value || '', verify: form.pair ? +form.verify.value : 0, nights: {}, cls: {}, codes: {},
    };
    for (const k of mid) {
      const id = p.stops[k].id;
      let a = Math.round(num(form[`nmin-${id}`].value)), b = Math.round(num(form[`nmax-${id}`].value));
      if (b < a) [a, b] = [b, a];
      cfg.nights[id] = [a, b];
    }
    for (const k of flights) {
      const id = p.stops[k].id;
      cfg.cls[id] = +form[`cls-${k}`].value;
      cfg.codes[id] = { from: form[`from-${k}`].value.trim().toUpperCase().replace(/\s/g, ''), to: form[`to-${k}`].value.trim().toUpperCase().replace(/\s/g, '') };
      if (!cfg.codes[id].from || !cfg.codes[id].to) { status(`${legName(k)} の空港コードを入れてください`); return; }
    }
    p.opt = cfg; saveData();

    // 各区間が何日になりうるか(出発日からの日数の幅)
    const minN = mid.map(k => cfg.nights[p.stops[k].id][0]), maxN = mid.map(k => cfg.nights[p.stops[k].id][1]);
    const off = k => { let lo = 0, hi = 0; for (let j = 1; j < k; j++) { lo += minN[j - 1]; hi += maxN[j - 1]; } return [lo, hi]; };
    const span = off(last)[0];
    const lastStart = addDaysISO(end, -span);
    if (lastStart < start) { status('期間が短すぎます。泊数の下限の合計が、期間に収まりません'); return; }
    const range = k => { const [lo, hi] = off(k); const a = addDaysISO(start, lo); let b = addDaysISO(start, hi + dayDiff(start, lastStart)); if (b > end) b = end; return [a, b]; };

    // 1. 価格カレンダー
    status(`価格カレンダーを取得中…(${flights.length}区間)`);
    $('#opResults', dlg).innerHTML = '';
    const cal = {};
    const extra = { ...(cfg.stops !== '0' ? { stops: cfg.stops } : {}), ...(cfg.alliances.length ? { include_airlines: cfg.alliances.join(',') } : {}) };
    const errs = [];
    await Promise.all(flights.map(async k => {
      const id = p.stops[k].id, [a, b] = range(k), c = cfg.codes[id];
      const q = { type: 2, date_range_start: a, date_range_end: b, travel_class: cfg.cls[id], ...extra };
      try {
        let j;
        try { j = await calendarApi({ ...q, departure_id: c.from, arrival_id: c.to }); }
        catch (err) { // 複数空港を受け付けない場合は、最初の空港だけで
          if (!c.from.includes(',') && !c.to.includes(',')) throw err;
          j = await calendarApi({ ...q, departure_id: c.from.split(',')[0], arrival_id: c.to.split(',')[0] });
        }
        cal[k] = new Map(j.prices.map(x => [x.d, x.p]));
        cal[k].range = [a, b]; cal[k].list = j.prices;
      } catch (err) { errs.push(`${legName(k)}: ${err.message}`); }
    }));
    if (errs.length) { status('価格を取得できませんでした: ' + errs.join(' / ')); return; }

    // 2. すべての組み合わせ
    const dailyJPY = toJPY(num(p.daily?.amount), p.daily?.cur || 'USD');
    const lodgeJPY = mid.map(k => (p.stops[k].lodging ? toJPY(lodgingTotal(p, k), p.stops[k].lodging.cur) / (nightsOf(p, k).n || 1) : cfg.lodge));
    const results = [];
    let tried = 0;
    const ns = new Array(mid.length).fill(0);
    const evalAt = d0 => {
      // 区間ごとの日付
      const dates = { 1: d0 };
      let cur = d0;
      for (let k = 2; k <= last; k++) { cur = addDaysISO(cur, ns[k - 2]); dates[k] = cur; }
      if (dates[last] > end) return;
      const days = dayDiff(d0, dates[last]) + 1;
      if (cfg.minDays && days < cfg.minDays) return;
      if (cfg.maxDays && days > cfg.maxDays) return;
      tried++;
      let fl = 0;
      const fp = {};
      for (const k of flights) { const v = cal[k].get(dates[k]); if (v == null) return; fp[k] = v; fl += v; }
      const lodging = ns.reduce((s, n, j) => s + n * lodgeJPY[j], 0);
      const daily = dailyJPY * days;
      results.push({ dates, nights: ns.slice(), days, fp, flight: fl, lodging, daily, total: fl + lodging + daily });
    };
    const rec = j => {
      if (j === mid.length) {
        for (let d = start; d <= lastStart; d = addDaysISO(d, 1)) evalAt(d);
        return;
      }
      for (let n = minN[j]; n <= maxN[j]; n++) { ns[j] = n; rec(j + 1); }
    };
    rec(0);
    results.sort((a, b) => a.total - b.total);
    if (!results.length) { status(`条件に合う日程が見つかりませんでした(${tried}通りを確認)。期間・日数・泊数の幅を広げてみてください`); return; }
    st = { cfg, results: results.slice(0, 10), tried, cal, all: results.length };
    draw();

    // 3. 上位を、1枚で買った場合の実際の価格で確認
    if (cfg.pair && cfg.verify) {
      const [a, b] = cfg.pair.split('-').map(Number);
      const ia = p.stops[a].id, ib = p.stops[b].id;
      const seen = new Map();
      for (const r of results) {
        if (seen.size >= cfg.verify) break;
        const key = r.dates[a] + '|' + r.dates[b];
        if (!seen.has(key)) seen.set(key, r);
      }
      status(`上位の日程を1枚で買った場合の価格で確認中…(検索${seen.size}回分)`);
      const legs = [[a, ia], [b, ib]];
      await Promise.all([...seen.keys()].map(async key => {
        const [da, db] = key.split('|');
        try {
          const j = await flightApi({
            type: 3, travel_class: cfg.cls[ia], ...extra,
            multi_city_json: JSON.stringify(legs.map(([k, id], n) => ({ departure_id: cfg.codes[id].from, arrival_id: cfg.codes[id].to, date: n ? db : da }))),
          });
          const ps = [...(j.best_flights || []), ...(j.other_flights || [])].map(x => x.price).filter(x => x != null);
          seen.set(key, ps.length ? Math.min(...ps) : null);
        } catch { seen.set(key, undefined); }
      }));
      // 確認できた日程は、片道の合計と比べて安いほうを使う
      for (const r of results) {
        const v = seen.get(r.dates[a] + '|' + r.dates[b]);
        if (typeof v !== 'number') continue;
        r.bundle = { price: v, oneway: r.fp[a] + r.fp[b], a, b };
        if (v < r.bundle.oneway) { r.flight += v - r.bundle.oneway; r.total += v - r.bundle.oneway; }
      }
      results.sort((x, y) => x.total - y.total);
      st.results = results.slice(0, 10);
      draw();
    }
  });

  const draw = () => {
    const { results, tried, cal, cfg, all } = st;
    const best = results[0].total;
    status(`${tried.toLocaleString()}通りの日程を比べました(条件に合う${all.toLocaleString()}通り)。上から安い順です`);
    const strip = k => {
      const c = cal[k], lo = Math.min(...c.list.map(x => x.p)), hi = Math.max(...c.list.map(x => x.p));
      const pick = results[0].dates[k];
      return `<div class="op-cal"><div class="op-name">✈️ ${esc(legName(k))} <small>${fmtJPY(lo)}〜${fmtJPY(hi)}</small></div>
        <div class="cal-bars">${c.list.map(x => `<span class="${x.d === pick ? 'pick' : ''} ${x.p === lo ? 'low' : ''}" style="--h:${hi > lo ? 20 + 80 * (x.p - lo) / (hi - lo) : 50}%" title="${esc(fmtDate(x.d))} ${fmtJPY(x.p)}"><i></i><small>${+x.d.slice(8)}</small></span>`).join('')}</div></div>`;
    };
    $('#opResults', dlg).innerHTML = `
      <ol class="op-list">${results.map((r, n) => `
        <li>
          <div class="op-top">
            <span class="op-rank">${n + 1}</span>
            <div class="info">
              <div class="name">${esc(fmtDate(r.dates[1]))} 出発 · ${r.days}日間</div>
              <div class="meta">✈️ ${fmtJPY(r.flight)} · 🛏 ${fmtJPY(r.lodging)} · 🍔 ${fmtJPY(r.daily)}${r.bundle ? ` · ${r.bundle.price < r.bundle.oneway ? `<b class="lv-low">1枚で買うと${fmtJPY(r.bundle.oneway - r.bundle.price)}安い(確認済み)</b>` : '片道で買うほうが安い(確認済み)'}` : ''}</div>
            </div>
            <div class="op-total"><b>${fmtJPY(r.total)}</b>${n ? `<small>+${fmtJPY(r.total - best)}</small>` : '<small class="lv-low">最安</small>'}</div>
          </div>
          <div class="op-chain">${p.stops.map((s, k) => {
            const parts = [];
            if (k > 0) {
              const L = s.leg, m = LEGS[L.mode] || LEGS.other;
              parts.push(`<span class="op-leg-chip ${L.mode === 'flight' ? 'fl' : ''}">${esc(fmtDate(r.dates[k]))} ${m.icon}${L.mode === 'flight' ? ' ' + fmtJPY(r.fp[k]) : ''}</span>`);
            }
            const mi = mid.indexOf(k);
            parts.push(`<span class="op-stop">${esc(name(k))}${mi >= 0 ? ` <b>${r.nights[mi]}泊</b>` : ''}</span>`);
            return parts.join('');
          }).join('<span class="op-arrow">›</span>')}</div>
          <button type="button" class="chip-btn" data-opuse="${n}">この日程にする</button>
        </li>`).join('')}</ol>
      <h4 class="op-h">区間ごとの価格カレンダー(1位の日程の日を強調)</h4>
      ${flights.map(strip).join('')}
      <p class="sub">※ 価格はGoogle Flightsのカレンダーの目安(片道・1人)です。実際の便は「この日程にする」のあと、各区間の「便を探す」で選んでください。陸路やスポットなど、日程で変わらない費用は比較に含めていません。</p>`;
  };

  dlg.onchange = null;
  dlg.onclick = e => {
    if (e.target.closest('[data-fl="close"]')) { dlg.close(); return; }
    const b = e.target.closest('[data-opuse]');
    if (!b || !st) return;
    const r = st.results[+b.dataset.opuse], cfg = st.cfg;
    // 日付が変わる飛行機の区間は、選んでいた便を外して、カレンダーの価格を目安として入れる
    const changed = k => p.stops[k].leg.mode === 'flight' && (p.stops[k].leg.date !== r.dates[k] || !p.stops[k].leg.flight);
    // 泊数が変わる宿は、合計を泊数に合わせた目安にする
    mid.forEach((k, j) => {
      const l = p.stops[k].lodging, was = nightsOf(p, k).n;
      if (!l) return;
      fixLodgingTotal(p, k);
      if (was && was !== r.nights[j]) l.cost = Math.round(l.cost / was * r.nights[j] * 100) / 100;
    });
    for (let k = 1; k <= last; k++) if (changed(k)) unbundle(p, p.stops[k].leg);
    for (let k = 1; k <= last; k++) {
      const L = p.stops[k].leg, d = r.dates[k];
      if (L.mode === 'flight') {
        const id = p.stops[k].id;
        if (L.date !== d || !L.flight) Object.assign(L, { flight: null, cost: r.fp[k], cur: 'JPY', bundle: null });
        L.fromCodes = cfg.codes[id].from; L.toCodes = cfg.codes[id].to;
      }
      L.date = d;
    }
    if (r.bundle && r.bundle.price < r.bundle.oneway) {
      const La = p.stops[r.bundle.a].leg, Lb = p.stops[r.bundle.b].leg;
      if (!La.flight && !Lb.flight) {
        Object.assign(La, { cost: r.bundle.price, bundle: p.stops[r.bundle.b].id });
        Object.assign(Lb, { cost: 0, bundle: p.stops[r.bundle.a].id });
      }
    }
    mid.forEach((k, j) => Object.assign(p.stops[k], { nights: r.nights[j], nightsManual: true }));
    p.stops.forEach(s => { if (s.lodging) s.lodging.cin = s.lodging.cout = ''; }); // 新しい日程に合わせる
    dlg.close(); commit();
    toast('日程を反映しました。便は各区間の「便を探す」で選べます。泊数が変わった宿の料金は目安なので、確認してください', 5000);
  };
  dlg.showModal();
}

const flightCache = load(K.flights, {});
const flightApi = params => serpApi({ engine: 'google_flights', ...params });
// ホテルは結果が大きいので、使う項目だけにしてから保存する
const hotelApi = params => serpApi({ engine: 'google_hotels', ...params }, j => ({
  proxy_version: j.proxy_version,
  next: j.serpapi_pagination?.next_page_token || '',
  properties: (j.properties || []).map(h => ({
    name: h.name, type: h.type, link: h.link || '', token: h.property_token || '',
    lat: h.gps_coordinates?.latitude, lng: h.gps_coordinates?.longitude,
    night: h.rate_per_night?.extracted_lowest ?? null, nightNoTax: h.rate_per_night?.extracted_before_taxes_fees ?? null,
    total: h.total_rate?.extracted_lowest ?? null,
    cls: h.extracted_hotel_class || 0, rating: h.overall_rating || 0, reviews: h.reviews || 0,
    img: h.images?.[0]?.thumbnail || '', amenities: h.amenities || [],
    checkIn: h.check_in_time || '', checkOut: h.check_out_time || '',
    prices: (h.prices || []).map(x => ({ source: x.source, night: x.rate_per_night?.extracted_lowest ?? null })).filter(x => x.night != null).slice(0, 6),
    desc: h.description || '',
  })),
}));
async function serpApi(params, slim = x => x) {
  if (!settings.flightProxy) throw new Error('検索の中継URLが未設定です(メニュー →「設定」)');
  const u = new URL(settings.flightProxy);
  Object.entries({ hl: 'ja', gl: 'jp', currency: 'JPY', adults: 1, ...params }).forEach(([k, v]) => u.searchParams.set(k, v));
  const key = u.search;
  const hit = flightCache[key];
  if (hit && Date.now() - hit.t < 6 * 3600e3) return hit.j; // 6時間は使い回して検索回数を節約
  const res = await fetch(u);
  let j = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (!res.ok || j.error) {
    const m = j.error || `HTTP ${res.status}`;
    throw new Error(/使えない検索の種類/.test(m) ? m + '。中継プログラムが古い版です。README の手順で worker/flights-proxy.js を Cloudflare に貼り直してください' : m);
  }
  if (params.engine !== 'google_flights' && !j.proxy_version) throw new Error('中継プログラムが古い版です。README の手順で worker/flights-proxy.js を Cloudflare に貼り直してください');
  j = slim(j);
  for (const k in flightCache) if (Date.now() - flightCache[k].t > 6 * 3600e3) delete flightCache[k];
  flightCache[key] = { t: Date.now(), j };
  // 控えは約150万文字まで。古いものから消す
  const olds = Object.keys(flightCache).sort((a, b) => flightCache[a].t - flightCache[b].t);
  let size = JSON.stringify(flightCache).length;
  while (size > 1.5e6 && olds.length > 1) { const x = olds.shift(); size -= JSON.stringify(flightCache[x]).length; delete flightCache[x]; }
  store(K.flights, flightCache);
  return j;
}

function parseOption(o) {
  const f = o.flights || [];
  if (!f.length) return null;
  return {
    price: o.price ?? null,
    mins: o.total_duration || 0,
    logo: o.airline_logo || f[0].airline_logo || '',
    airlines: [...new Set(f.map(x => x.airline))],
    numbers: f.map(x => x.flight_number),
    dep: { id: f[0].departure_airport.id, time: f[0].departure_airport.time },
    arr: { id: f[f.length - 1].arrival_airport.id, time: f[f.length - 1].arrival_airport.time },
    lay: (o.layovers || []).map(l => ({ id: l.id, name: l.name || '', mins: l.duration, overnight: !!l.overnight })),
    segs: f.map(x => ({
      from: x.departure_airport.id, to: x.arrival_airport.id, dep: x.departure_airport.time, arr: x.arrival_airport.time,
      fromName: x.departure_airport.name || '', toName: x.arrival_airport.name || '',
      num: x.flight_number, airline: x.airline, logo: x.airline_logo || '', mins: x.duration || 0,
      cls: clsFromText(x.travel_class), clsText: x.travel_class || '',
      plane: x.airplane || '', legroom: x.legroom || '', ext: x.extensions || [],
      overnight: !!x.overnight, delayed: !!x.often_delayed_by_over_30_min,
    })),
    co2: o.carbon_emissions?.this_flight || 0,
    notes: o.extensions || [],
    token: o.departure_token || '',
  };
}
function flightLine(f) {
  const plus = f.arr.time.slice(0, 10) !== f.dep.time.slice(0, 10) ? '+1' : '';
  return `${f.dep.id} ${hhmm(f.dep.time)} → ${f.arr.id} ${hhmm(f.arr.time)}${plus}`;
}
function flightStops(f) {
  return f.lay.length ? '経由 ' + f.lay.map(l => `${l.id}(${fmtDur(l.mins * 60)}${l.overnight ? '・夜越し' : ''})`).join(', ') : '直行';
}
const gfUrl = (from, to, date) =>
  `https://www.google.com/travel/flights?hl=ja&curr=JPY&q=${encodeURIComponent(`Flights from ${from.split(',')[0]} to ${to.split(',')[0]}${date ? ' on ' + date : ''} one way`)}`;

/* =========================================================
 * 日付・費用
 * ========================================================= */
/* 泊数。優先順は、宿に入れた日付 → 手で入れた泊数 → (宿があるときだけ)移動日。宿も泊数も入れていなければ推測せず0泊 */
const ownLodgingDates = s => !!(s.lodging?.cin && s.lodging.cout > s.lodging.cin);
// 以前の版で手で入れた泊数(初期値の1以外)も、手入力として扱う
const typedNights = (p, i) => p.stops[i].nightsManual || (!autoNights(p, i).auto && !autoNights(p, i).last && num(p.stops[i].nights) > 1);
function nightsOf(p, i) {
  const s = p.stops[i], a = autoNights(p, i);
  if (!s.lodging) return { n: 0, auto: false, last: a.last }; // 「ここに泊まる」にチェックした場所だけ泊まる
  if (ownLodgingDates(s)) return { n: dayDiff(s.lodging.cin, s.lodging.cout), auto: false, last: a.last };
  if (typedNights(p, i)) return { n: num(s.nights), auto: false, manual: true, last: a.last };
  return a;
}
function autoNights(p, i) {
  if (i === p.stops.length - 1 && i > 0) return { n: 0, auto: false, last: true }; // 旅程の最後(帰着地)は泊まらない
  const a = i > 0 ? dayNum(p.stops[i].leg.date) : null;
  const b = dayNum(p.stops[i + 1]?.leg.date);
  if (a != null && b != null && b >= a) return { n: b - a, auto: true };
  return { n: num(p.stops[i].nights), auto: false };
}
/* 宿の日付: 前後の移動日から決まる日付と、手で入れた日付(あれば優先) */
function stayDates(p, i) {
  const cin = (i > 0 && p.stops[i].leg.date) || '', n = nightsOf(p, i).n;
  return { cin, cout: (!p.stops[i].nightsManual && p.stops[i + 1]?.leg.date) || (cin && n ? addDaysISO(cin, n) : '') };
}
/* 宿の料金は全泊分の合計(sum: true)。以前の版で入れた1泊の料金は、泊数をかけて合計にする */
function lodgingTotal(p, i) {
  const l = p.stops[i].lodging;
  if (!l) return 0;
  return l.sum ? num(l.cost) : Math.round(num(l.cost) * (nightsOf(p, i).n || 1) * 100) / 100;
}
function fixLodgingTotal(p, i) {
  const l = p.stops[i].lodging;
  if (l && !l.sum) { l.cost = lodgingTotal(p, i); l.sum = true; }
}
/* 宿の日付を設定する。移動日が未定ならその日付で埋める(決まっている移動日は変えない) */
function setLodgingDates(p, i, cin, cout) {
  const s = p.stops[i], next = p.stops[i + 1];
  if (cin && cout) {
    if (i > 0 && !s.leg.date) s.leg.date = cin;
    if (next && !next.leg.date) next.leg.date = cout;
  }
  s.lodging.cin = s.lodging.cout = '';
  const auto = stayDates(p, i);
  const own = cin && cout && (cin !== auto.cin || cout !== auto.cout);
  s.lodging.cin = own ? cin : ''; s.lodging.cout = own ? cout : '';
}
function tripDays(p) {
  const ds = p.stops.slice(1).map(s => dayNum(s.leg.date)).filter(x => x != null);
  if (ds.length >= 2) {
    const e = p.stops.length - 1; // 最後の経由地に手で泊数を入れたときは、その分も日数に足す
    return Math.max(...ds) - Math.min(...ds) + 1 + (p.stops[e].leg.date ? nightsOf(p, e).n : 0);
  }
  return p.stops.reduce((n, _, i) => n + nightsOf(p, i).n, 0) + 1;
}

const zeroCost = () => ({ flight: 0, ground: 0, lodging: 0, local: 0, sight: 0, daily: 0, driveM: 0, driveS: 0, pending: false });
function addCost(a, b) {
  for (const k in b) if (typeof b[k] === 'number' && k in a) a[k] += b[k];
  a.pending = a.pending || b.pending;
  return a;
}
const costTotal = c => c.flight + c.ground + c.lodging + c.local + c.sight + c.daily;

function legCost(p, i) {
  const c = zeroCost();
  if (i === 0) return c;
  const L = p.stops[i].leg, a = stopPlace(p.stops[i - 1]), b = stopPlace(p.stops[i]);
  const base = toJPY(num(L.cost), L.cur);
  if (L.mode === 'flight') c.flight += base; else c.ground += base;
  if (L.mode === 'drive' && a && b) {
    const r = getRoute('DRIVE', a, b, true);
    if (!r) c.pending = true;
    else if (r.m) {
      c.driveM += r.m; c.driveS += r.s;
      c.ground += toJPY(gasCost(r.m), 'USD');
      if (r.toll) c.ground += toJPY(r.toll.amount, r.toll.cur);
    }
  }
  return c;
}
function stopCost(p, i) {
  const c = zeroCost(), s = p.stops[i];
  if (s.lodging) c.lodging += toJPY(lodgingTotal(p, i), s.lodging.cur);
  const spots = spotsOf(s);
  spots.forEach(x => (c.sight += toJPY(num(x.cost), x.cur || 'USD')));
  for (let j = 1; j < spots.length; j++) {
    const r = getRoute(s.mode, spots[j - 1], spots[j]);
    if (!r) { c.pending = true; continue; }
    if (r.fare) c.local += toJPY(r.fare.amount, r.fare.cur);
    if (s.mode === 'DRIVE' && r.m) c.local += toJPY(gasCost(r.m), 'USD');
  }
  return c;
}
/* レンタカー: 1回の予約の合計を案ごとに持つ。借りる・返す場所は候補のidで覚える(外して入れ直しても切れない) */
const rentalsOf = p => p.rentals || [];
function rentalRange(p, r) {
  const ids = p.stops.map(s => s.candId);
  const from = ids.indexOf(r.from), to = ids.lastIndexOf(r.to);
  return from >= 0 && to > from ? [from, to] : null;
}
const rentalForLeg = (p, i) => p.stops[i].leg.mode === 'drive'
  ? rentalsOf(p).find(r => { const x = rentalRange(p, r); return x && i > x[0] && i <= x[1]; }) : null;

function planCost(p) {
  const c = zeroCost();
  rentalsOf(p).forEach(r => (c.ground += toJPY(num(r.cost), r.cur)));
  p.stops.forEach((_, i) => { addCost(c, legCost(p, i)); addCost(c, stopCost(p, i)); });
  c.days = p.stops.length ? tripDays(p) : 0;
  c.daily = toJPY(num(p.daily?.amount), p.daily?.cur || 'USD') * c.days;
  c.total = costTotal(c);
  return c;
}

/* =========================================================
 * 画面描画
 * ========================================================= */
let renderQueued = false, renderDeferred = false;
function scheduleRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => { renderQueued = false; render(); });
}

function render(force = false) {
  const view = $('#view');
  const ae = document.activeElement;
  if (!force && view.contains(ae) && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName)) {
    renderDeferred = true; renderMap(); return;
  }
  renderDeferred = false;
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === ui.tab));
  if (document.activeElement !== $('#tripName')) $('#tripName').value = data.tripName;
  view.innerHTML = ui.tab === 'compare' ? viewCompare() : viewPlan();
  setupSortables();
  renderMap();
}

/* ---------- 候補 ---------- */
function usedIn(id) {
  const out = [];
  data.plans.forEach(p => p.stops.forEach((s, i) => {
    if (s.candId === id) out.push(`${p.name} ${i + 1}番目`);
    if (s.spots.includes(id)) out.push(`${p.name} ${stopPlace(s)?.name || ''}`);
  }));
  return out.join(', ');
}

const isPlaced = (p, id) => p.stops.some(s => s.candId === id || s.spots.includes(id));

/* ---------- プラン ---------- */
function viewPlan() {
  const p = curPlan();
  const opts = data.plans.map(x => `<option value="${x.id}" ${x.id === p.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('');
  return `
    <div class="plan-bar">
      <select data-field="plan" aria-label="プラン">${opts}</select>
      <button class="icon-btn" data-act="planMenu" aria-label="プランのメニュー">⋯</button>
    </div>
    ${ui.stop === -1 ? viewTimeline(p) : viewStop(p, ui.stop)}`;
}

function flightSummary(L) {
  const f = L.flight;
  if (!f) return '';
  const cls = f.splitAt ? `【${f.splitAt}で分けて購入${f.segCls ? '・' + f.segCls.map(c => CLS_SHORT[c]).join('/') : f.cls && f.cls !== 1 ? '・' + CLASSES[f.cls] : ''}】`
    : f.segCls ? `【${f.segs.map((s, n) => `${s.from}-${s.to} ${CLS_SHORT[f.segCls[n]]}`).join(' / ')}・別々に購入】`
    : mixedNote(f) ? `【${f.segs.map(s => `${s.from}-${s.to} ${CLS_SHORT[s.cls] || '?'}`).join(' / ')}】`
    : f.cls && f.cls !== 1 ? `【${CLASSES[f.cls]}】` : '';
  return `${cls}${f.airlines.join(' / ')} ${f.numbers.join('→')} · ${flightLine(f)} · ${flightStops(f)}`;
}

function legCard(p, i) {
  const s = p.stops[i], L = s.leg, m = LEGS[L.mode] || LEGS.other;
  const a = stopPlace(p.stops[i - 1]), b = stopPlace(s);
  const meta = [];
  if (L.mode === 'drive' && a && b) {
    const r = getRoute('DRIVE', a, b, true);
    meta.push(routeText(r));
    if (r?.m) meta.push('ガソリン約' + fmtUSD(gasCost(r.m)) + (r.toll ? ' + 通行料' + fmtMoney(r.toll.amount, r.toll.cur) : ''));
  }
  const rental = rentalForLeg(p, i);
  if (rental) meta.push(`🔑 ${rental.name || 'レンタカー'}(料金は下にまとめて計上)`);
  if (L.mode === 'flight') meta.push(L.flight ? flightSummary(L) : '便はまだ選んでいません');
  if (L.bundle) meta.push('🔗 別の区間とまとめ買い');
  if (num(L.cost)) meta.push((L.mode === 'drive' ? '+ ' : '') + fmtMoney(num(L.cost), L.cur));
  if (L.note) meta.push(L.note);
  return `<div class="tl-leg">
    <div class="tl-leg-body" data-act="editLeg" data-i="${i}">
      <span class="kind">${m.icon}</span>
      <div class="info"><div class="name">${L.date ? fmtDate(L.date) : '日付未定'} · ${m.label}</div><div class="meta">${esc(meta.join(' · '))}</div></div>
    </div>
    ${L.mode === 'flight' && L.flight ? `<button class="pick-btn" data-act="flightDetail" data-i="${i}">行程</button>` : ''}
    ${L.mode === 'flight' ? `<button class="pick-btn" data-act="findFlight" data-i="${i}">${L.flight ? '便を変える' : '便を探す'}</button>` : ''}
  </div>`;
}

function stopCard(p, i) {
  const s = p.stops[i], c = stopPlace(s), n = nightsOf(p, i);
  const arr = i > 0 ? s.leg.date : '', dep = p.stops[i + 1]?.leg.date || '';
  const l = s.lodging;
  const range = ownLodgingDates(s) ? `${fmtDate(l.cin)}〜${fmtDate(l.cout)}`
    : !n.n ? fmtDate(arr) // 泊まらない経由地は着く日だけ
    : n.manual && arr ? `${fmtDate(arr)}〜${fmtDate(addDaysISO(arr, n.n))}`
    : arr && dep && arr !== dep ? `${fmtDate(arr)}〜${fmtDate(dep)}` : arr ? fmtDate(arr) : dep ? `〜${fmtDate(dep)}` : '';
  const meta = [range, n.n ? `${n.n}泊` : '', s.lodging ? `🛏 ${s.lodging.place?.name ? s.lodging.place.name + ' ' : ''}${num(s.lodging.cost) ? '合計' + fmtMoney(lodgingTotal(p, i), s.lodging.cur) : '料金未入力'}` : '', s.spots.length ? `スポット${s.spots.length}` : ''].filter(Boolean);
  return `<div class="tl-stop" data-act="openStop" data-i="${i}">
    <span class="num stop" ${s.lodging ? `style="background:${COL.lodge}"` : ''}>${i + 1}</span>
    <div class="info"><div class="name">${esc(c?.name || '(削除された場所)')}</div><div class="meta">${esc(meta.join(' · '))}</div></div>
    <label data-act="none" title="ここに泊まる(ホテル)" style="display:flex;align-items:center;gap:4px;padding:8px 4px;font-size:13px;white-space:nowrap;cursor:pointer"><input type="checkbox" data-field="stay" data-i="${i}" ${s.lodging ? 'checked' : ''} style="width:20px;height:20px;margin:0">🛏泊まる</label>
    <button class="rm-btn" data-act="rmStopAt" data-i="${i}" aria-label="旅程から外す" title="旅程から外す">✕</button>
    <span class="chev">›</span></div>`;
}

// 確認なしで外し、トーストの「元に戻す」で戻せるようにする
function removeStopWithUndo(p, k) {
  if (!p.stops[k]) return;
  const before = clone(p.stops);
  const name = stopPlace(p.stops[k])?.name || '';
  clearFlightsAround(p, [k, k + 1]);
  p.stops.splice(k, 1);
  ui.stop = -1;
  commit();
  toast(`「${name}」を旅程から外しました`, 5000, { label: '元に戻す', fn: () => { p.stops = before; commit(); } });
}

function rentalSection(p) {
  const list = rentalsOf(p);
  const drives = p.stops.some((s, i) => i > 0 && s.leg.mode === 'drive');
  if (!list.length && !drives) return '';
  const split = p.stops.filter((s, i) => i > 0 && s.leg.mode === 'drive' && num(s.leg.cost)).length;
  return `<h3 class="sec">レンタカー</h3>
    ${list.length ? `<ul class="list">${list.map(r => {
      const x = rentalRange(p, r);
      const where = x ? `${candById(r.from)?.name || ''} → ${candById(r.to)?.name || ''}` : '⚠️ 借りる場所・返す場所を選び直してください';
      return `<li class="item" data-act="editRental" data-id="${r.id}"><span class="kind">🔑</span>
        <div class="info"><div class="name">${esc(r.name || 'レンタカー')} · ${fmtMoney(num(r.cost), r.cur)}</div>
        <div class="meta">${esc([where, r.note].filter(Boolean).join(' · '))}</div></div><span class="chev">›</span></li>`;
    }).join('')}</ul>` : '<p class="sub">1回の予約の合計を入れると、何日・何か所まわっても1回だけ計上します</p>'}
    ${split ? `<p class="sub">⚠️ 移動ごとに入力した車の費用が${split}件あります。下のボタンから1つにまとめられます</p>` : ''}
    <button class="add-btn" data-act="addRental">＋ ${split ? '分かれている費用を1つのレンタカーにまとめる' : 'レンタカーを追加'}</button>`;
}

function viewTimeline(p) {
  const c = planCost(p);
  const chips = [['✈️', c.flight], ['🚗', c.ground], ['🛏', c.lodging], ['🚇', c.local], ['🎟', c.sight], ['🍔', c.daily]]
    .filter(x => x[1]).map(x => `${x[0]} ${fmtJPY(x[1])}`).join('　');
  const items = p.stops.map((s, i) => `<li class="tl-item" data-stop="${s.id}">${i > 0 ? legCard(p, i) : ''}${stopCard(p, i)}</li>`).join('');
  return `
    <div class="summary">
      <span>合計 <b>${fmtJPY(c.total)}</b></span>${c.days ? `<span>${c.days}日間</span>` : ''}
      ${c.driveM ? `<span>運転 ${fmtMi(c.driveM)} / ${fmtDur(c.driveS)}</span>` : ''}
      ${chips ? `<div class="chips">${chips}</div>` : ''}
    </div>
    ${p.stops.some((x, k) => k > 0 && x.leg.mode === 'flight') ? '<button class="add-btn opt-btn" data-act="optimize">📅 いちばん安い日程を探す</button>' : ''}
    <h3 class="sec">旅程</h3>
    ${p.stops.length ? '<p class="drag-hint">ドラッグで並べ替え・✕で外せます</p>' : '<p class="empty">「＋ 場所を追加」から、旅の順番に並べていきます。<br>日本の出発空港・帰着空港も入れてください。</p>'}
    <ol class="tl">${items}</ol>
    <button class="add-btn" data-act="addCand">＋ 場所を追加</button>
    <p class="sub">空港・町・観光地・ホテル、何でもここから追加します。泊まる場所は「🛏泊まる」にチェックを入れてください</p>
    ${rentalSection(p)}
    <h3 class="sec">食費・その他(1日あたり)</h3>
    <div class="money-row">
      <input type="number" inputmode="decimal" step="any" data-field="dailyAmount" value="${esc(p.daily?.amount ?? 0)}" aria-label="金額">
      <select data-field="dailyCur" aria-label="通貨">${CURS.map(x => `<option value="${x.v}" ${p.daily?.cur === x.v ? 'selected' : ''}>${x.l}</option>`).join('')}</select>
    </div>
    <p class="sub">× 旅行日数(${c.days}日)で計算します</p>`;
}

function stayHint(p, i) {
  const s = p.stops[i], a = autoNights(p, i), arr = i > 0 ? s.leg.date : '', dep = p.stops[i + 1]?.leg.date || '';
  const range = a.auto ? `${fmtDate(arr)} 着 〜 ${fmtDate(dep)} 発` : arr ? `${fmtDate(arr)} 着` : '';
  if (ownLodgingDates(s)) return `<p class="sub">宿に入れた日付(${fmtDate(s.lodging.cin)}〜${fmtDate(s.lodging.cout)})の泊数です</p>`;
  if (!s.lodging && !typedNights(p, i)) return `<p class="sub">${range ? range + ' · ' : ''}泊まらない場所です</p>`;
  if (typedNights(p, i)) {
    const diff = a.auto ? ` · 移動日どおりなら${a.n}泊` : '';
    return `<p class="sub">${range ? range + ' · ' : ''}手で入れた泊数で計算しています${diff}${s.lodging && (a.auto || a.last) ? ' <button class="text-btn" data-act="autoNights">自動に戻す</button>' : ''}</p>`;
  }
  return `<p class="sub">${a.auto ? `${range} · 移動日から計算した泊数です。手で変えられます` : a.last ? `${range ? range + ' · ' : ''}最後の経由地なので0泊です。泊まる場合は泊数を入れてください` : '泊数を入れてください'}</p>`;
}

function viewStop(p, i) {
  const s = p.stops[i], place = stopPlace(s), n = nightsOf(p, i);
  const spots = spotsOf(s);
  let list = '';
  spots.forEach((c, j) => {
    list += `<li class="spot-item" data-j="${j}">`;
    if (j > 0) {
      const r = getRoute(s.mode, spots[j - 1], c);
      const fare = r?.fare ? ' · 運賃 ' + fmtMoney(r.fare.amount, r.fare.cur) : '';
      list += `<div class="leg">${MODES[s.mode].icon} ${esc(routeText(r) + fare)}</div>`;
    }
    const meta = [num(c.cost) ? fmtMoney(num(c.cost), c.cur) : '', c.must ? '★必須' : '', PRICE[c.price] || ''].filter(Boolean).join(' · ');
    list += `<div class="spot">
      <span class="num">${j + 1}</span>
      <div class="info" data-act="editCand" data-id="${c.id}"><div class="name">${esc(c.name)}</div>${meta ? `<div class="meta">${esc(meta)}</div>` : ''}</div>
      <div class="ctrl">
        <button data-act="spotUp" data-j="${j}" ${j === 0 ? 'disabled' : ''} aria-label="上へ">↑</button>
        <button data-act="spotDown" data-j="${j}" ${j === spots.length - 1 ? 'disabled' : ''} aria-label="下へ">↓</button>
        <button class="del" data-act="rmSpot" data-j="${j}" aria-label="外す">✕</button>
      </div></div></li>`;
  });
  const l = s.lodging;
  const lodging = `
    <label class="f check"><input type="checkbox" data-field="stay" data-i="${i}" ${l ? 'checked' : ''}><span>🛏 ここに泊まる(ホテル)</span></label>
    ${l ? `<ul class="list"><li class="item" data-act="editLodging">${l.hotel?.img ? `<img class="ht-img sm" src="${esc(l.hotel.img)}" alt="" width="40" height="40" loading="lazy">` : '<span class="kind">🛏</span>'}
        <div class="info"><div class="name">${esc(`${l.place?.name ? l.place.name + ' · ' : ''}合計 ${fmtMoney(lodgingTotal(p, i), l.cur)} · ${n.n}泊`)}</div>
        <div class="meta">${esc([l.cin ? `${fmtDate(l.cin)}〜${fmtDate(l.cout)}` : '', l.note, 'タップで日付・料金を変更'].filter(Boolean).join(' · '))}</div></div>
        <span class="chev">›</span></li></ul>
      <div class="money-row"><input type="number" inputmode="numeric" min="0" step="1" data-field="nights" value="${esc(n.n)}" aria-label="泊数"><span class="unit">泊</span></div>
      ${stayHint(p, i)}
      ${l.hotel?.link ? `<a class="add-btn ghost" href="${esc(l.hotel.link)}" target="_blank" rel="noopener">ホテルのサイト ↗</a>` : ''}
      ${l.place?.name ? `<button class="add-btn" data-act="hotelToStop">「${esc(l.place.name)}」を旅程の場所にする</button>` : ''}` : ''}
    <button class="add-btn ghost" data-act="findHotel">🔍 ${l && !l.place ? '別のホテルに変える' : 'この近くのホテルを探して旅程に入れる'}</button>`;
  const c = stopCost(p, i);
  const arr = i > 0 ? s.leg.date : '', dep = p.stops[i + 1]?.leg.date || '';

  return `
    <button class="text-btn back" data-act="back">‹ 旅程に戻る</button>
    <div class="stop-head">
      <span class="num stop">${i + 1}</span>
      <h2>${esc(place?.name || '')}</h2>
      <div class="ctrl">
        <button data-act="editCand" data-id="${place?.id || ''}" aria-label="場所を編集">✎</button>
        <button data-act="stopUp" ${i === 0 ? 'disabled' : ''} aria-label="前へ">↑</button>
        <button data-act="stopDown" ${i === p.stops.length - 1 ? 'disabled' : ''} aria-label="後ろへ">↓</button>
      </div>
    </div>
    ${lodging}
    <details class="fl-cond" ${spots.length ? 'open' : ''}><summary>この近くで寄る所をメモする(任意)${spots.length ? `・${spots.length}か所` : ''}</summary>
    <div class="sec-row">
      <h3 class="sec">スポット</h3>
      <select data-field="mode" aria-label="移動手段">${Object.entries(MODES).map(([k, m]) => `<option value="${k}" ${s.mode === k ? 'selected' : ''}>${m.icon} ${m.label}</option>`).join('')}</select>
    </div>
    <ol class="spots">${list}</ol>
    ${spots.length ? '' : '<p class="empty">ここで立ち寄るスポットを追加しましょう</p>'}
    <button class="add-btn" data-act="addSpot">＋ 寄る所を追加</button>
    </details>
    <div class="day-foot">
      <span>この経由地の費用 <b>${fmtJPY(costTotal(c))}</b></span>
      <button class="text-btn danger" data-act="rmStop">旅程から外す</button>
    </div>`;
}

/* ---------- 比較 ---------- */
function viewCompare() {
  const rows = [['flight', '✈️ 航空券'], ['ground', '🚗 陸路の移動'], ['lodging', '🛏 宿泊'], ['local', '🚇 現地の交通'], ['sight', '🎟 観光・入場'], ['daily', '🍔 食費・その他']];
  const cs = data.plans.map(p => ({ p, c: planCost(p) }));
  const min = Math.min(...cs.map(x => x.c.total));
  const allIds = data.candidates.map(c => c.id);
  const mustIds = data.candidates.filter(c => c.must).map(c => c.id);
  const covered = (p, ids) => ids.filter(id => isPlaced(p, id)).length;
  const td = f => cs.map(f).map(v => `<td>${v}</td>`).join('');
  return `
    <div class="rate">
      <span>1ドル = ${settings.rate.toFixed(2)}円${settings.rateManual ? '(手入力)' : settings.rateDate ? `(${esc(settings.rateDate)})` : ''}</span>
      <button class="text-btn" data-act="settings">変更</button>
    </div>
    <div class="table-wrap"><table class="cmp">
      <thead><tr><th></th>${cs.map(x => `<th data-act="openPlan" data-id="${x.p.id}">${esc(x.p.name)}</th>`).join('')}</tr></thead>
      <tbody>
        ${rows.map(([k, l]) => `<tr><th>${l}</th>${td(x => (x.c[k] ? fmtJPY(x.c[k]) : '—'))}</tr>`).join('')}
        <tr class="total"><th>合計</th>${cs.map(x => `<td class="${cs.length > 1 && x.c.total === min ? 'best' : ''}">${fmtJPY(x.c.total)}</td>`).join('')}</tr>
        <tr class="gap"><th>日数</th>${td(x => x.c.days + '日')}</tr>
        <tr><th>1日あたり</th>${td(x => fmtJPY(x.c.total / Math.max(1, x.c.days)))}</tr>
        <tr><th>運転距離</th>${td(x => (x.c.driveM ? fmtMi(x.c.driveM) : '—'))}</tr>
        <tr><th>運転時間</th>${td(x => (x.c.driveS ? fmtDur(x.c.driveS) : '—'))}</tr>
        ${mustIds.length ? `<tr><th>★必須の場所</th>${td(x => `${covered(x.p, mustIds)} / ${mustIds.length}`)}</tr>` : ''}
        ${allIds.length ? `<tr><th>行きたい場所</th>${td(x => `${covered(x.p, allIds)} / ${allIds.length}`)}</tr>` : ''}
      </tbody>
    </table></div>
    ${cs.some(x => x.c.pending) ? '<p class="sub">ルートを計算中の項目があります…</p>' : ''}
    <p class="sub">ガソリン代は ${settings.mpg} mpg・$${settings.gas}/ガロンで概算。電車・バスの運賃と高速の通行料は、Googleから取れた場合だけ自動で足しています。</p>
    <button class="add-btn" data-act="newPlan">＋ 別の案を作る</button>`;
}

/* =========================================================
 * 地図
 * ========================================================= */
let map, infoWin, overlays = [], lastFit = '';

function loadMaps() {
  return new Promise((resolve, reject) => {
    window.__tpMapsReady = resolve;
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly&loading=async&libraries=marker,geometry&language=ja&callback=__tpMapsReady`;
    s.async = true;
    s.onerror = () => reject(new Error('Maps JS load failed'));
    document.head.append(s);
  });
}
window.gm_authFailure = () => toast('APIキーが無効か、Maps JavaScript API が有効になっていません。メニュー →「設定」で確認してください', 8000);

function initMap() {
  map = new google.maps.Map($('#map'), {
    center: { lat: 39.5, lng: -98.35 }, zoom: 4,
    mapId: 'DEMO_MAP_ID', colorScheme: 'FOLLOW_SYSTEM',
    disableDefaultUI: true, zoomControl: true,
    gestureHandling: 'greedy', clickableIcons: true,
  });
  infoWin = new google.maps.InfoWindow();
  map.addListener('click', onMapClick);
}

/* 地図タップで場所を追加: お店・観光地アイコン → その場所 / 何もない所 → 名前を付けて地点を追加 */
async function fetchPlaceById(id) {
  const res = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(id)}?languageCode=ja`, {
    referrerPolicy: 'no-referrer-when-downgrade',
    headers: { 'X-Goog-Api-Key': apiKey, 'X-Goog-FieldMask': 'id,displayName,formattedAddress,location,priceLevel,rating' },
  });
  const p = await res.json();
  if (!res.ok) throw new Error(p.error?.message || `HTTP ${res.status}`);
  return { pid: p.id, name: p.displayName?.text || '(名称なし)', addr: p.formattedAddress || '', lat: p.location.latitude, lng: p.location.longitude, price: p.priceLevel || '', rating: p.rating || 0 };
}

function popup(pos, html, onAdd) {
  const div = document.createElement('div');
  div.className = 'map-pop';
  div.innerHTML = html + '<button type="button" class="primary">＋ 旅程に追加</button>';
  div.querySelector('button').onclick = () => { infoWin.close(); onAdd(); };
  infoWin.setContent(div);
  infoWin.setPosition(pos);
  infoWin.open({ map });
}

async function onMapClick(e) {
  if (ui.tab === 'compare') return;
  const p = curPlan();
  const addAndPlace = c => addNow(p, c);
  if (e.placeId) {
    e.stop(); // Google標準の吹き出しの代わりに、自前の吹き出しを出す
    try {
      const r = await fetchPlaceById(e.placeId);
      const exists = data.candidates.find(x => x.pid === r.pid);
      popup(e.latLng, `<div class="pop-name">${esc(r.name)}</div><div class="pop-meta">${esc([PRICE[r.price], r.rating ? '★' + r.rating : '', r.addr].filter(Boolean).join(' · '))}</div>${exists ? '<div class="pop-meta">(登録済み)</div>' : ''}`,
        () => addAndPlace(ensureCand(r)));
    } catch (err) { toast('場所の情報を取得できませんでした: ' + err.message); }
    return;
  }
  const lat = e.latLng.lat(), lng = e.latLng.lng();
  popup(e.latLng, `<div class="pop-name">この地点</div><div class="pop-meta">${lat.toFixed(4)}, ${lng.toFixed(4)}</div>`, async () => {
    const v = await formDialog('地点に名前を付ける', [{ name: 'name', label: '名前', value: '', placeholder: '例: 絶景ポイント、キャンプ場' }]);
    if (!v) return;
    addAndPlace(ensureCand({ name: v.name || `地点 ${lat.toFixed(3)}, ${lng.toFixed(3)}`, lat, lng }));
  });
}

function clearOverlays() {
  overlays.forEach(o => (o instanceof google.maps.Polyline ? o.setMap(null) : (o.map = null)));
  overlays = [];
}
function addPin(p, glyph, color, title) {
  const opts = { background: color, borderColor: color, glyphColor: '#fff' };
  if (glyph) opts.glyph = glyph;
  const pin = new google.maps.marker.PinElement(opts);
  const m = new google.maps.marker.AdvancedMarkerElement({ map, position: { lat: p.lat, lng: p.lng }, content: pin.element, title });
  m.addListener('click', () => {
    infoWin.setContent(`<div style="color:#18181b;font-weight:600">${esc(title)}</div>`);
    infoWin.open({ map, anchor: m });
  });
  overlays.push(m);
}
function addLine(path, color, { dashed = false, geodesic = false } = {}) {
  const opts = { map, path, geodesic, strokeColor: color, strokeOpacity: dashed ? 0 : 0.85, strokeWeight: 4 };
  if (dashed) opts.icons = [{ icon: { path: 'M 0,-1 0,1', strokeOpacity: 0.9, strokeWeight: 3, scale: 3 }, offset: '0', repeat: '14px' }];
  overlays.push(new google.maps.Polyline(opts));
}
const decode = poly => google.maps.geometry.encoding.decodePath(poly);

function drawLeg(p, i) {
  const L = p.stops[i].leg, a = stopPlace(p.stops[i - 1]), b = stopPlace(p.stops[i]);
  if (!a || !b) return;
  if (L.mode === 'drive') {
    const r = getRoute('DRIVE', a, b, true);
    if (r?.poly) addLine(decode(r.poly), COL.leg);
    else addLine([a, b], COL.leg, { dashed: true });
  } else {
    addLine([a, b], COL.leg, { dashed: true, geodesic: L.mode === 'flight' });
  }
}

function renderMap() {
  if (!map) return;
  try { drawMap(); } catch (e) { console.error('map', e); }
}

function drawMap() {
  clearOverlays();
  const pts = [];
  // 宿のピン。同じ宿に続けて泊まるときは1本にまとめる
  const lodged = new Map();
  const addLodging = s => {
    const h = s.lodging?.place;
    if (!h || !Number.isFinite(h.lat) || !Number.isFinite(h.lng)) return;
    const k = `${h.lat.toFixed(5)},${h.lng.toFixed(5)}`;
    if (lodged.has(k)) return;
    lodged.set(k, h);
    addPin(h, '🛏', COL.lodge, `宿: ${h.name}`);
    pts.push(h);
  };
  let key;
  {
    const p = curPlan();
    const si = ui.tab === 'plan' ? ui.stop : -1;
    if (si === -1) {
      p.stops.forEach((s, i) => {
        if (i > 0) drawLeg(p, i);
        const c = stopPlace(s);
        if (c) { addPin(c, s.lodging && !s.lodging.place ? '🛏' : String(i + 1), s.lodging && !s.lodging.place ? COL.lodge : COL.stop, `${i + 1}. ${c.name}`); pts.push(c); }
        addLodging(s);
      });
    } else {
      const s = p.stops[si], c = stopPlace(s);
      if (c) { addPin(c, String(si + 1), COL.stop, c.name); pts.push(c); }
      const spots = spotsOf(s);
      spots.forEach((x, j) => {
        if (j > 0) { const r = getRoute(s.mode, spots[j - 1], x); if (r?.poly) addLine(decode(r.poly), COL.accent); }
        addPin(x, String(j + 1), COL.accent, `${j + 1}. ${x.name}`);
        pts.push(x);
      });
      addLodging(s);
    }
    key = `${ui.tab}:${p.id}:${si}:${pts.length}:${[...lodged.keys()].join('|')}`;
  }
  if (key !== lastFit && pts.length) {
    lastFit = key;
    if (pts.length === 1) { map.setCenter({ lat: pts[0].lat, lng: pts[0].lng }); map.setZoom(12); }
    else {
      const b = new google.maps.LatLngBounds();
      pts.forEach(x => b.extend({ lat: x.lat, lng: x.lng }));
      map.fitBounds(b, 40);
    }
  }
}

/* =========================================================
 * 場所検索ダイアログ
 * ========================================================= */
let pickerCtx = null, pickerResults = [];

function openPicker(ctx) {
  pickerCtx = ctx;
  ctx.type ||= 'auto';
  $('#pickerTitle').textContent = ctx.title;
  $('#pickerInput').value = '';
  $('#pickerResults').innerHTML = '';
  pickerResults = [];
  renderPickerTypes();
  renderPickerCands();
  $('#picker').showModal();
  return new Promise(res => (ctx.resolve = res));
}
function renderPickerTypes() {
  const box = $('#pickerTypes');
  if (!pickerCtx?.typeToggle) { box.innerHTML = ''; return; }
  const opt = [['auto', '自動で判定'], ['stop', '📍 経由地'], ['spot', 'スポット']];
  box.innerHTML = `<span>追加する種類</span><div class="seg">${opt.map(([v, l]) => `<button type="button" data-type="${v}" class="${pickerCtx.type === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
}
function renderPickerCands() {
  const box = $('#pickerCands');
  const ctx = pickerCtx;
  if (!ctx?.cands) { box.innerHTML = ''; return; }
  const added = ctx.added || new Set();
  // まだ入れていない場所を先に、使用中の場所を後に
  const list = data.candidates.filter(c => !ctx.exclude?.(c) || added.has(c.id))
    .sort((a, b) => (ctx.plan ? isPlaced(ctx.plan, a.id) - isPlaced(ctx.plan, b.id) : 0));
  box.innerHTML = list.length
    ? `<h3 class="sec">登録済みの場所から選ぶ</h3><ul class="results">${list.map(c => `
        <li><div class="info"><div class="name">${c.must ? '★ ' : ''}${esc(c.name)}</div><div class="meta">${esc(usedIn(c.id) || c.addr)}</div></div>
        <button class="pick-btn ${added.has(c.id) ? 'done' : ''}" data-cand="${c.id}">${added.has(c.id) ? '✓ 追加' : '追加'}</button>${usedIn(c.id) ? '' : `<button class="rm-btn" data-delcand="${c.id}" aria-label="登録を消す" title="登録を消す">✕</button>`}</li>`).join('')}</ul>`
    : '<p class="sub">上で検索して追加できます。</p>';
}
function renderPickerResults() {
  const added = pickerCtx?.addedPid || new Set();
  const label = r => (added.has(r.pid) ? '✓ 追加' : pickerCtx?.multi ? '追加' : '選ぶ');
  $('#pickerResults').innerHTML = pickerResults.length
    ? pickerResults.map((r, i) => `<li>
        <div class="info"><div class="name">${esc(r.name)}</div><div class="meta">${esc([PRICE[r.price], r.rating ? '★' + r.rating : '', r.addr].filter(Boolean).join(' · '))}</div></div>
        <button class="pick-btn ${added.has(r.pid) ? 'done' : ''}" data-res="${i}">${label(r)}</button></li>`).join('')
    : '<li class="meta">見つかりませんでした</li>';
}

$('#pickerForm').addEventListener('submit', async e => {
  e.preventDefault();
  const q = $('#pickerInput').value.trim();
  if (!q) return;
  $('#pickerInput').blur();
  $('#pickerResults').innerHTML = '<li class="meta">検索中…</li>';
  try {
    pickerResults = await searchPlaces(q);
    renderPickerResults();
  } catch (err) {
    $('#pickerResults').innerHTML = '';
    toast('検索できませんでした: ' + err.message, 6000);
  }
});
$('#picker').addEventListener('click', e => {
  const ctx = pickerCtx;
  if (!ctx) return;
  const del = e.target.closest('[data-delcand]');
  if (del) {
    const c = candById(del.dataset.delcand);
    if (c && !usedIn(c.id) && confirm(`「${c.name}」の登録を消しますか?`)) { data.candidates = data.candidates.filter(x => x !== c); saveData(); renderPickerCands(); }
    return;
  }
  const tb = e.target.closest('[data-type]');
  const rb = e.target.closest('[data-res]');
  const cb = e.target.closest('[data-cand]');
  if (tb) { ctx.type = tb.dataset.type; renderPickerTypes(); return; }
  if (rb) {
    const r = pickerResults[+rb.dataset.res];
    if (!ctx.multi) { ctx.picked = r; $('#picker').close(); return; }
    (ctx.addedPid ||= new Set()).add(r.pid);
    const c = ctx.onPick(r);
    if (c && ctx.cands) (ctx.added ||= new Set()).add(c.id);
    renderPickerResults(); renderPickerCands();
  } else if (cb) {
    const c = candById(cb.dataset.cand);
    (ctx.added ||= new Set()).add(c.id);
    ctx.onPickCand?.(c);
    renderPickerCands();
  }
});
$('#pickerClose').addEventListener('click', () => $('#picker').close());
$('#picker').addEventListener('close', () => {
  const ctx = pickerCtx; pickerCtx = null;
  ctx?.resolve?.(ctx.picked || null);
});

function ensureCand(place) {
  let c = place.pid ? data.candidates.find(x => x.pid === place.pid) : null;
  if (!c) {
    c = { id: uid(), pid: place.pid || '', name: place.name, addr: place.addr || '', lat: place.lat, lng: place.lng, price: place.price || '', rating: place.rating || 0,
      cost: 0, cur: 'USD', must: false, memo: '' };
    data.candidates.push(c);
    saveData();
  }
  return c;
}

/* =========================================================
 * 汎用フォーム
 * ========================================================= */
function fieldHtml(f) {
  const lab = `<span>${esc(f.label)}</span>`;
  switch (f.type) {
    case 'select':
      return `<label class="f">${lab}<select name="${f.name}">${f.options.map(o => `<option value="${esc(o.v)}" ${String(o.v) === String(f.value) ? 'selected' : ''}>${esc(o.l)}</option>`).join('')}</select></label>`;
    case 'checkbox':
      return `<label class="f check"><input type="checkbox" name="${f.name}" ${f.value ? 'checked' : ''}><span>${esc(f.label)}</span></label>`;
    case 'textarea':
      return `<label class="f">${lab}<textarea name="${f.name}">${esc(f.value)}</textarea></label>`;
    case 'place':
      return `<div class="f">${lab}<div class="place-field">
        <button type="button" class="place-btn ${f.value ? '' : 'unset'}" data-place="${f.name}">${esc(f.value?.name || 'タップして検索')}</button>
        <button type="button" class="icon-btn" data-clear="${f.name}" aria-label="クリア">✕</button></div></div>`;
    case 'money':
      return `<div class="f-row">
        <label class="f">${lab}<input type="number" inputmode="decimal" step="any" name="${f.name}" value="${esc(f.value ?? 0)}"></label>
        <label class="f"><span>通貨</span><select name="${f.curName}">${CURS.map(o => `<option value="${o.v}" ${o.v === f.cur ? 'selected' : ''}>${o.l}</option>`).join('')}</select></label></div>`;
    case 'note':
      return `<p class="sub">${esc(f.label)}</p>`;
    default:
      return `<label class="f">${lab}<input type="${f.type || 'text'}" name="${f.name}" value="${esc(f.value ?? '')}" ${f.type === 'number' ? 'inputmode="decimal" step="any"' : ''} autocomplete="off" ${f.placeholder ? `placeholder="${esc(f.placeholder)}"` : ''}></label>`;
  }
}

function formDialog(title, fields, { deletable = false, deleteLabel = '削除' } = {}) {
  return new Promise(resolve => {
    const dlg = $('#formDlg');
    const places = {};
    fields.filter(f => f.type === 'place').forEach(f => (places[f.name] = f.value || null));
    // 保存ボタンをDOMの先頭に(Enterで削除が押されないように)。見た目は row-reverse で右端
    dlg.innerHTML = `<form method="dialog" class="fd"><h3>${esc(title)}</h3>${fields.map(fieldHtml).join('')}
      <div class="fd-btns">
        <button value="ok" class="primary">保存</button>
        <button value="cancel" class="btn-plain" formnovalidate>キャンセル</button>
        <span class="sp"></span>
        ${deletable ? `<button value="delete" class="btn-danger">${esc(deleteLabel)}</button>` : ''}
      </div></form>`;
    dlg.onclick = async e => {
      const pb = e.target.closest('[data-place]');
      const cb = e.target.closest('[data-clear]');
      if (pb) {
        const f = fields.find(x => x.name === pb.dataset.place);
        const r = await openPicker({ title: f.label + 'を検索' });
        if (r) {
          places[f.name] = { pid: r.pid, name: r.name, addr: r.addr, lat: r.lat, lng: r.lng };
          pb.textContent = r.name; pb.classList.remove('unset');
        }
      } else if (cb) {
        places[cb.dataset.clear] = null;
        const btn = dlg.querySelector(`[data-place="${cb.dataset.clear}"]`);
        btn.textContent = 'タップして検索'; btn.classList.add('unset');
      }
    };
    dlg.onclose = () => {
      const rv = dlg.returnValue;
      if (rv === 'delete') return resolve({ _delete: true });
      if (rv !== 'ok') return resolve(null);
      const form = dlg.querySelector('form');
      const out = { ...places };
      fields.forEach(f => {
        if (f.type === 'place' || f.type === 'note') return;
        const el = form.elements[f.name];
        out[f.name] = f.type === 'checkbox' ? el.checked : (f.type === 'number' || f.type === 'money') ? num(el.value) : el.value.trim();
        if (f.type === 'money') out[f.curName] = form.elements[f.curName].value;
      });
      resolve(out);
    };
    dlg.returnValue = '';
    dlg.showModal();
  });
}

function actionSheet(items) {
  const dlg = $('#menu');
  dlg.innerHTML = `<form method="dialog">${items.map(i => (i.title
    ? `<div class="menu-title">${esc(i.title)}</div>`
    : `<button value="${esc(i.v)}" class="${i.danger ? 'danger' : ''} ${i.rec ? 'rec' : ''}">${esc(i.label)}</button>`)).join('')}
    <button value="" class="muted">閉じる</button></form>`;
  dlg.returnValue = '';
  dlg.showModal();
  return new Promise(res => dlg.addEventListener('close', () => res(dlg.returnValue), { once: true }));
}

/* =========================================================
 * 便の検索ダイアログ
 * ========================================================= */
function legCodes(p, i) {
  const L = p.stops[i].leg;
  return {
    from: L.fromCodes || nearestAirports(stopPlace(p.stops[i - 1])).join(','),
    to: L.toCodes || nearestAirports(stopPlace(p.stops[i])).join(','),
  };
}

function unbundle(p, L) {
  if (!L.bundle) return;
  const other = p.stops.find(s => s.leg.bundle && s.id === L.bundle)?.leg;
  if (other) { other.bundle = null; other.flight = null; other.cost = 0; }
  L.bundle = null;
}

function openFlightSearch(p, i) {
  dateCtx = { p, i };
  const dlg = $('#flightDlg');
  const s = p.stops[i], L = s.leg;
  const a = stopPlace(p.stops[i - 1]), b = stopPlace(s);
  const codes = legCodes(p, i);
  const pairs = p.stops.map((x, k) => ({ x, k })).filter(({ x, k }) => k > 0 && k !== i && x.leg.mode === 'flight');
  const pairSel = L.bundle ? p.stops.findIndex(x => x.id === L.bundle) : '';
  const clsDefault = typeof L.flight?.cls === 'number' ? [...new Set([1, L.flight.cls])] : (settings.flightClasses || [1]);
  let state = { sort: settings.flightSort || 'price', step: 0, results: [], legsOrder: null, params: null, first: null, classes: [1], cls: 1, last: null, mix: null, rule: null };
  const mixRule = () => Object.assign({ hours: 4, short: 1, long: 3 }, settings.mixRule);
  const rule0 = mixRule();
  const clsMode = settings.flightClsMode === 'rule' ? 'rule' : 'same';
  const cond0 = settings.flightCond || {};
  const alli0 = cond0.alliances || (cond0.alliance ? [cond0.alliance] : []);
  const condOn = !!(L.arriveBy || cond0.layMin || cond0.layMax || cond0.maxPrice || alli0.length);
  const hack0 = Object.assign({ near: false, flex: false, flexN: 1, split: false, hubs: '', conn: 3, us: false }, settings.flightHacks);
  hack0.on = hack0.near || hack0.flex || hack0.split || hack0.us;
  const clsOpts = sel => Object.entries(CLASSES).map(([c, n]) => `<option value="${c}" ${+c === sel ? 'selected' : ''}>${n}</option>`).join('');

  dlg.innerHTML = `
    <div class="sheet-head"><h3>✈️ ${esc(a?.name || '')} → ${esc(b?.name || '')}</h3><button class="icon-btn" data-fl="close" aria-label="閉じる">✕</button></div>
    <form class="fl-form" id="flForm">
      <div class="f-row2">
        <label class="f"><span>出発空港</span><input name="from" value="${esc(codes.from)}" autocapitalize="characters" autocomplete="off"></label>
        <label class="f"><span>到着空港</span><input name="to" value="${esc(codes.to)}" autocapitalize="characters" autocomplete="off"></label>
      </div>
      <label class="f"><span>日付</span><input type="date" name="date" value="${esc(L.date)}"></label>
      ${pairs.length ? `<label class="f"><span>まとめて1枚で買う区間(オープンジョー・複数都市)</span><select name="pair">
        <option value="">この区間だけ(片道)</option>
        ${pairs.map(({ x, k }) => `<option value="${k}" ${pairSel === k ? 'selected' : ''}>${esc(stopPlace(p.stops[k - 1])?.name || '')} → ${esc(stopPlace(x)?.name || '')}${x.leg.date ? ' ' + fmtDate(x.leg.date) : ''}</option>`).join('')}
      </select></label>` : ''}
      <div class="f"><span>座席クラス</span>
        <div class="mode-tabs">
          <label><input type="radio" name="clsMode" value="same" ${clsMode === 'same' ? 'checked' : ''}><span>全区間おなじクラス</span></label>
          <label><input type="radio" name="clsMode" value="rule" ${clsMode === 'rule' ? 'checked' : ''}><span>区間の長さで変える</span></label>
        </div>
        <div class="cls-pick" data-mode="same" ${clsMode === 'same' ? '' : 'hidden'}>${Object.entries(CLASSES).map(([c, n]) =>
          `<label><input type="checkbox" name="cls" value="${c}" ${clsDefault.includes(+c) ? 'checked' : ''}><span>${n}</span></label>`).join('')}
          <span class="sub">複数選ぶと並べて比較</span></div>
        <div class="mix-rule rule-form" data-mode="rule" ${clsMode === 'rule' ? '' : 'hidden'}>
          <span>搭乗 <input type="number" name="ruleH" value="${rule0.hours}" min="0" step="0.5" inputmode="decimal"> 時間以内は <select name="ruleS">${clsOpts(rule0.short)}</select></span>
          <span>それより長い区間は <select name="ruleL">${clsOpts(rule0.long)}</select></span>
          <span class="sub">乗り継ぎ便は、区間ごとに別々に買った場合の価格を見積もります</span>
        </div>
      </div>
      <label class="f check"><input type="checkbox" name="nonstop"><span>直行便のみ</span></label>
      <details class="fl-cond" ${condOn ? 'open' : ''}><summary>条件をしぼる${condOn ? '(設定あり)' : ''}</summary>
        <label class="f"><span>到着リミット(この日時までに着きたい)</span><input type="datetime-local" name="arriveBy" value="${esc(L.arriveBy || '')}"></label>
        <div class="f"><span>乗り継ぎの待ち時間</span>
          <div class="range"><input type="number" name="layMin" value="${cond0.layMin || ''}" min="0" step="0.5" inputmode="decimal" placeholder="—"> 時間以上 〜
          <input type="number" name="layMax" value="${cond0.layMax || ''}" min="0" step="0.5" inputmode="decimal" placeholder="—"> 時間以内</div></div>
        <div class="f"><span>予算の上限(この区間・1人)</span>
          <div class="range"><input type="number" name="maxPrice" value="${cond0.maxPrice || ''}" min="0" step="1000" inputmode="numeric" placeholder="上限なし" style="width:9em"> 円まで</div></div>
        <div class="f"><span>アライアンス(全区間。複数選べます)</span>
          <div class="cls-pick">${Object.entries(ALLIANCES).map(([v, n]) =>
            `<label><input type="checkbox" name="alliance" value="${v}" ${alli0.includes(v) ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></div>
      </details>
      <details class="fl-cond" ${hack0.on ? 'open' : ''}><summary>💡 安く探す</summary>
        <label class="f check"><input type="checkbox" name="hNear" ${hack0.near ? 'checked' : ''}><span>近くの空港もまとめて探す <small class="sub">(追加の検索なし)</small></span></label>
        <label class="f check"><input type="checkbox" name="hFlex" ${hack0.flex ? 'checked' : ''}><span>日付を前後
          <select name="hFlexN">${[1, 2, 3].map(n => `<option value="${n}" ${hack0.flexN === n ? 'selected' : ''}>${n}</option>`).join('')}</select> 日ずらして比べる</span></label>
        <label class="f check"><input type="checkbox" name="hSplit" ${hack0.split ? 'checked' : ''}><span>乗り継ぎ地で分けて買う(別切り)</span></label>
        <div class="range sub-opt">経由地 <input name="hHubs" value="${esc(hack0.hubs || '')}" placeholder="自動" autocapitalize="characters" autocomplete="off" style="width:8em">
          乗り継ぎ <input type="number" name="hConn" value="${hack0.conn || 3}" min="1" step="0.5" inputmode="decimal"> 時間以上</div>
        <label class="f check"><input type="checkbox" name="hUS" ${hack0.us ? 'checked' : ''}><span>アメリカ向けのGoogleの価格と比べる</span></label>
        <p class="sub" style="margin:0">相場(今の価格が安いか高いか)は、いつも自動で表示します。</p>
      </details>
      <div class="btn-row">
        <button class="primary" type="submit">検索 <small id="flCount"></small></button>
        <a class="text-btn" id="gfLink" target="_blank" rel="noopener" href="${gfUrl(codes.from, codes.to, L.date)}">Google Flightsで開く ↗</a>
      </div>
    </form>
    <p class="sub" id="flStatus">${settings.flightProxy ? '空港コードは複数をカンマ区切りで指定できます(例: JFK,LGA,EWR)' : '⚠️ アプリ内で便を検索するには、メニュー →「設定」で中継URLを入れてください。'}</p>
    <div class="fl-extras" id="flExtras"></div>
    <ul class="fl-results" id="flResults"></ul>`;

  const form = $('#flForm', dlg);
  const status = msg => ($('#flStatus', dlg).textContent = msg);
  form.addEventListener('input', () => {
    $('#gfLink', dlg).href = gfUrl(form.from.value.trim(), form.to.value.trim(), form.date.value);
  });
  dlg.onchange = e => {
    if (e.target.name !== 'flSort') return;
    state.sort = e.target.value; settings.flightSort = state.sort; saveSettings();
    reshow();
  };
  form.addEventListener('change', e => {
    if (e.target.name !== 'clsMode') return;
    form.querySelectorAll('[data-mode]').forEach(el => (el.hidden = el.dataset.mode !== e.target.value));
  });

  // ---- 検索条件(到着リミット・乗り継ぎ時間・予算・アライアンス) ----
  const passesCond = o => {
    const c = state.cond;
    if (!c) return true;
    if (c.arriveBy && state.legsOrder.length === 1 && o.arr.time > c.arriveBy.replace('T', ' ')) return false;
    if (c.layMin && o.lay.some(l => l.mins < c.layMin * 60)) return false;
    if (c.layMax && o.lay.some(l => l.mins > c.layMax * 60)) return false;
    if (c.alliances.length && !o.segs.every(s => c.alliances.includes(allianceOf(s.num)))) return false;
    return true;
  };
  const condParams = (c, withPrice, date = state.legsOrder[0].date) => {
    const q = {};
    if (c.alliances.length) q.include_airlines = c.alliances.join(',');
    if (c.layMin || c.layMax) q.layover_duration = `${Math.round((c.layMin || 0) * 60)},${Math.round((c.layMax || 24) * 60)}`;
    if (withPrice && c.maxPrice) q.max_price = c.maxPrice;
    if (c.arriveBy && state.legsOrder.length === 1 && c.arriveBy.slice(0, 10) === date) {
      const [h, m] = c.arriveBy.slice(11, 16).split(':').map(Number);
      const end = m ? h : h - 1;
      if (end >= 0) q.outbound_times = `0,23,0,${end}`;
    }
    return q;
  };

  // ---- 区間ごとの価格(片道で検索した結果を覚えておく) ----
  const segPrice = new Map(), routeDone = new Set();
  const routeKey = (s, c) => `${s.from}|${s.to}|${s.dep.slice(0, 10)}|${c}`;
  const lookup = (s, c) => (routeDone.has(routeKey(s, c)) ? segPrice.get(routeKey(s, c) + '|' + normNum(s.num)) ?? null : undefined);
  const searchRoute = async (s, c) => {
    const k = routeKey(s, c);
    if (routeDone.has(k)) return;
    const j = await flightApi({ type: 2, stops: 1, departure_id: s.from, arrival_id: s.to, outbound_date: s.dep.slice(0, 10), travel_class: c });
    for (const o of [...(j.best_flights || []), ...(j.other_flights || [])]) {
      if ((o.flights || []).length !== 1 || o.price == null) continue;
      const kk = k + '|' + normNum(o.flights[0].flight_number);
      if (!segPrice.has(kk) || o.price < segPrice.get(kk)) segPrice.set(kk, o.price);
    }
    routeDone.add(k);
  };
  const applyRule = (segs, r) => segs.map(s => (s.mins <= r.hours * 60 ? r.short : r.long));
  // ルールを当てはめたときの価格
  const ruleInfo = row => {
    const pick = applyRule(row.f.segs, state.rule);
    if (pick.every(c => c === pick[0])) {
      const v = row.prices[pick[0]];
      return { pick, uniform: true, total: v ?? null, pending: false, missing: v == null };
    }
    const ps = pick.map((c, n) => lookup(row.f.segs[n], c));
    const pending = ps.some(x => x === undefined);
    const missing = ps.some(x => x === null);
    return { pick, uniform: false, total: pending || missing ? null : ps.reduce((a, b) => a + b, 0), pending, missing };
  };

  const rowKey = o => o.numbers.join() + o.dep.time;
  // クラスごとの検索結果を、同じ便どうしで1行にまとめる
  const showResults = (byCls, title, errs = []) => {
    state.last = { byCls, title, errs }; state.mix = null;
    const map = new Map();
    let dropped = 0;
    for (const { c, j } of byCls) {
      const opts = [...(j.best_flights || []), ...(j.other_flights || [])].map(parseOption).filter(Boolean);
      for (const o of opts) {
        if (!passesCond(o)) { dropped++; continue; }
        const k = rowKey(o);
        let row = map.get(k);
        if (!row) map.set(k, (row = { f: o, prices: {}, tokens: {} }));
        if (row.prices[c] == null || (o.price != null && o.price < row.prices[c])) { row.prices[c] = o.price; row.tokens[c] = o.token; }
      }
    }
    const cs = byCls.map(x => x.c);
    const max = state.cond?.maxPrice || 0;
    let rows = [...map.values()];
    let priceKey;
    if (state.rule) {
      rows.forEach(r => (r.rule = ruleInfo(r)));
      if (max) rows = rows.filter(r => r.rule.pending || (r.rule.total != null && r.rule.total <= max));
      priceKey = r => r.rule.total ?? (r.rule.pending ? 1e12 : 2e12);
    } else {
      if (max) rows = rows.filter(r => cs.some(c => r.prices[c] != null && r.prices[c] <= max));
      priceKey = r => Math.min(...cs.map(c => (r.prices[c] != null && !(max && r.prices[c] > max) ? r.prices[c] : Infinity)));
    }
    const sortKey = {
      price: priceKey,
      dur: r => r.f.mins,
      stops: r => r.f.segs.length,
      dep: r => tms(r.f.dep.time),
      arr: r => tms(r.f.arr.time),
    }[state.sort] || priceKey;
    rows.sort((a, b) => (sortKey(a) - sortKey(b)) || (priceKey(a) - priceKey(b)));
    state.results = rows.slice(0, 30);
    state.cs = cs;
    const over = v => !!max && v != null && v > max;
    const cheapest = Object.fromEntries(cs.map(c => [c, Math.min(...state.results.map(r => (over(r.prices[c]) ? Infinity : r.prices[c] ?? Infinity)))]));
    const notes = [];
    if (dropped || (max && map.size > rows.length)) notes.push('条件に合わない便を除きました');
    if (errs.length) notes.push('⚠️ ' + errs.join(' / '));
    status((state.results.length ? title : '条件に合う便が見つかりませんでした。日付・空港・条件を変えてみてください。') + (notes.length ? ' · ' + notes.join(' · ') : ''));
    const ruleBest = state.rule ? Math.min(...state.results.map(r => r.rule.total ?? Infinity)) : Infinity;
    const sumCells = [
      ...(state.rule ? [`<div><span>ルールどおりの最安</span><b>${isFinite(ruleBest) ? fmtJPY(ruleBest) : '—'}</b></div>`] : []),
      ...(cs.length > 1 || state.rule ? cs.map(c => `<div><span>通しで${CLASSES[c]}の最安</span><b>${isFinite(cheapest[c]) ? fmtJPY(cheapest[c]) : '—'}</b></div>`) : []),
    ];
    const summary = (sumCells.length && state.results.length ? `<li class="cls-sum">${sumCells.join('')}</li>` : '')
      + (state.results.length > 1 ? `<li class="sort-bar"><label>並べ替え <select name="flSort">${Object.entries(FLIGHT_SORTS).map(([v, n]) =>
        `<option value="${v}" ${state.sort === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label></li>` : '');
    const one = cs.length === 1 && !state.rule;
    $('#flResults', dlg).innerHTML = summary + state.results.map((r, k) => {
      const f = r.f, ri = r.rule;
      const ruleBox = !ri ? '' : `
        <div class="rule-box">
          <div class="rule-cls">${ri.uniform ? `全区間 ${CLASSES[ri.pick[0]]}(通し)` : esc(f.segs.map((s, n) => `${s.from}-${s.to} ${CLS_SHORT[ri.pick[n]]}`).join(' / ') + '(区間ごとに購入)')}</div>
          ${ri.uniform
            ? (ri.total != null ? `<button type="button" class="rule-pick" data-pick="${k}" data-cls="${ri.pick[0]}">${fmtJPY(ri.total)}<small>これにする</small></button>` : '<span class="na">このクラスの席なし</span>')
            : ri.total != null ? `<button type="button" class="rule-pick" data-ruleuse="${k}">${fmtJPY(ri.total)}<small>これにする</small></button>`
            : ri.pending ? `<button type="button" class="chip-btn" data-mix="${k}">見積もる ›</button>`
            : '<span class="na">一部の区間が見つからず</span>'}
        </div>`;
      return `
      <li ${one ? `data-pick="${k}" data-cls="${cs[0]}"` : ''} class="${one ? '' : 'multi'}">
        <div class="fl-main">
          ${f.logo ? `<img src="${esc(f.logo)}" alt="" width="28" height="28" loading="lazy">` : '<span class="kind">✈️</span>'}
          <div class="info">
            <div class="name">${esc(flightLine(f))}</div>
            <div class="meta">${esc(`${f.airlines.join(' / ')} ${f.numbers.join('→')} · ${fmtDur(f.mins * 60)} · ${flightStops(f)}`)}</div>
            ${f.segs.length > 1 ? `<div class="meta">${esc(f.segs.map(s => `${s.from}→${s.to} ${fmtDur(s.mins * 60)}`).join(' / '))}</div>` : ''}
            ${allianceBadges(f)}
            ${one && mixedNote(f) ? `<div class="meta warn-txt">${esc(mixedNote(f))}</div>` : ''}
            ${state.us?.has(rowKey(f)) ? `<div class="meta us-price">🇺🇸 アメリカ向け ${fmtUSD(state.us.get(rowKey(f)))}(約${fmtJPY(state.us.get(rowKey(f)) * settings.rate)})</div>` : ''}
          </div>
          ${one ? `<div class="fl-price">${r.prices[cs[0]] != null ? fmtJPY(r.prices[cs[0]]) : '—'}</div>` : ''}
        </div>
        ${ruleBox}
        ${one ? '' : `<div class="cls-prices">${cs.map(c => over(r.prices[c])
          ? `<span class="na"><small>${state.rule ? '通しで' : ''}${CLASSES[c]}</small>${fmtJPY(r.prices[c])} 予算オーバー</span>`
          : r.prices[c] !== undefined
          ? `<button type="button" data-pick="${k}" data-cls="${c}" class="${r.prices[c] === cheapest[c] ? 'best' : ''}"><small>${state.rule ? '通しで' : ''}${CLASSES[c]}</small>${r.prices[c] != null ? fmtJPY(r.prices[c]) : '価格不明'}</button>`
          : `<span class="na"><small>${CLASSES[c]}</small>設定なし</span>`).join('')}</div>`}
        <details class="itin-box"><summary>行程の詳細</summary>${flightDetailHTML(f, { showCls: one })}</details>
        ${f.segs.length > 1 && state.legsOrder.length === 1
          ? `<button type="button" class="text-btn mix-btn" data-mix="${k}">区間ごとにクラスを変えて見積もる ›</button>` : ''}
      </li>`;
    }).join('');
  };
  const reshow = () => { const l = state.last; showResults(l.byCls, l.title, l.errs); };

  // ルールで区間ごとにクラスが分かれる便を、自動で見積もる(検索回数に上限)
  const MIX_AUTO = 6;
  const autoEstimate = async () => {
    const want = new Map();
    for (const r of state.results) {
      if (!r.rule || r.rule.uniform || !r.rule.pending) continue;
      const need = r.f.segs.map((s, n) => [routeKey(s, r.rule.pick[n]), s, r.rule.pick[n]]).filter(([k]) => !routeDone.has(k) && !want.has(k));
      if (want.size + need.length > MIX_AUTO) break;
      need.forEach(([k, s, c]) => want.set(k, [s, c]));
    }
    if (!want.size) return 0;
    status(`乗り継ぎ便の区間ごとの価格を見積もり中…(検索${want.size}回分)`);
    await Promise.allSettled([...want.values()].map(([s, c]) => searchRoute(s, c)));
    return want.size;
  };

  // 選んだクラスをそれぞれ検索(1クラス=検索1回)
  const searchClasses = async (params, classes) => {
    const rs = await Promise.allSettled(classes.map(c => flightApi({ ...params, travel_class: c })));
    const ok = [], errs = [];
    rs.forEach((r, n) => r.status === 'fulfilled' ? ok.push({ c: classes[n], j: r.value }) : errs.push(`${CLASSES[classes[n]]}: ${r.reason.message}`));
    if (!ok.length) throw new Error(errs.join(' / '));
    return { ok, errs };
  };

  const useMix = (row, pick, total) => {
    const { token, ...f } = row.f;
    const leg = state.legsOrder[0];
    unbundle(p, L);
    Object.assign(L, { flight: { ...f, price: total, cls: 'mix', segCls: pick.slice() }, cost: total, cur: 'JPY', date: leg.date, fromCodes: leg.from, toCodes: leg.to, arriveBy: state.cond?.arriveBy || '' });
    dlg.close(); commit(); toast('便を設定しました(区間ごとにクラスを変更)');
  };

  // ---- 区間ごとにクラスを変える画面 ----
  const openMix = row => {
    state.mix = { row, pick: row.rule ? row.rule.pick.slice() : applyRule(row.f.segs, mixRule()), busy: false };
    drawMix();
  };
  const mixPrices = m => m.pick.map((c, n) => lookup(m.row.f.segs[n], c));
  const drawMix = () => {
    const m = state.mix, r = mixRule(), segs = m.row.f.segs;
    const ps = mixPrices(m);
    const total = ps.every(x => typeof x === 'number') ? ps.reduce((a, b) => a + b, 0) : null;
    const need = ps.filter(x => x === undefined).length;
    const through = Object.entries(m.row.prices).filter(([, v]) => v != null);
    status('区間ごとにクラスを選んで「見積もる」を押してください');
    $('#flResults', dlg).innerHTML = `
      <li class="mix">
        <button type="button" class="text-btn" data-mixact="back">‹ 便の一覧に戻る</button>
        <div class="mix-rule">
          <span>搭乗 <input type="number" name="mixH" value="${r.hours}" min="0" step="0.5" inputmode="decimal"> 時間以内は <select name="mixS">${clsOpts(r.short)}</select></span>
          <span>それより長い区間は <select name="mixL">${clsOpts(r.long)}</select></span>
          <button type="button" class="chip-btn" data-mixact="rule">当てはめる</button>
        </div>
        ${segs.map((s, n) => `<div class="mix-seg">
            <div class="name">${esc(`${s.from} ${hhmm(s.dep)} → ${s.to} ${hhmm(s.arr)}`)}</div>
            <div class="meta">${esc(`${s.airline} ${s.num} · 搭乗 ${fmtDur(s.mins * 60)}`)}</div>
            <div class="cls-seg">${Object.entries(CLS_SHORT).map(([c, nm]) =>
              `<button type="button" data-mixseg="${n}" data-c="${c}" class="${m.pick[n] === +c ? 'on' : ''}">${nm}</button>`).join('')}
              <span class="mix-price">${ps[n] === undefined ? '' : ps[n] === null ? 'この便は見つからず' : fmtJPY(ps[n])}</span>
            </div>
          </div>`).join('')}
        <div class="mix-sum">
          ${through.map(([c, v]) => `<div><span>通しで${CLASSES[c]}</span><b>${fmtJPY(v)}</b></div>`).join('')}
          <div class="mix-total"><span>この組み合わせ(区間ごとに購入)</span><b>${total != null ? fmtJPY(total) : '—'}</b>${total != null && state.cond?.maxPrice && total > state.cond.maxPrice ? '<span class="warn-txt">予算オーバー</span>' : ''}</div>
        </div>
        <div class="btn-row">
          ${need || m.busy
            ? `<button type="button" class="primary" data-mixact="est" ${m.busy ? 'disabled' : ''}>${m.busy ? '見積もり中…' : `見積もる(検索${need}回分)`}</button>`
            : ''}
          <button type="button" class="${need || m.busy ? 'chip-btn' : 'primary'}" data-mixact="use" ${total != null && !need ? '' : 'disabled'}>この組み合わせで決める</button>
        </div>
        <p class="sub">※ 区間ごとに別々の航空券として買った場合の目安です。前の便が遅れても次の便に振り替えてもらえず、荷物の預け直しも必要になることがあります。航空会社のサイトや旅行会社では、1枚の航空券でクラスを混ぜて買えて、この合計より安くなることもあります。</p>
      </li>`;
  };
  const mixClick = async e => {
    const m = state.mix;
    const seg = e.target.closest('[data-mixseg]');
    if (seg) { m.pick[+seg.dataset.mixseg] = +seg.dataset.c; drawMix(); return; }
    const act = e.target.closest('[data-mixact]')?.dataset.mixact;
    if (act === 'back') { reshow(); return; }
    if (act === 'rule') {
      const box = $('.mix .mix-rule', dlg);
      settings.mixRule = { hours: num(box.querySelector('[name=mixH]').value), short: +box.querySelector('[name=mixS]').value, long: +box.querySelector('[name=mixL]').value };
      saveSettings();
      m.pick = applyRule(m.row.f.segs, settings.mixRule);
      drawMix(); return;
    }
    if (act === 'est') {
      m.busy = true; drawMix();
      const segs = m.row.f.segs;
      const rs = await Promise.allSettled(segs.map((s, n) => searchRoute(s, m.pick[n])));
      const errs = rs.map((r, n) => r.status === 'rejected' ? `${segs[n].from}→${segs[n].to}: ${r.reason.message}` : '').filter(Boolean);
      m.busy = false; drawMix();
      if (errs.length) status('一部の区間を見積もれませんでした: ' + errs.join(' / '));
      return;
    }
    if (act === 'use') {
      const ps = mixPrices(m);
      if (!ps.every(x => typeof x === 'number')) return;
      useMix(m.row, m.pick, ps.reduce((a, b) => a + b, 0));
    }
  };

  // ---- 安く探す ----
  const addDays = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const tms = s => new Date(String(s).replace(' ', 'T')).getTime();
  const readHacks = () => ({
    near: form.hNear.checked, flex: form.hFlex.checked, flexN: +form.hFlexN.value || 1,
    split: form.hSplit.checked, hubs: form.hHubs.value.trim().toUpperCase().replace(/\s/g, ''), conn: num(form.hConn.value) || 3,
    us: form.hUS.checked,
  });
  // この検索で使う回数の目安
  const updateCount = () => {
    const h = readHacks();
    const rule = form.clsMode.value === 'rule';
    const ncls = rule ? (+form.ruleS.value === +form.ruleL.value ? 1 : 2) : form.querySelectorAll('[name="cls"]:checked').length;
    const single = !form.pair?.value;
    let n = ncls;
    if (single && h.flex) n += h.flexN * 2;
    if (single && h.split) n += (h.hubs ? h.hubs.split(',').filter(Boolean).length : 2) * 2 * (rule && ncls > 1 ? 2 : 1);
    if (single && h.us) n += 1;
    $('#flCount', dlg).textContent = `(検索 約${n}回分${rule ? '+見積もり最大6回' : ''})`;
  };
  form.addEventListener('input', updateCount);
  form.addEventListener('change', updateCount);
  updateCount();

  const renderExtras = () => {
    const ex = state.extras || {};
    const parts = [];
    if (ex.insight) {
      const pi = ex.insight;
      const lv = { low: '安め', typical: 'ふつう', high: '高め' }[String(pi.price_level || '').toLowerCase()] || pi.price_level || '';
      const rg = pi.typical_price_range;
      parts.push(`<div class="ex-card">📊 <b>相場</b> ${rg ? `ふだんは ${fmtJPY(rg[0])}〜${fmtJPY(rg[1])}` : ''}${pi.lowest_price ? ` · 今の最安 ${fmtJPY(pi.lowest_price)}` : ''}${lv ? ` は<b class="lv-${esc(String(pi.price_level).toLowerCase())}">「${esc(lv)}」</b>` : ''}</div>`);
    }
    if (ex.flex === 'loading') parts.push('<div class="ex-card sub">📅 前後の日付の価格を調べています…</div>');
    else if (Array.isArray(ex.flex)) {
      const ps = ex.flex.map(x => x.price).filter(x => x != null);
      const lo = ps.length ? Math.min(...ps) : null;
      parts.push(`<div class="ex-card"><div>📅 <b>日付をずらすと</b>(${CLASSES[ex.flexCls]}の最安・タップでその日を表示)</div>
        <div class="flex-strip">${ex.flex.map(x => `<button type="button" data-flexdate="${x.d}" class="${x.d === form.date.value ? 'cur' : ''} ${x.price != null && x.price === lo ? 'low' : ''}">
          <small>${esc(fmtDate(x.d))}</small>${x.price == null ? '—' : fmtJPY(x.price)}</button>`).join('')}</div></div>`);
    }
    if (ex.us === 'loading') parts.push('<div class="ex-card sub">🇺🇸 アメリカ向けの価格を調べています…</div>');
    else if (ex.us) {
      const { usd, jpy } = ex.us;
      const diff = usd != null && jpy != null ? jpy - usd * settings.rate : null;
      parts.push(`<div class="ex-card">🇺🇸 <b>アメリカ向けのGoogle</b>の最安 ${usd != null ? `${fmtUSD(usd)}(約${fmtJPY(usd * settings.rate)})` : '—'}
        ${diff != null ? (diff > 0 ? ` · 日本向けより<b class="lv-low">約${fmtJPY(diff)}安い</b>` : ' · 日本向けのほうが安いか同じです') : ''}
        <div class="sub" style="margin:2px 0 0">米国向けの価格は、航空会社のアメリカのサイト(英語・ドル払い)で買うと出ることがあります。同じ便の米国向け価格は各便の下にも出ます。</div></div>`);
    }
    if (ex.split === 'loading') parts.push('<div class="ex-card sub">✂️ 乗り継ぎ地で分けた場合を調べています…</div>');
    else if (ex.split) {
      const best = ex.splitBase;
      parts.push(`<div class="ex-card"><div>✂️ <b>乗り継ぎ地で分けて買うと</b>(経由: ${esc(ex.splitHubs.join(', ') || 'なし')})</div>
        ${ex.split.length ? `<ul class="split-list">${ex.split.map((f, n) => `<li>
          <div class="split-row">
            <div class="info"><div class="name">${esc(flightLine(f))}</div>
              <div class="meta">${esc(`${f.numbers.join('→')} · ${f.splitAt}で乗り継ぎ ${fmtDur(f.lay.find(l => l.self).mins * 60)}(自分で乗り継ぎ)`)}</div>
              ${best != null ? `<div class="meta ${f.price < best ? 'lv-low' : ''}">${f.price < best ? `通しの最安より ${fmtJPY(best - f.price)} 安い` : `通しの最安より ${fmtJPY(f.price - best)} 高い`}</div>` : ''}</div>
            <button type="button" class="rule-pick" data-split="${n}">${fmtJPY(f.price)}<small>これにする</small></button>
          </div>
          <details class="itin-box"><summary>行程の詳細</summary>${flightDetailHTML(f)}</details></li>`).join('')}</ul>
          <p class="sub" style="margin:4px 0 0">※ 別々の航空券なので、前の便が遅れても次の便は保証されません。荷物も一度受け取って預け直しです。乗り継ぎ時間は長めに取ってください。</p>`
        : '<div class="sub" style="margin:4px 0 0">条件に合う組み合わせは見つかりませんでした。</div>'}</div>`);
    }
    $('#flExtras', dlg).innerHTML = parts.join('');
  };

  // 乗り継ぎ地で分けて買う: 出発→経由地、経由地→到着 を別々に検索して組み合わせる
  const searchSplit = async (ctx, hubs) => {
    const { fromQ, toQ, date, classes, cond } = ctx;
    const extra = {};
    if (cond.alliances.length) extra.include_airlines = cond.alliances.join(',');
    const piece = async (dep, arr) => {
      // ルールのときは両クラスを検索して、搭乗時間でどちらの価格を使うか決める
      const cls = state.rule ? classes : [classes[0]];
      const rs = await Promise.all(cls.map(c => flightApi({ type: 2, stops: 1, departure_id: dep, arrival_id: arr, outbound_date: date, travel_class: c, ...extra })
        .then(j => ({ c, opts: [...(j.best_flights || []), ...(j.other_flights || [])].map(parseOption).filter(Boolean) }))));
      const by = new Map();
      for (const { c, opts } of rs) for (const o of opts) {
        if (o.price == null) continue;
        const k = rowKey(o);
        if (!by.has(k)) by.set(k, { o, p: {} });
        const e = by.get(k);
        if (e.p[c] == null || o.price < e.p[c]) e.p[c] = o.price;
      }
      return [...by.values()].map(({ o, p }) => {
        const c = state.rule ? (o.mins <= state.rule.hours * 60 ? state.rule.short : state.rule.long) : classes[0];
        return p[c] != null ? { o, price: p[c], c } : null;
      }).filter(Boolean)
        .filter(x => !cond.alliances.length || x.o.segs.every(s => cond.alliances.includes(allianceOf(s.num))));
    };
    const out = [];
    for (const H of hubs) {
      let A, B;
      try { [A, B] = await Promise.all([piece(fromQ, H), piece(H, toQ)]); } catch { continue; }
      for (const a of A) for (const b of B) {
        const gap = (tms(b.o.dep.time) - tms(a.o.arr.time)) / 60000;
        if (gap < ctx.conn * 60 || gap > (cond.layMax ? cond.layMax * 60 : 12 * 60)) continue;
        if (cond.layMin && gap < cond.layMin * 60) continue;
        if (cond.arriveBy && b.o.arr.time > cond.arriveBy.replace('T', ' ')) continue;
        const total = a.price + b.price;
        if (cond.maxPrice && total > cond.maxPrice) continue;
        out.push({
          price: total, mins: a.o.mins + gap + b.o.mins, logo: a.o.logo,
          airlines: [...new Set([...a.o.airlines, ...b.o.airlines])], numbers: [...a.o.numbers, ...b.o.numbers],
          dep: a.o.dep, arr: b.o.arr,
          lay: [...a.o.lay, { id: H, name: '', mins: Math.round(gap), overnight: false, self: true }, ...b.o.lay],
          segs: [...a.o.segs, ...b.o.segs], co2: 0, notes: [], splitAt: H, splitPrices: [a.price, b.price],
          cls: state.rule ? 'mix' : classes[0],
          ...(state.rule ? { segCls: [...a.o.segs.map(() => a.c), ...b.o.segs.map(() => b.c)] } : {}),
        });
      }
    }
    return out.sort((x, y) => x.price - y.price).slice(0, 5);
  };

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const keepFlex = state.keepFlex; state.keepFlex = false;
    const from = form.from.value.trim().toUpperCase().replace(/\s/g, '');
    const to = form.to.value.trim().toUpperCase().replace(/\s/g, '');
    const date = form.date.value;
    if (!from || !to || !date) { status('出発空港・到着空港・日付を入れてください'); return; }
    const k = form.pair?.value ? +form.pair.value : null;
    const mode = form.clsMode.value;
    if (mode === 'rule' && k != null) { status('「区間の長さで変える」は、まとめ買いの検索では使えません。「全区間おなじクラス」にしてください'); return; }
    // 条件
    const cond = {
      arriveBy: form.arriveBy.value,
      layMin: num(form.layMin.value), layMax: num(form.layMax.value),
      maxPrice: num(form.maxPrice.value),
      alliances: [...form.querySelectorAll('[name="alliance"]:checked')].map(x => x.value),
    };
    if (cond.layMin && cond.layMax && cond.layMin > cond.layMax) { status('乗り継ぎ時間の下限が上限より長くなっています'); return; }
    if (cond.arriveBy && cond.arriveBy.slice(0, 10) < date) { status('到着リミットが出発日より前になっています'); return; }
    settings.flightCond = { layMin: cond.layMin, layMax: cond.layMax, maxPrice: cond.maxPrice, alliances: cond.alliances };
    const hacks = readHacks();
    settings.flightHacks = hacks;
    const single = k == null;
    // 近くの空港もまとめて(1回の検索に複数の空港を入れるだけなので回数は増えない)
    const fromQ = single && hacks.near ? withNearby(from) : from;
    const toQ = single && hacks.near ? withNearby(to) : to;
    const base = form.nonstop.checked ? { stops: 1 } : {};
    let params;
    if (single) {
      state.legsOrder = [{ i, from, to, date }];
      params = { ...base, type: 2, departure_id: fromQ, arrival_id: toQ, outbound_date: date };
    } else {
      const other = p.stops[k].leg;
      const oc = legCodes(p, k);
      if (!other.date) { status('まとめる区間の日付を、先にその区間で設定してください'); return; }
      const legs = [{ i, from, to, date }, { i: k, from: oc.from, to: oc.to, date: other.date }].sort((x, y) => x.i - y.i);
      state.legsOrder = legs;
      params = { ...base, type: 3, multi_city_json: JSON.stringify(legs.map(x => ({ departure_id: x.from, arrival_id: x.to, date: x.date }))) };
    }
    state.cond = cond;
    let classes;
    if (mode === 'rule') {
      const r = { hours: num(form.ruleH.value), short: +form.ruleS.value, long: +form.ruleL.value };
      settings.mixRule = r;
      state.rule = r;
      classes = [...new Set([r.short, r.long])];
    } else {
      classes = [...form.querySelectorAll('[name="cls"]:checked')].map(x => +x.value);
      if (!classes.length) { status('座席クラスを1つ以上選んでください'); return; }
      settings.flightClasses = classes;
      state.rule = null;
    }
    settings.flightClsMode = mode;
    saveSettings();
    // 予算の上限は、ルールで区間ごとに買う場合は合計で判断するので、検索時には付けない
    const mk = d => ({ ...params, ...(single ? { outbound_date: d } : {}), ...condParams(cond, mode !== 'rule', d) });
    params = mk(date);
    state.params = params; state.step = 0; state.first = null; state.classes = classes;
    state.us = null;
    state.extras = keepFlex && state.extras?.flex ? { flex: state.extras.flex, flexCls: state.extras.flexCls } : {};
    renderExtras();
    status(classes.length > 1 ? `検索中…(${classes.length}クラス分)` : '検索中…'); $('#flResults', dlg).innerHTML = '';
    let ok, errs;
    try {
      ({ ok, errs } = await searchClasses(params, classes));
    } catch (err) { status('検索できませんでした: ' + err.message); return; }
    const pick = mode === 'rule' ? 'ルールどおりの価格が安い順' : classes.length > 1 ? 'クラスの価格をタップで選択' : 'タップで選択';
    const nearNote = fromQ !== from || toQ !== to ? `(近くの空港も含めて検索: ${fromQ} → ${toQ})` : '';
    showResults(ok, (state.legsOrder.length > 1 ? `① 1つ目の区間の便の${pick}(価格は全区間の合計)` : pick) + nearNote, errs);
    const pi = ok.find(x => x.j.price_insights)?.j.price_insights;
    if (pi) state.extras.insight = pi;
    renderExtras();

    const jobs = [];
    if (state.rule) jobs.push(autoEstimate().then(n => { if (n) state.last.title = `ルールどおりの価格が安い順(区間の見積もりに検索${n}回分使用)${nearNote}`; }));
    if (single && hacks.flex && !keepFlex) {
      const fc = classes[0];
      const today = new Date().toISOString().slice(0, 10);
      const ds = [];
      for (let n = -hacks.flexN; n <= hacks.flexN; n++) {
        const d = addDays(date, n);
        if (d < today || (cond.arriveBy && d > cond.arriveBy.slice(0, 10))) continue;
        ds.push(d);
      }
      state.extras.flex = 'loading'; state.extras.flexCls = fc; renderExtras();
      jobs.push(Promise.all(ds.map(async d => {
        try {
          const j = d === date ? ok.find(x => x.c === fc).j : await flightApi({ ...mk(d), travel_class: fc });
          const ps = [...(j.best_flights || []), ...(j.other_flights || [])].map(parseOption).filter(Boolean)
            .filter(passesCond).map(o => o.price).filter(x => x != null && (!cond.maxPrice || mode === 'rule' || x <= cond.maxPrice));
          return { d, price: ps.length ? Math.min(...ps) : null };
        } catch { return { d, price: null }; }
      })).then(r => { state.extras.flex = r; renderExtras(); }));
    }
    if (single && hacks.us) {
      state.extras.us = 'loading'; renderExtras();
      const q = { ...params, travel_class: classes[0], gl: 'us', currency: 'USD' };
      delete q.max_price; // 円の上限はドルの検索には使えない
      jobs.push(flightApi(q).then(j => {
        const m = new Map();
        for (const o of [...(j.best_flights || []), ...(j.other_flights || [])].map(parseOption).filter(Boolean)) {
          if (o.price == null || !passesCond(o)) continue;
          const kk = rowKey(o);
          if (!m.has(kk) || o.price < m.get(kk)) m.set(kk, o.price);
        }
        state.us = m;
        const jp = ok.find(x => x.c === classes[0]).j;
        const jps = [...(jp.best_flights || []), ...(jp.other_flights || [])].map(parseOption).filter(Boolean).filter(passesCond).map(o => o.price).filter(x => x != null);
        state.extras.us = { usd: m.size ? Math.min(...m.values()) : null, jpy: jps.length ? Math.min(...jps) : null };
      }).catch(err => { state.extras.us = null; status('アメリカ向けの価格を取れませんでした: ' + err.message); }));
    }
    if (single && hacks.split) {
      let hubs = hacks.hubs ? hacks.hubs.split(',').filter(Boolean) : [];
      if (!hubs.length) { // 結果に多く出てくる乗り継ぎ空港を上位2つ
        const cnt = {};
        state.results.forEach(r => r.f.lay.forEach(l => { if (l.id) cnt[l.id] = (cnt[l.id] || 0) + 1; }));
        hubs = Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(x => x[0]).slice(0, 2);
      }
      const ends = new Set([...fromQ.split(','), ...toQ.split(',')]);
      hubs = hubs.filter(h => !ends.has(h));
      state.extras.splitHubs = hubs;
      const best = state.rule
        ? Math.min(...state.results.map(r => r.rule?.total ?? Infinity))
        : Math.min(...state.results.map(r => r.prices[classes[0]] ?? Infinity));
      state.extras.splitBase = isFinite(best) ? best : null;
      if (hubs.length) {
        state.extras.split = 'loading'; renderExtras();
        jobs.push(searchSplit({ fromQ, toQ, date, classes, cond, conn: hacks.conn }, hubs)
          .then(r => { state.extras.split = r; }).catch(() => { state.extras.split = []; }));
      } else { state.extras.split = []; }
    }
    await Promise.all(jobs);
    if (state.rule || state.us) {
      reshow();
      if (state.rule) { const b = Math.min(...state.results.map(r => r.rule?.total ?? Infinity)); if (state.extras.splitBase != null && isFinite(b)) state.extras.splitBase = Math.min(state.extras.splitBase, b); }
    }
    renderExtras();
  });

  dlg.onclick = async e => {
    if (e.target.closest('[data-fl="close"]')) { dlg.close(); return; }
    if (e.target.closest('.itin-box')) return; // 詳細の開閉では便を選ばない
    if (state.mix && e.target.closest('.mix')) { mixClick(e); return; }
    const mixBtn = e.target.closest('[data-mix]');
    if (mixBtn) { openMix(state.results[+mixBtn.dataset.mix]); return; }
    const ruleBtn = e.target.closest('[data-ruleuse]');
    if (ruleBtn) { const r = state.results[+ruleBtn.dataset.ruleuse]; if (r.rule?.total != null) useMix(r, r.rule.pick, r.rule.total); return; }
    const flexBtn = e.target.closest('[data-flexdate]');
    if (flexBtn) { form.date.value = flexBtn.dataset.flexdate; state.keepFlex = true; form.requestSubmit(); return; }
    const splitBtn = e.target.closest('[data-split]');
    if (splitBtn) {
      const f = state.extras.split[+splitBtn.dataset.split];
      const leg = state.legsOrder[0];
      unbundle(p, L);
      Object.assign(L, { flight: f, cost: f.price, cur: 'JPY', date: leg.date, fromCodes: leg.from, toCodes: leg.to, arriveBy: state.cond?.arriveBy || '' });
      dlg.close(); commit(); toast(`便を設定しました(${f.splitAt}で分けて購入)`);
      return;
    }
    const li = e.target.closest('[data-pick]');
    if (!li) return;
    const row = state.results[+li.dataset.pick];
    const cls = +li.dataset.cls;
    const f = { ...row.f, price: row.prices[cls], token: row.tokens[cls], cls };
    const legs = state.legsOrder;
    if (legs.length > 1 && state.step === 0) {
      if (!f.token) { status('この便は続きの区間を検索できません。別の便を選んでください'); return; }
      state.first = f; state.step = 1; state.cls = cls;
      status('検索中…'); $('#flResults', dlg).innerHTML = ''; $('#flExtras', dlg).innerHTML = '';
      try {
        // 2つ目の区間は、1つ目で選んだクラスで続きを検索
        const { ok } = await searchClasses({ ...state.params, departure_token: f.token }, [cls]);
        showResults(ok, `② 2つ目の区間を選んでください(${CLASSES[cls]}・価格は全区間の合計)`);
      } catch (err) { status('検索できませんでした: ' + err.message); }
      return;
    }
    // 決定
    const strip = x => { const { token, ...rest } = x; return rest; };
    if (legs.length === 1) {
      unbundle(p, L);
      Object.assign(L, { flight: strip(f), cost: f.price ?? L.cost, cur: 'JPY', date: legs[0].date, fromCodes: legs[0].from, toCodes: legs[0].to, arriveBy: state.cond?.arriveBy || '' });
    } else {
      const [x1, x2] = legs;
      const L1 = p.stops[x1.i].leg, L2 = p.stops[x2.i].leg;
      unbundle(p, L1); unbundle(p, L2);
      Object.assign(L1, { flight: strip(state.first), cost: f.price ?? 0, cur: 'JPY', date: x1.date, fromCodes: x1.from, toCodes: x1.to, bundle: p.stops[x2.i].id });
      Object.assign(L2, { flight: strip(f), cost: 0, cur: 'JPY', date: x2.date, fromCodes: x2.from, toCodes: x2.to, bundle: p.stops[x1.i].id });
    }
    dlg.close();
    commit();
    toast('便を設定しました');
  };

  dlg.showModal();
}

/* =========================================================
 * 操作
 * ========================================================= */
const commit = () => { saveData(); saveUi(); render(true); };

async function editCand(c) {
  const v = await formDialog(c.name, [
    { name: 'name', label: '名前', value: c.name },
    { name: 'cost', curName: 'cur', type: 'money', label: '入場料・体験代など', value: c.cost, cur: c.cur || 'USD' },
    { name: 'must', type: 'checkbox', label: '★ 必ず行きたい', value: c.must },
    { name: 'memo', type: 'textarea', label: 'メモ', value: c.memo },
  ], { deletable: true });
  if (!v) return;
  if (v._delete) {
    const used = usedIn(c.id);
    if (used && !confirm(`「${c.name}」は ${used} で使われています。プランからも外して削除しますか?`)) return;
    data.candidates = data.candidates.filter(x => x !== c);
    data.plans.forEach(p => {
      p.stops = p.stops.filter(s => s.candId !== c.id);
      p.stops.forEach(s => (s.spots = s.spots.filter(id => id !== c.id)));
    });
  } else {
    Object.assign(c, v);
  }
  commit();
}

/* 旅程の k 番目に経由地として差し込む */
function insertStop(p, c, k = p.stops.length) {
  const prev = k > 0 ? stopPlace(p.stops[k - 1]) : null;
  const mode = prev && kmBetween(prev, c) < 700 ? 'drive' : 'flight';
  p.stops.splice(k, 0, newStop(c.id, mode, p.stops.length ? 1 : 0));
  const next = p.stops[k + 1];
  if (next) { // 次の区間は出発地が変わるので、選んでいた便は解除
    const untouched = !next.leg.flight && !num(next.leg.cost);
    const near = next.leg.flight && prev && kmBetween(prev, c) < 120;
    if (!near) { clearFlightsAround(p, [k + 1]); next.leg.fromCodes = null; }
    // まだ何も決めていない区間なら、距離から移動手段を選び直す(例: 成田→ABQ の間に PHX → PHX→ABQ は車)
    if (untouched && stopPlace(next)) {
      const nm = kmBetween(c, stopPlace(next)) < 700 ? 'drive' : 'flight';
      if (nm !== next.leg.mode) Object.assign(next.leg, { mode: nm, cur: nm === 'flight' ? 'JPY' : 'USD' });
    }
  }
}
const addStopToPlan = (p, c) => insertStop(p, c);

/* 寄り道が最小になる差し込み位置・最寄りの経由地 */
function bestInsert(p, c) {
  let best = p.stops.length, bestCost = Infinity;
  for (let k = 0; k <= p.stops.length; k++) {
    const a = k > 0 ? stopPlace(p.stops[k - 1]) : null, b = stopPlace(p.stops[k] || {});
    const cost = a && b ? kmBetween(a, c) + kmBetween(c, b) - kmBetween(a, b) : a ? kmBetween(a, c) : b ? kmBetween(c, b) : 0;
    // 先頭(日本の出発地の前)は通常ありえないので少し不利に
    // 遠くから着いた空港のそばの場所(ホテルなど)は、空港の前ではなく後に入れる
    const adj = k === 0 && p.stops.length ? cost + 1e5 : a && b && kmBetween(c, b) < 120 && kmBetween(a, c) >= 120 ? cost + 300 : cost;
    if (adj < bestCost) { bestCost = adj; best = k; }
  }
  return best;
}
function nearestStop(p, c) {
  let best = -1, d = Infinity;
  p.stops.forEach((s, i) => { const x = stopPlace(s); if (x) { const e = kmBetween(x, c); if (e < d) { d = e; best = i; } } });
  return best;
}

/* 遠回りが少ない位置に、聞かずにすぐ入れる。位置はあとからドラッグで変えられる */
function addNow(p, c) {
  const before = clone(p.stops), had = p.stops.filter(s => s.leg.flight).length;
  const k = bestInsert(p, c);
  insertStop(p, c, k);
  const lost = p.stops.filter(s => s.leg.flight).length < had;
  ui.stop = -1;
  commit();
  document.querySelectorAll('.tl-item')[k]?.scrollIntoView({ block: 'center' });
  toast(`「${c.name}」を旅程の${k + 1}番目に入れました${lost ? '(前後の便の選択は解除しました)' : ''}`, 6000,
    { label: '元に戻す', fn: () => { p.stops = before; commit(); } });
}

async function editLeg(p, i) {
  dateCtx = { p, i };
  const L = p.stops[i].leg;
  const a = stopPlace(p.stops[i - 1]), b = stopPlace(p.stops[i]);
  const v = await formDialog(`${a?.name || ''} → ${b?.name || ''}`, [
    { name: 'mode', type: 'select', label: '移動手段', value: L.mode, options: Object.entries(LEGS).map(([k, x]) => ({ v: k, l: `${x.icon} ${x.label}` })) },
    { name: 'date', type: 'date', label: '日付(出発日)', value: L.date },
    { name: 'cost', curName: 'cur', type: 'money', label: '費用(飛行機は便を選ぶと自動。レンタカー代は旅程の下の「レンタカー」へ)', value: L.cost, cur: L.cur },
    { name: 'note', label: 'メモ(予約番号など)', value: L.note },
  ]);
  if (!v) return;
  if (v.mode !== 'flight' && L.mode === 'flight') unbundle(p, L);
  Object.assign(L, v);
  commit();
}

async function editRental(p, r) {
  const isNew = !r;
  const opts = [...new Set(p.stops.map(s => s.candId))].map(id => ({ v: id, l: candById(id)?.name || '(削除された場所)' }));
  if (opts.length < 2) { toast('先に、借りる場所と返す場所を旅程に入れてください'); return; }
  const driveAt = p.stops.map((s, i) => i).filter(i => i > 0 && p.stops[i].leg.mode === 'drive');
  // 新規のとき、移動ごとに分けて入力済みの費用があれば合計を最初から入れておく
  const old = isNew ? driveAt.map(i => p.stops[i].leg).filter(L => num(L.cost)) : [];
  const cur = old.length && old.every(L => L.cur === old[0].cur) ? old[0].cur : old.length ? 'JPY' : 'USD';
  const sum = old.reduce((n, L) => n + (L.cur === cur ? num(L.cost) : toJPY(num(L.cost), L.cur)), 0);
  const lastDrive = driveAt[driveAt.length - 1];
  const x = r || {
    id: uid(), name: '', note: '', cur, cost: Math.round(sum * 100) / 100,
    from: driveAt.length ? p.stops[driveAt[0] - 1].candId : p.stops[0].candId,
    to: driveAt.length ? p.stops[lastDrive].candId : p.stops[p.stops.length - 1].candId,
  };
  const v = await formDialog('レンタカー', [
    { name: 'name', label: '会社・車種など', value: x.name, placeholder: '例: Alamo SUV' },
    { name: 'from', type: 'select', label: '借りる場所', value: x.from, options: opts },
    { name: 'to', type: 'select', label: '返す場所', value: x.to, options: opts },
    { name: 'cost', curName: 'cur', type: 'money', label: '予約全体の合計(ガソリン・通行料は自動計算なので除く)', value: x.cost, cur: x.cur },
    ...(old.length ? [{ name: 'merge', type: 'checkbox', label: `移動ごとに入れた車の費用${old.length}件を消して、この金額にまとめる`, value: true }] : []),
    { name: 'note', label: 'メモ(予約番号など)', value: x.note },
  ], { deletable: !isNew });
  if (!v) return;
  if (v._delete) { p.rentals = rentalsOf(p).filter(y => y !== r); commit(); return; }
  const { merge, ...vals } = v;
  if (merge) old.forEach(L => (L.cost = 0));
  Object.assign(x, vals);
  if (isNew) p.rentals = [...rentalsOf(p), x];
  commit();
  if (!rentalRange(p, x)) toast('返す場所が、旅程で借りる場所より後になるように選んでください', 5000);
}

/* ホテルを旅程の1つの場所として入れる。ホテルとして入れた場所から探したときは置き換え、それ以外はその場所の次に入れる */
async function placeHotel(p, i, h, lodging, cin, cout) {
  const s = p.stops[i];
  let pl = h;
  if (!Number.isFinite(pl.lat) || !Number.isFinite(pl.lng)) { // 位置が分からないホテルは名前で調べる
    try { pl = { ...(await searchPlaces(h.name))[0], name: h.name }; } catch {}
  }
  if (!Number.isFinite(pl?.lat) || !Number.isFinite(pl?.lng)) { toast('ホテルの場所が分かりませんでした。「＋ 場所を追加」で検索して入れてください', 6000); return; }
  const before = clone(p.stops);
  const c = data.candidates.find(x => x.name === pl.name && kmBetween(x, pl) < 0.3) || ensureCand(pl);
  let k = i;
  if (s.lodging && !s.lodging.place) s.candId = c.id;
  else { s.lodging = null; k = i + 1; insertStop(p, c, k); }
  p.stops[k].lodging = { ...lodging, place: null };
  p.stops[k].nightsManual = false;
  setLodgingDates(p, k, cin, cout);
  ui.stop = -1;
  commit();
  document.querySelectorAll('.tl-item')[k]?.scrollIntoView({ block: 'center' });
  toast(`「${c.name}」を旅程の${k + 1}番目に入れました`, 6000, { label: '元に戻す', fn: () => { p.stops = before; commit(); } });
}

/* 「ここに泊まる」のチェック */
async function toggleStay(p, i, on) {
  const s = p.stops[i];
  if (on) { await editLodging(p, s); render(true); return; }
  const old = s.lodging;
  s.lodging = null;
  commit();
  toast('泊まらない場所にしました', 6000, { label: '元に戻す', fn: () => { s.lodging = old; commit(); } });
}

async function editLodging(p, s) {
  dateCtx = { p, i: p.stops.indexOf(s) };
  const i = p.stops.indexOf(s), isNew = !s.lodging, auto = { cin: (i > 0 && s.leg.date) || '', cout: p.stops[i + 1]?.leg.date || '' };
  if (!isNew) Object.assign(auto, stayDates(p, i));
  if (auto.cout <= auto.cin) auto.cout = '';
  let l = { place: null, cost: 0, cur: 'USD', note: '', ...s.lodging, ...(isNew ? {} : { cost: lodgingTotal(p, i) }) };
  l.cin ||= auto.cin; l.cout ||= auto.cout;  let v;
  for (;;) {
  v = await formDialog(`🛏 ${s.lodging?.place?.name || stopPlace(s)?.name || ''} に泊まる`, [
    { name: 'cin', type: 'date', label: 'チェックイン', value: l.cin },
    { name: 'cout', type: 'date', label: 'チェックアウト', value: l.cout },
    { name: 'cost', curName: 'cur', type: 'money', label: '料金の合計(全泊分。税・手数料込み)', value: l.cost, cur: l.cur },
    { name: 'note', label: 'メモ', value: l.note },
  ], { deletable: !!s.lodging, deleteLabel: '泊まらない' });
  if (!v) return;
  if (v._delete || (!v.cin && !v.cout) || (v.cin && v.cout > v.cin)) break;
  alert(v.cin && v.cout ? 'チェックアウトは、チェックインより後の日にしてください' : 'チェックインとチェックアウトの両方を入れてください');
  l = v; // 入力した内容を残して開き直す
  }
  if (v._delete) s.lodging = null;
  else { s.lodging = { place: s.lodging?.place || null, ...(s.lodging?.hotel ? { hotel: s.lodging.hotel } : {}), ...v, sum: true }; setLodgingDates(p, i, v.cin, v.cout); }
  commit();
}

function clearFlightsAround(p, idxs) {
  let cleared = false;
  idxs.forEach(k => {
    const L = p.stops[k]?.leg;
    if (L?.flight) { unbundle(p, L); L.flight = null; L.cost = 0; cleared = true; }
  });
  if (cleared) toast('並び順が変わったので、関係する便の選択を解除しました', 4000);
}

/* 経由地を from 番目から to 番目へ移動。区間(leg)は「前の経由地から来る移動」なので、日付は位置に残す */
function reorderStop(p, from, to) {
  if (from === to || to < 0 || to >= p.stops.length) return false;
  const legs = p.stops.map(s => s.leg);
  const [st] = p.stops.splice(from, 1);
  p.stops.splice(to, 0, st);
  p.stops.forEach((s, i) => (s.leg = legs[i]));
  const lo = Math.min(from, to), hi = Math.max(from, to);
  const idxs = [];
  for (let k = lo; k <= hi + 1 && k < p.stops.length; k++) idxs.push(k);
  const untouched = idxs.filter(k => !p.stops[k].leg.flight && !num(p.stops[k].leg.cost));
  clearFlightsAround(p, idxs);
  p.stops.forEach(s => { s.leg.fromCodes = null; s.leg.toCodes = null; });
  // まだ何も決めていない区間は、距離から移動手段を選び直す
  untouched.forEach(k => {
    if (k === 0) return;
    const a = stopPlace(p.stops[k - 1]), b = stopPlace(p.stops[k]);
    if (!a || !b) return;
    const nm = kmBetween(a, b) < 700 ? 'drive' : 'flight';
    if (nm !== p.stops[k].leg.mode) Object.assign(p.stops[k].leg, { mode: nm, cur: nm === 'flight' ? 'JPY' : 'USD' });
  });
  return true;
}
function moveStop(p, i, dir) {
  if (!reorderStop(p, i, i + dir)) return;
  ui.stop = i + dir;
  commit();
}

/* ---------- ドラッグ並べ替え(SortableJS) ---------- */
let sortables = [];
function setupSortables() {
  sortables.forEach(s => s.destroy());
  sortables = [];
  if (!window.Sortable || ui.tab !== 'plan') return;
  const p = curPlan();
  const base = {
    animation: 150, delay: 200, delayOnTouchOnly: true, touchStartThreshold: 5,
    ghostClass: 'drag-ghost', chosenClass: 'drag-chosen', forceFallback: true, fallbackOnBody: true,
    filter: 'button, select, input, a', preventOnFilter: false,
  };
  const after = fn => setTimeout(() => { fn(); commit(); }, 0); // Sortableの処理が終わってから描き直す
  const tl = $('#view .tl'), spots = $('#view .spots');

  if (tl) sortables.push(Sortable.create(tl, {
    ...base, draggable: '.tl-item',
    onUpdate: e => after(() => reorderStop(p, e.oldDraggableIndex, e.newDraggableIndex)),
  }));
  if (spots) {
    const s = p.stops[ui.stop];
    sortables.push(Sortable.create(spots, {
      ...base, draggable: '.spot-item',
      onUpdate: e => after(() => { const [x] = s.spots.splice(e.oldDraggableIndex, 1); s.spots.splice(e.newDraggableIndex, 0, x); }),
    }));
  }
}

/* ---------- 地図と一覧の仕切り ---------- */
function setupSplitter() {
  const sp = $('#splitter'), app = $('#app');
  const wide = () => matchMedia('(min-width: 900px)').matches;
  const saved = load('tp.split', {});
  if (saved.h) app.style.setProperty('--map-h', saved.h + 'px');
  if (saved.w) app.style.setProperty('--panel-w', saved.w + 'px');
  let dragging = false;
  sp.addEventListener('pointerdown', e => {
    dragging = true; sp.setPointerCapture(e.pointerId);
    sp.classList.add('active'); document.body.classList.add('resizing');
  });
  sp.addEventListener('pointermove', e => {
    if (!dragging) return;
    if (wide()) {
      const w = Math.min(Math.max(e.clientX, 300), innerWidth - 280);
      app.style.setProperty('--panel-w', w + 'px'); saved.w = Math.round(w);
    } else {
      const top = $('#map').getBoundingClientRect().top;
      const h = Math.min(Math.max(e.clientY - top, 80), innerHeight - 160);
      app.style.setProperty('--map-h', h + 'px'); saved.h = Math.round(h);
    }
  });
  const end = () => {
    if (!dragging) return;
    dragging = false; sp.classList.remove('active'); document.body.classList.remove('resizing');
    store('tp.split', saved);
  };
  sp.addEventListener('pointerup', end);
  sp.addEventListener('pointercancel', end);
  sp.addEventListener('dblclick', () => {
    app.style.removeProperty('--map-h'); app.style.removeProperty('--panel-w');
    store('tp.split', {});
  });
}

function clonePlan(p, name) {
  const c = clone(p);
  const ids = {};
  c.id = uid(); c.name = name;
  c.stops.forEach(s => { const n = uid(); ids[s.id] = n; s.id = n; });
  c.stops.forEach(s => { if (s.leg.bundle) s.leg.bundle = ids[s.leg.bundle] || null; });
  return c;
}
const nextPlanName = () => {
  for (let i = 0; i < 26; i++) { const n = String.fromCharCode(65 + i) + '案'; if (!data.plans.some(p => p.name === n)) return n; }
  return `案${data.plans.length + 1}`;
};

async function planMenu(p) {
  const v = await actionSheet([
    { v: 'rename', label: '名前を変更' },
    { v: 'dup', label: 'この案を複製して別案を作る' },
    { v: 'new', label: '空の新しい案を作る' },
    ...(p.stops.length ? [{ v: 'clear', label: '旅程を空にする(場所の登録は残る)', danger: true }] : []),
    ...(data.plans.length > 1 ? [{ v: 'del', label: 'この案を削除', danger: true }] : []),
  ]);
  if (v === 'clear') {
    if (!confirm(`「${p.name}」の旅程を空にしますか?(行きたい場所のリストは残ります)`)) return;
    p.stops = []; ui.stop = -1;
    commit();
    return;
  }
  if (v === 'rename') {
    const r = await formDialog('案の名前', [{ name: 'name', label: '名前', value: p.name }]);
    if (r?.name) p.name = r.name;
  } else if (v === 'dup') {
    const c = clonePlan(p, p.name + 'のコピー');
    data.plans.push(c); ui.planId = c.id; ui.stop = -1;
    toast('複製しました。名前は ⋯ から変えられます');
  } else if (v === 'new') {
    const c = newPlan(nextPlanName());
    data.plans.push(c); ui.planId = c.id; ui.stop = -1;
  } else if (v === 'del') {
    if (!confirm(`「${p.name}」を削除しますか?`)) return;
    data.plans = data.plans.filter(x => x !== p);
    ui.planId = data.plans[0].id; ui.stop = -1;
  } else return;
  commit();
}

async function mainMenu() {
  const v = await actionSheet([
    { title: `旅プラン ${APP_VERSION}` },
    { v: 'settings', label: '設定(APIキー・フライト検索・為替・ガソリン)' },
    { v: 'rate', label: '為替レートを最新にする' },
    { v: 'export', label: 'データを書き出す(バックアップ)' },
    { v: 'import', label: 'データを読み込む' },
    { v: 'reset', label: 'すべてのデータを削除', danger: true },
  ]);
  if (v === 'settings') openSettings();
  else if (v === 'rate') { settings.rateManual = false; refreshRate(true); }
  else if (v === 'export') exportData();
  else if (v === 'import') $('#importFile').click();
  else if (v === 'reset') {
    if (!confirm('候補・プランをすべて削除します。元に戻せません。よろしいですか?')) return;
    data = defaultData(); ui.planId = null; ui.stop = -1; ui.tab = 'cand';
    commit();
  }
}

async function openSettings() {
  const v = await formDialog('設定', [
    { name: 'key', label: 'Google Maps APIキー', value: apiKey },
    { name: 'flightProxy', label: 'フライト検索の中継URL(Cloudflare Worker)', value: settings.flightProxy, placeholder: 'https://xxxx.workers.dev' },
    { name: 'rate', type: 'number', label: '為替レート(1ドル = ○円)', value: Math.round(settings.rate * 100) / 100 },
    { name: 'gas', type: 'number', label: 'ガソリン価格($/ガロン)', value: settings.gas },
    { name: 'mpg', type: 'number', label: '燃費(mpg、マイル/ガロン)', value: settings.mpg },
    { name: 'dailyDefault', type: 'number', label: '新しい案の食費・その他(1日あたり $)', value: settings.dailyDefault },
  ]);
  if (!v) return;
  if (Math.abs(v.rate - settings.rate) > 0.005 && v.rate > 0) { settings.rate = v.rate; settings.rateManual = true; }
  if (v.gas > 0) settings.gas = v.gas;
  if (v.mpg > 0) settings.mpg = v.mpg;
  settings.dailyDefault = v.dailyDefault;
  settings.flightProxy = v.flightProxy.replace(/\/+$/, '');
  if (settings.flightProxy && !/^https:\/\//.test(settings.flightProxy)) settings.flightProxy = 'https://' + settings.flightProxy;
  saveSettings();
  if (v.key && v.key !== apiKey) { store(K.key, v.key); location.reload(); return; }
  render(true);
}

function exportData() {
  const blob = new Blob([JSON.stringify({ app: 'tabi-plan', version: 2, data }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${data.tripName || 'trip'}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

$('#importFile').addEventListener('change', async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    const j = JSON.parse(await f.text());
    const d = j.data || j;
    if (!Array.isArray(d.plans) || !Array.isArray(d.candidates)) throw new Error('形式が違います');
    if (!confirm('今のデータを、読み込んだデータで置き換えますか?')) return;
    data = migrate(d); ui.planId = null; ui.stop = -1;
    commit();
    toast('読み込みました');
  } catch (err) {
    toast('読み込めませんでした: ' + err.message);
  }
});

/* ---------- イベント ---------- */
$('.tabs').addEventListener('click', e => {
  const b = e.target.closest('[data-tab]');
  if (!b) return;
  ui.tab = b.dataset.tab;
  saveUi(); render(true);
  $('.panel').scrollTop = 0;
});
$('#tripName').addEventListener('change', e => { data.tripName = e.target.value.trim() || 'アメリカ旅行'; saveData(); });
$('#menuBtn').addEventListener('click', mainMenu);

$('#view').addEventListener('click', e => {
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const p = curPlan();
  const s = p.stops[ui.stop];
  const i = +t.dataset.i, j = +t.dataset.j;
  switch (t.dataset.act) {
    case 'addCand': { // 場所を選ぶと、すぐ旅程に入る
      const go = c => { $('#picker').close(); addNow(p, c); return c; };
      openPicker({ title: '旅程に場所を追加', multi: true, cands: true, plan: p, onPick: r => go(ensureCand(r)), onPickCand: go });
      break;
    }
    case 'editCand': editCand(candById(t.dataset.id)); break;
    case 'openStop': ui.stop = i; saveUi(); render(true); $('.panel').scrollTop = 0; break;
    case 'back': ui.stop = -1; saveUi(); render(true); break;
    case 'editLeg': editLeg(p, i); break;
    case 'findFlight': openFlightSearch(p, i); break;
    case 'flightDetail': if (p.stops[i]?.leg.flight) openFlightDetail(p.stops[i].leg); break;
    case 'stopUp': moveStop(p, ui.stop, -1); break;
    case 'stopDown': moveStop(p, ui.stop, 1); break;
    case 'rmStop': removeStopWithUndo(p, ui.stop); break;
    case 'rmStopAt': removeStopWithUndo(p, i); break;
    case 'editLodging': editLodging(p, s); break;
    case 'autoNights': s.nightsManual = false; commit(); break;
    case 'addRental': editRental(p); break;
    case 'editRental': editRental(p, rentalsOf(p).find(r => r.id === t.dataset.id)); break;
    case 'findHotel': openHotelSearch(p, ui.stop); break;
    case 'hotelToStop': { fixLodgingTotal(p, ui.stop); const l = s.lodging, x = stayDates(p, ui.stop), own = ownLodgingDates(s); placeHotel(p, ui.stop, l.place, clone(l), own ? l.cin : x.cin, own ? l.cout : x.cout); break; }
    case 'addSpot':
      openPicker({
        title: `${stopPlace(s)?.name || ''} で立ち寄る場所`, multi: true, cands: true, plan: p,
        exclude: c => s.spots.includes(c.id) || c.id === s.candId,
        onPick: r => { const c = ensureCand(r); s.spots.push(c.id); commit(); return c; },
        onPickCand: c => { s.spots.push(c.id); commit(); },
      });
      break;
    case 'spotUp': case 'spotDown': {
      const k = t.dataset.act === 'spotUp' ? j - 1 : j + 1;
      [s.spots[j], s.spots[k]] = [s.spots[k], s.spots[j]];
      commit(); break;
    }
    case 'rmSpot': s.spots.splice(j, 1); commit(); break;
    case 'planMenu': planMenu(p); break;
    case 'optimize': openOptimizer(p); break;
    case 'newPlan': { const c = newPlan(nextPlanName()); data.plans.push(c); ui.planId = c.id; ui.stop = -1; ui.tab = 'plan'; commit(); break; }
    case 'openPlan': ui.planId = t.dataset.id; ui.stop = -1; ui.tab = 'plan'; saveUi(); render(true); break;
    case 'settings': openSettings(); break;
  }
});

$('#view').addEventListener('change', e => {
  const f = e.target.dataset.field;
  if (!f) return;
  const p = curPlan();
  const s = p.stops[ui.stop];
  const v = e.target.value;
  if (f === 'stay') { toggleStay(p, +e.target.dataset.i, e.target.checked); return; }
  if (f === 'plan') { ui.planId = v; ui.stop = -1; }
  else if (f === 'mode') s.mode = v;
  else if (f === 'nights') {
    fixLodgingTotal(p, ui.stop); // 泊数を変えても合計は動かさない
    const a = autoNights(p, ui.stop), n = Math.max(0, Math.round(num(v)));
    s.nightsManual = v.trim() !== '' && !(s.lodging ? (a.auto || a.last) && a.n === n : n === 0); // 空欄や自動と同じ値なら自動のまま
    s.nights = s.nightsManual ? n : 1;
    if (s.lodging) s.lodging.cin = s.lodging.cout = ''; // 宿代も今入れた泊数に合わせる
  }
  else if (f === 'dailyAmount') p.daily = { ...p.daily, amount: num(v) };
  else if (f === 'dailyCur') p.daily = { ...p.daily, cur: v };
  commit();
});
$('#view').addEventListener('focusout', () => { if (renderDeferred) setTimeout(() => { if (renderDeferred) render(); }, 0); });

/* ---------- 日付の欄 ----------
 * 空の日付欄は、ブラウザの標準だと今日から開く。押したときに旅行の日付を入れて、その近くから選べるようにする */
let dateCtx = null; // いま日付を入れている場所 { p, i }
function nearTripDate() {
  const { p, i } = dateCtx || { p: curPlan(), i: 1 };
  for (let k = Math.min(i, p.stops.length - 1); k >= 0; k--) { // 前の場所の、いちばん近い日付
    const s = p.stops[k], x = (k < i && s.lodging?.cout) || (k > 0 && s.leg.date);
    if (x) return x;
  }
  for (let k = i + 1; k < p.stops.length; k++) if (p.stops[k].leg.date) return p.stops[k].leg.date;
  return settings.lastDate || '';
}
document.addEventListener('mousedown', e => {
  const el = e.target;
  if (el.tagName !== 'INPUT' || el.type !== 'date') return;
  const from = el.name === 'cout' ? el.form?.elements.cin?.value : el.name === 'end' ? el.form?.elements.start?.value : '';
  if (el.value && !(from && el.value <= from)) return; // 入力済みの日付はそのまま
  const v = from ? addDaysISO(from, 1) : nearTripDate();
  if (!v) return;
  el.value = v;
  el.dispatchEvent(new Event('input', { bubbles: true }));
}, true);
document.addEventListener('change', e => {
  const el = e.target;
  if (el.type === 'date' && el.value >= '2020' && el.value.length === 10) { settings.lastDate = el.value; saveSettings(); }
}, true);

/* ---------- 起動 ---------- */
async function start() {
  if (!apiKey) {
    $('#setup').hidden = false;
    $('#keySave').onclick = () => {
      const k = $('#keyInput').value.trim();
      if (!k) return;
      apiKey = k; store(K.key, k);
      $('#setup').hidden = true;
      start();
    };
    return;
  }
  $('#app').hidden = false;
  setupSplitter();
  render(true);
  refreshRate();
  try {
    await loadMaps();
    initMap();
    render(true);
  } catch {
    toast('地図を読み込めませんでした。通信状況かAPIキーを確認してください', 6000);
  }
}

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

start();
