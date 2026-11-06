import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

/**
 * Builds the pictures of Khai on the site.
 *
 * The hero portrait is a 4:5 crop of `assets/portrait/me.jpg`, the frame the
 * hero shows. The site mark (header logo, favicon, touch icon) is the same
 * face in all three, so they come from one square crop of the older
 * `legacy/assets/img/1.png`, kept on purpose: the mark is the site's
 * recognisable icon, and it is a head and shoulders because a full portrait
 * reads as a smudge at 28px.
 *
 * The favicon is masked to a circle so the tab shows a face, not a face in a
 * box; the Apple touch icon stays square because iOS masks it itself.
 */
const PORTRAIT_SRC = 'assets/portrait/me.jpg';
/** 4:5, centred on him, from just above the head to the hands. */
const PORTRAIT = { left: 58, top: 120, width: 860, height: 1075 };
const MARK_SRC = 'legacy/assets/img/1.png';
const MARK = { left: 199, top: 40, width: 220, height: 220 };

/** Circular alpha mask at `size`, as an SVG buffer. */
const circle = (size) =>
  Buffer.from(
    `<svg width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="#fff"/></svg>`,
  );

await mkdir('public/img', { recursive: true });

const portrait = sharp(PORTRAIT_SRC).extract(PORTRAIT).resize(800, 1000);
await portrait.clone().avif({ quality: 62, effort: 6 }).toFile('public/img/portrait.avif');
await portrait.clone().webp({ quality: 80 }).toFile('public/img/portrait.webp');

const square = sharp(MARK_SRC).extract(MARK);

// The header mark is drawn inside a rounded frame by CSS, so it ships square.
await square
  .clone()
  .resize(512, 512)
  .avif({ quality: 70, effort: 6 })
  .toFile('public/img/avatar.avif');
await square.clone().resize(512, 512).webp({ quality: 82 }).toFile('public/img/avatar.webp');

// Next's file conventions: app/icon.png and app/apple-icon.png.
await square
  .clone()
  .resize(256, 256)
  .composite([{ input: circle(256), blend: 'dest-in' }])
  .png()
  .toFile('app/icon.png');

await square
  .clone()
  .resize(180, 180)
  .flatten({ background: '#0e0d14' })
  .png()
  .toFile('app/apple-icon.png');

console.log(
  'portrait: public/img/portrait.{avif,webp}; mark: public/img/avatar.{avif,webp}, app/icon.png, app/apple-icon.png',
);
