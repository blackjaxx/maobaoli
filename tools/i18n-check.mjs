#!/usr/bin/env node
/*
 * 多语言维护工具（无第三方依赖，直接 node 运行）
 *
 *   node tools/i18n-check.mjs                    检查 lang/*.js 是否覆盖 index.html / js/main.js 的全部文案
 *   node tools/i18n-check.mjs --export keys.json 导出待翻译 key 列表（交给翻译）
 *
 * 翻译约定：页面里的中文原文就是 key，语言包里没有的 key 自动回退中文。
 * 所以改中文文案 / 加新文案后跑一下，就知道哪些语言缺哪条。
 * 退出码：任一语言缺译文、占位符或 HTML 标签不一致时为 1。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGES = [
  { html: 'index.html', js: 'js/main.js' },
  { html: 'stray.html', js: 'js/stray.js' },
];
const LANG_DIR = path.join(ROOT, 'lang');

const hasCJK = s => /[\u4e00-\u9fff]/.test(s);
const hasFullwidth = s => /[（）「」【】、，。：；！？]/.test(s);
const needKey = s => hasCJK(s) || hasFullwidth(s);
const placeholders = s => [...String(s).matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(',');
const tags = s => [...String(s).matchAll(/<\/?([a-zA-Z][\w-]*)/g)].map(m => m[0].replace('<', '').toLowerCase()).sort().join(',');

/* ---------- 扫描 JS 里的字符串字面量（含模板表达式内部的） ---------- */
function scanJs(src) {
  const out = [];
  const warnings = [];
  const n = src.length;
  let i = 0;
  const tpl = [];

  const lineOf = pos => src.slice(0, pos).split('\n').length;

  function unquote(raw) {
    const body = raw.slice(1, -1);
    let s = '';
    for (let k = 0; k < body.length; k++) {
      const c = body[k];
      if (c !== '\\') { s += c; continue; }
      const d = body[++k];
      if (d === 'n') s += '\n';
      else if (d === 't') s += '\t';
      else if (d === 'r') s += '\r';
      else if (d === '0') s += '\0';
      else if (d === 'u') { s += String.fromCharCode(parseInt(body.substr(k + 1, 4), 16)); k += 4; }
      else if (d === 'x') { s += String.fromCharCode(parseInt(body.substr(k + 1, 2), 16)); k += 2; }
      else s += d;
    }
    return s;
  }
  function readQuoted(q) {
    const start = i;
    i++;
    while (i < n) {
      const c = src[i];
      if (c === '\\') { i += 2; continue; }
      if (c === q) { i++; out.push({ value: unquote(src.slice(start, i)), at: start }); return; }
      if (c === '\n') { warnings.push(`第 ${lineOf(start)} 行：引号未闭合，扫描结果可能不完整`); i++; return; }
      i++;
    }
  }
  function readTemplate() {
    i++;
    while (i < n) {
      const c = src[i];
      if (c === '\\') { i += 2; continue; }
      if (c === '`') { i++; return; }
      if (c === '$' && src[i + 1] === '{') {
        i += 2;
        tpl.push(0);
        while (i < n) {
          if (src[i] === '}' && tpl[tpl.length - 1] === 0) { tpl.pop(); i++; break; }
          step();
        }
        continue;
      }
      i++;
    }
  }
  function step() {
    const c = src[i], d = src[i + 1];
    if (c === undefined) return;
    if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') i++; return; }
    if (c === '/' && d === '*') { i += 2; while (i < n && !(src[i] === '*' && src[i + 1] === '/')) i++; i += 2; return; }
    if (c === "'" || c === '"') { readQuoted(c); return; }
    if (c === '`') { readTemplate(); return; }
    if (c === '{') { if (tpl.length) tpl[tpl.length - 1]++; i++; return; }
    if (c === '}') { if (tpl.length) tpl[tpl.length - 1]--; i++; return; }
    i++;
  }
  while (i < n) step();
  return { strings: out, warnings };
}

/* ---------- 扫描 HTML 里的文本节点与需要翻译的属性 ---------- */
function scanHtml(src) {
  const body = src.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
  const decode = s => s
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
  const texts = [], attrs = [];
  const re = /<[^>]*>|([^<]+)/g;
  let m;
  while ((m = re.exec(body))) {
    if (m[1]) {
      const t = decode(m[1]).trim();
      if (t) texts.push(t);
    } else {
      const attrRe = /(?:title|placeholder|alt|aria-label)\s*=\s*"([^"]*)"/gi;
      let a;
      while ((a = attrRe.exec(m[0]))) attrs.push(decode(a[1]).trim());
    }
  }
  const title = (src.match(/<title>([^<]*)<\/title>/) || [])[1];
  const desc = (src.match(/<meta name="description" content="([^"]*)"/) || [])[1];
  return { texts, attrs, title, desc };
}

/* ---------- 收集 key（扫描全部页面） ---------- */
const LANG_NAMES = new Set(['中文', '简体中文', 'English']);
const keys = new Set();
const jsWarnings = [];
for (const page of PAGES) {
  const html = fs.readFileSync(path.join(ROOT, page.html), 'utf8');
  const js = scanJs(fs.readFileSync(path.join(ROOT, page.js), 'utf8'));
  const dom = scanHtml(html);
  for (const s of js.strings) if (needKey(s.value) && s.value.trim()) keys.add(s.value);
  for (const t of [...dom.texts, ...dom.attrs, dom.title, dom.desc]) if (t && needKey(t)) keys.add(t);
  for (const w of js.warnings) jsWarnings.push(`${page.js}: ${w}`);
}
for (const name of LANG_NAMES) keys.delete(name);

const keyList = [...keys].sort((a, b) => a.localeCompare(b, 'zh'));

/* ---------- 导出 ---------- */
const expIdx = process.argv.indexOf('--export');
if (expIdx !== -1) {
  const out = process.argv[expIdx + 1] || 'keys.json';
  fs.writeFileSync(out, JSON.stringify(keyList, null, 1));
  console.log(`已导出 ${keyList.length} 条 key → ${out}`);
  process.exit(0);
}

/* ---------- 检查语言包 ---------- */
if (!fs.existsSync(LANG_DIR)) { console.error('缺少 lang/ 目录'); process.exit(2); }
const packs = [];
for (const f of fs.readdirSync(LANG_DIR).filter(f => f.endsWith('.js')).sort()) {
  const raw = fs.readFileSync(path.join(LANG_DIR, f), 'utf8');
  try {
    const pack = JSON.parse(raw.replace(/^\s*window\.MAOBAOLI_LANG\s*=\s*/, '').replace(/;\s*$/, ''));
    packs.push({ file: f, code: pack.code, map: pack.map || {} });
  } catch (e) { console.log(`${f.padEnd(12)} ❌ 解析失败：${e.message}`); process.exitCode = 1; }
}

console.log(`页面共 ${keyList.length} 条文案\n`);
let bad = 0;
for (const p of packs) {
  const problems = [];
  const missing = keyList.filter(k => !(k in p.map));
  const extra = Object.keys(p.map).filter(k => !keys.has(k));
  const phBad = [], tagBad = [], empty = [];
  for (const k of keyList) {
    const v = p.map[k];
    if (v === undefined) continue;
    if (!String(v).trim()) { empty.push(k); continue; }
    if (placeholders(k) !== placeholders(v)) phBad.push(k);
    if (tags(k) !== tags(v)) tagBad.push(k);
  }
  if (missing.length) problems.push(`缺 ${missing.length} 条`);
  if (extra.length) problems.push(`多 ${extra.length} 条（文案已删或改过）`);
  if (phBad.length) problems.push(`占位符不一致 ${phBad.length} 条`);
  if (tagBad.length) problems.push(`HTML 标签不一致 ${tagBad.length} 条`);
  if (empty.length) problems.push(`空译文 ${empty.length} 条`);

  if (!problems.length) { console.log(`${p.code.padEnd(8)} ✅ ${keyList.length}/${keyList.length}`); continue; }
  bad++;
  console.log(`${p.code.padEnd(8)} ⚠ ${problems.join('；')}`);
  for (const [label, list] of [['缺', missing], ['多', extra], ['占位符', phBad], ['标签', tagBad], ['空', empty]]) {
    for (const k of list.slice(0, 5)) {
      const v = p.map[k];
      console.log(`         ${label}: ${JSON.stringify(k.slice(0, 60))}${v !== undefined && label !== '缺' && label !== '多' ? ` → ${JSON.stringify(String(v).slice(0, 60))}` : ''}`);
    }
    if (list.length > 5) console.log(`         ${label}: … 另 ${list.length - 5} 条`);
  }
}
if (jsWarnings.length) { console.log('\n扫描告警：'); jsWarnings.slice(0, 8).forEach(w => console.log('  ' + w)); }
if (bad) { console.log(`\n${bad} 个语言包需要处理`); process.exitCode = 1; }
else console.log('\n所有语言包与页面一致');
