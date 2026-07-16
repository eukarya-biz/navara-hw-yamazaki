import "./style.css";
import ThreeView, { Color, degreeToRadian, geodeticToVector3 } from "@navara/three";
import { DefaultDescriptions, DefaultPlugin } from "@navara/three_default_plugin";
import type { SphereMeshDesc, CloudsEffectDesc } from "@navara/three_default_descs";
import { OverlayPlugin } from "@navara/three_plugins";
import { PEAKS, type Peak } from "./peaks";

// ---------------------------------------------------------------------------
// 0. 多言語（英語デフォルト・日英切替）
// ---------------------------------------------------------------------------
type Lang = "en" | "ja";
let lang: Lang = "en";

const STR: Record<Lang, Record<string, string>> = {
  en: {
    titleMain: "Peaks of Japan",
    titleSub: "A 3D flight over Japan's great mountains",
    light: "Light",
    morning: "Dawn",
    noon: "Day",
    evening: "Dusk",
    envTitle: "Environment",
    envSub: "環境",
    cloud: "Cloud",
    rain: "Rain",
    snow: "Snow",
    elev: "Elevation",
    hintIdle: "Drag to look around · sliders adjust the scene",
    hintTour: "Auto-tour running… click a peak for manual control",
    playTitle: "Auto-tour",
    langOther: "日本語",
  },
  ja: {
    titleMain: "日本の名山巡り",
    titleSub: "日本の名峰をめぐる3Dフライト",
    light: "光",
    morning: "朝",
    noon: "昼",
    evening: "夕",
    envTitle: "環境コントロール",
    envSub: "ENVIRONMENT",
    cloud: "雲量",
    rain: "雨足",
    snow: "雪",
    elev: "標高",
    hintIdle: "ドラッグで視点移動・スライダーで環境を調整",
    hintTour: "自動ツアー中… 山名クリックで手動操作に切り替わります",
    playTitle: "自動ツアー",
    langOther: "EN",
  },
};
const t = (key: string) => STR[lang][key];
const peakName = (p: Peak) => (lang === "en" ? p.nameEn : p.nameJa);
const peakDesc = (p: Peak) => (lang === "en" ? p.descEn : p.descJa);

// ---------------------------------------------------------------------------
// 1. ビューと基本シーンのセットアップ（フォトリアル・ベースシーンのレシピ）
// ---------------------------------------------------------------------------

// キャンバスを #main に直接マウントする。
// （#main を空のままにすると、全画面を覆う #main がポインタイベントを奪い、
//   下にあるキャンバスへドラッグ操作が届かず地図を動かせなくなるため）
const container = document.getElementById("main") as HTMLElement;
// パフォーマンス優先の設定:
//  - shadow: false … CSM 影の計算を省き大幅に高速化（地形の陰影はライティングで表現）
//  - pixelRatio 上限 … 高DPI画面での過剰な描画解像度を抑える
//  - animation: false … 変化があった時だけ描画（静止時はGPUを使わない）。大きな省力化
//  - multisampling: 0 … MSAA を無効化（ポストプロセスのAAで代替）
const view = new ThreeView<DefaultDescriptions>({
  container,
  shadow: false,
  pixelRatio: Math.min(window.devicePixelRatio || 1, 1.25),
  animation: false,
  multisampling: 0,
});
(window as any).__view = view;

const defaultPlugin = new DefaultPlugin();
view.addPlugin(defaultPlugin);

// 山名ラベルを3D座標に追従させるためのオーバーレイ。
// maxDistance 以内の地物だけが投影されるため、近くの山だけがラベル表示される。
const overlay = new OverlayPlugin({ maxDistance: 300_000 });
view.addPlugin(overlay);

await view.init();

// 空・太陽・大気・トーンマッピング・アンチエイリアスをまとめて追加
defaultPlugin.addDefaultPhotorealScene();

// 太陽の位置を固定（UTCで指定＝端末のタイムゾーンに依存しない）。
// 2026-07-01 04:00 UTC ＝ 日本時間13時ごろの明るい昼の光。
view.atmosphere.date = new Date("2026-07-01T04:00:00Z");

// 露出は「時刻の基準露出 × 天気の補正」で決める（両コントロールが協調する）
let baseExposure = 10;
let weatherFactor = 1;
function applyExposure() {
  view.toneMappingExposure = baseExposure * weatherFactor;
}
applyExposure();

// 地形（起伏）→ その上に衛星画像をdrape。レイヤーは追加順に描画される。
const terrain = view.addSource({
  type: "quantized-mesh",
  url: "https://terrain.reearth.land/cesium-mesh/ellipsoid/{z}/{x}/{y}.terrain",
  maxZoom: 18,
  requestVertexNormals: true,
  requestWaterMask: true,
});
view.addLayer({
  type: "terrain",
  source: terrain,
  terrain: { castShadow: true, receiveShadow: true },
});

const imagery = view.addSource({
  type: "raster-tile",
  url:
    "https://tiles.maps.eox.at/wmts?layer=s2cloudless-2020_3857&style=default" +
    "&tilematrixset=g&Service=WMTS&Request=GetTile" +
    "&Version=1.0.0&Format=image%2Fjpeg" +
    "&TileMatrix={z}&TileCol={x}&TileRow={y}",
  maxZoom: 15,
});
view.addLayer({ type: "raster", source: imagery });

view.attribution?.add([
  { attribution: "© Re:Earth Terrain", attributionUrl: "https://terrain.reearth.land/" },
  {
    attributionHtml:
      '<a href="https://s2maps.eu">Sentinel-2 cloudless 2020</a> by ' +
      '<a href="https://eox.at">EOX IT Services GmbH</a> (contains modified Copernicus Sentinel data 2020)',
  },
]);

// 日本列島を俯瞰する初期カメラ位置
view.setCamera({ lng: 137.5, lat: 37.5, height: 1_200_000, heading: 0, pitch: -60, roll: 0 });

// ---------------------------------------------------------------------------
// 2. 山頂の3Dマーカー（自己発光する球体ビーコン）
// ---------------------------------------------------------------------------
// 各山頂の少し上に、自己発光（emissive）の球体を配置する。
// position は ECEF メートル。geodeticToVector3 で緯度経度＋標高から変換する
// （球体は向きを持たないため、タンジェントフレームなしで直接配置できる）。
const beaconMeshes: { visible: boolean }[] = [];
for (const peak of PEAKS) {
  const p = geodeticToVector3({
    lat: degreeToRadian(peak.lat),
    lng: degreeToRadian(peak.lng),
    height: peak.elevation + 150,
  });
  const marker = view.addMesh<SphereMeshDesc>({
    sphere: {
      radius: 230,
      color: new Color().setHex(0xffd7a8),
      emissiveColor: new Color().setHex(0xffb066),
      emissiveIntensity: 2.4,
    },
    position: { x: p.x, y: p.y, z: p.z },
  });
  beaconMeshes.push(marker as unknown as { visible: boolean });
}

// ---------------------------------------------------------------------------
// 3. 山名ラベル（DOM要素を3D座標に追従させる）
// ---------------------------------------------------------------------------

const overlayRoot = document.getElementById("overlays")!;
const labelEls = new Map<string, HTMLElement>();

for (const peak of PEAKS) {
  const el = document.createElement("div");
  el.className = "peak-label";
  el.style.display = "none";
  el.innerHTML =
    `<div class="label-name">${peakName(peak)}</div>` +
    `<div class="label-elev">${peak.elevation.toLocaleString()} m</div>` +
    `<div class="label-stem"></div>` +
    `<div class="label-dot"></div>`;
  overlayRoot.appendChild(el);
  labelEls.set(peak.id, el);
}

overlay.setPositions(
  PEAKS.map((p) => ({ id: p.id, lng: p.lng, lat: p.lat, alt: p.elevation })),
);

overlay.onUpdate(({ projected }) => {
  for (const peak of PEAKS) {
    const el = labelEls.get(peak.id)!;
    const pos = projected.get(peak.id);
    if (!pos) {
      el.style.display = "none";
      continue;
    }
    el.style.display = "";
    // moveOverlayElement 相当の平行移動に、上中央アンカーのオフセットを合成
    el.style.transform = `translate(${pos.x}px, ${pos.y}px) translate(-50%, -100%)`;
  }
});

// ---------------------------------------------------------------------------
// 3. UI（山リスト / 現在地カード / 再生コントロール）
// ---------------------------------------------------------------------------

const listEl = document.getElementById("peak-list")!;
const cardEl = document.getElementById("peak-card")!;
const playBtn = document.getElementById("play-toggle") as HTMLButtonElement;
const playIcon = playBtn.querySelector(".pt-icon") as HTMLElement;
const hintEl = document.getElementById("hint")!;

const itemEls = new Map<string, HTMLButtonElement>();

PEAKS.forEach((peak, i) => {
  const item = document.createElement("button");
  item.className = "peak-item";
  item.type = "button";
  item.innerHTML =
    `<span class="idx">${String(i + 1).padStart(2, "0")}</span>` +
    `<span class="nm">${peakName(peak)}</span>` +
    `<span class="el">${peak.elevation.toLocaleString()} m</span>`;
  item.addEventListener("click", () => {
    stopTour();
    goToPeak(i);
  });
  listEl.appendChild(item);
  itemEls.set(peak.id, item);
});

function updateActiveUI(peak: Peak, index: number) {
  // カード更新
  cardEl.classList.remove("hidden");
  (cardEl.querySelector(".card-rank") as HTMLElement).textContent =
    `PEAK ${String(index + 1).padStart(2, "0")} / ${String(PEAKS.length).padStart(2, "0")}`;
  (cardEl.querySelector(".card-name-ja") as HTMLElement).textContent = peakName(peak);
  (cardEl.querySelector(".card-name-en") as HTMLElement).textContent =
    lang === "en" ? `${peak.nameJa}　${peak.yomi}` : `${peak.nameEn}（${peak.yomi}）`;
  (cardEl.querySelector(".card-elev") as HTMLElement).textContent =
    `${t("elev")} ${peak.elevation.toLocaleString()} m`;
  (cardEl.querySelector(".card-desc") as HTMLElement).textContent = peakDesc(peak);

  // リスト & ラベルのハイライト
  for (const [id, item] of itemEls) item.classList.toggle("active", id === peak.id);
  for (const [id, label] of labelEls) label.classList.toggle("active", id === peak.id);

  const activeItem = itemEls.get(peak.id);
  activeItem?.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

// ---------------------------------------------------------------------------
// 4. カメラツアー
// ---------------------------------------------------------------------------

let currentIndex = -1;
let touring = false;
let tourTimer: number | undefined;

const FLIGHT_MS = 2100; // 飛行時間（体感速度を約2倍に）
const DWELL_MS = 3600; // 到着後の静止時間
const EARTH_R = 6371000;

// 2地点間の概算距離（m）。飛行アークの頂点高さを決めるのに使う。
function roughDistanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_R * Math.asin(Math.min(1, Math.sqrt(h)));
}

// 始点から方位・距離だけ進んだ地点（度）。大圏の目的地公式。
function destinationPoint(latDeg: number, lngDeg: number, bearingDeg: number, distM: number) {
  const d = distM / EARTH_R;
  const br = (bearingDeg * Math.PI) / 180;
  const lat1 = (latDeg * Math.PI) / 180;
  const lng1 = (lngDeg * Math.PI) / 180;
  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(br),
  );
  const lng2 =
    lng1 +
    Math.atan2(
      Math.sin(br) * Math.sin(d) * Math.cos(lat1),
      Math.cos(d) - Math.sin(lat1) * Math.sin(lat2),
    );
  return { lat: (lat2 * 180) / Math.PI, lng: (lng2 * 180) / Math.PI };
}

// その山の「山頂を画面中央に据える」カメラの姿勢（位置＋向き）を幾何計算する。
// flyTo は distance と height を同時指定できないため、あらかじめカメラ自身の
// lng/lat/height を求めておき、height 指定で正確に着地させる。
function cameraPoseFor(peak: Peak) {
  const pitchRad = (peak.pitch * Math.PI) / 180; // 負（見下ろし）
  const horiz = peak.distance * Math.cos(pitchRad); // 水平距離
  const camHeight = peak.elevation - peak.distance * Math.sin(pitchRad); // 山頂より上
  const back = (peak.heading + 180) % 360; // カメラは山頂の後方
  const { lat, lng } = destinationPoint(peak.lat, peak.lng, back, horiz);
  return { lng, lat, height: camHeight, heading: peak.heading, pitch: peak.pitch, roll: 0 };
}

function goToPeak(index: number, flightMs = FLIGHT_MS) {
  const peak = PEAKS[index];
  const prev = currentIndex >= 0 ? PEAKS[currentIndex] : null;
  currentIndex = index;
  // 飛行アークの頂点高さ: 近い山どうしは低く、遠距離は高く弧を描く
  const hop = prev ? roughDistanceM(prev, peak) : 1_200_000;
  const maxHeight = Math.min(600_000, Math.max(peak.distance * 3, hop * 0.35));
  view.flyTo(cameraPoseFor(peak), flightMs, maxHeight);
  updateActiveUI(peak, index);
}

// 即時配置（アニメーションなし）。スクリーンショット取得やディープリンク用。
function snapToPeak(index: number) {
  const peak = PEAKS[index];
  currentIndex = index;
  view.setCamera(cameraPoseFor(peak));
  updateActiveUI(peak, index);
}

function startTour() {
  touring = true;
  playIcon.textContent = "⏸";
  playBtn.classList.add("playing");
  playBtn.title = t("playTitle");
  hintEl.textContent = t("hintTour");

  const step = () => {
    const next = (currentIndex + 1) % PEAKS.length;
    goToPeak(next);
    tourTimer = window.setTimeout(step, FLIGHT_MS + DWELL_MS);
  };
  step();
}

function stopTour() {
  touring = false;
  if (tourTimer !== undefined) window.clearTimeout(tourTimer);
  tourTimer = undefined;
  playIcon.textContent = "▶";
  playBtn.classList.remove("playing");
  playBtn.title = t("playTitle");
  hintEl.textContent = t("hintIdle");
}

playBtn.addEventListener("click", () => {
  if (touring) stopTour();
  else startTour();
});

// ---------------------------------------------------------------------------
// 5. 時刻（太陽位置）の切り替え
// ---------------------------------------------------------------------------
// atmosphere.date を UTC で指定＝端末のタイムゾーンに依存せず、日本上空の
// 太陽位置（＝光の当たり方）を朝・昼・夕・夜で切り替える。
const TIME_PRESETS: Record<string, { date: string; exposure: number }> = {
  morning: { date: "2026-06-30T21:30:00Z", exposure: 12 }, // 約 6:30 JST
  noon: { date: "2026-07-01T04:00:00Z", exposure: 10 }, // 約 13:00 JST
  evening: { date: "2026-07-01T10:05:00Z", exposure: 7 }, // 約 19:05 JST（日没前後の夕暮れ）
};

function setTime(key: string) {
  const preset = TIME_PRESETS[key];
  if (!preset) return;
  view.atmosphere.date = new Date(preset.date);
  baseExposure = preset.exposure;
  applyExposure();
  document
    .querySelectorAll<HTMLButtonElement>("#time-control .tc-buttons button")
    .forEach((b) => b.classList.toggle("active", b.dataset.time === key));
}

document
  .querySelectorAll<HTMLButtonElement>("#time-control .tc-buttons button")
  .forEach((b) => {
    b.addEventListener("click", () => setTime(b.dataset.time!));
  });

// ---------------------------------------------------------------------------
// 6. 環境コントロール（雲量・雨足・雪をスライダーで連続制御）
// ---------------------------------------------------------------------------
// 雲は Navara の CloudsEffect（ボリュメトリック雲）を coverage で制御。
// 降水（雨・雪）は 3D スケールでは自然に見えないため、画面前面の canvas に
// 「降りしきる雨脚／舞い落ちる雪」を描画するオーバーレイで表現する（軽量）。
type Handle = { update: (c: unknown) => void; delete: () => void };
let cloudsEffect: Handle | null = null;

// 各 0..1 の環境状態
const env = { cloud: 0, rain: 0, snow: 0 };

function applyClouds() {
  const coverage = env.cloud * 0.9; // 0..0.9（1.0は全面を覆いすぎるため抑える）
  if (coverage < 0.02) {
    cloudsEffect?.delete();
    cloudsEffect = null;
  } else if (!cloudsEffect) {
    cloudsEffect = view.addEffect<CloudsEffectDesc>({
      clouds: { coverage, qualityPreset: "low" },
    }) as unknown as Handle;
  } else {
    cloudsEffect.update({ clouds: { coverage } });
  }
}

function applyEnvExposure() {
  // 雨で暗く・雲でやや暗く・雪でやや明るく（連続）
  weatherFactor = Math.max(0.5, Math.min(1.15, 1 - 0.4 * env.rain - 0.12 * env.cloud + 0.06 * env.snow));
  applyExposure();
}

function applyPrecip() {
  if (env.rain > 0.01) setPrecip("rain", env.rain);
  else if (env.snow > 0.01) setPrecip("snow", env.snow);
  else setPrecip("none", 0);
}

// ---------------------------------------------------------------------------
// 降水オーバーレイ（前面 canvas に雨脚・雪を描く）
// ---------------------------------------------------------------------------
const precipCanvas = document.getElementById("precip") as HTMLCanvasElement;
const pctx = precipCanvas.getContext("2d")!;
let precipMode: "none" | "rain" | "snow" = "none";
let precipIntensity = 0; // 0..1
let precipRaf = 0;
let precipLast = 0;
type Particle = { x: number; y: number; l: number; v: number; r: number; sway: number; ph: number };
let particles: Particle[] = [];

function sizePrecipCanvas() {
  precipCanvas.width = window.innerWidth;
  precipCanvas.height = window.innerHeight;
}
window.addEventListener("resize", sizePrecipCanvas);
sizePrecipCanvas();

// 疑似乱数（Math.random は使わず、決定的で軽量に）
let seed = 20260716;
function rnd() {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
}

function buildParticles(mode: "rain" | "snow", intensity: number) {
  const W = precipCanvas.width;
  const H = precipCanvas.height;
  const count =
    mode === "rain"
      ? Math.round(120 + intensity * 620)
      : Math.round(80 + intensity * 460);
  particles = [];
  for (let i = 0; i < count; i++) {
    if (mode === "rain") {
      particles.push({
        x: rnd() * W,
        y: rnd() * H,
        l: 14 + rnd() * 26, // 雨脚の長さ
        v: 900 + rnd() * 700, // 落下速度(px/s)
        r: 0,
        sway: 0,
        ph: 0,
      });
    } else {
      particles.push({
        x: rnd() * W,
        y: rnd() * H,
        l: 0,
        v: 40 + rnd() * 70, // ゆっくり落下
        r: 1.4 + rnd() * 2.6, // 雪片の半径
        sway: 12 + rnd() * 26, // 横揺れ幅
        ph: rnd() * Math.PI * 2,
      });
    }
  }
}

function drawPrecip(now: number) {
  const dt = precipLast ? Math.min(0.05, (now - precipLast) / 1000) : 0.016;
  precipLast = now;
  const W = precipCanvas.width;
  const H = precipCanvas.height;
  pctx.clearRect(0, 0, W, H);

  if (precipMode === "rain") {
    pctx.strokeStyle = `rgba(200,214,232,${(0.28 + 0.5 * precipIntensity).toFixed(3)})`;
    pctx.lineWidth = 1.2;
    const wind = 1.6; // 風で少し斜めに
    pctx.beginPath();
    for (const p of particles) {
      p.y += p.v * dt;
      p.x += wind * p.v * dt * 0.12;
      if (p.y > H + p.l) {
        p.y = -p.l;
        p.x = rnd() * (W + 200) - 100;
      }
      pctx.moveTo(p.x, p.y);
      pctx.lineTo(p.x - wind * 3, p.y - p.l);
    }
    pctx.stroke();
  } else if (precipMode === "snow") {
    pctx.fillStyle = `rgba(255,255,255,${(0.45 + 0.5 * precipIntensity).toFixed(3)})`;
    for (const p of particles) {
      p.y += p.v * dt;
      p.ph += dt * 1.2;
      const x = p.x + Math.sin(p.ph) * p.sway;
      if (p.y > H + p.r) {
        p.y = -p.r;
        p.x = rnd() * W;
      }
      pctx.beginPath();
      pctx.arc(x, p.y, p.r, 0, Math.PI * 2);
      pctx.fill();
    }
  }
  precipRaf = requestAnimationFrame(drawPrecip);
}

function setPrecip(mode: "none" | "rain" | "snow", intensity: number) {
  precipMode = mode;
  precipIntensity = intensity;
  cancelAnimationFrame(precipRaf);
  precipRaf = 0;
  precipLast = 0;
  if (mode === "none") {
    pctx.clearRect(0, 0, precipCanvas.width, precipCanvas.height);
    return;
  }
  sizePrecipCanvas();
  buildParticles(mode, intensity);
  precipRaf = requestAnimationFrame(drawPrecip);
}

// ---------------------------------------------------------------------------
// 7. スライダー配線（雲量・雨足・雪）
// ---------------------------------------------------------------------------
const sliderInputs = new Map<string, HTMLInputElement>();

function paintSlider(input: HTMLInputElement, valueText: string) {
  input.style.setProperty("--f", `${input.value}%`);
  const val = input.closest(".slider-row")?.querySelector(".sl-val");
  if (val) val.innerHTML = valueText;
}

document.querySelectorAll<HTMLDivElement>("#deck .slider-row").forEach((row) => {
  const key = row.dataset.key!;
  const input = row.querySelector<HTMLInputElement>(".sl")!;
  sliderInputs.set(key, input);

  const onInput = () => {
    const v = Number(input.value);
    paintSlider(input, `${Math.round(v)}<small>%</small>`);
    if (key === "cloud") {
      env.cloud = v / 100;
      applyClouds();
      applyEnvExposure();
    } else if (key === "rain") {
      env.rain = v / 100;
      if (env.rain > 0.01 && env.snow > 0.01) {
        env.snow = 0;
        const s = sliderInputs.get("snow")!;
        s.value = "0";
        paintSlider(s, `0<small>%</small>`);
      }
      applyPrecip();
      applyEnvExposure();
    } else if (key === "snow") {
      env.snow = v / 100;
      if (env.snow > 0.01 && env.rain > 0.01) {
        env.rain = 0;
        const r = sliderInputs.get("rain")!;
        r.value = "0";
        paintSlider(r, `0<small>%</small>`);
      }
      applyPrecip();
      applyEnvExposure();
    }
  };

  input.addEventListener("input", onInput);
  // 初期表示（塗り＆値ラベル）を反映
  paintSlider(input, `${Math.round(Number(input.value))}<small>%</small>`);
});

// ---------------------------------------------------------------------------
// 8. 言語切替（英語デフォルト・日英トグル）
// ---------------------------------------------------------------------------
const setText = (sel: string, text: string) => {
  const el = document.querySelector(sel);
  if (el) el.textContent = text;
};

function setLang(next: Lang) {
  lang = next;
  document.documentElement.lang = lang;

  // 静的テキスト
  setText(".title-main", t("titleMain"));
  setText(".title-sub", t("titleSub"));
  setText("#time-control .tc-label", t("light"));
  setText('#time-control [data-time="morning"]', t("morning"));
  setText('#time-control [data-time="noon"]', t("noon"));
  setText('#time-control [data-time="evening"]', t("evening"));
  setText(".deck-title", t("envTitle"));
  setText(".deck-sub", t("envSub"));
  setText('.slider-row[data-key="cloud"] .sl-label', t("cloud"));
  setText('.slider-row[data-key="rain"] .sl-label', t("rain"));
  setText('.slider-row[data-key="snow"] .sl-label', t("snow"));
  hintEl.textContent = touring ? t("hintTour") : t("hintIdle");
  playBtn.title = t("playTitle");

  const langBtn = document.getElementById("lang-toggle");
  if (langBtn) langBtn.textContent = t("langOther");

  // 動的テキスト（山名ラベル・リスト・カード）
  for (const peak of PEAKS) {
    const label = labelEls.get(peak.id)?.querySelector(".label-name");
    if (label) label.textContent = peakName(peak);
    const nm = itemEls.get(peak.id)?.querySelector(".nm");
    if (nm) nm.textContent = peakName(peak);
  }
  if (currentIndex >= 0) updateActiveUI(PEAKS[currentIndex], currentIndex);
}

document.getElementById("lang-toggle")?.addEventListener("click", () => {
  setLang(lang === "en" ? "ja" : "en");
});
setLang("en"); // 初期言語を確定（play title 等も同期）

// ---------------------------------------------------------------------------
// 9. シーニックビュー（一定時間 無操作で UI と山名ラベルを隠す）
// ---------------------------------------------------------------------------
let idleTimer: number | undefined;
let scenic = false;
const SCENIC_DELAY = 3000;

function setScenic(on: boolean) {
  if (scenic === on) return;
  scenic = on;
  document.body.classList.toggle("scenic", on);
  // 3D の山頂ビーコンもシーニック時は隠して純粋な風景にする
  for (const m of beaconMeshes) m.visible = !on;
  view.forceUpdate(); // animation:false のため明示的に再描画
}

function wakeUI() {
  setScenic(false);
  if (idleTimer !== undefined) window.clearTimeout(idleTimer);
  idleTimer = window.setTimeout(() => setScenic(true), SCENIC_DELAY);
}

["pointermove", "pointerdown", "wheel", "keydown", "touchstart"].forEach((ev) =>
  window.addEventListener(ev, wakeUI, { passive: true }),
);
wakeUI();

// エンジンのカメラが有効状態になるまで待ってから起動演出を開始する。
// （init直後はカメラの座標がまだ確定しておらず flyTo が無視されるため）
function whenCameraReady(cb: () => void) {
  let tries = 0;
  const check = () => {
    tries += 1;
    let ready = false;
    try {
      ready = !!view.camera.positionGeographic;
    } catch {
      ready = false;
    }
    if (ready || tries > 900) cb();
    else requestAnimationFrame(check);
  };
  requestAnimationFrame(check);
}

// ?autostart=0 で起動演出を無効化（スクリーンショット取得時などに使用）
const autoStart = new URLSearchParams(location.search).get("autostart") !== "0";

whenCameraReady(() => {
  if (!autoStart) return;
  window.setTimeout(() => {
    if (currentIndex === -1) goToPeak(0, 2600);
  }, 600);
});

// スクリプト検証・デバッグ用の最小API
(window as any).__app = {
  goToPeak,
  snapToPeak,
  startTour,
  stopTour,
  peaks: PEAKS,
  get index() {
    return currentIndex;
  },
};
