/* =====================================================
   喂猫站 · 流浪猫投喂与 TNR 管理脚本
   数据只保存在本机 localStorage（键 maobaoli.stray.v1）
   多语言：中文原文即 key，英文语言包在 lang/en.js
   ===================================================== */
"use strict";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/* =====================================================
   多语言运行时（与 js/main.js 同一约定，语言包共用）
   ===================================================== */
const LANGS = [
  { code: "zh", name: "简体中文", file: null },
  { code: "en", name: "English", file: "lang/en.js" },
];
const LANG_KEY = "maobaoli.lang";
let LANG = null;

function tr(src, params) {
  if (src == null) return src;
  let s = (LANG && LANG.map[src]) || src;
  if (params) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in params ? params[k] : m));
  return s;
}

const TR_ATTRS = ["title", "placeholder", "alt", "aria-label"];
const SKIP_TAGS = /^(SCRIPT|STYLE|NOSCRIPT)$/;
const SRC_NODES = [];
const SRC_ATTRS = [];

function walkText(cb) {
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (SKIP_TAGS.test(n.parentNode.nodeName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  while (w.nextNode()) cb(w.currentNode);
}
function snapshotDOM() {
  walkText((n) => SRC_NODES.push([n, n.nodeValue]));
  document.body.querySelectorAll(TR_ATTRS.map((a) => "[" + a + "]").join(",")).forEach((el) => {
    TR_ATTRS.forEach((a) => {
      if (el.hasAttribute(a)) SRC_ATTRS.push([el, a, el.getAttribute(a)]);
    });
  });
}
function restoreDOM() {
  for (const [n, v] of SRC_NODES) if (n.parentNode) n.nodeValue = v;
  for (const [el, a, v] of SRC_ATTRS) if (el.isConnected) el.setAttribute(a, v);
}
function translateDOM() {
  if (!LANG) return;
  const map = LANG.map;
  walkText((n) => {
    const raw = n.nodeValue;
    const key = raw.trim();
    if (key && map[key] != null) n.nodeValue = raw.replace(key, () => map[key]);
  });
  document.body.querySelectorAll(TR_ATTRS.map((a) => "[" + a + "]").join(",")).forEach((el) => {
    for (const a of TR_ATTRS) {
      const v = el.getAttribute(a);
      if (v && map[v.trim()] != null) el.setAttribute(a, map[v.trim()]);
    }
  });
}

const SRC_TITLE = document.title;
const SRC_DESC = (document.querySelector('meta[name="description"]') || {}).content || "";

function setMeta(sel, val) {
  const el = document.querySelector(sel);
  if (el) el.setAttribute("content", val);
}

function loadLang(code) {
  return new Promise((resolve, reject) => {
    const l = LANGS.find((x) => x.code === code);
    if (!l || !l.file) { LANG = null; resolve(); return; }
    if (window.MAOBAOLI_LANG && window.MAOBAOLI_LANG.code === code) {
      LANG = window.MAOBAOLI_LANG;
      resolve();
      return;
    }
    const s = document.createElement("script");
    s.src = l.file;
    s.onload = () => {
      const pack = window.MAOBAOLI_LANG;
      if (pack && pack.code === code && pack.map) { LANG = pack; resolve(); }
      else reject(new Error("bad pack: " + code));
    };
    s.onerror = () => reject(new Error("load failed: " + code));
    document.head.appendChild(s);
  });
}

function matchLang(tag) {
  if (!tag) return null;
  const t = String(tag).toLowerCase();
  if (t.startsWith("zh")) return LANGS[0];
  return LANGS.find((l) => l.code === t || t.startsWith(l.code + "-")) || null;
}

function pickLang() {
  let saved = null;
  try { saved = localStorage.getItem(LANG_KEY); } catch (e) {}
  const q = new URLSearchParams(location.search).get("lang");
  const nav = (navigator.language || "zh-CN").toLowerCase();
  return matchLang(q) || matchLang(saved) || (nav.startsWith("zh") ? LANGS[0] : LANGS[1]);
}

function syncLangSwitch() {
  $$(".lang-switch__btn").forEach((b) => {
    const active = LANG ? b.dataset.lang === LANG.code : b.dataset.lang === "zh";
    b.classList.toggle("is-active", active);
    b.setAttribute("aria-pressed", String(active));
  });
}

function applyLang() {
  restoreDOM();
  $$(".tool-msg").forEach((el) => { el.textContent = ""; });
  const toastEl = $("#toast");
  if (toastEl) { toastEl.classList.remove("show"); toastEl.textContent = ""; }
  renderAll();
  renderSnap();
  translateDOM();
  document.documentElement.lang = LANG ? LANG.code : "zh-CN";
  document.title = tr(SRC_TITLE);
  setMeta('meta[name="description"]', tr(SRC_DESC));
  setMeta('meta[property="og:title"]', tr(SRC_TITLE));
  setMeta('meta[property="og:description"]', tr(SRC_DESC));
  setMeta('meta[name="twitter:title"]', tr(SRC_TITLE));
  setMeta('meta[name="twitter:description"]', tr(SRC_DESC));
  syncLangSwitch();
}

async function setLang(code, persist) {
  try { await loadLang(code); } catch (e) { LANG = null; }
  if (persist) {
    try { localStorage.setItem(LANG_KEY, LANG ? LANG.code : "zh"); } catch (e) {}
    const u = new URL(location.href);
    u.searchParams.delete("lang");
    try { history.replaceState(null, "", u.pathname + u.search + location.hash); } catch (e) {}
  }
  applyLang();
}

$$(".lang-switch__btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const code = btn.dataset.lang;
    if ((code === "zh" && !LANG) || (LANG && LANG.code === code)) return;
    setLang(code, true);
  });
});

/* =====================================================
   数据层（localStorage）
   ===================================================== */
const STORE_KEY = "maobaoli.stray.v1";
const TABLES = ["stations", "cats", "feeds", "tnrEvents", "health", "supplies", "shifts"];
const EMPTY_DB = { version: 1, stations: [], cats: [], feeds: [], tnrEvents: [], health: [], supplies: [], shifts: [] };

function cloneDb() { return JSON.parse(JSON.stringify(EMPTY_DB)); }
function loadDb() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    if (raw && typeof raw === "object") {
      const db = cloneDb();
      TABLES.forEach((t) => { if (Array.isArray(raw[t])) db[t] = raw[t]; });
      return db;
    }
  } catch (e) {}
  return cloneDb();
}
function saveDb() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(DB));
  } catch (e) {
    toast("保存失败：浏览器存储空间可能已满，可以删掉几张照片再试。");
  }
  renderAll();
}

let DB = loadDb();
let catFilter = "all";
let catPhotoData = "";
let snapData = null;
let toastTimer = null;

/* ---------- 工具函数 ---------- */
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function fmtDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function todayStr() { return fmtDate(new Date()); }
function monthKey() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
}
function daysSince(dateStr) {
  if (!dateStr) return 0;
  const d = new Date(dateStr + "T00:00:00");
  const t = new Date();
  t.setHours(0, 0, 0, 0);
  return Math.round((t - d) / 86400000);
}
function byId(arr, id) { return arr.find((x) => x.id === id); }
function escHtml(str) {
  const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(str).split("").map((c) => map[c] || c).join("");
}
function flashMsg(el, key, params) {
  if (!el) return;
  el.textContent = tr(key, params);
  clearTimeout(el._msgTimer);
  el._msgTimer = setTimeout(() => { el.textContent = ""; }, 4500);
}
function toast(key, params) {
  const el = $("#toast");
  if (!el) return;
  el.textContent = tr(key, params);
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2800);
}
async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) {}
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch (e) {
    return false;
  }
}
function b64encode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function b64decode(s) {
  const pad = s.length % 4 ? "=".repeat(4 - (s.length % 4)) : "";
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + pad);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/* ---------- 标签字典 ---------- */
const STATUS_LABELS = { active: "在册", adoptable: "待领养", adopted: "已领养", missing: "失踪" };
const COAT_LABELS = { tabby: "狸花", orange: "橘猫", calico: "三花", tuxedo: "奶牛", white: "白猫", black: "黑猫", gray: "灰/蓝猫", tortie: "玳瑁", other: "其他" };
const EAR_LABELS = { none: "未剪耳", left: "左耳剪耳", right: "右耳剪耳" };
const SEX_LABELS = { unknown: "未知", male: "公", female: "母" };
const AGE_LABELS = { unknown: "未知", kitten: "幼猫", young: "青年", adult: "成年", senior: "老年" };
const TNR_STAGES = ["watch", "tocatch", "caught", "postop", "returned"];
const TNR_LABELS = { watch: "观察中", tocatch: "待抓捕", caught: "已抓捕", postop: "术后护理", returned: "已放归" };
const FOOD_LABELS = { kibble: "猫粮", wet: "湿粮", can: "罐头", other: "其他" };
const WEATHER_LABELS = { sunny: "晴", cloudy: "阴", rain: "雨", snow: "雪", hot: "热", cold: "冷" };
const SIGN_LABELS = { limp: "跛行", eyes: "眼鼻分泌物", skin: "掉毛/皮肤", thin: "消瘦", weak: "精神差", wound: "外伤", vomit: "呕吐/腹泻", other: "其他" };
const SIGN_KEYS = ["limp", "eyes", "skin", "thin", "weak", "wound", "vomit", "other"];
const HEALTH_STATUS_LABELS = { open: "需跟进", vet: "已就医", done: "已处理" };
const UNIT_LABELS = { kg: "kg", bag: "袋", can: "罐", tube: "支", pc: "个" };
const FREQ_LABELS = { daily: "每天", every2: "隔天", twice: "每周两次", custom: "自定义" };

/* ---------- DOM 引用 ---------- */
const feedForm = $("#feedForm"), feedStation = $("#feedStation"), feedDate = $("#feedDate"), feedAmount = $("#feedAmount"),
  feedFood = $("#feedFood"), feedWeather = $("#feedWeather"), feedNote = $("#feedNote"), feedDone = $("#feedDone"),
  feedWater = $("#feedWater"), feedClean = $("#feedClean"), feedCatsEl = $("#feedCats"), feedMsg = $("#feedMsg");

const shiftForm = $("#shiftForm"), shiftDate = $("#shiftDate"), shiftPerson = $("#shiftPerson"), shiftStation = $("#shiftStation"), shiftMsg = $("#shiftMsg");

const stForm = $("#stationForm"), stIdEl = $("#stationId"), stName = $("#stationName"), stLoc = $("#stationLoc"),
  stFreq = $("#stationFreq"), stTime = $("#stationTime"), stAmount = $("#stationAmount"), stNote = $("#stationNote"),
  rTraffic = $("#riskTraffic"), rDog = $("#riskDog"), rNeighbor = $("#riskNeighbor"), stMsg = $("#stationMsg");

const catForm = $("#catForm"), catIdEl = $("#catId"), catName = $("#catName"), catStation = $("#catStation"),
  catCoat = $("#catCoat"), catEar = $("#catEar"), catSex = $("#catSex"), catAge = $("#catAge"),
  catFriendly = $("#catFriendly"), catStatus = $("#catStatus"), catTnr = $("#catTnr"), catFirstSeen = $("#catFirstSeen"),
  catClinic = $("#catClinic"), catCost = $("#catCost"), catNote = $("#catNote"), catPhoto = $("#catPhoto"),
  catPhotoPreview = $("#catPhotoPreview"), catPhotoClear = $("#catPhotoClear"), catMsg = $("#catMsg");

const healthForm = $("#healthForm"), healthCat = $("#healthCat"), healthDate = $("#healthDate"),
  healthStatus = $("#healthStatus"), healthNote = $("#healthNote"), healthSigns = $("#healthSigns"), healthMsg = $("#healthMsg");

const supForm = $("#supplyForm"), supIdEl = $("#supplyId"), supName = $("#supplyName"), supStock = $("#supplyStock"),
  supUnit = $("#supplyUnit"), supPrice = $("#supplyPrice"), supDaily = $("#supplyDaily"), supNote = $("#supplyNote"), supMsg = $("#supplyMsg");

/* =====================================================
   渲染
   ===================================================== */
function fillSelect(sel, html) {
  const cur = sel.value;
  sel.innerHTML = html;
  if (cur && $$("option", sel).some((o) => o.value === cur)) sel.value = cur;
}
function stationOptions(selected, noneLabel) {
  if (!DB.stations.length) return `<option value="">${tr("还没有投喂点")}</option>`;
  let html = noneLabel ? `<option value="">${tr(noneLabel)}</option>` : "";
  html += DB.stations.map((s) => `<option value="${s.id}"${s.id === selected ? " selected" : ""}>${escHtml(s.name)}</option>`).join("");
  return html;
}
function catOptions(selected) {
  if (!DB.cats.length) return `<option value="">${tr("还没有猫档案")}</option>`;
  return DB.cats.map((c) => `<option value="${c.id}"${c.id === selected ? " selected" : ""}>${escHtml(c.name)}</option>`).join("");
}

function renderSelects() {
  fillSelect(feedStation, stationOptions(feedStation.value, null));
  fillSelect(shiftStation, stationOptions(shiftStation.value, null));
  fillSelect(catStation, stationOptions(catStation.value, "未指定"));
  fillSelect(healthCat, catOptions(healthCat.value));
  fillSelect(catTnr, TNR_STAGES.map((s) => `<option value="${s}">${tr(TNR_LABELS[s])}</option>`).join(""));
}

function renderStats() {
  const total = DB.cats.length;
  const fixed = DB.cats.filter((c) => c.tnrStage === "returned" || c.status === "adopted").length;
  const rate = total ? Math.round((fixed / total) * 100) : 0;
  const mk = monthKey();
  const monthFeeds = DB.feeds.filter((f) => (f.date || "").indexOf(mk) === 0);
  $("#stCat").textContent = total;
  $("#stStation").textContent = DB.stations.length;
  $("#stFeed").textContent = monthFeeds.length;
  $("#stTnr").textContent = rate + "%";
}

function renderFeedCats() {
  const cur = new Set($$("#feedCats input:checked").map((i) => i.value));
  if (!DB.cats.length) {
    feedCatsEl.innerHTML = `<span class="st-chips__empty">${tr("还没有登记猫，去「猫口」添加一只吧。")}</span>`;
    return;
  }
  const st = feedStation.value;
  const sorted = DB.cats.slice().sort((a, b) => (a.stationId === st ? 0 : 1) - (b.stationId === st ? 0 : 1));
  feedCatsEl.innerHTML = sorted.map((c) => `
    <label class="st-chip"><input type="checkbox" value="${c.id}"${cur.has(c.id) ? " checked" : ""}><span>${escHtml(c.name)}</span></label>`).join("");
}

function feedSummary(f) {
  const st = byId(DB.stations, f.stationId);
  const parts = [];
  if (f.done) parts.push(tr("已投喂"));
  if (f.water) parts.push(tr("换了水"));
  if (f.clean) parts.push(tr("清理了周边"));
  if (f.amount > 0) parts.push(`${f.amount} g`);
  if (f.food) parts.push(tr(FOOD_LABELS[f.food] || f.food));
  if (f.weather) parts.push(tr(WEATHER_LABELS[f.weather] || f.weather));
  const seen = (f.seen || []).map((id) => { const c = byId(DB.cats, id); return c ? c.name : ""; }).filter(Boolean);
  if (seen.length) parts.push(tr("见到：{names}", { names: seen.join(tr("、")) }));
  if (f.note) parts.push(f.note);
  return { station: st ? st.name : tr("已删除的投喂点"), text: parts.join(" · ") };
}

function feedItemHtml(f) {
  const s = feedSummary(f);
  return `<li class="st-item">
    <div class="st-item__main">
      <div class="st-item__title">${escHtml(s.station)}</div>
      <div class="st-item__meta">${escHtml(s.text) || tr("已记录")}</div>
    </div>
    <div class="st-item__side"><button class="st-del" type="button" data-feed-del="${f.id}" aria-label="${tr("删除这条记录")}">×</button></div>
  </li>`;
}

function renderTodayFeeds() {
  const today = todayStr();
  const list = DB.feeds.filter((f) => f.date === today).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  $("#todayFeeds").innerHTML = list.length ? list.map(feedItemHtml).join("") : `<li class="st-empty">${tr("今天还没有打卡记录。")}</li>`;
}

function renderShifts() {
  const today = todayStr();
  const list = DB.shifts.filter((s) => s.date >= today).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.createdAt || 0) - (b.createdAt || 0)));
  const el = $("#shiftList");
  if (!list.length) { el.innerHTML = `<li class="st-empty">${tr("还没有排班。约好谁哪天喂，就在这里记一条。")}</li>`; return; }
  el.innerHTML = list.map((s) => {
    const st = byId(DB.stations, s.stationId);
    return `<li class="st-item">
      <div class="st-item__main">
        <div class="st-item__title">${s.date} · ${escHtml(s.person)}${s.date === today ? ` <span class="st-tag">${tr("今天")}</span>` : ""}</div>
        <div class="st-item__meta">${escHtml(st ? st.name : "—")}</div>
      </div>
      <div class="st-item__side">
        <label class="st-check"><input type="checkbox" data-shift-done="${s.id}"${s.done ? " checked" : ""}><span>${tr("已喂")}</span></label>
        <button class="st-del" type="button" data-shift-del="${s.id}" aria-label="${tr("删除这条记录")}">×</button>
      </div>
    </li>`;
  }).join("");
}

function lastEventFor(catId, stage) {
  const evs = DB.tnrEvents.filter((e) => e.catId === catId && e.stage === stage).sort((a, b) => (a.date < b.date ? 1 : -1));
  return evs[0] || null;
}

function reminderItems() {
  const items = [];
  DB.cats.filter((c) => c.tnrStage === "postop").forEach((c) => {
    const ev = lastEventFor(c.id, "postop");
    const d = ev ? Math.max(0, daysSince(ev.date)) : 0;
    items.push({
      type: d >= 7 ? "danger" : "warn",
      text: d >= 7
        ? tr("{name} 术后已 {d} 天，可评估放归", { name: c.name, d })
        : tr("{name} 术后第 {d} 天，注意戴圈、保持伤口干燥", { name: c.name, d }),
    });
  });
  DB.health.filter((h) => h.status === "open").forEach((h) => {
    const c = byId(DB.cats, h.catId);
    items.push({ type: "danger", text: tr("{name} 需要跟进：{signs}", { name: c ? c.name : "—", signs: (h.signs || []).map((s) => tr(SIGN_LABELS[s] || s)).join(tr("、")) }) });
  });
  DB.supplies.forEach((s) => {
    if (s.dailyUse > 0 && s.stock / s.dailyUse <= 7) {
      items.push({ type: "warn", text: tr("{name} 预计还能用 {d} 天，记得补货", { name: s.name, d: Math.max(0, Math.floor(s.stock / s.dailyUse)) }) });
    }
  });
  DB.shifts.filter((s) => s.date === todayStr() && !s.done).forEach((s) => {
    const st = byId(DB.stations, s.stationId);
    items.push({ type: "info", text: tr("今天轮到 {person} 喂 {station}", { person: s.person, station: st ? st.name : "—" }) });
  });
  return items;
}

function renderReminders() {
  const items = reminderItems();
  const el = $("#reminders");
  if (!items.length) { el.innerHTML = ""; return; }
  el.innerHTML = items.map((it) => {
    const icon = it.type === "info" ? "📅" : it.type === "danger" ? "⚠️" : "🔔";
    return `<div class="st-reminder st-reminder--${it.type}"><span aria-hidden="true">${icon}</span><span>${escHtml(it.text)}</span></div>`;
  }).join("");
}

function renderStations() {
  const el = $("#stationList");
  if (!DB.stations.length) { el.innerHTML = `<p class="st-empty-block">${tr("还没有投喂点。先建一个，再记录猫口和打卡。")}</p>`; return; }
  el.innerHTML = DB.stations.map((s) => {
    const cats = DB.cats.filter((c) => c.stationId === s.id).length;
    const risks = [];
    if (s.risks && s.risks.indexOf("traffic") >= 0) risks.push(`<span class="st-tag st-tag--risk">${tr("车流")}</span>`);
    if (s.risks && s.risks.indexOf("dog") >= 0) risks.push(`<span class="st-tag st-tag--risk">${tr("狗")}</span>`);
    if (s.risks && s.risks.indexOf("neighbor") >= 0) risks.push(`<span class="st-tag st-tag--risk">${tr("居民投诉")}</span>`);
    const plan = [tr(FREQ_LABELS[s.freq] || s.freq || "每天"), s.time || "", s.amount ? tr("约 {n} g", { n: s.amount }) : ""].filter(Boolean).join(" · ");
    return `<article class="st-station">
      <div class="st-station__head"><span class="st-station__name">${escHtml(s.name)}</span>${risks.join("")}</div>
      ${s.loc ? `<div class="st-station__loc">${escHtml(s.loc)}</div>` : ""}
      <div class="st-station__meta">${tr("投喂计划：{plan}", { plan })}</div>
      <div class="st-station__meta">${tr("这个点有 {n} 只猫", { n: cats })}${s.note ? " · " + escHtml(s.note) : ""}</div>
      <div class="st-station__actions">
        <button class="btn btn--ghost btn--sm" type="button" data-station-edit="${s.id}">${tr("编辑")}</button>
        <button class="btn btn--ghost btn--sm st-danger" type="button" data-station-del="${s.id}">${tr("删除")}</button>
      </div>
    </article>`;
  }).join("");
}

function renderCats() {
  const list = DB.cats.filter((c) => catFilter === "all" || c.status === catFilter);
  const el = $("#catList");
  if (!list.length) {
    el.innerHTML = `<p class="st-empty-block">${DB.cats.length ? tr("这个状态下还没有猫。") : tr("还没有猫档案。添加第一只猫，开始记录它的投喂和 TNR 吧。")}</p>`;
    return;
  }
  el.innerHTML = list.map((c) => {
    const st = byId(DB.stations, c.stationId);
    const openHealth = DB.health.filter((h) => h.catId === c.id && h.status === "open");
    return `<article class="st-cat">
      <div class="st-cat__photo">${c.photo ? `<img src="${c.photo}" alt="">` : "🐱"}</div>
      <div class="st-cat__body">
        <div class="st-cat__head">
          <span class="st-cat__name">${escHtml(c.name)}</span>
          <span class="st-tag">${tr(STATUS_LABELS[c.status] || c.status)}</span>
          <span class="st-tag st-tag--muted">${tr(TNR_LABELS[c.tnrStage || "watch"])}</span>
        </div>
        <div class="st-cat__meta">${tr(COAT_LABELS[c.coat] || c.coat)} · ${tr(EAR_LABELS[c.ear] || c.ear)} · ${tr(SEX_LABELS[c.sex] || c.sex)} · ${tr(AGE_LABELS[c.age] || c.age)} · ${tr("亲人度")} ${c.friendly || 3}/5${st ? " · " + escHtml(st.name) : ""}</div>
        <div class="st-cat__meta">${tr("最近见到：{d}", { d: c.lastSeen || c.firstSeen || "—" })}</div>
        ${openHealth.length ? `<div class="st-cat__health">⚠️ ${openHealth.map((h) => (h.signs || []).map((s) => tr(SIGN_LABELS[s] || s)).join(tr("、"))).join(" / ")}</div>` : ""}
        <div class="st-cat__actions">
          <button class="btn btn--ghost btn--sm" type="button" data-cat-edit="${c.id}">${tr("编辑")}</button>
          <button class="btn btn--ghost btn--sm" type="button" data-cat-health="${c.id}">${tr("记异常")}</button>
          <button class="btn btn--ghost btn--sm st-danger" type="button" data-cat-del="${c.id}">${tr("删除")}</button>
        </div>
      </div>
    </article>`;
  }).join("");
}

function healthItemHtml(h) {
  const c = byId(DB.cats, h.catId);
  const cls = h.status === "open" ? "st-tag--risk" : h.status === "vet" ? "" : "st-tag--green";
  return `<li class="st-item">
    <div class="st-item__main">
      <div class="st-item__title">${escHtml(c ? c.name : "—")} <span class="st-tag ${cls}">${tr(HEALTH_STATUS_LABELS[h.status] || h.status)}</span></div>
      <div class="st-item__meta">${h.date} · ${(h.signs || []).map((s) => tr(SIGN_LABELS[s] || s)).join(tr("、"))}${h.note ? " · " + escHtml(h.note) : ""}</div>
    </div>
    <div class="st-item__side">
      <select class="st-mini" data-health-status="${h.id}" aria-label="${tr("更新状态")}">${["open", "vet", "done"].map((s) => `<option value="${s}"${h.status === s ? " selected" : ""}>${tr(HEALTH_STATUS_LABELS[s])}</option>`).join("")}</select>
      <button class="st-del" type="button" data-health-del="${h.id}" aria-label="${tr("删除这条记录")}">×</button>
    </div>
  </li>`;
}

function renderHealthLists() {
  const list = DB.health.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.createdAt || 0) - (a.createdAt || 0)));
  const html = list.length ? list.map(healthItemHtml).join("") : `<li class="st-empty">${tr("还没有健康记录。")}</li>`;
  $("#healthList").innerHTML = html;
  $("#healthLogList").innerHTML = html;
}

function tnrCardHtml(cat) {
  const stage = cat.tnrStage || "watch";
  const ev = lastEventFor(cat.id, stage);
  const days = ev ? Math.max(0, daysSince(ev.date)) : null;
  let daysText = "";
  let warn = false;
  if (stage === "postop" && days != null) {
    warn = days >= 7;
    daysText = days >= 7 ? tr("术后已 {d} 天，可评估放归", { d: days }) : tr("术后第 {d} 天 · 注意戴圈、保持伤口干燥", { d: days });
  } else if (stage === "caught" && days != null) {
    daysText = tr("已抓捕 {d} 天", { d: days });
  } else if (stage === "returned" && ev) {
    daysText = tr("放归于 {date}", { date: ev.date });
  } else if (ev) {
    daysText = tr("进入此阶段 {d} 天", { d: days });
  }
  const st = byId(DB.stations, cat.stationId);
  const idx = TNR_STAGES.indexOf(stage);
  const next = idx >= 0 && idx < TNR_STAGES.length - 1 ? TNR_STAGES[idx + 1] : null;
  const timeline = DB.tnrEvents.filter((e) => e.catId === cat.id).sort((a, b) => (a.date < b.date ? 1 : -1)).map((e) => `<div><b>${e.date}</b> ${tr(TNR_LABELS[e.stage] || e.stage)}${e.note ? " · " + escHtml(e.note) : ""}</div>`).join("");
  return `<article class="tnr-card">
    <div class="tnr-card__name">${escHtml(cat.name)}</div>
    <div class="tnr-card__meta">${tr(COAT_LABELS[cat.coat] || cat.coat)}${cat.ear !== "none" ? " · " + tr(EAR_LABELS[cat.ear]) : ""}${st ? " · " + escHtml(st.name) : ""}</div>
    ${daysText ? `<div class="tnr-card__days${warn ? " tnr-card__days--warn" : ""}">${daysText}</div>` : ""}
    ${stage === "returned" && cat.ear === "none" ? `<div class="tnr-card__days tnr-card__days--warn">${tr("还没有记录剪耳，记得核对")}</div>` : ""}
    <div class="tnr-card__actions">
      ${next ? `<button class="btn btn--primary btn--sm" type="button" data-tnr-advance="${cat.id}">${tr("推进到「{stage}」", { stage: tr(TNR_LABELS[next]) })}</button>` : ""}
      <button class="btn btn--ghost btn--sm" type="button" data-tnr-detail="${cat.id}">${tr("详情")}</button>
    </div>
    <div class="tnr-timeline" id="tl-${cat.id}" hidden>${timeline || `<div>${tr("还没有 TNR 记录")}</div>`}${cat.clinic ? `<div><b>${tr("医院")}</b> ${escHtml(cat.clinic)}</div>` : ""}${cat.cost ? `<div><b>${tr("费用")}</b> ¥${cat.cost}</div>` : ""}</div>
  </article>`;
}

function renderTnr() {
  const cats = DB.cats.filter((c) => c.status !== "adopted");
  const total = DB.cats.length;
  const fixed = DB.cats.filter((c) => c.tnrStage === "returned" || c.status === "adopted").length;
  const rate = total ? Math.round((fixed / total) * 100) : 0;
  $("#tnrStats").innerHTML = `<span class="tnr-stat"><strong>${rate}%</strong>${tr("绝育率")}</span><span class="tnr-stat"><strong>${fixed}</strong>${tr("已绝育 / 共 {n} 只", { n: total })}</span><span class="tnr-stat"><strong>${cats.length}</strong>${tr("看板里的猫")}</span>`;
  $("#tnrBoard").innerHTML = TNR_STAGES.map((stage) => {
    const col = cats.filter((c) => (c.tnrStage || "watch") === stage);
    return `<div class="tnr-col">
      <div class="tnr-col__head">${tr(TNR_LABELS[stage])}<span>${col.length}</span></div>
      <div class="tnr-col__cards">${col.length ? col.map(tnrCardHtml).join("") : `<div class="tnr-col__empty">${tr("暂无")}</div>`}</div>
    </div>`;
  }).join("");
}

function renderSupplies() {
  const totalValue = DB.supplies.reduce((s, x) => s + (x.stock || 0) * (x.price || 0), 0);
  const low = DB.supplies.filter((x) => x.dailyUse > 0 && x.stock / x.dailyUse <= 7).length;
  $("#supplyStats").innerHTML = `<span class="tnr-stat"><strong>¥${totalValue.toFixed(0)}</strong>${tr("库存价值")}</span><span class="tnr-stat"><strong>${low}</strong>${tr("项需要补货")}</span>`;
  const el = $("#supplyList");
  if (!DB.supplies.length) { el.innerHTML = `<p class="st-empty-block">${tr("还没有物资记录。把猫粮、罐头和驱虫药记进来，快用完时会提醒你。")}</p>`; return; }
  el.innerHTML = DB.supplies.map((x) => {
    const days = x.dailyUse > 0 ? Math.floor(x.stock / x.dailyUse) : null;
    const isLow = days != null && days <= 7;
    return `<article class="st-station ${isLow ? "st-station--low" : "st-station--ok"}">
      <div class="st-station__head"><span class="st-station__name">${escHtml(x.name)}</span>${isLow ? `<span class="st-tag st-tag--risk">${tr("需要补货")}</span>` : ""}</div>
      <div class="st-station__meta">${tr("库存：{v}", { v: `${x.stock} ${tr(UNIT_LABELS[x.unit] || x.unit)}` })}${x.dailyUse ? ` · ${tr("日均")} ${x.dailyUse} · ${tr("预计还能用 {d} 天", { d: days })}` : ""}</div>
      ${x.price ? `<div class="st-station__meta">${tr("单价")} ¥${x.price} · ${tr("价值")} ¥${((x.stock || 0) * x.price).toFixed(1)}</div>` : ""}
      ${x.note ? `<div class="st-station__meta">${escHtml(x.note)}</div>` : ""}
      <div class="st-station__actions">
        <button class="btn btn--ghost btn--sm" type="button" data-supply-edit="${x.id}">${tr("编辑")}</button>
        <button class="btn btn--ghost btn--sm st-danger" type="button" data-supply-del="${x.id}">${tr("删除")}</button>
      </div>
    </article>`;
  }).join("");
}

function renderData() {
  const mk = monthKey();
  const monthFeeds = DB.feeds.filter((f) => (f.date || "").indexOf(mk) === 0);
  const totalG = monthFeeds.reduce((s, f) => s + (f.amount || 0), 0);
  const total = DB.cats.length;
  const fixed = DB.cats.filter((c) => c.tnrStage === "returned" || c.status === "adopted").length;
  const rate = total ? Math.round((fixed / total) * 100) : 0;
  const stockValue = DB.supplies.reduce((s, x) => s + (x.stock || 0) * (x.price || 0), 0);
  $("#dataStats").innerHTML = `
    <span class="tnr-stat"><strong>${DB.feeds.length}</strong>${tr("累计投喂次数")}</span>
    <span class="tnr-stat"><strong>${monthFeeds.length}</strong>${tr("本月投喂")}</span>
    <span class="tnr-stat"><strong>${(totalG / 1000).toFixed(1)} kg</strong>${tr("本月粮量")}</span>
    <span class="tnr-stat"><strong>${rate}%</strong>${tr("绝育率")}</span>
    <span class="tnr-stat"><strong>¥${stockValue.toFixed(0)}</strong>${tr("库存价值")}</span>`;
  const logs = DB.feeds.slice().sort((a, b) => (b.date < a.date ? -1 : b.date > a.date ? 1 : (b.createdAt || 0) - (a.createdAt || 0))).slice(0, 100);
  $("#feedLogList").innerHTML = logs.length ? logs.map((f) => {
    const s = feedSummary(f);
    return `<li class="st-item">
      <div class="st-item__main">
        <div class="st-item__title">${f.date} · ${escHtml(s.station)}</div>
        <div class="st-item__meta">${escHtml(s.text) || tr("已记录")}</div>
      </div>
      <div class="st-item__side"><button class="st-del" type="button" data-feed-del="${f.id}" aria-label="${tr("删除这条记录")}">×</button></div>
    </li>`;
  }).join("") : `<li class="st-empty">${tr("还没有投喂日志。")}</li>`;
}

function renderAll() {
  renderStats();
  renderSelects();
  renderFeedCats();
  renderReminders();
  renderTodayFeeds();
  renderShifts();
  renderStations();
  renderCats();
  renderHealthLists();
  renderTnr();
  renderSupplies();
  renderData();
}

/* =====================================================
   表单：投喂点
   ===================================================== */
function openStationForm(s) {
  stForm.hidden = false;
  stIdEl.value = s ? s.id : "";
  stName.value = s ? s.name : "";
  stLoc.value = s ? (s.loc || "") : "";
  stFreq.value = s ? (s.freq || "daily") : "daily";
  stTime.value = s ? (s.time || "") : "";
  stAmount.value = s && s.amount ? s.amount : "";
  stNote.value = s ? (s.note || "") : "";
  rTraffic.checked = !!(s && s.risks && s.risks.indexOf("traffic") >= 0);
  rDog.checked = !!(s && s.risks && s.risks.indexOf("dog") >= 0);
  rNeighbor.checked = !!(s && s.risks && s.risks.indexOf("neighbor") >= 0);
  stMsg.textContent = "";
  stName.focus();
}

$("#btnStationNew").addEventListener("click", () => openStationForm(null));
$("#stationCancel").addEventListener("click", () => { stForm.hidden = true; });
stForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = (stName.value || "").trim();
  if (!name) { flashMsg(stMsg, "请填写投喂点名称。"); return; }
  const risks = [];
  if (rTraffic.checked) risks.push("traffic");
  if (rDog.checked) risks.push("dog");
  if (rNeighbor.checked) risks.push("neighbor");
  const amount = parseFloat(stAmount.value);
  const data = {
    name: name.slice(0, 24),
    loc: (stLoc.value || "").trim().slice(0, 60),
    freq: stFreq.value,
    time: stTime.value || "",
    amount: isNaN(amount) ? 0 : Math.min(Math.max(amount, 0), 5000),
    note: (stNote.value || "").trim().slice(0, 80),
    risks,
    updatedAt: Date.now(),
  };
  const id = stIdEl.value;
  const exist = id ? byId(DB.stations, id) : null;
  if (exist) Object.assign(exist, data);
  else DB.stations.push({ id: uid(), createdAt: Date.now(), ...data });
  saveDb();
  stForm.hidden = true;
  toast("已保存投喂点。");
});

/* =====================================================
   表单：猫档案
   ===================================================== */
function renderPhotoPreview() {
  if (catPhotoData) {
    catPhotoPreview.src = catPhotoData;
    catPhotoPreview.hidden = false;
    catPhotoClear.hidden = false;
  } else {
    catPhotoPreview.removeAttribute("src");
    catPhotoPreview.hidden = true;
    catPhotoClear.hidden = true;
  }
}

function openCatForm(c) {
  catForm.hidden = false;
  catIdEl.value = c ? c.id : "";
  catName.value = c ? c.name : "";
  fillSelect(catStation, stationOptions(c ? (c.stationId || "") : "", "未指定"));
  catStation.value = c ? (c.stationId || "") : "";
  catCoat.value = c ? (c.coat || "tabby") : "tabby";
  catEar.value = c ? (c.ear || "none") : "none";
  catSex.value = c ? (c.sex || "unknown") : "unknown";
  catAge.value = c ? (c.age || "unknown") : "unknown";
  catFriendly.value = String(c ? (c.friendly || 3) : 3);
  catStatus.value = c ? (c.status || "active") : "active";
  catTnr.value = c ? (c.tnrStage || "watch") : "watch";
  catFirstSeen.value = c && c.firstSeen ? c.firstSeen : todayStr();
  catClinic.value = c ? (c.clinic || "") : "";
  catCost.value = c && c.cost ? c.cost : "";
  catNote.value = c ? (c.note || "") : "";
  catPhoto.value = "";
  catPhotoData = c ? (c.photo || "") : "";
  renderPhotoPreview();
  catMsg.textContent = "";
  catName.focus();
}

$("#btnCatNew").addEventListener("click", () => openCatForm(null));
$("#catCancel").addEventListener("click", () => { catForm.hidden = true; });

catPhoto.addEventListener("change", () => {
  const file = catPhoto.files && catPhoto.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const max = 240;
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      c.getContext("2d").drawImage(img, 0, 0, w, h);
      catPhotoData = c.toDataURL("image/webp", 0.72);
      renderPhotoPreview();
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
});
catPhotoClear.addEventListener("click", () => {
  catPhotoData = "";
  catPhoto.value = "";
  renderPhotoPreview();
});

catForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = (catName.value || "").trim();
  if (!name) { flashMsg(catMsg, "请填写猫的名字。"); return; }
  const id = catIdEl.value;
  const exist = id ? byId(DB.cats, id) : null;
  const cost = parseFloat(catCost.value);
  const stage = catTnr.value || "watch";
  const data = {
    name: name.slice(0, 20),
    stationId: catStation.value || "",
    coat: catCoat.value,
    ear: catEar.value,
    sex: catSex.value,
    age: catAge.value,
    friendly: parseInt(catFriendly.value, 10) || 3,
    status: catStatus.value,
    tnrStage: stage,
    firstSeen: catFirstSeen.value || todayStr(),
    clinic: (catClinic.value || "").trim().slice(0, 30),
    cost: isNaN(cost) ? 0 : Math.max(0, cost),
    note: (catNote.value || "").trim().slice(0, 80),
    photo: catPhotoData || "",
    updatedAt: Date.now(),
  };
  if (exist) {
    const prevStage = exist.tnrStage || "watch";
    Object.assign(exist, data);
    if (prevStage !== stage) DB.tnrEvents.push({ id: uid(), catId: exist.id, stage, date: todayStr(), note: "" });
  } else {
    const newCat = { id: uid(), createdAt: Date.now(), lastSeen: data.firstSeen, ...data };
    DB.cats.push(newCat);
    DB.tnrEvents.push({ id: uid(), catId: newCat.id, stage, date: todayStr(), note: "" });
  }
  saveDb();
  catForm.hidden = true;
  toast("已保存猫档案。");
});

/* =====================================================
   表单：健康观察
   ===================================================== */
function renderSignChips() {
  healthSigns.innerHTML = SIGN_KEYS.map((k) => `<label class="st-chip"><input type="checkbox" value="${k}"><span>${tr(SIGN_LABELS[k])}</span></label>`).join("");
}

function openHealthForm(catId) {
  if (!DB.cats.length) { toast("先在「猫口」添加一只猫，再记录健康观察。"); return; }
  healthForm.hidden = false;
  fillSelect(healthCat, catOptions(catId || healthCat.value));
  if (catId) healthCat.value = catId;
  healthDate.value = todayStr();
  healthStatus.value = "open";
  healthNote.value = "";
  renderSignChips();
  healthMsg.textContent = "";
  healthForm.scrollIntoView({ behavior: "smooth", block: "center" });
}

$("#btnHealthNew").addEventListener("click", () => openHealthForm(null));
$("#healthCancel").addEventListener("click", () => { healthForm.hidden = true; });
healthForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const catId = healthCat.value;
  if (!catId || !byId(DB.cats, catId)) { flashMsg(healthMsg, "请先选择一只猫。"); return; }
  const signs = $$("#healthSigns input:checked").map((i) => i.value);
  if (!signs.length) { flashMsg(healthMsg, "请至少选择一个异常信号。"); return; }
  DB.health.push({
    id: uid(),
    catId,
    date: healthDate.value || todayStr(),
    signs,
    status: healthStatus.value || "open",
    note: (healthNote.value || "").trim().slice(0, 60),
    createdAt: Date.now(),
  });
  saveDb();
  healthForm.hidden = true;
  toast("已记录健康观察。");
});

/* =====================================================
   表单：物资
   ===================================================== */
function openSupplyForm(s) {
  supForm.hidden = false;
  supIdEl.value = s ? s.id : "";
  supName.value = s ? s.name : "";
  supStock.value = s ? s.stock : "";
  supUnit.value = s ? (s.unit || "kg") : "kg";
  supPrice.value = s && s.price ? s.price : "";
  supDaily.value = s && s.dailyUse ? s.dailyUse : "";
  supNote.value = s ? (s.note || "") : "";
  supMsg.textContent = "";
  supName.focus();
}

$("#btnSupplyNew").addEventListener("click", () => openSupplyForm(null));
$("#supplyCancel").addEventListener("click", () => { supForm.hidden = true; });
supForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = (supName.value || "").trim();
  const stock = parseFloat(supStock.value);
  if (!name) { flashMsg(supMsg, "请填写物资名称。"); return; }
  if (isNaN(stock) || stock < 0) { flashMsg(supMsg, "请填写有效的库存数量。"); return; }
  const price = parseFloat(supPrice.value);
  const daily = parseFloat(supDaily.value);
  const data = {
    name: name.slice(0, 24),
    stock: Math.round(stock * 100) / 100,
    unit: supUnit.value,
    price: isNaN(price) ? 0 : Math.max(0, price),
    dailyUse: isNaN(daily) ? 0 : Math.max(0, daily),
    note: (supNote.value || "").trim().slice(0, 40),
    updatedAt: Date.now(),
  };
  const id = supIdEl.value;
  const exist = id ? byId(DB.supplies, id) : null;
  if (exist) Object.assign(exist, data);
  else DB.supplies.push({ id: uid(), ...data });
  saveDb();
  supForm.hidden = true;
  toast("已保存物资。");
});

/* =====================================================
   表单：打卡 / 排班
   ===================================================== */
feedForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const stationId = feedStation.value;
  if (!stationId || !byId(DB.stations, stationId)) { flashMsg(feedMsg, "请先添加并选择一个投喂点。"); return; }
  const date = feedDate.value || todayStr();
  const seen = $$("#feedCats input:checked").map((i) => i.value);
  const amount = parseFloat(feedAmount.value);
  DB.feeds.push({
    id: uid(),
    date,
    stationId,
    done: feedDone.checked,
    water: feedWater.checked,
    clean: feedClean.checked,
    seen,
    amount: isNaN(amount) ? 0 : Math.min(Math.max(amount, 0), 5000),
    food: feedFood.value,
    weather: feedWeather.value,
    note: (feedNote.value || "").trim().slice(0, 60),
    createdAt: Date.now(),
  });
  seen.forEach((cid) => {
    const c = byId(DB.cats, cid);
    if (c && (!c.lastSeen || date > c.lastSeen)) { c.lastSeen = date; c.updatedAt = Date.now(); }
  });
  saveDb();
  feedAmount.value = "";
  feedNote.value = "";
  feedWater.checked = false;
  feedClean.checked = false;
  feedDone.checked = true;
  feedFood.value = "";
  feedWeather.value = "";
  renderFeedCats();
  toast("已保存打卡。");
});
feedStation.addEventListener("change", renderFeedCats);

shiftForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const person = (shiftPerson.value || "").trim();
  const stationId = shiftStation.value;
  if (!person) { flashMsg(shiftMsg, "请填写投喂人。"); return; }
  if (!stationId || !byId(DB.stations, stationId)) { flashMsg(shiftMsg, "请先添加并选择一个投喂点。"); return; }
  DB.shifts.push({ id: uid(), date: shiftDate.value || todayStr(), person: person.slice(0, 20), stationId, done: false, createdAt: Date.now() });
  saveDb();
  shiftPerson.value = "";
  toast("已添加排班。");
});

/* =====================================================
   TNR 推进
   ===================================================== */
function advanceTnr(catId) {
  const cat = byId(DB.cats, catId);
  if (!cat) return;
  const i = TNR_STAGES.indexOf(cat.tnrStage || "watch");
  if (i < 0 || i >= TNR_STAGES.length - 1) return;
  const next = TNR_STAGES[i + 1];
  cat.tnrStage = next;
  cat.updatedAt = Date.now();
  DB.tnrEvents.push({ id: uid(), catId, stage: next, date: todayStr(), note: "" });
  saveDb();
  toast("已推进到「{stage}」。", { stage: tr(TNR_LABELS[next]) });
}

/* =====================================================
   事件委托（删除 / 编辑 / 详情）
   ===================================================== */
document.addEventListener("click", (e) => {
  const t = e.target;
  let b;
  if ((b = t.closest("[data-feed-del]"))) {
    DB.feeds = DB.feeds.filter((f) => f.id !== b.dataset.feedDel);
    saveDb();
    toast("已删除记录。");
    return;
  }
  if ((b = t.closest("[data-shift-del]"))) {
    DB.shifts = DB.shifts.filter((s) => s.id !== b.dataset.shiftDel);
    saveDb();
    return;
  }
  if ((b = t.closest("[data-station-edit]"))) {
    const s = byId(DB.stations, b.dataset.stationEdit);
    if (s) openStationForm(s);
    return;
  }
  if ((b = t.closest("[data-station-del]"))) {
    const s = byId(DB.stations, b.dataset.stationDel);
    if (!s) return;
    if (!confirm(tr("确定删除投喂点「{name}」吗？这个点的猫会变成未指定，历史记录会保留。", { name: s.name }))) return;
    DB.stations = DB.stations.filter((x) => x.id !== s.id);
    DB.cats.forEach((c) => { if (c.stationId === s.id) { c.stationId = ""; c.updatedAt = Date.now(); } });
    saveDb();
    toast("已删除投喂点。");
    return;
  }
  if ((b = t.closest("[data-cat-edit]"))) {
    const c = byId(DB.cats, b.dataset.catEdit);
    if (c) openCatForm(c);
    return;
  }
  if ((b = t.closest("[data-cat-del]"))) {
    const c = byId(DB.cats, b.dataset.catDel);
    if (!c) return;
    if (!confirm(tr("确定删除「{name}」吗？它的健康记录和 TNR 事件也会一起删除。", { name: c.name }))) return;
    DB.cats = DB.cats.filter((x) => x.id !== c.id);
    DB.health = DB.health.filter((h) => h.catId !== c.id);
    DB.tnrEvents = DB.tnrEvents.filter((ev) => ev.catId !== c.id);
    saveDb();
    toast("已删除猫档案。");
    return;
  }
  if ((b = t.closest("[data-cat-health]"))) {
    openHealthForm(b.dataset.catHealth);
    return;
  }
  if ((b = t.closest("[data-health-del]"))) {
    DB.health = DB.health.filter((h) => h.id !== b.dataset.healthDel);
    saveDb();
    toast("已删除健康记录。");
    return;
  }
  if ((b = t.closest("[data-tnr-advance]"))) {
    advanceTnr(b.dataset.tnrAdvance);
    return;
  }
  if ((b = t.closest("[data-tnr-detail]"))) {
    const tl = document.getElementById("tl-" + b.dataset.tnrDetail);
    if (tl) tl.hidden = !tl.hidden;
    return;
  }
  if ((b = t.closest("[data-supply-edit]"))) {
    const s = byId(DB.supplies, b.dataset.supplyEdit);
    if (s) openSupplyForm(s);
    return;
  }
  if ((b = t.closest("[data-supply-del]"))) {
    const s = byId(DB.supplies, b.dataset.supplyDel);
    if (!s) return;
    if (!confirm(tr("确定删除物资「{name}」吗？", { name: s.name }))) return;
    DB.supplies = DB.supplies.filter((x) => x.id !== s.id);
    saveDb();
    toast("已删除物资。");
  }
});

document.addEventListener("change", (e) => {
  const t = e.target;
  if (t.matches("[data-health-status]")) {
    const h = byId(DB.health, t.dataset.healthStatus);
    if (h) {
      h.status = t.value;
      saveDb();
      toast("已更新健康记录状态。");
    }
    return;
  }
  if (t.matches("[data-shift-done]")) {
    const s = byId(DB.shifts, t.dataset.shiftDone);
    if (s) { s.done = t.checked; saveDb(); }
  }
});

/* =====================================================
   页内 tabs / 猫筛选
   ===================================================== */
$$(".stray-tabs .tabs__btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const tab = btn.dataset.stab;
    $$(".stray-tabs .tabs__btn").forEach((b) => {
      b.classList.toggle("is-active", b === btn);
      b.setAttribute("aria-selected", String(b === btn));
    });
    $$(".stray-panel").forEach((p) => p.classList.toggle("is-active", p.dataset.spanel === tab));
  });
});

$$("#catFilter .filter__btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    catFilter = btn.dataset.catFilter;
    $$("#catFilter .filter__btn").forEach((b) => {
      b.classList.toggle("is-active", b === btn);
      b.setAttribute("aria-selected", String(b === btn));
    });
    renderCats();
  });
});

/* =====================================================
   交接快照 / 交接卡 / 月报卡片
   ===================================================== */
function buildSnap() {
  const today = todayStr();
  const st = DB.stations.map((s) => {
    const feeds = DB.feeds.filter((f) => f.date === today && f.stationId === s.id);
    const shift = DB.shifts.find((x) => x.date === today && x.stationId === s.id);
    return {
      n: s.name,
      fed: feeds.length > 0,
      cnt: feeds.reduce((a, f) => a + ((f.seen || []).length), 0),
      by: shift ? shift.person : "",
    };
  });
  const next = DB.shifts.filter((x) => x.date > today)
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .slice(0, 3)
    .map((x) => { const s = byId(DB.stations, x.stationId); return { d: x.date, p: x.person, s: s ? s.name : "" }; });
  const alerts = reminderItems().slice(0, 3).map((x) => x.text);
  return { v: 1, d: today, st, next, alerts };
}

function renderSnap() {
  const snapView = $("#snapView");
  const mainBox = $("#strayMain");
  if (!snapData) {
    snapView.hidden = true;
    snapView.innerHTML = "";
    mainBox.hidden = false;
    return;
  }
  snapView.hidden = false;
  mainBox.hidden = true;
  const s = snapData;
  const stHtml = (s.st || []).length
    ? `<ul class="st-snap__list">${s.st.map((x) => `<li><strong>${escHtml(x.n)}</strong> · ${x.fed ? tr("已喂") : tr("还没喂")}${x.cnt ? tr(" · 见到 {n} 只", { n: x.cnt }) : ""}${x.by ? " · " + escHtml(x.by) : ""}</li>`).join("")}</ul>`
    : `<p class="st-empty">${tr("快照里没有投喂点信息。")}</p>`;
  const nextHtml = (s.next || []).length
    ? `<ul class="st-snap__list">${s.next.map((x) => `<li><strong>${x.d}</strong> · ${escHtml(x.p)} · ${escHtml(x.s || "—")}</li>`).join("")}</ul>`
    : `<p class="st-empty">${tr("还没有安排下次排班。")}</p>`;
  const alertsHtml = (s.alerts || []).length
    ? `<ul class="st-snap__list">${s.alerts.map((a) => `<li>${escHtml(a)}</li>`).join("")}</ul>`
    : `<p class="st-empty">${tr("暂无提醒。")}</p>`;
  snapView.innerHTML = `
    <h1>${tr("交接快照")}</h1>
    <p class="st-snap__meta">${tr("只读快照 · {date} 生成", { date: s.d })}</p>
    <div class="st-snap__section"><h2>${tr("各投喂点今日状态")}</h2>${stHtml}</div>
    <div class="st-snap__section"><h2>${tr("下次排班")}</h2>${nextHtml}</div>
    <div class="st-snap__section"><h2>${tr("提醒")}</h2>${alertsHtml}</div>
    <div class="st-snap__actions">
      <button class="btn btn--primary btn--sm" type="button" id="snapClose">${tr("关闭快照，打开我的喂猫站")}</button>
    </div>`;
  const btn = $("#snapClose");
  if (btn) btn.addEventListener("click", () => {
    snapData = null;
    try { history.replaceState(null, "", location.pathname + location.search); } catch (e) { location.hash = ""; }
    renderSnap();
  });
}

function checkSnap() {
  const m = /^#s=(.+)$/.exec(location.hash || "");
  if (!m) { snapData = null; renderSnap(); return; }
  try {
    const obj = JSON.parse(b64decode(m[1]));
    if (obj && typeof obj === "object" && obj.v === 1) { snapData = obj; renderSnap(); return; }
  } catch (e) {}
  snapData = null;
  renderSnap();
}
window.addEventListener("hashchange", checkSnap);

/* ---------- Canvas 辅助 ---------- */
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("image load failed"));
    img.src = src;
  });
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function fitText(ctx, text, maxW) {
  const str = String(text);
  if (ctx.measureText(str).width <= maxW) return str;
  let s = str;
  while (s.length > 1 && ctx.measureText(s + "…").width > maxW) s = s.slice(0, -1);
  return s + "…";
}
async function shareCanvas(canvas, filename, title) {
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
  if (!blob) return;
  const file = new File([blob], filename, { type: "image/jpeg" });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title }); return; } catch (e) { if (e && e.name === "AbortError") return; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
function cardBackground(ctx, W, H) {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, "#FFF9F2");
  g.addColorStop(0.55, "#FFF3E6");
  g.addColorStop(1, "#FCE8D8");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "rgba(252,232,216,0.85)";
  ctx.beginPath();
  ctx.arc(110, 120, 230, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(250,222,192,0.5)";
  ctx.beginPath();
  ctx.arc(980, 1200, 300, 0, Math.PI * 2);
  ctx.fill();
}

async function buildHandoverCard() {
  const snap = buildSnap();
  const W = 1080, H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const sans = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
  const serif = '"Noto Serif SC", "Songti SC", "STSong", Georgia, serif';
  cardBackground(ctx, W, H);

  ctx.fillStyle = "#8C5A3C";
  ctx.font = `600 34px ${sans}`;
  ctx.fillText("🐾 " + tr("喂猫站 · 交接卡"), 84, 108);

  ctx.fillStyle = "#D96C2C";
  ctx.font = `900 92px ${serif}`;
  ctx.fillText(snap.d, 84, 228);
  ctx.fillStyle = "#B4551F";
  ctx.font = `700 34px ${sans}`;
  ctx.fillText(tr("今日投喂交接"), 84, 286);

  let y = 380;
  ctx.fillStyle = "#4A382B";
  ctx.font = `900 44px ${serif}`;
  ctx.fillText(tr("各投喂点今日状态"), 84, y);
  y += 54;
  if ((snap.st || []).length) {
    snap.st.slice(0, 5).forEach((x) => {
      ctx.fillStyle = x.fed ? "#5E8C61" : "#A33B2F";
      ctx.font = `700 34px ${sans}`;
      ctx.fillText(x.fed ? "●" : "○", 84, y);
      ctx.fillStyle = "#4A382B";
      ctx.font = `700 34px ${sans}`;
      const label = `${x.n} · ${x.fed ? tr("已喂") : tr("还没喂")}${x.cnt ? tr(" · 见到 {n} 只", { n: x.cnt }) : ""}${x.by ? " · " + x.by : ""}`;
      ctx.fillText(fitText(ctx, label, 880), 130, y);
      y += 50;
    });
  } else {
    ctx.fillStyle = "#937E6F";
    ctx.font = `500 32px ${sans}`;
    ctx.fillText(tr("还没有投喂点"), 84, y);
    y += 50;
  }

  y += 20;
  ctx.fillStyle = "#4A382B";
  ctx.font = `900 44px ${serif}`;
  ctx.fillText(tr("下次排班"), 84, y);
  y += 54;
  if ((snap.next || []).length) {
    snap.next.slice(0, 3).forEach((x) => {
      ctx.fillStyle = "#5A4A3F";
      ctx.font = `500 34px ${sans}`;
      ctx.fillText(fitText(ctx, `${x.d} · ${x.p} · ${x.s || "—"}`, 880), 84, y);
      y += 50;
    });
  } else {
    ctx.fillStyle = "#937E6F";
    ctx.font = `500 32px ${sans}`;
    ctx.fillText(tr("还没有安排下次排班"), 84, y);
    y += 50;
  }

  y += 20;
  ctx.fillStyle = "#4A382B";
  ctx.font = `900 44px ${serif}`;
  ctx.fillText(tr("提醒"), 84, y);
  y += 54;
  if ((snap.alerts || []).length) {
    snap.alerts.slice(0, 3).forEach((a) => {
      ctx.fillStyle = "#5A4A3F";
      ctx.font = `500 32px ${sans}`;
      ctx.fillText(fitText(ctx, "· " + a, 880), 84, y);
      y += 46;
    });
  } else {
    ctx.fillStyle = "#937E6F";
    ctx.font = `500 32px ${sans}`;
    ctx.fillText(tr("暂无提醒"), 84, y);
    y += 46;
  }

  ctx.fillStyle = "#B4551F";
  ctx.font = `700 30px ${sans}`;
  ctx.fillText("blackjaxx.github.io/maobaoli/stray.html", 84, 1280);
  return canvas;
}

async function buildMonthCard() {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const mk = monthKey();
  const monthFeeds = DB.feeds.filter((f) => (f.date || "").indexOf(mk) === 0);
  const totalG = monthFeeds.reduce((s, f) => s + (f.amount || 0), 0);
  const total = DB.cats.length;
  const fixed = DB.cats.filter((c) => c.tnrStage === "returned" || c.status === "adopted").length;
  const rate = total ? Math.round((fixed / total) * 100) : 0;
  const stockValue = DB.supplies.reduce((s, x) => s + (x.stock || 0) * (x.price || 0), 0);
  const monthTitle = new Date(y, m - 1, 1).toLocaleDateString(LANG ? "en-US" : "zh-CN", { year: "numeric", month: "long" });

  const W = 1080, H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const sans = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
  const serif = '"Noto Serif SC", "Songti SC", "STSong", Georgia, serif';
  cardBackground(ctx, W, H);

  ctx.fillStyle = "#8C5A3C";
  ctx.font = `600 34px ${sans}`;
  ctx.fillText("🐾 " + tr("喂猫站 · 月度报告"), 84, 108);

  ctx.fillStyle = "#D96C2C";
  ctx.font = `900 84px ${serif}`;
  ctx.fillText(monthTitle, 84, 236);
  ctx.fillStyle = "#B4551F";
  ctx.font = `700 34px ${sans}`;
  ctx.fillText(tr("流浪猫投喂小结"), 84, 292);

  const tiles = [
    [String(monthFeeds.length), tr("本月投喂次数")],
    [(totalG / 1000).toFixed(1) + " kg", tr("本月投喂粮量")],
    [String(total), tr("在册猫口")],
    [rate + "%", tr("绝育率")],
  ];
  const startX = 84, startY = 400, tw = 438, th = 200, gap = 24;
  tiles.forEach((t, i) => {
    const x = startX + (i % 2) * (tw + gap);
    const ty = startY + Math.floor(i / 2) * (th + gap);
    ctx.fillStyle = "rgba(255,255,255,0.82)";
    roundRect(ctx, x, ty, tw, th, 28);
    ctx.fill();
    ctx.fillStyle = "#D96C2C";
    ctx.font = `900 76px ${serif}`;
    ctx.fillText(fitText(ctx, t[0], tw - 64), x + 32, ty + 106);
    ctx.fillStyle = "#8C5A3C";
    ctx.font = `600 30px ${sans}`;
    ctx.fillText(fitText(ctx, t[1], tw - 64), x + 32, ty + 162);
  });

  ctx.fillStyle = "#5A4A3F";
  ctx.font = `500 32px ${sans}`;
  ctx.fillText(fitText(ctx, tr("投喂点 {s} 个 · 库存价值 ¥{v}", { s: DB.stations.length, v: stockValue.toFixed(0) }), 900), 84, 950);

  ctx.fillStyle = "#937E6F";
  ctx.font = `500 28px ${sans}`;
  ctx.fillText(tr("生成于 {date}", { date: todayStr() }), 84, 1010);

  ctx.fillStyle = "#B4551F";
  ctx.font = `700 30px ${sans}`;
  ctx.fillText("blackjaxx.github.io/maobaoli/stray.html", 84, 1280);
  return canvas;
}

$("#btnHandover").addEventListener("click", async () => {
  const canvas = await buildHandoverCard();
  await shareCanvas(canvas, "maobaoli-stray-handover.jpg", tr("喂猫站 · 交接卡"));
  flashMsg($("#shareMsg"), "交接卡已生成，保存后发到群里即可。");
});

$("#btnSnap").addEventListener("click", async () => {
  const snap = buildSnap();
  const url = location.origin + location.pathname + "#s=" + b64encode(JSON.stringify(snap));
  const ok = await copyText(url);
  flashMsg($("#shareMsg"), ok ? "快照链接已复制，发给队友打开即可查看（只读）。" : "复制失败，请稍后再试。");
});

$("#btnMonthCard").addEventListener("click", async () => {
  const canvas = await buildMonthCard();
  await shareCanvas(canvas, "maobaoli-stray-monthly.jpg", tr("喂猫站 · 月度报告"));
  flashMsg($("#monthMsg"), "月报卡片已生成，保存后即可分享。");
});

/* =====================================================
   备份 / 合并 / 清空
   ===================================================== */
function mergeDb(incoming) {
  let added = 0;
  let updated = 0;
  TABLES.forEach((t) => {
    if (!Array.isArray(incoming[t])) return;
    incoming[t].forEach((item) => {
      if (!item || typeof item !== "object" || !item.id) return;
      const idx = DB[t].findIndex((x) => x.id === item.id);
      if (idx === -1) { DB[t].push(item); added++; }
      else {
        const a = item.updatedAt || item.createdAt || 0;
        const b = DB[t][idx].updatedAt || DB[t][idx].createdAt || 0;
        if (a >= b) { DB[t][idx] = item; updated++; }
      }
    });
  });
  saveDb();
  return { added, updated };
}

$("#btnExport").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(DB, null, 1)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `maobaoli-stray-${todayStr()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  flashMsg($("#dataMsg"), "备份已导出（JSON 文件）。");
});

$("#importFile").addEventListener("change", () => {
  const input = $("#importFile");
  const file = input.files && input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const inc = JSON.parse(reader.result);
      if (!inc || typeof inc !== "object") throw new Error("bad");
      const res = mergeDb(inc);
      flashMsg($("#dataMsg"), "合并完成：新增 {a} 条，更新 {u} 条。", { a: res.added, u: res.updated });
    } catch (e) {
      flashMsg($("#dataMsg"), "导入失败：文件不是有效的备份。");
    }
    input.value = "";
  };
  reader.readAsText(file);
});

$("#btnClear").addEventListener("click", () => {
  if (!confirm(tr("确定清空全部喂猫站数据吗？此操作无法撤销，建议先导出备份。"))) return;
  DB = cloneDb();
  saveDb();
  flashMsg($("#dataMsg"), "已清空全部数据。");
});

/* =====================================================
   初始化
   ===================================================== */
renderSignChips();
feedDate.value = todayStr();
shiftDate.value = todayStr();
healthDate.value = todayStr();
catFirstSeen.value = todayStr();

snapshotDOM();

(async () => {
  const want = pickLang();
  if (want && want.code !== "zh") {
    try { await loadLang(want.code); } catch (e) { LANG = null; }
  }
  checkSnap();
  applyLang();
})();

/* ---------- PWA：Service Worker ---------- */
if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  });
}
