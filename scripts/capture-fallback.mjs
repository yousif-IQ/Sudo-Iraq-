/**
 * Renders the final hero frame (no UI) to the static fallback images used when WebGL is unavailable.
 * Captured at look 1.2 (LOOKS in post.js, 0–3): petrol has entered; the CSS grade layers carry the rest.
 * Needs the dev server running:  npm run dev  →  npm run fallback
 */
import { chromium } from 'playwright-core';
import sharp from 'sharp';

const BASE = process.env.HERO_URL || 'http://localhost:5173/';
const shots = [
  { file: 'hero.jpg', viewport: { width: 1920, height: 1080 }, scale: 1 },
  { file: 'hero-portrait.jpg', viewport: { width: 540, height: 960 }, scale: 2 },
];
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
for (const s of shots) {
  const page = await browser.newPage({ viewport: s.viewport, deviceScaleFactor: s.scale });
  await page.goto(`${BASE}?t=15&clean&q=high&look=1.2`);
  await page.waitForFunction(() => window.__hero, null, { timeout: 120000 });
  await page.waitForTimeout(1500);
  const png = await page.screenshot();
  await sharp(png).jpeg({ quality: 84, mozjpeg: true }).toFile(`public/assets/fallback/${s.file}`);
  console.log('wrote', s.file);
  await page.close();
}
await browser.close();
