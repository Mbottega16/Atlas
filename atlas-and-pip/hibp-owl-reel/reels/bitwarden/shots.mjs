// Real bitwarden.com pages, desktop and phone size. Nothing is typed, saved or signed into.
import { chromium } from 'playwright-core';
const out = new URL('../../media/bitwarden/', import.meta.url).pathname;
const b = await chromium.launch({ channel: 'chrome', headless: true });
const desk = await b.newPage({ viewport: { width: 760, height: 900 }, deviceScaleFactor: 2, colorScheme: 'light' });
const phone = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
for (const [name, url] of [['home', 'https://bitwarden.com/'], ['pricing', 'https://bitwarden.com/pricing/'], ['generator', 'https://bitwarden.com/password-generator/']]) {
  for (const [p, pre] of [[desk, 'shot-'], [phone, 'm-']]) {
    await p.goto(url, { waitUntil: 'load', timeout: 60000 });
    await p.waitForTimeout(7000);
    // close a cookie banner if one covers the page (declining is the least data)
    for (const label of ['Reject All', 'Reject all', 'Decline', 'Necessary only']) { const btn = p.getByRole('button', { name: label }); if (await btn.count()) { await btn.first().click().catch(() => {}); await p.waitForTimeout(800); break; } }
    await p.screenshot({ path: `${out}${pre}${name}.png` });
    await p.screenshot({ path: `${out}${pre}${name}-full.png`, fullPage: true });
    console.log(pre + name, p.url(), await p.title());
  }
}
await b.close();
