#!/usr/bin/env node
/*
  Turns the folders inside ./work into the site's menu.

    work/
      01_First Project/     <- folder name becomes the dropdown entry ("First Project")
        00.md               <- a text slide, written in Markdown
        01.jpg              <- numbers set the order of the slides
        02.jpg
      Another Project/      <- no "NN_" prefix: sorted alphabetically after numbered ones

  Run:  node build.js
  Writes manifest.js and manifest.json next to index.html. No dependencies.
*/
const fs = require("fs");
const path = require("path");

const ROOT = __dirname;
const WORK = "work";
const EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif", ".svg"]);
const TEXT_EXTENSIONS = new Set([".md", ".markdown", ".txt"]);

/* ---------- Markdown -> HTML (the everyday subset) ----------
   Headings (#), paragraphs, line breaks, **bold**, *italic*, `code`, [links](url),
   bare web addresses, - bullet and 1. numbered lists, > quotes and --- rules.
   Anything else, including raw HTML, is shown as plain text. */

function escapeHtml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function safeUrl(url) {
  return /^(https?:|mailto:|tel:|#|\/|\.)/i.test(url) || !/^[a-z][a-z0-9+.-]*:/i.test(url);
}

function inline(text) {
  const codes = [];
  let s = text.replace(/`([^`]+)`/g, (_, code) => {
    codes.push(code);
    return "\u0000" + (codes.length - 1) + "\u0000";
  });
  s = escapeHtml(s);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) =>
    safeUrl(url) ? `<a href="${url}">${label}</a>` : label);
  s = s.replace(/&lt;(https?:\/\/[^\s&]+)&gt;/g, '<a href="$1">$1</a>');
  s = s.replace(/(^|[\s(])(https?:\/\/[^\s<]*[^\s<.,;:!?)])/g, '$1<a href="$2">$2</a>');
  s = s.replace(/\*\*([^*]+)\*\*|__([^_]+)__/g, (_, a, b) => `<strong>${a || b}</strong>`);
  s = s.replace(/\*([^*\s][^*]*)\*|(?<![A-Za-z0-9])_([^_\s][^_]*)_(?![A-Za-z0-9])/g,
    (_, a, b) => `<em>${a || b}</em>`);
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${escapeHtml(codes[Number(i)])}</code>`);
}

function markdownToHtml(source) {
  const out = [];
  let para = [];
  let quote = [];
  let list = null;

  const flushPara = () => {
    if (para.length) out.push("<p>" + para.map(inline).join("<br>") + "</p>");
    para = [];
  };
  const flushQuote = () => {
    if (quote.length) out.push("<blockquote><p>" + quote.map(inline).join("<br>") + "</p></blockquote>");
    quote = [];
  };
  const flushList = () => {
    if (list) out.push(`<${list.type}>` + list.items.map((i) => "<li>" + inline(i) + "</li>").join("") + `</${list.type}>`);
    list = null;
  };
  const flushAll = () => { flushPara(); flushQuote(); flushList(); };
  const addToList = (type, text) => {
    flushPara(); flushQuote();
    if (!list || list.type !== type) { flushList(); list = { type, items: [] }; }
    list.items.push(text);
  };

  for (const raw of source.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.replace(/\s+$/, "");
    let m;
    if (!line.trim()) { flushAll(); continue; }
    if ((m = line.match(/^(#{1,6})\s+(.*?)\s*#*$/))) {
      flushAll();
      out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`);
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { flushAll(); out.push("<hr>"); continue; }
    if ((m = line.match(/^\s*[-*+]\s+(.*)$/))) { addToList("ul", m[1]); continue; }
    if ((m = line.match(/^\s*\d+[.)]\s+(.*)$/))) { addToList("ol", m[1]); continue; }
    if ((m = line.match(/^\s*>\s?(.*)$/))) { flushPara(); flushList(); quote.push(m[1]); continue; }
    if (list && /^\s{2,}\S/.test(raw)) { list.items[list.items.length - 1] += " " + line.trim(); continue; }
    flushQuote(); flushList();
    para.push(line.trim()); // a single line break in the file is a line break on the page
  }
  flushAll();
  return out.join("\n");
}

function textToHtml(file) {
  return markdownToHtml(fs.readFileSync(file, "utf8").replace(/^﻿/, ""));
}
const natural = new Intl.Collator("en", { numeric: true, sensitivity: "base" }).compare;

/* ---------- image dimensions (so the page can lay out before images load) ---------- */

function exifOrientation(b, start, end) {
  if (start + 8 > end) return 1;
  const le = b.toString("latin1", start, start + 2) === "II";
  const u16 = (o) => (le ? b.readUInt16LE(o) : b.readUInt16BE(o));
  const u32 = (o) => (le ? b.readUInt32LE(o) : b.readUInt32BE(o));
  if (u16(start + 2) !== 42) return 1;
  const ifd = start + u32(start + 4);
  if (ifd + 2 > end) return 1;
  const count = u16(ifd);
  for (let i = 0; i < count; i++) {
    const entry = ifd + 2 + i * 12;
    if (entry + 12 > end) break;
    if (u16(entry) === 0x0112) return u16(entry + 8);
  }
  return 1;
}

function jpegSize(b) {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  let o = 2;
  let orientation = 1;
  while (o + 9 < b.length) {
    if (b[o] !== 0xff) { o++; continue; }
    const marker = b[o + 1];
    if (marker === 0xff) { o++; continue; }
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { o += 2; continue; }
    const len = b.readUInt16BE(o + 2);
    if (marker === 0xe1 && b.toString("latin1", o + 4, o + 10) === "Exif\0\0") {
      orientation = exifOrientation(b, o + 10, Math.min(b.length, o + 2 + len));
    }
    const isFrame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isFrame) {
      let h = b.readUInt16BE(o + 5);
      let w = b.readUInt16BE(o + 7);
      if (orientation >= 5 && orientation <= 8) [w, h] = [h, w]; // rotated on its side
      return { w, h };
    }
    if (marker === 0xda) break;
    o += 2 + len;
  }
  return null;
}

function pngSize(b) {
  if (b.length < 24 || b.toString("latin1", 1, 4) !== "PNG") return null;
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

function gifSize(b) {
  if (b.length < 10 || b.toString("latin1", 0, 3) !== "GIF") return null;
  return { w: b.readUInt16LE(6), h: b.readUInt16LE(8) };
}

function webpSize(b) {
  if (b.length < 30 || b.toString("latin1", 0, 4) !== "RIFF" || b.toString("latin1", 8, 12) !== "WEBP") return null;
  const kind = b.toString("latin1", 12, 16);
  if (kind === "VP8 ") return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
  if (kind === "VP8L") {
    return {
      w: 1 + (((b[22] & 0x3f) << 8) | b[21]),
      h: 1 + (((b[24] & 0x0f) << 10) | (b[23] << 2) | ((b[22] & 0xc0) >> 6)),
    };
  }
  if (kind === "VP8X") return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
  return null;
}

function imageSize(file) {
  try {
    const b = fs.readFileSync(file);
    const ext = path.extname(file).toLowerCase();
    const size =
      ext === ".png" ? pngSize(b) :
      ext === ".gif" ? gifSize(b) :
      ext === ".webp" ? webpSize(b) :
      ext === ".jpg" || ext === ".jpeg" ? jpegSize(b) : null;
    return size && size.w > 0 && size.h > 0 ? size : null;
  } catch (err) {
    return null;
  }
}

/* ---------- folders -> projects ---------- */

function labelFor(folder) {
  // "01_First Project" -> "First Project". Only a number followed by an underscore is
  // treated as an ordering prefix, so "360 Films" or "2024 Showreel" keep their numbers.
  return folder.replace(/^\d+_\s*/, "").trim() || folder;
}

function slugFor(label, taken) {
  const base =
    label.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "project";
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = base + "-" + n;
  taken.add(slug);
  return slug;
}

function urlFor(...parts) {
  return parts.map(encodeURIComponent).join("/");
}

function build() {
  const workDir = path.join(ROOT, WORK);
  const projects = [];
  const taken = new Set();

  const folders = fs.existsSync(workDir)
    ? fs.readdirSync(workDir, { withFileTypes: true })
        .filter((d) => d.isDirectory() && !d.name.startsWith("."))
        .map((d) => d.name)
        .sort(natural)
    : [];

  for (const folder of folders) {
    const files = fs.readdirSync(path.join(workDir, folder), { withFileTypes: true })
      .filter((f) => {
        if (!f.isFile() || f.name.startsWith(".")) return false;
        const ext = path.extname(f.name).toLowerCase();
        return EXTENSIONS.has(ext) || TEXT_EXTENSIONS.has(ext);
      })
      .map((f) => f.name)
      .sort(natural);

    // Images and text files share one numbered sequence, so 00.md comes before 01.jpg.
    const items = [];
    for (const file of files) {
      const full = path.join(workDir, folder, file);
      if (TEXT_EXTENSIONS.has(path.extname(file).toLowerCase())) {
        const html = textToHtml(full);
        if (html) items.push({ type: "text", html });
        continue;
      }
      const size = imageSize(full);
      const image = { type: "image", src: urlFor(WORK, folder, file) };
      if (size) { image.w = size.w; image.h = size.h; }
      items.push(image);
    }

    if (!items.length) {
      console.log(`  skipped  ${folder} (nothing to show)`);
      continue;
    }

    const name = labelFor(folder);
    const texts = items.filter((it) => it.type === "text").length;
    projects.push({ name, slug: slugFor(name, taken), items });
    console.log(`  ${String(items.length - texts).padStart(3)} images, ${texts} text  ${name}`);
  }

  const json = JSON.stringify(projects, null, 1);
  fs.writeFileSync(path.join(ROOT, "manifest.json"), json + "\n");
  fs.writeFileSync(path.join(ROOT, "manifest.js"), "window.PORTFOLIO = " + json + ";\n");
  console.log(`${projects.length} project${projects.length === 1 ? "" : "s"} written to manifest.js`);
}

build();
