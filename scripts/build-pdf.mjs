#!/usr/bin/env node
/**
 * Builds the customer PDF of the Journey Alerts Client API documentation.
 *
 * The markdown pages are the source of truth. This script merges them into
 * one branded, print-ready HTML document and prints that to PDF, in the same
 * way as the tracking API integration guide (scripts/build-integration-pdf.mjs
 * there): cover, contents, GitHub-compatible heading anchors, and headless
 * Chrome for the PDF.
 *
 * Usage: node scripts/build-pdf.mjs
 * Output:
 *   pdf/journey-alerts-client-api-print.html
 *   pdf/journey-alerts-client-api.pdf
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { fileURLToPath, pathToFileURL } from 'url';
import path from 'path';
import { createRequire } from 'module';
import { marked } from 'marked';
import GithubSlugger from 'github-slugger';
import puppeteer from 'puppeteer';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'pdf');
const htmlPath = path.join(outDir, 'journey-alerts-client-api-print.html');
const pdfPath = path.join(outDir, 'journey-alerts-client-api.pdf');

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

/** Reading order. `code` prefixes heading anchors so pages do not collide. */
const PAGES = [
  { file: 'README.md', code: 'intro', title: 'Introduction', group: 'Introduction' },
  { file: 'guides/README.md', code: 'guide', title: 'Integration guide', group: 'Integration guide' },
  { file: 'guides/01-getting-access.md', code: 'g01', title: 'Get access', group: 'Integration guide' },
  { file: 'guides/02-key-concepts.md', code: 'g02', title: 'Key concepts', group: 'Integration guide' },
  { file: 'guides/03-finding-a-journey.md', code: 'g03', title: 'Find a journey', group: 'Integration guide' },
  { file: 'guides/04-registering-a-journey.md', code: 'g04', title: 'Register a journey', group: 'Integration guide' },
  { file: 'guides/05-following-a-journey.md', code: 'g05', title: 'Follow a journey', group: 'Integration guide' },
  { file: 'guides/06-managing-journeys.md', code: 'g06', title: 'Manage journeys', group: 'Integration guide' },
  { file: 'guides/07-complete-example.md', code: 'g07', title: 'Run the complete example', group: 'Integration guide' },
  { file: 'guides/building-notifications.md', code: 'notify', title: 'Build notifications from events', group: 'Integration guide' },
  { file: 'guides/receiving-events-by-webhook.md', code: 'hook', title: 'Receive events by webhook', group: 'Integration guide' },
  { file: 'guides/running-in-production.md', code: 'prod', title: 'Run in production', group: 'Integration guide' },
  { file: 'journey-planner/README.md', code: 'jp', title: 'Journey planner', group: 'Journey planner' },
  { file: 'journey-planner/find-stops.md', code: 'jpstops', title: 'Find stops', group: 'Journey planner' },
  { file: 'journey-planner/plan-journeys.md', code: 'jpplan', title: 'Plan journeys', group: 'Journey planner' },
  { file: 'journey-planner/departures.md', code: 'jpdep', title: 'Read departures', group: 'Journey planner' },
  { file: 'journey-planner/live-information.md', code: 'jplive', title: 'Get live information', group: 'Journey planner' },
  { file: 'journey-planner/reference.md', code: 'jpref', title: 'Planner reference', group: 'Journey planner' },
  { file: 'client-tools/README.md', code: 'ct', title: 'Client Tools', group: 'Client Tools' },
  { file: 'client-tools/api-keys.md', code: 'ctkeys', title: 'Manage API keys', group: 'Client Tools' },
  { file: 'client-tools/usage.md', code: 'ctuse', title: 'See your usage', group: 'Client Tools' },
  { file: 'reference/README.md', code: 'ref', title: 'API reference', group: 'API reference' },
  { file: 'reference/graphql-api.md', code: 'gql', title: 'GraphQL API', group: 'API reference' },
  { file: 'reference/graphql-types.md', code: 'types', title: 'GraphQL types', group: 'API reference' },
  { file: 'reference/alerts.md', code: 'alerts', title: 'Live alerts', group: 'API reference' },
  { file: 'reference/events-api.md', code: 'events', title: 'Events API', group: 'API reference' },
  { file: 'reference/webhooks.md', code: 'hooks', title: 'Webhooks', group: 'API reference' },
  { file: 'reference/errors-and-limits.md', code: 'errors', title: 'Errors and limits', group: 'API reference' },
  { file: 'examples/README.md', code: 'examples', title: 'Examples', group: 'Examples' },
  { file: 'examples/ticket-desk/README.md', code: 'desk', title: 'Ticket desk demo', group: 'Examples' },
  { file: 'CHANGELOG.md', code: 'log', title: 'Changelog', group: 'Changelog' }
];

const pageByFile = new Map(PAGES.map((page) => [page.file, page]));

function formatDate(date) {
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * `marked` HTML-escapes punctuation in heading text (an apostrophe comes back
 * as the literal string `&#39;`). GitHub slugs the decoded text. Decoding
 * before slugging keeps ids aligned with the anchors already used in the
 * markdown. Same treatment as the tracking API pack.
 *
 * @param {string} text
 * @returns {string}
 */
function decodeEntities(text) {
  return text
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function addHeadingIds(html, code) {
  const slugger = new GithubSlugger();
  return html.replace(/<(h[1-4])>([\s\S]*?)<\/\1>/g, (match, tag, inner) => {
    const text = decodeEntities(inner.replace(/<[^>]+>/g, ''));
    const id = `${code}-${slugger.slug(text)}`;
    return `<${tag} id="${id}">${inner}</${tag}>`;
  });
}

/**
 * Resolve a markdown link against the page it appears on. Links to other
 * pages in this PDF become anchors in the merged document. Links to files
 * that are not pages (programs, sample events) are marked for removal: a
 * static PDF cannot open them, and the visible text stays.
 *
 * @param {string} html
 * @param {string} sourceFile
 * @param {string} code
 * @returns {string}
 */
function rewriteLinks(html, sourceFile, code) {
  return html.replace(/<a href="([^"]*)">/g, (match, rawHref) => {
    const href = decodeEntities(rawHref);
    if (/^(https?:|mailto:)/i.test(href)) return match;

    let resolved;
    try {
      resolved = new URL(href, `https://docs.local/${sourceFile}`);
    } catch {
      return `<a href="#" class="no-link" data-original-href="${escapeHtml(href)}">`;
    }
    if (resolved.origin !== 'https://docs.local') return match;

    const pathname = path.posix.normalize(decodeURIComponent(resolved.pathname.replace(/^\//, '')));
    const fragment = resolved.hash ? decodeURIComponent(resolved.hash.slice(1)) : '';
    const samePage = pathname === sourceFile || pathname === '.';

    if (samePage) {
      const anchor = fragment ? `${code}-${fragment}` : `page-${code}`;
      return `<a href="#${anchor}">`;
    }

    if (pathname === 'pdf/journey-alerts-client-api.pdf') {
      return '<a href="#cover">';
    }
    const target = pageByFile.get(pathname);
    if (!target) {
      return `<a href="#" class="no-link" data-original-href="${escapeHtml(href)}">`;
    }
    const anchor = fragment ? `${target.code}-${fragment}` : `page-${target.code}`;
    return `<a href="#${anchor}">`;
  });
}

function stripNoLinkAnchors(html) {
  return html.replace(/<a href="#" class="no-link"[^>]*>([\s\S]*?)<\/a>/g, '$1');
}

function rewriteImages(html, sourceFile) {
  return html.replace(/<img\b([^>]*?)>/g, (tag, attrs) => {
    return tag.replace(/\bsrc="([^"]*)"/, (srcMatch, src) => {
      if (/^(https?:|data:)/i.test(src) || src.startsWith('assets/')) return srcMatch;
      const absolute = path.posix.normalize(path.posix.join(path.posix.dirname(sourceFile), src));
      const fromPdf = path.posix.relative('pdf', absolute);
      return `src="${fromPdf}"`;
    });
  });
}

/**
 * GitHub alert syntax (`> [!NOTE]`) is kept as a blockquote by marked, with
 * the label still in the first paragraph and the rest already rendered
 * (links, code, bold). Turn that into a labelled callout.
 *
 * @param {string} html
 * @returns {string}
 */
function renderAlerts(html) {
  return html.replace(/<blockquote>([\s\S]*?)<\/blockquote>/g, (full, inner) => {
    const open = inner.match(/^\s*<p>\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(?:<br\s*\/?>\s*)?/);
    if (!open) return full;
    const kind = open[1].toLowerCase();
    const label = open[1].charAt(0) + open[1].slice(1).toLowerCase();
    let rest = inner.slice(open[0].length);
    if (rest.startsWith('</p>')) rest = rest.slice(4);
    else rest = `<p>${rest}`;
    return `<div class="callout callout-${kind}"><div class="callout-label">${label}</div>${rest}</div>`;
  });
}

/**
 * Mermaid sources are lifted out before `marked` runs. A `<div>` in the
 * markdown is an HTML block that ends at the first blank line, so a diagram
 * with a blank line would be split and the remainder parsed as Markdown.
 * A placeholder paragraph is put back as a div only after Markdown rendering.
 */
const diagrams = [];

function extractMermaid(markdown) {
  return markdown.replace(/```mermaid\r?\n([\s\S]*?)```/g, (match, source) => {
    const index = diagrams.length;
    diagrams.push(source.replace(/^\n/, '').replace(/\s+$/, ''));
    return `\n\nMERMAIDBLOCK${index}END\n\n`;
  });
}

function insertMermaid(html) {
  return html.replace(/<p>MERMAIDBLOCK(\d+)END<\/p>/g, (match, index) => {
    const id = `diagram-${Number(index) + 1}`;
    // A left-to-right row of boxes becomes too small to read on an A4 page.
    // Drawing the same diagram downward keeps every label at a readable size.
    const source = diagrams[Number(index)].replace(/^flowchart LR\b/, 'flowchart TD');
    return `<div class="mermaid" id="${id}" data-source="${encodeURIComponent(source)}">\n${source}\n</div>`;
  });
}

function renderPage(page) {
  const markdown = readFileSync(path.join(root, page.file), 'utf8');
  let html = marked.parse(extractMermaid(markdown));
  html = addHeadingIds(html, page.code);
  html = rewriteLinks(html, page.file, page.code);
  html = stripNoLinkAnchors(html);
  html = rewriteImages(html, page.file);
  html = renderAlerts(html);
  html = insertMermaid(html);
  return html;
}

function tableOfContents() {
  const groups = [];
  for (const page of PAGES) {
    const last = groups[groups.length - 1];
    if (!last || last.name !== page.group) groups.push({ name: page.group, pages: [page] });
    else last.pages.push(page);
  }
  return groups.map((group) => {
    const items = group.pages
      .map((page) => `<li><a href="#page-${page.code}">${escapeHtml(page.title)}</a></li>`)
      .join('\n');
    if (group.pages.length === 1 && group.pages[0].title === group.name) {
      return `<ol class="toc-single">\n${items}\n</ol>`;
    }
    return `<h2>${escapeHtml(group.name)}</h2>\n<ol>\n${items}\n</ol>`;
  }).join('\n');
}

function findMermaidBundle() {
  const candidates = [
    'mermaid/dist/mermaid.min.js',
    'mermaid/dist/mermaid.js'
  ];
  for (const candidate of candidates) {
    try {
      return require.resolve(candidate);
    } catch {
      // try the next filename
    }
  }
  throw new Error('Could not find mermaid/dist/mermaid.min.js. Run npm install at the repository root.');
}

function buildHtml(date) {
  const sections = PAGES.map((page) => `
    <section class="doc-page" id="page-${page.code}">
      ${renderPage(page)}
    </section>`).join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Journey Alerts Client API — Documentation</title>
<style>
  *, *::before, *::after { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }

  body {
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
    font-size: 13px;
    line-height: 1.6;
    color: #1a1a2e;
  }

  .page-content {
    max-width: 720px;
    margin: 0 auto;
    padding: 0 40px 40px;
  }

  .cover {
    height: 250mm;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    text-align: center;
    page-break-after: always;
    break-after: page;
    padding: 0 40px;
  }
  .cover img.logo { max-width: 280px; margin-bottom: 48px; }
  .cover h1 { font-size: 30px; font-weight: 700; color: #1a1a2e; margin: 0 0 12px; padding: 0; border: none; }
  .cover .cover-subtitle { font-size: 15px; color: #555; margin-bottom: 56px; }
  .cover .cover-meta {
    font-size: 12.5px;
    color: #777;
    border-top: 1px solid #ddd;
    padding-top: 20px;
    width: 320px;
  }
  .cover .cover-meta div { margin-bottom: 4px; }
  .cover .cover-meta strong { color: #333; }

  .toc-page { page-break-after: always; break-after: page; padding-top: 60px; }
  .toc-page h1 { font-size: 20px; color: #4c2f77; border-bottom: 3px solid #4c2f77; padding-bottom: 10px; margin-bottom: 20px; }
  .toc-page h2 { font-size: 14px; margin: 18px 0 8px; border-bottom: none; color: #4c2f77; }
  .toc-page ol { list-style: none; margin: 0 0 8px; padding: 0; }
  .toc-page li { margin-bottom: 8px; font-size: 14px; }
  .toc-page li a { color: #1a1a2e; text-decoration: none; }

  .doc-page { page-break-before: always; break-before: page; padding-top: 40px; }
  .doc-page:first-of-type { page-break-before: auto; break-before: auto; }

  h1 { font-size: 22px; font-weight: 700; color: #4c2f77; margin: 0 0 20px; padding-bottom: 10px; border-bottom: 3px solid #4c2f77; break-after: avoid; }
  h2 { font-size: 16px; font-weight: 700; color: #1a1a2e; margin: 28px 0 10px; padding-bottom: 4px; border-bottom: 1px solid #e0e0e0; break-after: avoid; }
  h3 { font-size: 13px; font-weight: 700; color: #333; margin: 18px 0 6px; break-after: avoid; }
  h4 { font-size: 12px; font-weight: 700; color: #444; margin: 14px 0 4px; break-after: avoid; }

  p { margin: 0 0 10px; }
  ul, ol { margin: 6px 0 12px 22px; }
  li { margin-bottom: 4px; }
  strong { font-weight: 700; }
  hr { border: none; border-top: 1px solid #e5e5e5; margin: 22px 0; }

  a { color: #6941c6; word-break: break-word; }

  table { width: 100%; border-collapse: collapse; margin: 10px 0 16px; font-size: 11.5px; }
  th { background: #f4f0fb; text-align: left; padding: 6px 10px; font-weight: 600; border: 1px solid #ddd; }
  td { padding: 6px 10px; border: 1px solid #ddd; vertical-align: top; }
  td, th { overflow-wrap: break-word; }
  td code, th code, pre, pre code { overflow-wrap: anywhere; }
  tr { break-inside: avoid; }
  td code, th code { background: none; color: #6941c6; }

  code { font-family: 'Consolas', 'Courier New', monospace; font-size: 11px; background: #f3f1f8; padding: 1px 4px; border-radius: 3px; }

  pre {
    background: #1e1e2e;
    color: #cdd6f4;
    border-radius: 6px;
    padding: 12px 14px;
    font-size: 10px;
    line-height: 1.5;
    overflow-x: auto;
    margin: 8px 0 14px;
    white-space: pre-wrap;
    word-break: break-word;
  }
  pre code { background: none; color: inherit; padding: 0; font-size: inherit; }

  blockquote { border-left: 4px solid #d8cdf0; margin: 10px 0; padding: 4px 14px; color: #555; background: #faf9fc; }

  .callout {
    border-left: 4px solid #6941c6;
    background: #faf9fc;
    margin: 10px 0 14px;
    padding: 8px 14px 2px;
    break-inside: avoid;
  }
  .callout-label {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    margin-bottom: 4px;
  }
  .callout-note { border-color: #6941c6; }
  .callout-note .callout-label { color: #6941c6; }
  .callout-tip { border-color: #067647; }
  .callout-tip .callout-label { color: #067647; }
  .callout-important { border-color: #4c2f77; }
  .callout-important .callout-label { color: #4c2f77; }
  .callout-warning { border-color: #b54708; background: #fffcf5; }
  .callout-warning .callout-label { color: #b54708; }
  .callout-caution { border-color: #b42318; background: #fffbfa; }
  .callout-caution .callout-label { color: #b42318; }

  .page-content img { max-width: 100%; height: auto; }

  .mermaid { margin: 12px 0 16px; text-align: center; }
  .mermaid svg { max-width: 100%; height: auto; }

  @media print {
    .cover, .toc-page { page-break-after: always; }
  }
</style>
</head>
<body>

  <div class="cover" id="cover">
    <img class="logo" src="assets/journey-alerts-logo.png" alt="Journey Alerts" />
    <h1>Journey Alerts Client API</h1>
    <div class="cover-subtitle">Documentation</div>
    <div class="cover-meta">
      <div><strong>Date</strong> ${escapeHtml(date)}</div>
      <div><strong>Owner</strong> Journey Alerts Ltd</div>
      <div><strong>Changes</strong> Recorded by date</div>
    </div>
  </div>

  <div class="page-content toc-page" id="contents">
    <h1>Contents</h1>
    ${tableOfContents()}
  </div>

  <div class="page-content">
${sections}
  </div>

</body>
</html>
`;
}

function reportBrokenAnchors(html) {
  const ids = new Set();
  for (const match of html.matchAll(/\sid="([^"]+)"/g)) ids.add(match[1]);
  const missing = [];
  for (const match of html.matchAll(/<a href="#([^"]+)"/g)) {
    if (!ids.has(match[1])) missing.push(match[1]);
  }
  const unique = [...new Set(missing)];
  if (unique.length === 0) {
    console.log('internal links: all resolved');
    return;
  }
  console.log(`internal links: ${unique.length} unresolved`);
  for (const id of unique.slice(0, 30)) console.log('  missing #' + id);
}

function spliceDiagrams(html, diagrams) {
  let next = html;
  for (const diagram of diagrams) {
    const pattern = new RegExp(`<div class="mermaid" id="${diagram.id}" data-source="[^"]*">[\\s\\S]*?</div>`);
    if (!pattern.test(next)) {
      throw new Error(`Could not replace diagram ${diagram.id} in the print HTML`);
    }
    next = next.replace(pattern, () => diagram.html);
  }
  return next;
}

async function renderDiagramsAndPrint(html, date) {
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
  });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(180000);
    await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load' });

    if (diagrams.length > 0) {
      await page.addScriptTag({ path: findMermaidBundle() });
      const result = await page.evaluate(async () => {
        const api = window.mermaid;
        if (!api) return { error: 'mermaid did not attach to window' };
        api.initialize({
          startOnLoad: false,
          securityLevel: 'loose',
          deterministicIds: true,
          deterministicIDSeed: 'journey-alerts-client-api',
          theme: 'base',
          themeVariables: {
            fontFamily: "'Segoe UI', system-ui, sans-serif",
            primaryColor: '#f4f0fb',
            primaryTextColor: '#1a1a2e',
            primaryBorderColor: '#4c2f77',
            lineColor: '#4c2f77',
            secondaryColor: '#faf9fc',
            tertiaryColor: '#ffffff',
            noteBkgColor: '#f4f0fb',
            noteTextColor: '#1a1a2e',
            noteBorderColor: '#d8cdf0',
            actorBkg: '#f4f0fb',
            actorBorder: '#4c2f77',
            actorTextColor: '#1a1a2e',
            signalColor: '#4c2f77',
            signalTextColor: '#1a1a2e'
          }
        });
        try {
          await api.run({ querySelector: '.mermaid' });
        } catch (err) {
          return { error: String(err && err.message ? err.message : err) };
        }
        const drawn = [...document.querySelectorAll('.mermaid')];
        const failed = drawn
          .filter((el) => {
            const svg = el.querySelector('svg');
            if (!svg || !svg.getAttribute('viewBox')) return true;
            return !svg.querySelector('rect, text, foreignObject, polygon, circle, ellipse, path');
          })
          .map((el) => el.id);
        return {
          failed,
          diagrams: drawn.map((el) => ({ id: el.id, html: el.outerHTML }))
        };
      });
      if (result.error) throw new Error(`Mermaid failed: ${result.error}`);
      if (result.failed.length > 0) {
        throw new Error(`Mermaid did not draw: ${result.failed.join(', ')}`);
      }
      html = spliceDiagrams(html, result.diagrams);
      writeFileSync(htmlPath, html, 'utf8');
      console.log('drew', result.diagrams.length, 'diagrams');
    }

    await page.pdf({
      path: pdfPath,
      format: 'A4',
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: '<span></span>',
      footerTemplate: `<div style="width:100%; font-size:9px; color:#777; text-align:center; font-family: 'Segoe UI', sans-serif; padding: 0 12mm;">Journey Alerts Client API · ${escapeHtml(date)} · <span class="pageNumber"></span> of <span class="totalPages"></span></div>`,
      margin: { top: '16mm', bottom: '18mm', left: '15mm', right: '15mm' }
    });
  } finally {
    await browser.close();
  }
}

const date = formatDate(new Date());
mkdirSync(path.join(outDir, 'assets'), { recursive: true });
if (!existsSync(path.join(outDir, 'assets', 'journey-alerts-logo.png'))) {
  throw new Error('Missing pdf/assets/journey-alerts-logo.png');
}

let html = buildHtml(date);
if (html.includes('[!NOTE]') || html.includes('[!IMPORTANT]') || html.includes('[!WARNING]') || html.includes('[!TIP]') || html.includes('[!CAUTION]')) {
  throw new Error('A GitHub alert was left unrendered. Check renderAlerts.');
}
if (html.includes('MERMAIDBLOCK') || (html.match(/class="mermaid"/g) || []).length !== diagrams.length) {
  throw new Error(`Expected ${diagrams.length} diagrams in the print HTML.`);
}
writeFileSync(htmlPath, html, 'utf8');
reportBrokenAnchors(html);
console.log('wrote', htmlPath);

await renderDiagramsAndPrint(html, date);
console.log('wrote', pdfPath);
