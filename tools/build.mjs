// ============================================================================
// MPN — site build (runs on Vercel: `node tools/build.mjs`, output in dist/)
//  1. copies the static site
//  2. writes js/site-settings.js from content/settings.json (pilot price etc.)
//  3. adds SEO tags to every page: canonical, Open Graph, Twitter, robots, JSON-LD
//  4. renders the blog from content/blog/*.md (JSON front matter + Markdown)
//  5. writes sitemap.xml, robots.txt, llms.txt and blog/rss.xml
// Local test: `node tools/build.mjs` then serve dist/ (e.g. python3 -m http.server --directory dist).
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(SRC, 'dist');
const read = (rel) => fs.readFileSync(path.join(SRC, rel), 'utf8');
const write = (rel, data) => { const f = path.join(OUT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Text taken from HTML still carries entities: decode them so esc() does not encode them twice.
const unesc = (s) => String(s).replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const strip = (html) => unesc(String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
const warn = (msg) => console.warn('⚠ ' + msg);

const settings = JSON.parse(read('content/settings.json'));
const SITE = String(process.env.SITE_URL || settings.siteUrl || '').replace(/\/$/, '');
if (!/^https:\/\//.test(SITE)) throw new Error('settings.siteUrl must be the public https address of the site');
const BUILD_DATE = new Date().toISOString().slice(0, 10);

// pages that should not appear in search results
const NOINDEX = new Set(['launch.html', 'choose-plan.html', 'my-account.html', '404.html', 'sitemap.html', 'landing-group.html']);
// files and folders that are sources or tooling, never published
const SKIP = new Set(['dist', 'content', 'tools', 'node_modules', 'api', 'package.json', 'package-lock.json',
  'vercel.json', 'AGENTS.md', 'README.md', '_headers', '.htaccess', '.gitignore', '.DS_Store']);

/* ---------------------------------------------------------------- 1. copy */
fs.rmSync(OUT, { recursive: true, force: true });
(function copy(rel) {
  for (const name of fs.readdirSync(path.join(SRC, rel))) {
    if (SKIP.has(name) || (name.startsWith('.') && name !== '.well-known')) continue;
    const r = path.join(rel, name);
    if (fs.statSync(path.join(SRC, r)).isDirectory()) copy(r);
    else { fs.mkdirSync(path.join(OUT, rel), { recursive: true }); fs.copyFileSync(path.join(SRC, r), path.join(OUT, r)); }
  }
})('');

/* ------------------------------------------------------- 2. site settings */
const publicSettings = { pilot: settings.pilot || { enabled: false } };
write('js/site-settings.js', '// Generated from content/settings.json by tools/build.mjs — edit the settings in the admin panel.\n'
  + 'window.MPN_SETTINGS = ' + JSON.stringify(publicSettings) + ';\n');

/* ---------------------------------------------------------- shared pieces */
const home = read('index.html');
const slice = (s, from, to) => { const a = s.indexOf(from); const b = s.indexOf(to, a); return a < 0 || b < 0 ? '' : s.slice(a, b + to.length); };
// header = navbar + mobile menu: everything between the opening navbar div and <main>
const HEADER = home.slice(home.indexOf('<div class="nav-wrap">'), home.indexOf('<main>')).trim();
if (!HEADER) throw new Error('index.html: navbar or <main> not found');
const FOOTER = slice(home, '<footer class="footer">', '</footer>');
const HEAD_COMMON = (home.match(/<meta http-equiv="Content-Security-Policy"[^>]*>/) || [''])[0] + '\n'
  + '<meta name="referrer" content="strict-origin-when-cross-origin">\n'
  + (home.match(/<link rel="icon"[^>]*>/) || [''])[0] + '\n'
  + (home.match(/<link rel="stylesheet" href="https:\/\/use\.typekit\.net[^>]*>/) || [''])[0] + '\n'
  + (home.match(/<link rel="stylesheet" href="css\/style\.css[^>]*>/) || [''])[0] + '\n'
  + (home.match(/<link rel="stylesheet" href="css\/pages\.css[^>]*>/) || [''])[0] + '\n'
  + '<link rel="stylesheet" href="css/blog.css?v=1">';
const SCRIPTS = (home.match(/<script src="js\/site-settings\.js[^>]*><\/script>\s*<script src="js\/script\.js[^>]*><\/script>/) || [''])[0];

const ORG = {
  '@type': 'EducationalOrganization',
  '@id': SITE + '/#organization',
  name: 'MPN — Making People Native',
  legalName: 'MPN Agency Ltd',
  url: SITE + '/',
  logo: SITE + '/assets/logo/mpn-logo-full.svg',
  email: 'info@mpnagency.com',
  sameAs: ['https://www.instagram.com/mpnagency/'],
  address: { '@type': 'PostalAddress', streetAddress: 'Flat 11, 48 Lynton Road', addressLocality: 'London', postalCode: 'W3 9HW', addressCountry: 'GB' },
  description: 'Online Italian and Spanish lessons with native tutors, one-to-one or in small groups.',
};
const OG_IMAGE = SITE + '/assets/img/og-default.jpg';
const ld = (obj) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...obj }).replace(/</g, '\\u003c')}</script>`;
const pageUrl = (file) => SITE + '/' + (file === 'index.html' ? '' : file.replace(/(^|\/)index\.html$/, '$1'));

function seoTags({ file, title, description, type = 'website', image = OG_IMAGE, noindex = false }) {
  const url = pageUrl(file);
  return [
    `<link rel="canonical" href="${esc(url)}">`,
    noindex ? '<meta name="robots" content="noindex, follow">' : '<meta name="robots" content="index, follow, max-image-preview:large">',
    `<meta property="og:type" content="${type}">`,
    '<meta property="og:site_name" content="MPN — Making People Native">',
    '<meta property="og:locale" content="en_GB">',
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(description)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:image" content="${esc(image)}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:title" content="${esc(title)}">`,
    `<meta name="twitter:description" content="${esc(description)}">`,
    `<meta name="twitter:image" content="${esc(image)}">`,
  ].join('\n');
}

/* ------------------------------------------------- 3. SEO on static pages */
const sitemap = [];
for (const file of fs.readdirSync(OUT).filter((f) => f.endsWith('.html'))) {
  let html = fs.readFileSync(path.join(OUT, file), 'utf8');
  const title = strip((html.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || 'MPN — Making People Native');
  const description = unesc((html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '');
  if (!description) warn(`${file}: no meta description`);
  const noindex = NOINDEX.has(file);
  const blocks = [seoTags({ file, title, description, noindex })];
  if (file === 'index.html') {
    if (settings.googleSiteVerification) blocks.push(`<meta name="google-site-verification" content="${esc(settings.googleSiteVerification)}">`);
    blocks.push(ld({ '@graph': [ORG, { '@type': 'WebSite', '@id': SITE + '/#website', url: SITE + '/', name: 'MPN — Making People Native', publisher: { '@id': SITE + '/#organization' }, inLanguage: 'en-GB' }] }));
  } else if (!noindex) {
    blocks.push(ld({ '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' },
      { '@type': 'ListItem', position: 2, name: title.split('|')[0].trim(), item: pageUrl(file) },
    ] }));
  }
  // FAQ blocks on the page → FAQPage structured data
  const faqs = [...html.matchAll(/<div class="faq-item[^"]*"><button class="faq-q"[^>]*><span>([\s\S]*?)<\/span>[\s\S]*?<div class="faq-a">([\s\S]*?)<\/div><\/div>/g)]
    .map((m) => ({ q: strip(m[1]), a: strip(m[2]) })).filter((f) => f.q && f.a && !/\[[^\]]*\]/.test(f.a));
  if (faqs.length && !noindex) blocks.push(ld({ '@type': 'FAQPage', mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }));
  html = html.replace('</head>', blocks.join('\n') + '\n</head>');
  fs.writeFileSync(path.join(OUT, file), html);
  if (!noindex) sitemap.push({ loc: pageUrl(file), priority: file === 'index.html' ? '1.0' : ['pricing.html', 'freestyle.html', 'landing.html', 'students.html'].includes(file) ? '0.9' : '0.6' });
}

/* -------------------------------------------------------------- 4. blog */
// An article is content/blog/<slug>.md: a JSON object (front matter) followed by Markdown.
function parseArticle(file) {
  const raw = fs.readFileSync(path.join(SRC, 'content/blog', file), 'utf8').replace(/^\uFEFF/, '');
  let end = -1, data = null;
  while ((end = raw.indexOf('\n}', end + 1)) !== -1) {
    try { data = JSON.parse(raw.slice(0, end + 2)); break; } catch { /* keep looking */ }
  }
  if (!data) throw new Error('front matter is not valid JSON');
  return { data, body: raw.slice(end + 2).trim() };
}
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const posts = [];
const blogDir = path.join(SRC, 'content/blog');
for (const file of fs.existsSync(blogDir) ? fs.readdirSync(blogDir).filter((f) => f.endsWith('.md')) : []) {
  try {
    const { data, body } = parseArticle(file);
    const slug = file.replace(/\.md$/, '');
    if (data.draft) continue;
    const problems = [];
    if (!SLUG_RE.test(slug)) problems.push('file name must be lowercase-words-with-hyphens');
    if (!data.title) problems.push('missing title');
    if (!data.description) problems.push('missing description');
    if (!data.date || isNaN(Date.parse(data.date))) problems.push('missing or invalid date');
    if (!body || body.length < 300) problems.push('article body is too short');
    if (problems.length) { warn(`blog/${file} skipped: ${problems.join(', ')}`); continue; }
    if (data.description.length > 165) warn(`blog/${file}: description is ${data.description.length} characters (aim for 120–160)`);
    if (/^#\s/m.test(body)) warn(`blog/${file}: use ## for headings — the title is already the page H1`);
    posts.push({ ...data, slug, body });
  } catch (e) { warn(`blog/${file} skipped: ${e.message}`); }
}
posts.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));

const fmtDate = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/London' });
const minutes = (md) => Math.max(1, Math.round(md.split(/\s+/).length / 220));
const shell = ({ file, title, description, type, image, body, extraHead = '' }) => `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<base href="/">
${HEAD_COMMON}
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${seoTags({ file, title, description, type, image })}
${extraHead}
</head>
<body class="blog-page">

${HEADER}

<main>
${body}
</main>

${FOOTER}

${SCRIPTS}
</body>
</html>
`;

const card = (p) => `
      <a class="blog-card" href="blog/${p.slug}.html">
        ${p.cover ? `<img src="${esc(p.cover)}" alt="${esc(p.coverAlt || '')}" loading="lazy">` : ''}
        <div>
          ${p.category ? `<span class="blog-cat">${esc(p.category)}</span>` : ''}
          <h3>${esc(p.title)}</h3>
          <p>${esc(p.description)}</p>
          <span class="blog-meta">${fmtDate(p.date)} · ${minutes(p.body)} min read</span>
        </div>
      </a>`;

for (const p of posts) {
  const renderer = new marked.Renderer();
  const toc = [];
  renderer.heading = function ({ tokens, depth }) {
    const text = this.parser.parseInline(tokens);
    const id = strip(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (depth === 2) toc.push({ id, text: strip(text) });
    return `<h${depth} id="${id}">${text}</h${depth}>\n`;
  };
  renderer.link = function ({ href, title, tokens }) {
    const text = this.parser.parseInline(tokens);
    const external = /^https?:\/\//.test(href) && !href.startsWith(SITE);
    return `<a href="${esc(href)}"${title ? ` title="${esc(title)}"` : ''}${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${text}</a>`;
  };
  renderer.image = ({ href, title, text }) => `<img src="${esc(href)}" alt="${esc(text)}"${title ? ` title="${esc(title)}"` : ''} loading="lazy">`;
  const html = marked.parse(p.body, { renderer, gfm: true });
  const file = `blog/${p.slug}.html`;
  const url = pageUrl(file);
  const image = p.cover ? (p.cover.startsWith('http') ? p.cover : SITE + '/' + p.cover.replace(/^\//, '')) : OG_IMAGE;
  const faqs = Array.isArray(p.faq) ? p.faq.filter((f) => f && f.question && f.answer) : [];
  const related = posts.filter((o) => o.slug !== p.slug && (o.category === p.category || (o.tags || []).some((t) => (p.tags || []).includes(t)))).slice(0, 3);
  const schema = [
    ld({ '@type': 'BlogPosting', headline: p.title, description: p.description, image, datePublished: p.date, dateModified: p.updated || p.date,
      author: { '@type': p.author ? 'Person' : 'Organization', name: p.author || 'MPN — Making People Native' },
      publisher: { '@id': SITE + '/#organization' }, mainEntityOfPage: url, inLanguage: 'en-GB', keywords: [p.keyword, ...(p.tags || [])].filter(Boolean).join(', ') }),
    ld({ '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' },
      { '@type': 'ListItem', position: 2, name: 'Blog', item: SITE + '/blog/' },
      { '@type': 'ListItem', position: 3, name: p.title, item: url },
    ] }),
    faqs.length ? ld({ '@type': 'FAQPage', mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })) }) : '',
    `<meta property="article:published_time" content="${esc(p.date)}">`,
  ].join('\n');
  const body = `
  <article class="container blog-article">
    <header class="blog-head">
      ${p.category ? `<span class="badge badge-on-white">${esc(p.category)}</span>` : ''}
      <h1>${esc(p.title)}</h1>
      <p class="blog-lede">${esc(p.description)}</p>
      <p class="blog-meta">${p.author ? `By ${esc(p.author)} · ` : ''}${fmtDate(p.date)}${p.updated ? ` · Updated ${fmtDate(p.updated)}` : ''} · ${minutes(p.body)} min read</p>
    </header>
    ${p.cover ? `<img class="blog-cover" src="${esc(p.cover)}" alt="${esc(p.coverAlt || '')}">` : ''}
    ${toc.length > 2 ? `<nav class="blog-toc" aria-label="In this article"><strong>In this article</strong><ol>${toc.map((h) => `<li><a href="${file}#${h.id}">${esc(h.text)}</a></li>`).join('')}</ol></nav>` : ''}
    <div class="blog-body">
${html}
    </div>
    ${faqs.length ? `<section class="blog-faq faq-center"><h2>Frequently asked <em class="italic">questions</em></h2><div class="faq-list">${faqs.map((f, i) => `<div class="faq-item${i ? '' : ' open'}"><button class="faq-q" aria-expanded="${i ? 'false' : 'true'}"><span>${esc(f.question)}</span><i class="faq-chip"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></i></button><div class="faq-a"><p>${esc(f.answer)}</p></div></div>`).join('')}</div></section>` : ''}
    <aside class="blog-cta">
      <h2>Learn it with a <em class="italic">native tutor</em></h2>
      <p>Live online Italian and Spanish lessons, one-to-one or in small groups, built around your goals.</p>
      <div class="btn-row"><a class="btn btn-primary" href="pricing.html#packages">Discover packages</a><a class="btn btn-outline" href="https://platform.mpn-agency.com/sign-up" data-platform="match">Find your ideal tutor</a></div>
    </aside>
    ${related.length ? `<section class="blog-related"><h2>Keep <em class="italic">reading</em></h2><div class="blog-grid">${related.map(card).join('')}</div></section>` : ''}
  </article>`;
  write(file, shell({ file, title: (p.seoTitle || p.title) + ' | MPN', description: p.description, type: 'article', image, body, extraHead: schema }));
  sitemap.push({ loc: url, lastmod: (p.updated || p.date).slice(0, 10), priority: '0.7' });
}

const blogIndexBody = `
  <section class="container simple-hero blog-hero">
    <span class="badge badge-on-white">Blog</span>
    <h1>Learn Italian and Spanish, <em>the native way</em></h1>
    <p>Practical guides, culture and study tips from the MPN team and our native tutors.</p>
  </section>
  <section class="container blog-list">
    ${posts.length ? `<div class="blog-grid">${posts.map(card).join('')}</div>` : '<p class="blog-empty">Our first articles are on their way. In the meantime, <a href="freestyle.html">discover Freestyle lessons</a>.</p>'}
  </section>`;
write('blog/index.html', shell({ file: 'blog/index.html', title: 'Italian & Spanish Learning Blog | MPN', description: 'Guides, tips and culture for learning Italian and Spanish with native tutors: grammar, conversation, travel, exams and more.', body: blogIndexBody }));
sitemap.push({ loc: SITE + '/blog/', priority: '0.8' });

write('blog/rss.xml', `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>MPN — Making People Native · Blog</title><link>${SITE}/blog/</link><description>Learn Italian and Spanish the native way.</description><language>en-gb</language>
<atom:link href="${SITE}/blog/rss.xml" rel="self" type="application/rss+xml"/>
${posts.slice(0, 30).map((p) => `<item><title>${esc(p.title)}</title><link>${SITE}/blog/${p.slug}.html</link><guid>${SITE}/blog/${p.slug}.html</guid><pubDate>${new Date(p.date).toUTCString()}</pubDate><description>${esc(p.description)}</description></item>`).join('\n')}
</channel></rss>
`);

/* ------------------------------------------- 5. sitemap, robots, llms.txt */
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemap.map((u) => `  <url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}<priority>${u.priority}</priority></url>`).join('\n')}
</urlset>
`);
write('robots.txt', `User-agent: *
Allow: /
Disallow: /admin/
Disallow: /api/

Sitemap: ${SITE}/sitemap.xml
`);
write('llms.txt', `# MPN — Making People Native

> Online Italian and Spanish lessons with native tutors, one-to-one or in small groups (3–5 students), for learners in the UK and worldwide. Operated by MPN Agency Ltd (company number 17515460, England and Wales).

## Key pages
- [Freestyle lessons](${SITE}/freestyle.html): conversation-focused Italian and Spanish lessons built around your goals
- [Prices and packages](${SITE}/pricing.html): START, PROGRESS and MASTERY packages, trial lesson and single lessons
- [How it works](${SITE}/how-to-start.html): sign up, get matched with a tutor, choose a plan, book lessons
- [FAQ and contact](${SITE}/contacts.html)
- [Blog](${SITE}/blog/)

## Articles
${posts.map((p) => `- [${p.title}](${SITE}/blog/${p.slug}.html): ${p.description}`).join('\n') || '- Coming soon'}
`);

console.log(`Built ${sitemap.length} indexable URLs (${posts.length} blog posts) for ${SITE} on ${BUILD_DATE} → dist/`);
