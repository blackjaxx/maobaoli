/* =====================================================
   猫暴力 · 交互脚本
   照片数据与文案修改请编辑本文件顶部的 PHOTOS 数组
   多语言：中文原文即 key，英文语言包在 lang/en.js
   ===================================================== */
"use strict";

/* ---------- 照片数据（可修改：图片放 assets/cat/，改这里即可同步） ---------- */
const PHOTOS = [
  { src: "assets/cat/photo-1-box.jpg",     cap: "在纸箱里仰面休息",       alt: "猫暴力四脚朝天躺在纸箱里" },
  { src: "assets/cat/photo-2-walk.jpg",    cap: "戴牵引绳在户外遛弯",     alt: "猫暴力戴着牵引绳在草地边行走" },
  { src: "assets/cat/photo-3-laptop.jpg",  cap: "蹲在笔记本后面看屏幕",   alt: "猫暴力从笔记本电脑后面探头看" },
  { src: "assets/cat/photo-4-selfie.jpg",  cap: "从猫窝里伸爪够向镜头",   alt: "猫暴力从猫窝里伸爪子够向镜头" },
  { src: "assets/cat/photo-5-grumpy.jpg",  cap: "眯眼的不耐烦表情",       alt: "猫暴力眯着眼睛一脸不高兴" },
  { src: "assets/cat/photo-6-portrait.jpg", cap: "戴毛球项圈的坐姿",      alt: "猫暴力戴着彩色毛球项圈端坐看镜头" },
  { src: "assets/cat/photo-7-yawn.jpg",    cap: "打哈欠的瞬间",           alt: "猫暴力张大嘴巴打哈欠" },
  { src: "assets/cat/photo-8-lean.jpg",    cap: "前爪交叠搭在窝边",       alt: "猫暴力前爪交叠搭在猫窝边缘" }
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
      <img src="${photo.src}" alt="${tr(photo.alt)}" loading="lazy" width="1280" height="1600">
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
  lightboxImg.src = p.src;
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
