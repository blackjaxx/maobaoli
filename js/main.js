/* =====================================================
   猫暴力 · 交互脚本
   照片数据与文案修改请编辑本文件顶部的 PHOTOS 数组
   多语言：中文原文即 key，英文语言包在 lang/en.js
   ===================================================== */
"use strict";

/* ---------- 照片数据（可修改：图片放 assets/cat/，改这里即可同步） ---------- */
const PHOTOS = [
  { src: "assets/cat/photo-1-box.jpg",     webp: "assets/cat/webp/photo-1-box",     w: 1199, cap: "在纸箱里仰面休息",       alt: "猫暴力四脚朝天躺在纸箱里" },
  { src: "assets/cat/photo-2-walk.jpg",    webp: "assets/cat/webp/photo-2-walk",    w: 1199, cap: "戴牵引绳在户外遛弯",     alt: "猫暴力戴着牵引绳在草地边行走" },
  { src: "assets/cat/photo-3-laptop.jpg",  webp: "assets/cat/webp/photo-3-laptop",  w: 1199, cap: "蹲在笔记本后面看屏幕",   alt: "猫暴力从笔记本电脑后面探头看" },
  { src: "assets/cat/photo-4-selfie.jpg",  webp: "assets/cat/webp/photo-4-selfie",  w: 1199, cap: "从猫窝里伸爪够向镜头",   alt: "猫暴力从猫窝里伸爪子够向镜头" },
  { src: "assets/cat/photo-5-grumpy.jpg",  webp: "assets/cat/webp/photo-5-grumpy",  w: 1199, cap: "眯眼的不耐烦表情",       alt: "猫暴力眯着眼睛一脸不高兴" },
  { src: "assets/cat/photo-6-portrait.jpg", webp: "assets/cat/webp/photo-6-portrait", w: 899, cap: "戴毛球项圈的坐姿",      alt: "猫暴力戴着彩色毛球项圈端坐看镜头" },
  { src: "assets/cat/photo-7-yawn.jpg",    webp: "assets/cat/webp/photo-7-yawn",    w: 899,  cap: "打哈欠的瞬间",           alt: "猫暴力张大嘴巴打哈欠" },
  { src: "assets/cat/photo-8-lean.jpg",    webp: "assets/cat/webp/photo-8-lean",    w: 899,  cap: "前爪交叠搭在窝边",       alt: "猫暴力前爪交叠搭在猫窝边缘" }
];

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/* =====================================================
   多语言：中文原文即 key，缺译文时自动回退中文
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
const SKIP_TAGS = /^(SCRIPT|STYLE|NOSCRIPT|OPTION)$/;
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
  /* 优先级：?lang= 参数 → 本地记忆 → 浏览器语言（中文→中文，其余→英文）→ 默认中文 */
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
  renderGallery();
  updateAge();
  renderCalendar();
  renderGrowth();
  renderFoods();
  renderQuiz();
  renderBreedQuiz();
  updateHealthCount();
  updateChecklist();
  renderSupport();
  syncNavToggle();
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

/* 记录中文原文，供切换语言时还原与重新翻译 */
snapshotDOM();

/* ---------- 渲染照片墙 ---------- */
const galleryGrid = $("#galleryGrid");

function renderGallery() {
  galleryGrid.innerHTML = PHOTOS.map((photo, i) => `
  <figure class="gallery__wrap">
    <button class="gallery__item" type="button" data-index="${i}" aria-label="${tr("查看大图：{cap}", { cap: tr(photo.cap) })}">
      <picture>
        <source type="image/webp" srcset="${photo.webp}-480.webp 480w, ${photo.webp}-${photo.w}.webp ${photo.w}w" sizes="(max-width: 760px) 46vw, (max-width: 1080px) 30vw, 250px">
        <img src="${photo.src}" alt="${tr(photo.alt)}" loading="lazy" decoding="async" width="1280" height="1600">
      </picture>
      <span class="zoom-hint" aria-hidden="true">🔍</span>
      <figcaption>${tr(photo.cap)}</figcaption>
    </button>
  </figure>`).join("");
}

/* ---------- 照片灯箱 ---------- */
const modal = $("#photoModal");
const lightboxImg = $("#lightboxImg");
const lightboxCaption = $("#lightboxCaption");
const lightboxCounter = $("#lightboxCounter");
let current = 0;

function showPhoto(i) {
  current = (i + PHOTOS.length) % PHOTOS.length;
  const p = PHOTOS[current];
  lightboxImg.srcset = `${p.webp}-480.webp 480w, ${p.webp}-${p.w}.webp ${p.w}w`;
  lightboxImg.sizes = "(max-width: 600px) 96vw, 560px";
  lightboxImg.src = `${p.webp}-${p.w}.webp`;
  lightboxImg.alt = tr(p.alt);
  lightboxCaption.textContent = tr(p.cap);
  lightboxCounter.textContent = `${current + 1} / ${PHOTOS.length}`;
}

function openLightbox(i) {
  showPhoto(i);
  modal.showModal();
  $("#lightboxClose").focus();
}

galleryGrid.addEventListener("click", (e) => {
  const item = e.target.closest("[data-index]");
  if (item) openLightbox(Number(item.dataset.index));
});

/* 我家猫版块的精选瞬间，也走同一个灯箱 */
$$(".moment").forEach((btn) => {
  btn.addEventListener("click", () => openLightbox(Number(btn.dataset.photo)));
});

/* ---------- FAQ 手风琴 ---------- */
$$(".faq__q").forEach((q) => {
  const panel = q.closest(".faq__item").querySelector(".faq__a");
  panel.hidden = false; // 移除初始 hidden，改用 CSS 高度动画
  q.addEventListener("click", () => {
    const open = q.getAttribute("aria-expanded") === "true";
    q.setAttribute("aria-expanded", String(!open));
    panel.classList.toggle("open", !open);
  });
});

/* ---------- 百科：分类 Tab ---------- */
$$("[data-tabs]").forEach((tabs) => {
  const btns = $$(".tabs__btn", tabs);
  const panels = $$(".tab-panel", tabs);
  btns.forEach((btn) => {
    btn.addEventListener("click", () => {
      btns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", String(active));
      });
      panels.forEach((p) => {
        const active = p.dataset.panel === btn.dataset.tab;
        p.classList.toggle("is-active", active);
        p.hidden = !active;
      });
    });
  });
});

/* ---------- 百科：猫语速查折叠 ---------- */
$$(".signal").forEach((btn) => {
  btn.addEventListener("click", () => {
    const open = btn.getAttribute("aria-expanded") === "true";
    btn.setAttribute("aria-expanded", String(!open));
  });
});

/* ---------- 百科：品种筛选 ---------- */
const breedBtns = $$(".filter--breed .filter__btn");
breedBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    breedBtns.forEach((b) => {
      b.classList.toggle("is-active", b === btn);
      b.setAttribute("aria-selected", String(b === btn));
    });
    $$("#breedGrid .breed-card").forEach((c) => {
      const tags = (c.dataset.tags || "").split(" ");
      c.classList.toggle("is-hidden", !(btn.dataset.breedFilter === "all" || tags.includes(btn.dataset.breedFilter)));
    });
  });
});

/* ---------- 病症速查筛选 ---------- */
const healthBtns = $$(".filter:not(.filter--breed) .filter__btn[data-health-filter]");
const healthCount = $("#healthCount");
let healthFilter = "all";

function updateHealthCount() {
  const visible = $$("#healthGrid .cond-card:not(.is-hidden)").length;
  if (healthFilter === "all") {
    healthCount.textContent = tr("共 {n} 类常见病症", { n: visible });
    return;
  }
  const btn = healthBtns.find((b) => b.dataset.healthFilter === healthFilter);
  const name = btn ? tr(btn.textContent.trim()) : "";
  healthCount.textContent = tr("「{name}」相关病症：{n} 种", { name, n: visible });
}

healthBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    healthFilter = btn.dataset.healthFilter;
    healthBtns.forEach((b) => {
      b.classList.toggle("is-active", b === btn);
      b.setAttribute("aria-selected", String(b === btn));
    });
    $$("#healthGrid .cond-card").forEach((c) => {
      const show = healthFilter === "all" || c.dataset.cat === healthFilter;
      c.classList.toggle("is-hidden", !show);
    });
    updateHealthCount();
  });
});

/* ---------- 百科：猫年龄换算器 ---------- */
const ageInput = $("#ageInput");
const ageResult = $("#ageResult");
function stageOf(catAge) {
  if (catAge < 1) return "幼猫期";
  if (catAge < 2) return "青少年期";
  if (catAge < 7) return "成年期";
  if (catAge < 10) return "壮年期";
  return "老年期";
}
function updateAge() {
  const a = parseFloat(ageInput.value);
  if (isNaN(a) || a < 0) {
    ageResult.textContent = tr("请输入有效年龄");
    return;
  }
  const clamped = Math.min(a, 30);
  let human;
  if (clamped <= 1) human = Math.round(clamped * 15);
  else if (clamped <= 2) human = Math.round(15 + (clamped - 1) * 9);
  else human = Math.round(24 + (clamped - 2) * 4);
  ageResult.textContent = tr("约等于人类 {age} 岁 · {stage}", { age: human, stage: tr(stageOf(clamped)) });
}
ageInput.addEventListener("input", updateAge);

/* ---------- 工具：复制到剪贴板 ---------- */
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

const ageShare = $("#ageShare");
const ageShareMsg = $("#ageShareMsg");
let ageShareTimer = null;
ageShare.addEventListener("click", async () => {
  const a = parseFloat(ageInput.value);
  if (isNaN(a) || a < 0) {
    ageShareMsg.textContent = tr("请输入有效年龄");
    return;
  }
  const val = Math.min(a, 30);
  const u = new URL(location.href);
  u.searchParams.set("age", String(val));
  u.hash = "wiki";
  const text = tr("猫暴力：{res}", { res: ageResult.textContent }) + "\n" + u.toString();
  const ok = await copyText(text);
  ageShareMsg.textContent = ok ? tr("已复制到剪贴板") : tr("复制失败，请手动复制链接");
  clearTimeout(ageShareTimer);
  ageShareTimer = setTimeout(() => { ageShareMsg.textContent = ""; }, 4000);
});

/* ---------- 百科：养猫日历 ---------- */
const CAL = {
  v1: { key: "第一针猫三联（FVRCP）", desc: "8 周龄起接种第一针，之后每 3–4 周一针，共 2–3 针", tag: "幼猫" },
  v2: { key: "第二针猫三联", desc: "与第一针间隔 3–4 周", tag: "幼猫" },
  v3: { key: "第三针猫三联 + 狂犬疫苗", desc: "16 周龄左右完成基础免疫；狂犬疫苗按当地规定接种", tag: "幼猫" },
  neuter: { key: "绝育建议窗口", desc: "6–8 月龄是常见的绝育时间，术前请咨询兽医", tag: "里程碑" },
  out: { key: "体外驱虫（每月一次）", desc: "跳蚤、蜱虫防护，按体重选药；之后每月一次", tag: "每月" },
  inn: { key: "体内驱虫（每 3 个月）", desc: "按药品说明和是否外出调整，通常 1–3 个月一次", tag: "每季" },
  annual: { key: "年度体检 + 疫苗加强", desc: "血检、尿检和猫三联加强；狂犬加强按当地规定", tag: "每年" },
  senior: { key: "老年体检（每半年）", desc: "7 岁起建议每半年查一次血检、尿检，关注肾脏和心脏", tag: "老年" },
};

const calBirth = $("#calBirth");
const calList = $("#calList");
const calAge = $("#calAge");
const calMsg = $("#calMsg");
const calExport = $("#calExport");
const DAY_MS = 86400000;
let calMsgTimer = null;

function fmtDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function addDays(d, n) { const r = new Date(d); r.setDate(r.getDate() + n); return r; }
function addMonths(d, n) { const r = new Date(d); r.setMonth(r.getMonth() + n); return r; }
function addYears(d, n) { const r = new Date(d); r.setFullYear(r.getFullYear() + n); return r; }
function startOfToday() { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }
function parseDate(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || "");
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return isNaN(d.getTime()) ? null : d;
}
function humanAgeOf(years) {
  if (years <= 1) return Math.round(years * 15);
  if (years <= 2) return Math.round(15 + (years - 1) * 9);
  return Math.round(24 + (years - 2) * 4);
}

function buildCalendar(birth) {
  const today = startOfToday();
  const milestones = [
    { ...CAL.v1, date: addDays(birth, 56), group: "milestone" },
    { ...CAL.v2, date: addDays(birth, 84), group: "milestone" },
    { ...CAL.v3, date: addDays(birth, 112), group: "milestone" },
    { ...CAL.neuter, date: addMonths(birth, 6), group: "milestone" },
  ];
  const years = Math.max(0, (today - birth) / (365.25 * DAY_MS));
  const nextBday = new Date(today.getFullYear(), birth.getMonth(), birth.getDate());
  if (nextBday < today) nextBday.setFullYear(nextBday.getFullYear() + 1);
  const upcoming = [
    { ...CAL.out, date: addDays(today, 30), group: "upcoming" },
    { ...CAL.inn, date: addDays(today, 90), group: "upcoming" },
    { ...CAL.annual, date: nextBday, group: "upcoming" },
  ];
  if (years >= 6.5) upcoming.push({ ...CAL.senior, date: addDays(today, 182), group: "upcoming" });
  return { events: [...milestones, ...upcoming], years, nextBday };
}

function whenText(days) {
  if (days < 0) return tr("已过");
  if (days === 0) return tr("就是今天");
  return tr("还有 {n} 天", { n: days });
}

function calItem(ev, today) {
  const days = Math.round((ev.date - today) / DAY_MS);
  const cls = days < 0 ? "done" : days === 0 ? "today" : "upcoming";
  return `
    <li class="cal-item cal-item--${cls}">
      <span class="cal-item__date">${fmtDate(ev.date)}<span class="cal-item__when">${whenText(days)}</span></span>
      <div class="cal-item__body">
        <h4>${tr(ev.key)} <span class="cal-tag">${tr(ev.tag)}</span></h4>
        <p>${tr(ev.desc)}</p>
      </div>
    </li>`;
}

function renderCalendar() {
  const birth = parseDate(calBirth.value);
  const today = startOfToday();
  if (!birth) {
    calAge.textContent = "";
    calList.innerHTML = `<p class="food-empty">${tr("请选择猫咪的生日，生成专属时间表。")}</p>`;
    return;
  }
  if (birth > today) {
    calAge.textContent = "";
    calList.innerHTML = `<p class="food-empty">${tr("生日不能晚于今天。")}</p>`;
    return;
  }
  const { events, years } = buildCalendar(birth);
  const wholeYears = Math.floor(years);
  const months = Math.floor((years - wholeYears) * 12);
  calAge.textContent = years < 1
    ? tr("现在 {m} 个月大 · 约等于人类 {h} 岁", { m: Math.max(1, Math.floor(years * 12)), h: humanAgeOf(years) })
    : tr("现在 {y} 岁 {m} 个月 · 约等于人类 {h} 岁", { y: wholeYears, m: months, h: humanAgeOf(years) });
  const ms = events.filter((e) => e.group === "milestone");
  const up = events.filter((e) => e.group === "upcoming");
  calList.innerHTML = `
    <p class="cal-group">${tr("幼猫里程碑")}</p>
    <ul class="cal-list">${ms.map((e) => calItem(e, today)).join("")}</ul>
    <p class="cal-group">${tr("接下来的提醒")}</p>
    <ul class="cal-list">${up.map((e) => calItem(e, today)).join("")}</ul>`;
}

function icsEsc(str) {
  return String(str).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}
function icsDay(d) {
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
}

function buildIcsEvents() {
  const today = startOfToday();
  const birth = parseDate(calBirth.value);
  if (!birth || birth > today) return [];
  const { events, years, nextBday } = buildCalendar(birth);
  const list = events.filter((e) => e.group === "milestone" && e.date >= today);
  for (let i = 1; i <= 12; i++) list.push({ ...CAL.out, date: addDays(today, 30 * i) });
  for (let i = 1; i <= 4; i++) list.push({ ...CAL.inn, date: addDays(today, 90 * i) });
  list.push({ ...CAL.annual, date: nextBday });
  if (years >= 6.5) {
    list.push({ ...CAL.senior, date: addDays(today, 182) });
    list.push({ ...CAL.senior, date: addDays(today, 365) });
  }
  return list.sort((a, b) => a.date - b.date);
}

function buildIcs() {
  const list = buildIcsEvents();
  if (!list.length) return "";
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Maobaoli//Cat Care Calendar//ZH", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  list.forEach((ev, i) => {
    const title = "🐱 " + tr(ev.key);
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:maobaoli-${icsDay(ev.date)}-${i}@blackjaxx.github.io`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART;VALUE=DATE:${icsDay(ev.date)}`);
    lines.push(`DTEND;VALUE=DATE:${icsDay(addDays(ev.date, 1))}`);
    lines.push(`SUMMARY:${icsEsc(title)}`);
    lines.push(`DESCRIPTION:${icsEsc(tr(ev.desc))}`);
    lines.push("BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", `DESCRIPTION:${icsEsc(title)}`, "END:VALARM");
    lines.push("END:VEVENT");
  });
  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}

calBirth.addEventListener("input", renderCalendar);
calBirth.addEventListener("change", renderCalendar);
calExport.addEventListener("click", () => {
  const ics = buildIcs();
  if (!ics) {
    calMsg.textContent = tr("请先选择猫咪的生日。");
    return;
  }
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "maobaoli-cat-care.ics";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  calMsg.textContent = tr("已生成日历文件，打开即可导入手机或电脑日历。");
  clearTimeout(calMsgTimer);
  calMsgTimer = setTimeout(() => { calMsg.textContent = ""; }, 6000);
});

const calCopy = $("#calCopy");
calCopy.addEventListener("click", async () => {
  if (!parseDate(calBirth.value)) {
    calMsg.textContent = tr("请先选择猫咪的生日。");
    return;
  }
  const u = new URL(location.href);
  u.searchParams.set("birth", calBirth.value);
  u.hash = "wiki";
  const text = tr("猫暴力养猫日历（{age}）", { age: calAge.textContent }) + "\n" + u.toString();
  const ok = await copyText(text);
  calMsg.textContent = ok ? tr("已复制到剪贴板") : tr("复制失败，请手动复制链接");
  clearTimeout(calMsgTimer);
  calMsgTimer = setTimeout(() => { calMsg.textContent = ""; }, 4000);
});

/* ---------- 我家猫：成长记录（localStorage 本地保存） ---------- */
const GROWTH_KEY = "maobaoli.growth";
const growthForm = $("#growthForm");
const growthDate = $("#growthDate");
const growthWeight = $("#growthWeight");
const growthNote = $("#growthNote");
const growthSummary = $("#growthSummary");
const growthChart = $("#growthChart");
const growthList = $("#growthList");
const growthMsg = $("#growthMsg");
let growthMsgTimer = null;
let growthData = [];

function loadGrowth() {
  try {
    const raw = JSON.parse(localStorage.getItem(GROWTH_KEY) || "[]");
    growthData = Array.isArray(raw)
      ? raw.filter((x) => x && typeof x.d === "string" && typeof x.w === "number" && typeof x.id === "string")
      : [];
  } catch (e) {
    growthData = [];
  }
}
function saveGrowth() {
  try { localStorage.setItem(GROWTH_KEY, JSON.stringify(growthData)); } catch (e) {}
}
function growthMsgShow(key) {
  growthMsg.textContent = tr(key);
  clearTimeout(growthMsgTimer);
  growthMsgTimer = setTimeout(() => { growthMsg.textContent = ""; }, 4000);
}
function growthChartSvg(asc) {
  const W = 600, H = 170, padX = 48, padTop = 28, padBottom = 34;
  const ws = asc.map((x) => x.w);
  const min = Math.min(...ws);
  const max = Math.max(...ws);
  const span = max - min || 1;
  const pts = asc.map((x, i) => {
    const px = padX + (i * (W - padX * 2)) / (asc.length - 1);
    const py = H - padBottom - ((x.w - min) / span) * (H - padTop - padBottom);
    return [px, py, x];
  });
  const line = pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const dots = pts.map((p) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="4"></circle>`).join("");
  const top = pts.map((p, i) => {
    if (i !== 0 && i !== pts.length - 1) return "";
    const anchor = i === 0 ? "start" : "end";
    return `<text x="${p[0].toFixed(1)}" y="${(p[1] - 10).toFixed(1)}" text-anchor="${anchor}">${p[2].w.toFixed(2)}</text>`;
  }).join("");
  const bottom = pts.map((p, i) => {
    if (i !== 0 && i !== pts.length - 1) return "";
    const anchor = i === 0 ? "start" : "end";
    return `<text class="growth__axis" x="${p[0].toFixed(1)}" y="${H - 8}" text-anchor="${anchor}">${p[2].d.slice(5)}</text>`;
  }).join("");
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${tr("体重变化曲线")}"><polyline points="${line}"></polyline>${dots}${top}${bottom}</svg>`;
}
function renderGrowth() {
  const list = growthData.slice().sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0));
  if (!list.length) {
    growthSummary.textContent = tr("还没有记录。称一次体重，开始记录它的成长吧。");
    growthChart.innerHTML = "";
    growthList.innerHTML = "";
    return;
  }
  const latest = list[0];
  let delta = "";
  if (list.length >= 2) {
    const diff = latest.w - list[1].w;
    const sign = diff > 0 ? "+" : diff < 0 ? "−" : "±";
    delta = " · " + tr("较上次 {d} kg", { d: sign + Math.abs(diff).toFixed(2) });
  }
  growthSummary.innerHTML = `${tr("最新体重")} <strong>${latest.w.toFixed(2)} kg</strong>${delta}`;
  const asc = list.slice().reverse().slice(-12);
  growthChart.innerHTML = asc.length >= 2 ? growthChartSvg(asc) : "";
  growthList.innerHTML = list.map((x) => `
    <li class="growth__item">
      <span class="growth__date">${x.d}</span>
      <span class="growth__w">${x.w.toFixed(2)} kg</span>
      <span class="growth__note">${escHtml(x.n || "")}</span>
      <button class="growth__del" type="button" data-growth-del="${x.id}" aria-label="${tr("删除这条记录")}">×</button>
    </li>`).join("");
}
growthForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const d = growthDate.value;
  const w = parseFloat(growthWeight.value);
  if (!d || isNaN(w) || w <= 0 || w > 30) {
    growthMsgShow("请输入有效的日期和体重（0–30 kg）。");
    return;
  }
  growthData.push({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    d,
    w: Math.round(w * 100) / 100,
    n: (growthNote.value || "").trim().slice(0, 30),
  });
  saveGrowth();
  growthWeight.value = "";
  growthNote.value = "";
  renderGrowth();
  growthMsgShow("已添加记录，只保存在本机浏览器。");
});
growthList.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-growth-del]");
  if (!btn) return;
  growthData = growthData.filter((x) => x.id !== btn.dataset.growthDel);
  saveGrowth();
  renderGrowth();
});

/* ---------- 百科：危险食物速查 ---------- */
const FOODS = [
  { icon: "🧅", level: "no", name: "洋葱 / 大蒜 / 葱 / 韭菜", kw: "onion onions garlic scallion chives allium", desc: "葱属植物破坏红细胞，可致溶血性贫血；生、熟、粉末都危险" },
  { icon: "🍫", level: "no", name: "巧克力 / 可可", kw: "chocolate cocoa", desc: "含可可碱和咖啡因，可致心跳加速、呕吐甚至抽搐" },
  { icon: "🍇", level: "no", name: "葡萄 / 葡萄干", kw: "grape grapes raisin raisins", desc: "可致急性肾衰竭，少量也可能出问题" },
  { icon: "🌸", level: "no", name: "百合", kw: "lily lilies", desc: "全株（连花粉）剧毒，极少量即可引发急性肾衰竭" },
  { icon: "🍷", level: "no", name: "酒精", kw: "alcohol wine beer", desc: "可致呕吐、共济失调、昏迷甚至死亡" },
  { icon: "🍬", level: "no", name: "木糖醇（无糖口香糖、部分花生酱）", kw: "xylitol gum peanut butter", desc: "会引起低血糖和肝损伤" },
  { icon: "☕", level: "no", name: "咖啡 / 茶 / 能量饮料", kw: "coffee tea caffeine energy drink", desc: "咖啡因中毒，心跳加快、颤抖" },
  { icon: "🍞", level: "no", name: "生面团", kw: "dough bread yeast", desc: "在胃里发酵产气产酒精，又胀又中毒" },
  { icon: "🍄", level: "no", name: "野生蘑菇", kw: "mushroom mushrooms", desc: "毒素难以判断，别拿猫去赌" },
  { icon: "🦴", level: "no", name: "熟骨头 / 鱼刺", kw: "bone bones fish bone", desc: "易碎成尖刺，划伤或刺穿消化道" },
  { icon: "🥛", level: "care", name: "牛奶 / 乳制品", kw: "milk dairy cheese", desc: "多数猫乳糖不耐，容易软便腹泻" },
  { icon: "🐟", level: "care", name: "生鱼 / 生肉", kw: "raw fish meat", desc: "细菌、寄生虫风险；长期吃生鱼会破坏维生素 B1" },
  { icon: "🥚", level: "care", name: "生鸡蛋", kw: "raw egg eggs", desc: "沙门氏菌风险，蛋清还会影响生物素吸收" },
  { icon: "🐠", level: "care", name: "金枪鱼（人食罐头）", kw: "tuna", desc: "长期喂营养不均衡，还有汞蓄积风险" },
  { icon: "🧂", level: "care", name: "盐 / 咸食", kw: "salt salty sodium", desc: "高钠伤肾，重则钠中毒" },
  { icon: "🥜", level: "care", name: "坚果（夏威夷果、杏仁、核桃）", kw: "nut nuts macadamia almond walnut", desc: "高脂易呛，夏威夷果对宠物有毒" },
  { icon: "🍋", level: "care", name: "柑橘类（柠檬、橘子、柚子）", kw: "citrus lemon orange pomelo", desc: "果皮精油刺激肠胃，可能引起呕吐" },
  { icon: "🥑", level: "care", name: "牛油果", kw: "avocado", desc: "含 persin，果核和果皮尤其危险" },
  { icon: "🍖", level: "care", name: "动物肝脏", kw: "liver", desc: "少量补铁，长期大量会维生素 A 中毒" },
  { icon: "🍰", level: "care", name: "甜食 / 含糖零食", kw: "sweets sugar candy", desc: "糖分负担大，还可能含木糖醇" },
  { icon: "🍗", level: "ok", name: "熟鸡肉 / 熟牛肉", kw: "chicken beef cooked meat", desc: "白水煮熟、不加盐和调料，撕碎少量喂" },
  { icon: "🥚", level: "ok", name: "熟蛋黄", kw: "egg yolk", desc: "每周 1–2 次、少量喂；生蛋不建议" },
  { icon: "🎃", level: "ok", name: "南瓜", kw: "pumpkin", desc: "蒸熟少量，帮助消化" },
  { icon: "🥕", level: "ok", name: "胡萝卜", kw: "carrot carrots", desc: "煮熟切小块，当零食少量" },
  { icon: "🍎", level: "ok", name: "苹果", kw: "apple apples", desc: "去籽去核，只喂少量果肉" },
  { icon: "🍌", level: "ok", name: "香蕉", kw: "banana bananas", desc: "极少量当零食，别当主食" },
  { icon: "🫐", level: "ok", name: "蓝莓", kw: "blueberry blueberries", desc: "洗净压碎少量喂" },
  { icon: "🍉", level: "ok", name: "西瓜", kw: "watermelon", desc: "去籽、少量，别喂冰镇的" },
  { icon: "🌱", level: "ok", name: "猫草", kw: "cat grass", desc: "帮助排出毛球，少量即可" },
  { icon: "🍲", level: "ok", name: "无盐肉汤", kw: "broth soup", desc: "自制无洋葱大蒜的肉汤，少量" },
];
const FOOD_LEVELS = { no: "禁食", care: "慎喂", ok: "可以吃" };

const foodGrid = $("#foodGrid");
const foodCount = $("#foodCount");
const foodSearch = $("#foodSearch");
let foodFilter = "all";

function escHtml(str) {
  const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(str).split("").map((c) => map[c] || c).join("");
}

function renderFoods() {
  const raw = (foodSearch.value || "").trim();
  const q = raw.toLowerCase();
  const list = FOODS.filter((f) => {
    if (foodFilter !== "all" && f.level !== foodFilter) return false;
    if (!q) return true;
    return [f.name, f.desc, f.kw || "", tr(f.name), tr(f.desc)].join(" ").toLowerCase().includes(q);
  });
  foodGrid.innerHTML = list.length
    ? list.map((f) => `
      <article class="food-card food-card--${f.level}">
        <span class="food-card__icon" aria-hidden="true">${f.icon}</span>
        <div class="food-card__body">
          <h4>${tr(f.name)} <span class="food-tag">${tr(FOOD_LEVELS[f.level])}</span></h4>
          <p>${tr(f.desc)}</p>
        </div>
      </article>`).join("")
    : `<p class="food-empty">${tr("没有找到「{q}」——拿不准就别喂，先问兽医。", { q: escHtml(raw) })}</p>`;
  foodCount.textContent = tr("共 {n} 种食物", { n: list.length });
}

foodSearch.addEventListener("input", renderFoods);
$$(".filter--food .filter__btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    foodFilter = btn.dataset.foodFilter;
    $$(".filter--food .filter__btn").forEach((b) => {
      b.classList.toggle("is-active", b === btn);
      b.setAttribute("aria-selected", String(b === btn));
    });
    renderFoods();
  });
});

/* ---------- 百科：猫语小测试 ---------- */
const QUIZ_SIGNALS = [
  { emoji: "🧭", sign: "尾巴竖直朝天", short: "放松友好，心情不错" },
  { emoji: "⚡", sign: "尾巴快速甩动", short: "烦躁不耐烦，别打扰" },
  { emoji: "💥", sign: "炸毛弓背", short: "受惊防御，需要空间" },
  { emoji: "✈️", sign: "飞机耳", short: "紧张恐惧，准备防御" },
  { emoji: "😌", sign: "缓慢眨眼", short: "放松信任，可以回应" },
  { emoji: "🌀", sign: "露出肚皮", short: "信任，但不一定让摸" },
  { emoji: "〰️", sign: "呼噜声", short: "舒适满足，也可能自我安抚" },
  { emoji: "😤", sign: "哈气低吼", short: "明确警告，请保持距离" },
];

const quizEl = $("#catQuiz");
let quizState = null;
let quizShareTimer = null;

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function newCatQuiz() {
  const items = shuffle(QUIZ_SIGNALS).slice(0, 6).map((sig) => {
    const others = shuffle(QUIZ_SIGNALS.filter((x) => x !== sig)).slice(0, 3);
    return { sig, options: shuffle([sig, ...others]) };
  });
  quizState = { items, idx: 0, score: 0, picked: null, done: false };
}

function quizLevel(score, total) {
  if (score === total) return { title: "猫语十级 🏆", desc: "全对！你是猫肚子里的蛔虫，铲屎官里的优等生。" };
  if (score >= total - 2) return { title: "资深铲屎官 😺", desc: "大部分信号都读懂了，日常相处基本不会踩雷。" };
  if (score >= 2) return { title: "见习铲屎官 🐾", desc: "已经入门，多观察多对照，很快就能升级。" };
  return { title: "还需要多观察 👀", desc: "猫的肢体语言很细，翻回上面的猫语速查再学一遍吧。" };
}

function renderQuiz() {
  if (!quizState) newCatQuiz();
  if (quizState.done) {
    const lv = quizLevel(quizState.score, quizState.items.length);
    quizEl.innerHTML = `
      <div class="quiz__result">
        <p class="quiz__eyebrow">${tr("猫语小测试 · 成绩")}</p>
        <p class="quiz__score">${quizState.score} / ${quizState.items.length}</p>
        <h4>${tr(lv.title)}</h4>
        <p>${tr(lv.desc)}</p>
        <div class="quiz__actions">
          <button class="btn btn--primary btn--sm" type="button" data-quiz="retry">${tr("再测一次")}</button>
          <button class="btn btn--ghost btn--sm" type="button" data-quiz="share">${tr("生成成绩卡片")}</button>
        </div>
        <p class="quiz__msg" id="quizMsg" aria-live="polite"></p>
      </div>`;
    return;
  }
  const item = quizState.items[quizState.idx];
  const total = quizState.items.length;
  const answered = quizState.picked != null;
  const correctIdx = item.options.indexOf(item.sig);
  const optsHtml = item.options.map((o, i) => {
    let cls = "quiz__opt";
    if (answered) {
      if (i === correctIdx) cls += " is-correct";
      else if (i === quizState.picked) cls += " is-wrong";
    }
    return `<button class="${cls}" type="button" data-quiz-opt="${i}"${answered ? " disabled" : ""}>${tr(o.short)}</button>`;
  }).join("");
  const fb = answered
    ? (quizState.picked === correctIdx
      ? `<p class="quiz__feedback is-ok">${tr("答对了！")}</p>`
      : `<p class="quiz__feedback is-no">${tr("正确答案：{answer}", { answer: tr(item.sig.short) })}</p>`)
    : "";
  quizEl.innerHTML = `
    <div class="quiz__head">
      <span class="quiz__progress">${tr("第 {i} / {n} 题", { i: quizState.idx + 1, n: total })}</span>
      <span class="quiz__score-mini">${tr("已答对 {s} 题", { s: quizState.score })}</span>
    </div>
    <p class="quiz__q"><span class="quiz__emoji" aria-hidden="true">${item.sig.emoji}</span>${tr("{sign} 通常表示什么？", { sign: tr(item.sig.sign) })}</p>
    <div class="quiz__options">${optsHtml}</div>
    ${fb}`;
}

quizEl.addEventListener("click", (e) => {
  const opt = e.target.closest("[data-quiz-opt]");
  if (opt && quizState && !quizState.done && quizState.picked == null) {
    const item = quizState.items[quizState.idx];
    quizState.picked = Number(opt.dataset.quizOpt);
    if (quizState.picked === item.options.indexOf(item.sig)) quizState.score++;
    renderQuiz();
    setTimeout(() => {
      if (!quizState || quizState.picked == null || quizState.done) return;
      if (quizState.idx < quizState.items.length - 1) {
        quizState.idx++;
        quizState.picked = null;
        renderQuiz();
      } else {
        quizState.done = true;
        renderQuiz();
      }
    }, 1100);
    return;
  }
  const btn = e.target.closest("[data-quiz]");
  if (!btn) return;
  if (btn.dataset.quiz === "retry") { newCatQuiz(); renderQuiz(); }
  if (btn.dataset.quiz === "share") shareQuizCard();
});

async function shareQuizCard() {
  if (!quizState || !quizState.done) return;
  const lv = quizLevel(quizState.score, quizState.items.length);
  await shareCard({
    eyebrow: tr("猫语小测试"),
    big: `${quizState.score} / ${quizState.items.length}`,
    title: tr(lv.title),
    desc: tr(lv.desc),
    brand: tr("猫暴力 · 养猫日常"),
    url: "blackjaxx.github.io/maobaoli",
  });
  const msg = $("#quizMsg");
  if (msg) {
    msg.textContent = tr("已生成卡片图片，保存后即可分享。");
    clearTimeout(quizShareTimer);
    quizShareTimer = setTimeout(() => { const m = $("#quizMsg"); if (m) m.textContent = ""; }, 6000);
  }
}

/* ---------- 百科：我适合养什么猫？ ---------- */
const BREED_QUIZ = {
  questions: [
    {
      q: "你每天能陪猫玩多久？",
      options: [
        { label: "很多，想要个黏人的玩伴", s: { active: 2, friendly: 1 } },
        { label: "适中，希望它安静一点", s: { calm: 2 } },
      ],
    },
    {
      q: "你能接受掉毛和日常打理吗？",
      options: [
        { label: "短毛省心最好", s: { short: 2 } },
        { label: "长毛也没问题，愿意每天梳", s: { longhair: 2 } },
      ],
    },
    {
      q: "你是第一次养猫吗？",
      options: [
        { label: "第一次，想养个省心的", s: { easy: 2 } },
        { label: "有经验，想挑战特别一点的", s: { special: 2 } },
      ],
    },
    {
      q: "下面哪种最像你想要的猫？",
      options: [
        { label: "皮实好养、领养常见", s: { b: "中华田园猫" } },
        { label: "圆脸省心的新手猫", s: { b: "美国短毛猫" } },
        { label: "话痨爱互动的开心果", s: { b: "暹罗猫" } },
        { label: "想试试特别的无毛猫", s: { b: "斯芬克斯猫" } },
      ],
    },
  ],
  breeds: [
    { name: "美国短毛猫", desc: "体格结实，性格随和，对环境适应力强。", tags: ["friendly", "active"], labels: ["短毛好打理", "活泼亲人"], easy: 2, special: 0 },
    { name: "英国短毛猫", desc: "圆脸敦实，温和安静，独立不粘人。", tags: ["calm", "friendly"], labels: ["短毛好打理", "安静独立"], easy: 2, special: 0 },
    { name: "中华田园猫", desc: "聪明健康，适应力强，狸花、橘猫、三花、奶牛都很常见。", tags: ["friendly", "active"], labels: ["领养常见", "适应力强"], easy: 2, special: 0 },
    { name: "布偶猫", desc: "性格温顺，对人依恋较强，长毛需要定期梳理。", tags: ["friendly", "calm", "longhair"], labels: ["长毛需打理", "亲人粘人"], easy: 1, special: 0 },
    { name: "暹罗猫", desc: "精力旺盛，叫声频繁，对主人互动需求很高。", tags: ["active", "friendly"], labels: ["短毛好打理", "活泼亲人"], easy: 0, special: 0 },
    { name: "缅因猫", desc: "体型大而性格温和，对运动量和活动空间要求较高。", tags: ["calm", "friendly", "longhair"], labels: ["长毛需打理", "体型较大"], easy: 1, special: 1 },
    { name: "波斯猫", desc: "安静优雅，扁脸需要每日清洁眼周，长毛需梳理。", tags: ["calm", "longhair"], labels: ["长毛需打理", "安静独立"], easy: 0, special: 1 },
    { name: "斯芬克斯猫", desc: "几乎无毛，怕冷怕晒，皮肤需要定期擦拭护理。", tags: ["active", "friendly"], labels: ["无毛特殊护理", "活泼亲人"], easy: 0, special: 2 },
  ],
};

const breedQuizEl = $("#breedQuiz");
let breedState = null;

function newBreedQuiz() {
  breedState = { idx: 0, ans: {}, result: null, done: false };
}

function pickBreed(ans) {
  let best = null;
  let bestScore = -1;
  BREED_QUIZ.breeds.forEach((b) => {
    let sc = 0;
    ["active", "calm", "friendly", "longhair"].forEach((d) => { if (b.tags.includes(d)) sc += ans[d] || 0; });
    if (!b.tags.includes("longhair")) sc += ans.short || 0;
    sc += (b.easy || 0) * (ans.easy || 0) + (b.special || 0) * (ans.special || 0);
    if (ans.b === b.name) sc += 4;
    if (sc > bestScore) { bestScore = sc; best = b; }
  });
  return best;
}

function renderBreedQuiz() {
  if (!breedState) newBreedQuiz();
  if (breedState.done) {
    const b = breedState.result;
    breedQuizEl.innerHTML = `
      <div class="quiz__result">
        <p class="quiz__eyebrow">${tr("最适合你的可能是")}</p>
        <h4 class="quiz__breed">${tr(b.name)}</h4>
        <p>${tr(b.desc)}</p>
        <ul class="breed__tags">${b.labels.map((l) => `<li>${tr(l)}</li>`).join("")}</ul>
        <div class="quiz__actions">
          <button class="btn btn--primary btn--sm" type="button" data-breed-quiz="retry">${tr("再测一次")}</button>
          <a class="btn btn--ghost btn--sm" href="#breedGrid">${tr("看看品种图鉴")}</a>
        </div>
      </div>`;
    return;
  }
  const q = BREED_QUIZ.questions[breedState.idx];
  const total = BREED_QUIZ.questions.length;
  breedQuizEl.innerHTML = `
    <div class="quiz__head">
      <span class="quiz__progress">${tr("第 {i} / {n} 题", { i: breedState.idx + 1, n: total })}</span>
    </div>
    <p class="quiz__q">${tr(q.q)}</p>
    <div class="quiz__options">${q.options.map((o, i) => `<button class="quiz__opt" type="button" data-breed-opt="${i}">${tr(o.label)}</button>`).join("")}</div>`;
}

breedQuizEl.addEventListener("click", (e) => {
  const opt = e.target.closest("[data-breed-opt]");
  if (opt && breedState && !breedState.done) {
    const q = BREED_QUIZ.questions[breedState.idx];
    const chosen = q.options[Number(opt.dataset.breedOpt)];
    Object.keys(chosen.s).forEach((k) => {
      if (k === "b") breedState.ans.b = chosen.s[k];
      else breedState.ans[k] = (breedState.ans[k] || 0) + chosen.s[k];
    });
    breedState.idx++;
    if (breedState.idx >= BREED_QUIZ.questions.length) {
      breedState.result = pickBreed(breedState.ans);
      breedState.done = true;
    }
    renderBreedQuiz();
    return;
  }
  const retry = e.target.closest('[data-breed-quiz="retry"]');
  if (retry) { newBreedQuiz(); renderBreedQuiz(); }
});

/* ---------- 分享卡片（Canvas 生成 PNG） ---------- */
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
function wrapLines(ctx, text, maxW) {
  const str = String(text);
  const isCJK = /[\u4e00-\u9fff]/.test(str);
  const tokens = isCJK ? str.split("") : str.split(/\s+/);
  const sep = isCJK ? "" : " ";
  const lines = [];
  let line = "";
  tokens.forEach((t) => {
    const test = line ? line + sep + t : t;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = t; }
    else line = test;
  });
  if (line) lines.push(line);
  return lines;
}

async function buildShareCard(data) {
  const W = 1080, H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const sans = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
  const serif = '"Noto Serif SC", "Songti SC", "STSong", Georgia, serif';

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

  try {
    const img = await loadImage("assets/cat/webp/photo-6-portrait-480.webp");
    ctx.save();
    roundRect(ctx, 706, 196, 300, 404, 36);
    ctx.clip();
    const ratio = 300 / 404;
    const ir = img.width / img.height;
    let sw = img.width, sh = img.height, sx = 0, sy = 0;
    if (ir > ratio) { sw = img.height * ratio; sx = (img.width - sw) / 2; } else { sh = img.width / ratio; sy = (img.height - sh) / 2; }
    ctx.drawImage(img, sx, sy, sw, sh, 706, 196, 300, 404);
    ctx.restore();
    ctx.lineWidth = 10;
    ctx.strokeStyle = "#FFFFFF";
    roundRect(ctx, 706, 196, 300, 404, 36);
    ctx.stroke();
  } catch (e) {}

  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#8C5A3C";
  ctx.font = `600 34px ${sans}`;
  ctx.fillText("🐾 " + data.brand, 84, 108);

  ctx.fillStyle = "#B4551F";
  ctx.font = `700 38px ${sans}`;
  ctx.fillText(data.eyebrow, 84, 430);

  ctx.fillStyle = "#D96C2C";
  ctx.font = `900 186px ${serif}`;
  ctx.fillText(data.big, 76, 650);

  ctx.fillStyle = "#4A382B";
  ctx.font = `900 74px ${serif}`;
  wrapLines(ctx, data.title, 620).slice(0, 2).forEach((line, i) => ctx.fillText(line, 84, 820 + i * 88));

  ctx.fillStyle = "#5A4A3F";
  ctx.font = `500 40px ${sans}`;
  wrapLines(ctx, data.desc, 900).slice(0, 3).forEach((line, i) => ctx.fillText(line, 84, 1010 + i * 60));

  ctx.fillStyle = "#B4551F";
  ctx.font = `700 34px ${sans}`;
  ctx.fillText(data.url, 84, 1274);

  return canvas;
}

async function shareCard(data) {
  const canvas = await buildShareCard(data);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
  if (!blob) return;
  const file = new File([blob], "maobaoli-card.jpg", { type: "image/jpeg" });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: data.title });
      return;
    } catch (e) {
      if (e && e.name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "maobaoli-card.jpg";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/* ---------- 保护流浪动物：领养自测清单 ---------- */
const checkItems = $$("[data-checklist] input[type='checkbox']");
const checkCount = $("#checkCount");
const checkFill = $("#checkFill");
const checkMsg = $("#checkMsg");
function updateChecklist() {
  const n = checkItems.filter((c) => c.checked).length;
  checkCount.textContent = `${n} / ${checkItems.length}`;
  checkFill.style.width = `${(n / checkItems.length) * 100}%`;
  checkMsg.textContent = n === checkItems.length
    ? tr("全部满足的话，可以去正规救助组织或送养平台看看了。")
    : tr("已确认 {n} 项，还有 {left} 项待考虑——想清楚再接它回家，对彼此都好。", { n, left: checkItems.length - n });
}
checkItems.forEach((c) => c.addEventListener("change", updateChecklist));

const checkShare = $("#checkShare");
const checkShareMsg = $("#checkShareMsg");
let checkShareTimer = null;
checkShare.addEventListener("click", async () => {
  const n = checkItems.filter((c) => c.checked).length;
  const total = checkItems.length;
  const left = total - n;
  const data = n === total
    ? { eyebrow: tr("领养前自测"), big: `${n} / ${total}`, title: tr("全部满足，准备好了 🏠"), desc: tr("可以去正规救助组织或送养平台看看了。") }
    : { eyebrow: tr("领养前自测"), big: `${n} / ${total}`, title: tr("还有 {left} 项待考虑", { left }), desc: tr("想清楚再接它回家，对彼此都好。") };
  await shareCard({ ...data, brand: tr("猫暴力 · 养猫日常"), url: "blackjaxx.github.io/maobaoli" });
  checkShareMsg.textContent = tr("已生成卡片图片，保存后即可分享。");
  clearTimeout(checkShareTimer);
  checkShareTimer = setTimeout(() => { checkShareMsg.textContent = ""; }, 6000);
});

/* ---------- 助力点赞 & 访问统计（Abacus 公开计数服务，仅记录次数） ---------- */
const ABACUS = "https://abacus.jasoncameron.dev";
const COUNTER_NS = "maobaoli-v1";

async function abacusHit(key) {
  const res = await fetch(`${ABACUS}/hit/${COUNTER_NS}/${key}`);
  if (!res.ok) throw new Error("counter service error");
  return (await res.json()).value;
}
async function abacusGet(key) {
  const res = await fetch(`${ABACUS}/get/${COUNTER_NS}/${key}`);
  if (!res.ok) throw new Error("counter service error");
  const data = await res.json();
  return typeof data.value === "number" ? data.value : 0; // 键不存在时按 0 处理
}

/* 助力点赞 */
const supportBtn = $("#supportBtn");
const supportCountEl = $("#supportCount");
const supportMsg = $("#supportMsg");
const supportState = { value: null, msg: null };
let supportBusy = false;

function renderSupport() {
  supportCountEl.innerHTML = supportState.value == null
    ? tr("累计助力：<strong>--</strong> 次")
    : tr("累计助力：<strong>{n}</strong> 次", { n: supportState.value });
  supportMsg.textContent = supportState.msg ? tr(supportState.msg.key, supportState.msg.params) : "";
}

async function loadSupport() {
  try {
    supportState.value = await abacusGet("support");
    supportState.msg = null;
  } catch {
    supportState.value = null;
    supportState.msg = { key: "计数服务暂时无法连接。" };
  }
  renderSupport();
}

supportBtn.addEventListener("click", async () => {
  if (supportBusy) return;
  supportBusy = true;
  supportBtn.classList.add("is-clicked");
  try {
    supportState.value = await abacusHit("support");
    supportState.msg = { key: "助力成功，感谢支持。" };
    localStorage.setItem("maobaoli-support", "1");
  } catch {
    supportState.msg = { key: "计数服务暂时无法连接，请稍后再试。" };
  } finally {
    renderSupport();
    setTimeout(() => supportBtn.classList.remove("is-clicked"), 450);
    supportBusy = false;
  }
});

/* 访问统计：PV 每次加载 +1，UV 按设备标记只 +1 一次 */
async function loadSiteStats() {
  const pvEl = $("#statPv");
  const uvEl = $("#statUv");
  try {
    let uv;
    if (!localStorage.getItem("maobaoli-visitor")) {
      uv = await abacusHit("visitors");
      localStorage.setItem("maobaoli-visitor", "1");
    } else {
      uv = await abacusGet("visitors");
    }
    const pv = await abacusHit("pageviews");
    pvEl.textContent = pv;
    uvEl.textContent = uv;
  } catch {
    pvEl.textContent = "--";
    uvEl.textContent = "--";
  }
}

$("#lightboxClose").addEventListener("click", () => modal.close());
$("#lightboxPrev").addEventListener("click", () => showPhoto(current - 1));
$("#lightboxNext").addEventListener("click", () => showPhoto(current + 1));

modal.addEventListener("click", (e) => {
  if (e.target === modal) modal.close(); // 点击遮罩关闭
});

/* 键盘左右键翻页 */
document.addEventListener("keydown", (e) => {
  if (!modal.open) return;
  if (e.key === "ArrowLeft") showPhoto(current - 1);
  if (e.key === "ArrowRight") showPhoto(current + 1);
});

/* ---------- 导航：移动端菜单 ---------- */
const navToggle = $("#navToggle");
const navLinks = $("#navLinks");
function syncNavToggle() {
  const open = navLinks.classList.contains("open");
  navToggle.setAttribute("aria-expanded", String(open));
  navToggle.setAttribute("aria-label", tr(open ? "关闭菜单" : "打开菜单"));
}
navToggle.addEventListener("click", () => {
  navLinks.classList.toggle("open");
  syncNavToggle();
});
navLinks.addEventListener("click", (e) => {
  if (e.target.tagName === "A") {
    navLinks.classList.remove("open");
    syncNavToggle();
  }
});

/* ---------- 导航：滚动高亮当前版块 ---------- */
const sections = ["home", "profile", "gallery", "wiki", "welfare", "tips", "health", "faq"]
  .map((id) => document.getElementById(id))
  .filter(Boolean);

const navMap = new Map();
$$("#navLinks a").forEach((a) => {
  const id = (a.getAttribute("href") || "").replace("#", "");
  if (id) navMap.set(id, a);
});

const sectionObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      navMap.forEach((a, id) => a.classList.toggle("is-active", id === entry.target.id));
    });
  },
  { rootMargin: "-40% 0px -55% 0px" }
);
sections.forEach((s) => sectionObserver.observe(s));

/* ---------- 滚动渐显 ---------- */
const revealEls = $$(".reveal");
if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  revealEls.forEach((el) => el.classList.add("in"));
} else {
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );
  revealEls.forEach((el) => revealObserver.observe(el));
}

/* ---------- 返回顶部 ---------- */
const toTop = $("#toTop");
window.addEventListener(
  "scroll",
  () => {
    toTop.hidden = window.scrollY < 600;
  },
  { passive: true }
);
toTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

/* ---------- 初始化 ---------- */
const initParams = new URLSearchParams(location.search);
const initAge = parseFloat(initParams.get("age"));
if (!isNaN(initAge) && initAge >= 0) ageInput.value = Math.min(initAge, 30);
if (!calBirth.value) {
  const initBirth = initParams.get("birth");
  calBirth.value = parseDate(initBirth) ? initBirth : fmtDate(addYears(startOfToday(), -4));
}
/* 首屏统计按页面实际内容计算 */
$("#statPhotos").textContent = PHOTOS.length;
$("#statFacts").textContent = $$(".fact-card").length;
$("#statConds").textContent = $$("#healthGrid .cond-card").length;
loadGrowth();
if (!growthDate.value) growthDate.value = fmtDate(startOfToday());
renderGrowth();
newCatQuiz();
newBreedQuiz();
loadSupport();
loadSiteStats();
updateAge();
updateChecklist();
updateHealthCount();

(async () => {
  const want = pickLang();
  if (want && want.code !== "zh") {
    try { await loadLang(want.code); } catch (e) { LANG = null; }
  }
  applyLang();
})();

/* ---------- PWA：Service Worker ---------- */
if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  });
}
