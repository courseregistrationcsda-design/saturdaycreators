import { chromium } from 'playwright';

const BASE = process.env.AUDIT_URL || 'https://saturdaycreators.vercel.app';

const VIEWPORTS = [
  { name: 'mobile-390x844', width: 390, height: 844, isMobile: true },
  { name: 'tablet-768x1024', width: 768, height: 1024, isMobile: true },
  { name: 'desktop-1440x900', width: 1440, height: 900, isMobile: false }
];

const PROSE = 'p, li, td, th, .footnote, .qi__fine, .qi__done-note, .qi__inline-cta, .field__hint';

const browser = await chromium.launch();
const report = [];
let failures = 0;

for (const vp of VIEWPORTS) {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    isMobile: vp.isMobile,
    hasTouch: vp.isMobile
  });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on('pageerror', (e) => consoleErrors.push(String(e.message)));
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });

  await page.route('**/api/quick-inquiry', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, reference: 'SC-2027-AUDIT01', delivered: true })
    })
  );

  await page.goto(BASE, { waitUntil: 'networkidle' });

  const shell = await page.evaluate((prose) => {
    const doc = document.documentElement;
    const small = [];
    document.querySelectorAll('a, button, input, select, textarea').forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      if (el.closest(prose)) return;
      if (rect.height < 44) {
        small.push({
          tag: el.tagName.toLowerCase(),
          id: el.id || el.name || '',
          text: (el.innerText || el.placeholder || '').replace(/\s+/g, ' ').slice(0, 28),
          h: Math.round(rect.height)
        });
      }
    });

    const sub16 = [];
    document.querySelectorAll('input, select, textarea').forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const fs = parseFloat(getComputedStyle(el).fontSize);
      if (fs < 16) sub16.push({ id: el.id || el.name, fontSize: fs });
    });

    return {
      horizontalOverflow: doc.scrollWidth - doc.clientWidth,
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
      smallTargets: small.slice(0, 8),
      smallTargetCount: small.length,
      sub16Inputs: sub16,
      visibleH1: Array.from(document.querySelectorAll('h1')).filter((h) => h.offsetParent !== null).length,
      topUtilityVisible: (() => {
        const el = document.getElementById('quickInquiryPill');
        return !!el && el.offsetParent !== null;
      })(),
      fabVisible: (() => {
        const el = document.getElementById('quickInquiryFab');
        return !!el && el.offsetParent !== null;
      })(),
      frameWidth: (() => {
        const el = document.getElementById('phone');
        return el ? Math.round(el.getBoundingClientRect().width) : 0;
      })(),
      heroBadge: (() => {
        const el = document.querySelector('.hero__badge');
        return !!el && el.offsetParent !== null;
      })(),
      glideWidth: (() => {
        const el = document.querySelector('.qi__glide');
        return el ? el.getBoundingClientRect().width : 0;
      })()
    };
  }, PROSE);

  const trigger = page.locator(vp.width >= 768 ? '#quickInquiryPill' : '#quickInquiryFab');
  const modal = { opened: false, channels: [], validation: null, reference: '', cta: '', escapeCloses: false, tapFloor: null, inputFloor: null };

  if (await trigger.isVisible()) {
    await trigger.click();
    await page.waitForSelector('#quickInquiry:not([hidden])');
    modal.opened = true;

    modal.channels = await page.evaluate(async () => {
      const seen = [];
      const tabs = Array.from(document.querySelectorAll('.qi__tab'));
      for (const tab of tabs) {
        tab.click();
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const panel = document.querySelector('.qi__panel:not([hidden])');
        const inputs = Array.from(panel.querySelectorAll('input, select, textarea'));
        const glide = document.querySelector('.qi__glide');
        seen.push({
          channel: tab.dataset.qiTab,
          visible: !!panel,
          fields: inputs.filter((i) => i.type !== 'hidden').map((i) => i.name),
          minFieldHeight: Math.min(...inputs.map((i) => Math.round(i.getBoundingClientRect().height))),
          minFont: Math.min(...inputs.map((i) => parseFloat(getComputedStyle(i).fontSize))),
          glideWidth: Math.round(glide.getBoundingClientRect().width),
          glideTransform: glide.style.transform
        });
      }
      return seen;
    });

    modal.tapFloor = await page.$$eval('.qi__tabs .qi__tab, #qiSubmit, .qi__close', (els) =>
      Math.min(...els.map((e) => Math.round(e.getBoundingClientRect().height)))
    );
    modal.inputFloor = await page.$$eval('#quickInquiry input, #quickInquiry textarea', (els) =>
      Math.min(
        ...els
          .filter((e) => !e.closest('.honeypot'))
          .map((e) => parseFloat(getComputedStyle(e).fontSize))
      )
    );

    await page.click('#qiSubmit');
    modal.validation = await page.evaluate(() => ({
      state: document.getElementById('quickInquiry').dataset.state,
      alert: (document.getElementById('qiAlert') || {}).textContent || '',
      busy: document.getElementById('qiSubmit').getAttribute('aria-busy')
    }));

    await page.fill('#qi-panel-call [name="name"]', 'Auditor Persona');
    await page.fill('#qi-panel-call [name="phone"]', '0956 123 4567');
    await page.fill('#qi-panel-call [name="question"]', 'Playwright probe — is Term 2 open to Grade 5?');
    await page.click('#qiSubmit');
    await page.waitForSelector('#qiDone:not([hidden])');
    modal.reference = await page.textContent('#qiRef');
    modal.cta = await page.getAttribute('#qiCta', 'href');
    modal.doneState = await page.getAttribute('#quickInquiry', 'data-state');
    modal.escapeCloses = await page.evaluate(() => {
      const el = document.getElementById('quickInquiry');
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      return el.hidden === true;
    });
  }

  await page.screenshot({ path: `proof-${vp.name}.png`, fullPage: false });

  const overflow = shell.horizontalOverflow > 0;
  if (overflow || shell.visibleH1 !== 1 || shell.sub16Inputs.length || shell.smallTargetCount || consoleErrors.length) failures += 1;

  report.push({ viewport: vp.name, ...shell, modal, consoleErrors });
  await context.close();
}

await browser.close();

console.log(JSON.stringify(report, null, 2));
console.log(failures ? `\n${failures} viewport(s) flagged issues.` : '\nAll three viewports clean.');
process.exit(failures ? 1 : 0);
