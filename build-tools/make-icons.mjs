// Creates Android launcher icons and the splash icon from icon-512.png.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const SOURCE = 'www/icon-512.png';
const RES = 'android/app/src/main/res';
const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };

// The adaptive icon background uses the colour of the top-left pixel of the icon.
const pixel = await sharp(SOURCE).ensureAlpha().extract({ left: 2, top: 2, width: 1, height: 1 }).raw().toBuffer();
const background = pixel[3] < 255
  ? { r: 255, g: 255, b: 255, alpha: 1 }
  : { r: pixel[0], g: pixel[1], b: pixel[2], alpha: 1 };
const hex = '#' + [background.r, background.g, background.b]
  .map(v => v.toString(16).padStart(2, '0')).join('');

const resized = size => sharp(SOURCE).resize(size, size, { fit: 'contain', background: CLEAR }).png().toBuffer();

async function centered(canvas, inner, fill, file) {
  await sharp({ create: { width: canvas, height: canvas, channels: 4, background: fill } })
    .composite([{ input: await resized(inner), gravity: 'centre' }])
    .png().toFile(file);
}

async function masked(size, svgShape) {
  const mask = Buffer.from(`<svg width="${size}" height="${size}">${svgShape}</svg>`);
  return sharp(await resized(size)).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
}

const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
for (const [name, scale] of Object.entries(densities)) {
  const dir = `${RES}/mipmap-${name}`;
  mkdirSync(dir, { recursive: true });
  const legacy = Math.round(48 * scale);
  const adaptive = Math.round(108 * scale);

  await sharp(await resized(legacy)).toFile(`${dir}/ic_launcher.png`);

  const circle = `<circle cx="${legacy / 2}" cy="${legacy / 2}" r="${legacy / 2}" fill="#fff"/>`;
  const roundBase = await sharp({ create: { width: legacy, height: legacy, channels: 4, background } })
    .composite([{ input: await resized(Math.round(legacy * 0.92)), gravity: 'centre' }]).png().toBuffer();
  await sharp(roundBase)
    .composite([{ input: Buffer.from(`<svg width="${legacy}" height="${legacy}">${circle}</svg>`), blend: 'dest-in' }])
    .png().toFile(`${dir}/ic_launcher_round.png`);

  await centered(adaptive, Math.round(adaptive * 0.62), CLEAR, `${dir}/ic_launcher_foreground.png`);
}

writeFileSync(`${RES}/values/ic_launcher_background.xml`,
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${hex}</color>\n</resources>\n`);

// Splash icon: rounded icon that fits inside Android's circular splash area.
const canvas = 1152;
const inner = 600;
mkdirSync(`${RES}/drawable-nodpi`, { recursive: true });
await sharp({ create: { width: canvas, height: canvas, channels: 4, background: CLEAR } })
  .composite([{ input: await masked(inner, `<rect width="${inner}" height="${inner}" rx="${Math.round(inner * 0.22)}" fill="#fff"/>`), gravity: 'centre' }])
  .png().toFile(`${RES}/drawable-nodpi/splash_icon.png`);

// Delete Capacitor's default splash pictures (they are no longer used).
for (const dir of readdirSync(RES)) {
  if (/^drawable(-(land|port)-.*)?$/.test(dir)) rmSync(`${RES}/${dir}/splash.png`, { force: true });
}
console.log('Icons created. Icon background colour:', hex);
