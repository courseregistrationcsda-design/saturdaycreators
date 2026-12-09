'use strict';

/**
 * build-docs.js — turn TERMS.md and PRIVACY.md into pages the site can link.
 *
 * The markdown stays the single source. This renders it, and `npm run check`
 * re-renders it and compares bytes, so a page can never drift from the
 * document it came from — the same discipline §16 applies to the email
 * samples.
 *
 * Run:  node scripts/build-docs.js
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');

/* ── A renderer for the subset these two documents actually use ──────────
   Headings, paragraphs, blockquotes, tables, lists, rules, and inline
   bold / italic / code / links. Nothing more — if a document grows a
   feature this does not handle, the check will show it as a mismatch
   rather than silently dropping the markup. */

function esc(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function inline(s) {
  let t = esc(s);
  t = t.replace(/`([^`]+)`/g, '<code>$1</code>');
  t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  t = t.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');
  return t;
}

function renderTable(rows) {
  const cells = rows.map((r) =>
    r.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())
  );
  const head = cells[0];
  const body = cells.slice(2); // cells[1] is the --- separator
  const out = ['<table>', '<thead><tr>'];
  head.forEach((c) => out.push(`<th>${inline(c)}</th>`));
  out.push('</tr></thead>', '<tbody>');
  body.forEach((row) => {
    out.push('<tr>');
    row.forEach((c) => out.push(`<td>${inline(c)}</td>`));
    out.push('</tr>');
  });
  out.push('</tbody></table>');
  return out.join('\n');
}

function renderMarkdown(src) {
  const lines = src.split('\n');
  const out = [];
  let i = 0;
  let para = [];

  const flush = () => {
    if (para.length) {
      out.push(`<p>${inline(para.join(' '))}</p>`);
      para = [];
    }
  };

  while (i < lines.length) {
    const line = lines[i];

    /* fenced code */
    if (/^```/.test(line)) {
      flush();
      const buf = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`);
      continue;
    }

    /* horizontal rule */
    if (/^---+\s*$/.test(line)) {
      flush();
      out.push('<hr />');
      i++;
      continue;
    }

    /* table */
    if (/^\|/.test(line) && /^\|[\s:|-]+\|?\s*$/.test(lines[i + 1] || '')) {
      flush();
      const buf = [];
      while (i < lines.length && /^\|/.test(lines[i])) buf.push(lines[i++]);
      out.push(renderTable(buf));
      continue;
    }

    /* headings */
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      flush();
      const level = h[1].length;
      out.push(`<h${level}>${inline(h[2])}</h${level}>`);
      i++;
      continue;
    }

    /* blockquote — consecutive > lines become one quote */
    if (/^>\s?/.test(line)) {
      flush();
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        buf.push(lines[i].replace(/^>\s?/, ''));
        i++;
      }
      out.push(`<blockquote>${renderMarkdown(buf.join('\n'))}</blockquote>`);
      continue;
    }

    /* list */
    if (/^[-*]\s+/.test(line)) {
      flush();
      const items = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^[-*]\s+/, ''));
        i++;
      }
      out.push(`<ul>${items.map((x) => `<li>${inline(x)}</li>`).join('')}</ul>`);
      continue;
    }

    /* blank line ends a paragraph */
    if (!line.trim()) {
      flush();
      i++;
      continue;
    }

    para.push(line.trim());
    i++;
  }
  flush();
  return out.join('\n');
}

/* ── The page shell ────────────────────────────────────────────────────── */

const SHELL = (title, body) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)} · CSDA Creative Digital Arts Program</title>
<link rel="stylesheet" href="/assets/fonts/fonts.css" />
<style>
:root{--berry:#990340;--ink:#2b1622;--muted:#7b7270;--paper:#fffaf4;--line:#e9e0d4;--green:#025e46;}
*{box-sizing:border-box}
body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.65 Inter,system-ui,sans-serif;}
.wrap{max-width:46rem;margin:0 auto;padding:24px 20px 72px;}
.top{display:flex;align-items:center;gap:12px;padding:14px 0 22px;border-bottom:1px solid var(--line);margin-bottom:26px;}
.top a{color:var(--green);font-weight:700;text-decoration:none;font-size:14px;min-height:44px;display:inline-flex;align-items:center;}
.top a:hover{text-decoration:underline}
h1{font-family:Archivo,'Helvetica Neue',Arial,sans-serif;font-weight:800;font-size:29px;line-height:1.2;margin:0 0 6px;letter-spacing:-.015em}
h2{font-family:Archivo,sans-serif;font-size:19px;margin:34px 0 10px;letter-spacing:-.01em}
h3{font-family:Archivo,sans-serif;font-size:16px;margin:24px 0 8px}
p{margin:0 0 14px}
ul{margin:0 0 16px;padding-left:22px}
li{margin:0 0 7px}
strong{font-weight:700}
a{color:var(--green)}
blockquote{margin:18px 0;padding:14px 18px;background:#fff;border:1px solid var(--line);border-left:3px solid var(--berry);border-radius:10px}
blockquote p:last-child{margin-bottom:0}
table{width:100%;border-collapse:collapse;margin:16px 0 22px;font-size:15px}
th,td{text-align:left;padding:9px 10px;border-bottom:1px solid var(--line);vertical-align:top}
th{font-family:Archivo,sans-serif;font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)}
code{font:14px/1.5 ui-monospace,Menlo,monospace;background:#f4ede2;padding:1px 5px;border-radius:4px}
pre{background:#f4ede2;padding:14px 16px;border-radius:10px;overflow:auto;font-size:13.5px}
pre code{background:none;padding:0}
hr{border:0;border-top:1px solid var(--line);margin:30px 0}
.foot{margin-top:44px;padding-top:20px;border-top:1px solid var(--line);font-size:14px;color:var(--muted)}
.foot a{font-weight:600}
</style>
</head>
<body>
<div class="wrap">
  <div class="top">
    <a href="/">&larr; Back to enrollment</a>
    <a href="/help">Questions</a>
  </div>
  ${body}
  <div class="foot">
    Cordillera School of Digital Arts, Inc. · Baguio ·
    <a href="mailto:horizonenrollments.csda@gmail.com">horizonenrollments.csda@gmail.com</a> ·
    0925 787 4791
  </div>
</div>
</body>
</html>
`;

const DOCS = [
  { md: 'TERMS.md', html: 'terms.html', title: 'Terms of Use' },
  { md: 'PRIVACY.md', html: 'privacy.html', title: 'Privacy Statement' }
];

/** Render one document to its final HTML string. */
function render(doc) {
  const src = fs.readFileSync(path.join(ROOT, doc.md), 'utf8');
  /* The H1 in the markdown becomes the page title; the shell supplies the
     chrome, so the document's own top heading is kept as the page heading. */
  return SHELL(doc.title, renderMarkdown(src));
}

function build() {
  DOCS.forEach((doc) => {
    const out = path.join(ROOT, doc.html);
    fs.writeFileSync(out, render(doc));
    console.log(`  ${doc.md} → ${doc.html}`);
  });
}

module.exports = { render, DOCS };

if (require.main === module) {
  console.log('Rendering legal pages from their markdown source:');
  build();
  console.log('Done. npm run check re-renders these and compares bytes.');
}
