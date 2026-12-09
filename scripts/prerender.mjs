// Runs after `vite build`. (lastmod is deliberately omitted: stamping every URL with the
// build date on each deploy tells Google nothing and trains it to ignore the field.)
// Runs after `vite build`. Writes one static HTML file per public route
// (dist/sensory/index.html, ...) with that route's own <title>, description,
// canonical URL, social tags, JSON-LD and a short crawlable summary, plus
// sitemap.xml. The React app still boots and takes over exactly as before;
// this only gives search engines and link previews real per-page content
// without needing JavaScript. Route copy lives in src/seo/routes.json and is
// shared with src/components/RouteMeta.tsx (which keeps the tab title right
// during in-app navigation).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const seo = JSON.parse(readFileSync(join(root, 'src/seo/routes.json'), 'utf8'));
const template = readFileSync(join(dist, 'index.html'), 'utf8');

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const canonicalFor = (p) => `${seo.origin}${p === '/' ? '/' : `${p}/`}`;

function render(route) {
  const url = canonicalFor(route.path);
  const jsonLd = route.tool
    ? `<script type="application/ld+json">${JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: route.h1,
        description: route.description,
        url,
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Any',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'GBP' },
        publisher: { '@type': 'Organization', name: 'SEMH.co.uk', url: 'https://semh.co.uk' },
      }).replace(/</g, '\\u003c')}</script>`
    : '';
  const siteLd =
    route.path === '/'
      ? `<script type="application/ld+json">${JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: seo.siteName,
          url: `${seo.origin}/`,
          publisher: { '@type': 'Organization', name: 'SEMH.co.uk', url: 'https://semh.co.uk' },
        }).replace(/</g, '\u003c')}</script>`
      : '';
  const head = [
    `<title>${esc(route.title)}</title>`,
    `<meta name="description" content="${esc(route.description)}" />`,
    route.index === false ? `<meta name="robots" content="noindex, follow" />` : '',
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:title" content="${esc(route.title)}" />`,
    `<meta property="og:description" content="${esc(route.description)}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:site_name" content="${esc(seo.siteName)}" />`,
    `<meta name="twitter:title" content="${esc(route.title)}" />`,
    `<meta name="twitter:description" content="${esc(route.description)}" />`,
    jsonLd,
    siteLd,
  ]
    .filter(Boolean)
    .join('\n    ');

  const links = seo.routes
    .filter((r) => r.index !== false && r.path !== '/' && r.path !== route.path)
    .map((r) => `<li><a href="${r.path}/">${esc(r.h1)}</a></li>`)
    .join('');
  const body =
    `<main style="font-family:system-ui,sans-serif;max-width:46rem;margin:2rem auto;padding:0 1rem">` +
    `<h1>${esc(route.h1)}</h1><p>${esc(route.summary)}</p>` +
    (route.path === '/' ? '' : `<p><a href="/">All free SEMH tools</a></p>`) +
    `<nav aria-label="More free SEMH tools"><ul>${links}</ul></nav>` +
    `</main>`;

  return template
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta\s+name="description"[^>]*>/i, '')
    .replace(/<meta\s+name="robots"[^>]*>/i, '')
    .replace(/<meta\s+property="og:title"[^>]*>/i, '')
    .replace(/<meta\s+property="og:description"[^>]*>/i, '')
    .replace(/<meta\s+name="twitter:title"[^>]*>/i, '')
    .replace(/<meta\s+name="twitter:description"[^>]*>/i, '')
    .replace('</head>', `    ${head}\n  </head>`)
    .replace('<div id="root"></div>', `<div id="root">${body}</div>`);
}

// Every route gets its own static HTML (even ones kept out of the sitemap, like a
// temporary tool) so it carries an accurate <meta name="robots">, canonical and
// title instead of silently falling back to the home page's prerendered markup
// under the SPA rewrite.
for (const route of seo.routes) {
  const html = render(route);
  if (route.path === '/') {
    writeFileSync(join(dist, 'index.html'), html);
  } else {
    const dir = join(dist, route.path.replace(/^\//, ''));
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), html);
  }
}

const indexed = seo.routes.filter((r) => r.index !== false);
const sitemap =
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  indexed.map((r) => `  <url><loc>${canonicalFor(r.path)}</loc></url>`).join('\n') +
  `\n</urlset>\n`;
writeFileSync(join(dist, 'sitemap.xml'), sitemap);
console.log(`prerender: wrote ${seo.routes.length} pages (${indexed.length} in sitemap.xml)`);
