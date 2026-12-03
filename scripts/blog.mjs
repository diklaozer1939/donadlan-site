// Builds the articles section from data/articles.json:
//   blog/index.html          (all articles, newest first)
//   blog/<slug>/index.html   (one page per article)
// To add an article: add an object to data/articles.json
//   { "slug": "2026-12-03", "date": "2026-12-03", "title": "...", "body": "line\nline\n\nnew paragraph" }
// Optional: "dateLabel" (shown instead of the exact date), "source" (link to a news item).
// Runs on its own (node scripts/blog.mjs) and as part of scripts/build.mjs.
import fs from "node:fs/promises";
import path from "node:path";

const SITE = "https://donadlan.co.il";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const MONTHS = ["ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני", "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר"];

export function dateLabel(a) {
  if (a.dateLabel) return a.dateLabel;
  const [y, m, d] = a.date.split("-").map(Number);
  return `${d} ב${MONTHS[m - 1]} ${y}`;
}
const blogUrl = a => `${SITE}/blog/${a.slug}/`;

// Inline link in a body line: [text](https://...)
const inline = t => esc(t).replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (m, a, u) => `<a href="${u}">${a}</a>`);

// Blank line = new paragraph; a single line break stays a line break, which keeps the short-line rhythm of the posts.
function bodyHtml(body) {
  return body.split(/\n\s*\n/).map(block => {
    const lines = block.split("\n").map(l => l.trim()).filter(Boolean);
    if (lines.every(l => l.startsWith("•"))) return `<ul>${lines.map(l => `<li>${inline(l.replace(/^•\s*/, ""))}</li>`).join("")}</ul>`;
    const out = []; let list = [];
    // a short first line with no closing punctuation, followed by more lines, is a sub-heading
    if (lines.length > 1 && lines[0].length <= 45 && !/[.!?…:,"]$/.test(lines[0]) && !lines[0].startsWith("•")) out.push(`<h2>${esc(lines.shift())}</h2>`);
    const flush = () => { if (list.length) { out.push(`<ul>${list.map(l => `<li>${inline(l)}</li>`).join("")}</ul>`); list = []; } };
    for (const l of lines) {
      if (l.startsWith("•")) list.push(l.replace(/^•\s*/, ""));
      else { flush(); out.push(`<p>${inline(l)}</p>`); }
    }
    flush();
    return `<div class="para">${out.join("")}</div>`;
  }).join("\n");
}

function excerpt(body, n = 150) {
  const t = body.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\s+/g, " ").replace(/•/g, "").trim();
  if (t.length <= n) return t;
  const cut = t.slice(0, n);
  return cut.slice(0, cut.lastIndexOf(" ")) + "…";
}

const STYLE = `
.blog{padding:28px 0 56px}
.blog .lead{color:var(--muted);margin:0 0 26px;max-width:640px}
.posts{list-style:none;margin:0;padding:0;display:grid;gap:16px}
.posts li{background:#fff;border:1px solid var(--line);border-top:3px solid var(--gold);border-radius:14px;padding:18px 20px}
.posts time{display:block;font-size:14px;color:var(--gold-dark);margin-bottom:4px}
.posts h2{font-size:20px;line-height:1.4;margin:0 0 6px}
.posts h2 a{text-decoration:none}
.posts h2 a:hover{color:var(--fuchsia-dark)}
.posts p{margin:0;color:var(--muted);font-size:16px}
.posts li.has-pic{display:flex;gap:18px;align-items:flex-start}
.posts li.has-pic img{width:150px;height:110px;object-fit:cover;border-radius:10px;flex:none}
@media (max-width:560px){.posts li.has-pic img{width:96px;height:80px}}
.article .pic{margin:0 0 24px}
.article .pic img{width:auto;max-width:100%;max-height:560px;border-radius:14px;border:1px solid var(--line)}
.article{max-width:720px;padding:28px 0 40px}
.article .crumbs{font-size:15px;margin:0 0 14px}
.article .crumbs a{color:var(--fuchsia-dark)}
.article time{display:block;color:var(--gold-dark);font-size:15px;margin-bottom:6px}
.article h1{font-size:30px;line-height:1.3;margin:0 0 22px}
.article .para{margin:0 0 18px}
.article .para h2{font-size:20px;margin:26px 0 4px;color:var(--ink)}
.article .para p{margin:0 0 4px;font-size:18px}
.article ul{margin:4px 0 14px;padding-inline-start:22px}
.article li{font-size:18px;margin-bottom:4px}
.article .para a{color:var(--fuchsia-dark);font-weight:500}
.article .src{font-size:15px;color:var(--muted)}
.article .src a{color:var(--fuchsia-dark)}
.sign{margin:30px 0 0;padding:18px 20px;background:#fff;border:1px solid var(--line);border-radius:14px}
.sign b{display:block;font-size:18px}
.sign p{margin:2px 0;color:var(--muted)}
.sign .cta{margin-top:12px}
.pager{display:flex;justify-content:space-between;gap:12px;margin-top:28px;font-size:15px}
.pager a{color:var(--fuchsia-dark);max-width:48%}
`;

function page({ title, desc, url, body, type = "website", image }) {
  return `<!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:type" content="${type}">
<meta property="og:locale" content="he_IL">
<meta property="og:site_name" content="דו נדל&quot;ן Do nadlan">
<meta property="og:image" content="${image ? SITE + image.src : SITE + "/img/og.jpg"}">${image ? `\n<meta property="og:image:width" content="${image.w}">\n<meta property="og:image:height" content="${image.h}">` : ""}
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#121012">
<link rel="icon" type="image/png" sizes="32x32" href="/img/icon-32.png">
<link rel="apple-touch-icon" href="/img/icon-180.png">
<link rel="preload" as="font" type="font/woff2" href="/fonts/rubik-hebrew-400-normal.woff2" crossorigin>
<link rel="stylesheet" href="/css/property.css">
<link rel="stylesheet" href="/css/a11y.css">
<style>${STYLE}</style>
<script src="/js/pixel.js" async></script>
</head>
<body>
<a class="skip" href="#content">דילוג לתוכן הראשי</a>
<header><div class="wrap bar">
  <a class="brand" href="/"><img src="/img/logo.png" alt="דו נדל&quot;ן, לדף הבית" width="260" height="162"></a>
  <a class="all" href="/#properties">לכל הנכסים</a>
</div></header>
${body}
<footer><div class="wrap">© דו נדל"ן – דקלה עוזר · 055-8836333
  <nav class="legal" aria-label="מידע משפטי"><a href="/accessibility/">הצהרת נגישות</a><a href="/privacy/">מדיניות פרטיות</a></nav></div></footer>
<a class="sticky-wa" href="https://wa.me/972558836333">וואטסאפ לדקלה</a>
<script src="/js/a11y.js"></script>
</body>
</html>
`;
}

const SIGN = `<div class="sign">
  <b>דקלה עוזר | Do Nadlan</b>
  <p>נכסים שמספרים סיפור</p>
  <p>רישיון תיווך: 30675094</p>
  <div class="cta"><a class="btn wa" href="https://wa.me/972558836333">לשיחה בוואטסאפ</a> <a class="btn ghost" href="tel:+972558836333">055-8836333</a></div>
</div>`;

async function write(rel, content) {
  const file = path.join(ROOT, rel);
  await fs.mkdir(path.dirname(file), { recursive: true });
  let old = null; try { old = await fs.readFile(file, "utf8"); } catch {}
  if (old !== content) await fs.writeFile(file, content);
}

export async function loadArticles() {
  const list = JSON.parse(await fs.readFile(path.join(ROOT, "data/articles.json"), "utf8"));
  return list.filter(a => a.slug && a.date && a.title).sort((a, b) => a.date.localeCompare(b.date));
}

export async function buildBlog() {
  const list = await loadArticles();          // oldest first
  const newest = [...list].reverse();

  await write("blog/index.html", page({
    title: `כתבות | דו נדל"ן – דקלה עוזר`,
    desc: `כתבות, סיפורים מהשטח וטיפים מעולם הנדל"ן, מאת דקלה עוזר, דו נדל"ן. פתח תקווה, בקעת אונו והסביבה.`,
    url: `${SITE}/blog/`,
    body: `<main class="wrap blog" id="content" tabindex="-1">
<h1>כתבות</h1>
<p class="lead">סיפורים מהשטח, מחשבות וטיפים מהעבודה שלי בנדל"ן.</p>
<ul class="posts">
${newest.map(a => `<li${a.image ? ' class="has-pic"' : ""}>${a.image ? `<img src="${a.image.src}" alt="" width="${a.image.w}" height="${a.image.h}" loading="lazy">` : ""}<div><time datetime="${a.date}">${esc(dateLabel(a))}</time><h2><a href="/blog/${a.slug}/">${esc(a.title)}</a></h2><p>${esc(excerpt(a.body))}</p></div></li>`).join("\n")}
</ul>
</main>`
  }));

  for (let i = 0; i < list.length; i++) {
    const a = list[i], prev = list[i - 1], next = list[i + 1];
    const ld = { "@context": "https://schema.org", "@type": "BlogPosting", headline: a.title, datePublished: a.date,
      author: { "@type": "Person", name: "דקלה עוזר" }, publisher: { "@type": "Organization", name: "דו נדל\"ן", logo: { "@type": "ImageObject", url: `${SITE}/img/logo.png` } },
      mainEntityOfPage: blogUrl(a), inLanguage: "he" };
    if (a.image) ld.image = SITE + a.image.src;
    await write(`blog/${a.slug}/index.html`, page({
      title: `${a.title} | דו נדל"ן`,
      desc: excerpt(a.body, 155),
      url: blogUrl(a),
      type: "article",
      image: a.image,
      body: `<main class="wrap article" id="content" tabindex="-1">
<p class="crumbs"><a href="/blog/">כל הכתבות</a></p>
<article>
<time datetime="${a.date}">${esc(dateLabel(a))}</time>
<h1>${esc(a.title)}</h1>
${a.image ? `<figure class="pic"><img src="${a.image.src}" alt="${esc(a.image.alt || "")}" width="${a.image.w}" height="${a.image.h}"></figure>` : ""}
${bodyHtml(a.body)}
${a.source ? `<p class="src">לכתבה המלאה: <a href="${esc(a.source)}" rel="noopener" target="_blank">${esc(new URL(a.source).hostname.replace(/^www\./, ""))}</a></p>` : ""}
</article>
${SIGN}
<nav class="pager" aria-label="כתבות נוספות">
  ${next ? `<a href="/blog/${next.slug}/">הכתבה הבאה: ${esc(next.title)}</a>` : "<span></span>"}
  ${prev ? `<a href="/blog/${prev.slug}/">הכתבה הקודמת: ${esc(prev.title)}</a>` : "<span></span>"}
</nav>
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</main>`
    }));
  }

  // remove pages of articles that were taken out of the list
  const keep = new Set(list.map(a => a.slug));
  for (const d of await fs.readdir(path.join(ROOT, "blog"), { withFileTypes: true }))
    if (d.isDirectory() && !keep.has(d.name)) await fs.rm(path.join(ROOT, "blog", d.name), { recursive: true });

  return list.map(blogUrl);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  buildBlog().then(urls => console.log(`blog: ${urls.length} articles`)).catch(e => { console.error(e); process.exit(1); });
}
