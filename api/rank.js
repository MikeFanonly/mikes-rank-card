import { createCanvas, loadImage, GlobalFonts } from "@napi-rs/canvas";
import * as gifencNS from "gifenc";
import { writeFileSync, existsSync } from "node:fs";

const { GIFEncoder, quantize, applyPalette } = gifencNS.default?.GIFEncoder ? gifencNS.default : gifencNS;

const SUPABASE_URL = "https://aedbztuxppynhfcnxqws.supabase.co";
const SUPABASE_KEY = "sb_publishable_1mi-O5wUR5AR8XS7U0Ev2Q_bSKUpyZ8";
const SITE_BASE = "https://mikefanonly.github.io/mikes-fanclub";

const FONT_PATH = "/tmp/poppins-bold.ttf";
const FONT_URLS = [
  "https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/poppins/Poppins-Bold.ttf",
  "https://raw.githubusercontent.com/google/fonts/main/ofl/poppins/Poppins-Bold.ttf"
];

const PORTRAIT_THEMES = {
  "cheese-cave":   ["#2e1e0e", "#140d07", "#42270b"],
  "midnight-rat":  ["#0f172a", "#1e1b4b", "#090d16"],
  "golden-vault":  ["#451a03", "#78350f", "#1c1005"],
  "toxic-cheese":  ["#052e16", "#0f172a", "#064e3b"],
  "crimson-chaos": ["#450a0a", "#1f0914", "#2e1065"],
  "royal-dorime":  ["#2e1065", "#170b2e", "#422006"]
};

const SHELL_THEMES = {
  "cheese-dark":   ["#1e160e", "#110d09", "#26180c"],
  "obsidian":      ["#15151a", "#09090c", "#1d1d26"],
  "midnight-navy": ["#0f172a", "#080d1a", "#172554"],
  "espresso":      ["#271710", "#130b07", "#361d12"],
  "deep-forest":   ["#0a2216", "#05110b", "#0f2e1f"],
  "royal-plum":    ["#221036", "#11081c", "#2d1447"]
};

const ROLE_TIERS = [
  { level: 5,   name: "Left The Nest",       color: "#57F287", icon: "emojis/232305-mouse.png" },
  { level: 10,  name: "Brain Loading...",    color: "#5DADE2", icon: "emojis/facetime27.PNG" },
  { level: 15,  name: "Brick Wall Talker",   color: "#E07A3F", icon: "emojis/lickingsock.GIF" },
  { level: 20,  name: "Floor Collapser",     color: "#F28430", icon: "emojis/deadrat24.PNG" },
  { level: 25,  name: "Meme Pirate",         color: "#EF4444", icon: "emojis/ratmelon.png" },
  { level: 30,  name: "Wheeze Master",       color: "#FACC15", icon: "emojis/possum75.PNG" },
  { level: 35,  name: "Street Wanderer",     color: "#818CF8", icon: "emojis/yeehawrat.PNG" },
  { level: 40,  name: "Live Mike Reactor",   color: "#FB923C", icon: "emojis/ratjamming33.GIF" },
  { level: 45,  name: "Scheming Rodent",     color: "#94A3B8", icon: "emojis/flashingeyerat.PNG" },
  { level: 50,  name: "World Explorer",      color: "#2DD4BF", icon: "emojis/597125-cheesewedge.gif" },
  { level: 60,  name: "Blue Jacket Legend",  color: "#38BDF8", icon: "emojis/rat81.PNG" },
  { level: 70,  name: "Certified Chaos Rat", color: "#F87171", icon: "emojis/darthsquirrle72.PNG" },
  { level: 80,  name: "Mike Approved",       color: "#4ADE80", icon: "emojis/lenine.PNG" },
  { level: 90,  name: "Lore Keeper",         color: "#C084FC", icon: "emojis/mousedorime.PNG" },
  { level: 100, name: "The Ultimate Mike",   color: "#FFD700", icon: "emojis/ratking29.PNG" }
];

let fontRegistered = false;

async function ensureFont() {
  if (fontRegistered) return "Poppins";
  try {
    if (!existsSync(FONT_PATH)) {
      for (const url of FONT_URLS) {
        try {
          const res = await fetch(url);
          if (res.ok) {
            writeFileSync(FONT_PATH, Buffer.from(await res.arrayBuffer()));
            break;
          }
        } catch {}
      }
    }
    if (existsSync(FONT_PATH)) {
      GlobalFonts.registerFromPath(FONT_PATH, "Poppins");
      fontRegistered = true;
      return "Poppins";
    }
  } catch {}
  return "sans-serif";
}

function getTier(lvl) {
  let cur = null;
  for (const t of ROLE_TIERS) if (lvl >= t.level) cur = t;
  return cur;
}

function safeHex(val, fallback) {
  return /^#[0-9A-Fa-f]{6}$/.test(val || "") ? val : fallback;
}

function hexToRgba(hex, alpha) {
  const c = safeHex(hex, "#ffb703");
  const r = parseInt(c.slice(1, 3), 16);
  const g = parseInt(c.slice(3, 5), 16);
  const b = parseInt(c.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function toSafeDiscordPng(url, size = 256) {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.hostname.includes("discordapp.com")) {
      u.pathname = u.pathname.replace(/\.(webp|gif|jpg|jpeg)$/i, ".png");
      u.searchParams.set("size", String(size));
      return u.toString();
    }
    return url;
  } catch {
    return null;
  }
}

async function fetchCanvasImage(url) {
  if (!url) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3500);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength === 0 || buf.byteLength > 3_500_000) return null;
    return await loadImage(buf);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawCoverRect(ctx, img, x, y, w, h) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function fillLayer(ctx, type, value, img, themesMap, fallbackTheme, x, y, w, h, dimOpacity = 0) {
  if (img) {
    drawCoverRect(ctx, img, x, y, w, h);
  } else if (type === "solid") {
    ctx.fillStyle = safeHex(value, "#18120c");
    ctx.fillRect(x, y, w, h);
  } else if (type === "gradient") {
    const parts = String(value || "").split(",").map(s => s.trim());
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, safeHex(parts[0], "#2e1e0e"));
    g.addColorStop(1, safeHex(parts[1], "#110d09"));
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  } else {
    const stops = themesMap[value] || themesMap[fallbackTheme];
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, stops[0]);
    g.addColorStop(0.55, stops[1]);
    g.addColorStop(1, stops[2]);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  }
  if (dimOpacity > 0) {
    ctx.fillStyle = `rgba(10, 7, 4, ${(dimOpacity / 100).toFixed(2)})`;
    ctx.fillRect(x, y, w, h);
  }
}

// Editable animated pattern / scrolling lines layer
function drawPatternLayer(ctx, x, y, w, h, patternType, colorHex, t) {
  if (!patternType || patternType === "off") return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  if (patternType === "stripes") {
    const spacing = 28;
    const shift = t * spacing;
    ctx.strokeStyle = hexToRgba(colorHex, 0.14);
    ctx.lineWidth = 2;
    for (let i = x - h - spacing; i < x + w + h + spacing; i += spacing) {
      ctx.beginPath();
      ctx.moveTo(i + shift, y);
      ctx.lineTo(i + shift - 180, y + h);
      ctx.stroke();
    }
  } else if (patternType === "grid") {
    const step = 28;
    const shift = t * step;
    ctx.strokeStyle = hexToRgba(colorHex, 0.13);
    ctx.lineWidth = 1;
    for (let gx = x - step + shift; gx < x + w + step; gx += step) {
      ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx, y + h); ctx.stroke();
    }
    for (let gy = y - step + shift; gy < y + h + step; gy += step) {
      ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x + w, gy); ctx.stroke();
    }
  } else if (patternType === "bubbles") {
    const pts = [
      [0.12, 0.20, 22], [0.86, 0.16, 16], [0.24, 0.78, 28],
      [0.74, 0.64, 18], [0.52, 0.44, 14], [0.90, 0.86, 26]
    ];
    ctx.fillStyle = hexToRgba(colorHex, 0.13);
    ctx.strokeStyle = hexToRgba(colorHex, 0.22);
    ctx.lineWidth = 1.5;
    for (const [px, py, r] of pts) {
      const cy = y + (((py * h) - t * 36 + h) % h);
      const cx = x + px * w + Math.sin(t * Math.PI * 2 + r) * 6;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (patternType === "scanlines") {
    const gap = 8;
    const shift = Math.floor(t * gap);
    ctx.fillStyle = hexToRgba(colorHex, 0.16);
    for (let sy = y + shift; sy < y + h; sy += gap) {
      ctx.fillRect(x, sy, w, 2);
    }
  }

  ctx.restore();
}

// Editable animated foil / laser sweep layer
function drawFoilSweep(ctx, x, y, w, h, foilStyle, accentColor, t) {
  if (!foilStyle || foilStyle === "off") return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  if (foilStyle === "laser") {
    const scanY = y - 40 + t * (h + 80);
    const g = ctx.createLinearGradient(0, scanY - 38, 0, scanY + 4);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, hexToRgba(accentColor, 0.36));
    ctx.fillStyle = g;
    ctx.fillRect(x, scanY - 38, w, 42);
    ctx.fillStyle = hexToRgba(accentColor, 0.88);
    ctx.fillRect(x, scanY, w, 2.5);
  } else {
    const sweepX = x - 180 + t * (w + 380);
    const holo = ctx.createLinearGradient(sweepX - 75, y, sweepX + 75, y + h);
    if (foilStyle === "rainbow") {
      holo.addColorStop(0, "rgba(255,255,255,0)");
      holo.addColorStop(0.25, "rgba(244,114,182,0.30)");
      holo.addColorStop(0.5, "rgba(255,240,140,0.44)");
      holo.addColorStop(0.75, "rgba(56,189,248,0.30)");
      holo.addColorStop(1, "rgba(255,255,255,0)");
    } else {
      holo.addColorStop(0, "rgba(255,255,255,0)");
      holo.addColorStop(0.5, "rgba(255,232,140,0.32)");
      holo.addColorStop(1, "rgba(255,255,255,0)");
    }
    ctx.fillStyle = holo;
    ctx.fillRect(x, y, w, h);
  }

  ctx.restore();
}

// 4-point diamond sparkle (kept intact for rarity stars!)
function drawStar(ctx, cx, cy, r, color, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.lineTo(Math.cos(a + Math.PI / 4) * (r * 0.28), Math.sin(a + Math.PI / 4) * (r * 0.28));
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Crisp vector 5-point star (replaces missing font glyph next to GOLDEN CHEDDAR)
function drawFiveStar(ctx, cx, cy, outerR, color) {
  const innerR = outerR * 0.45;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawGoldenCheddarPill(ctx, x, y, fontFamily) {
  const label = "GOLDEN CHEDDAR";
  ctx.font = `700 10.5px "${fontFamily}"`;
  const textW = ctx.measureText(label).width;
  const pillW = textW + 30;
  const pillH = 24;

  roundRect(ctx, x, y, pillW, pillH, 12);
  const bg = ctx.createLinearGradient(x, y, x + pillW, y);
  bg.addColorStop(0, "#ffe066");
  bg.addColorStop(0.55, "#ffb703");
  bg.addColorStop(1, "#f59e0b");
  ctx.fillStyle = bg;
  ctx.fill();

  drawFiveStar(ctx, x + 13, y + pillH / 2, 5.2, "#1c1005");
  ctx.fillStyle = "#1c1005";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + 22, y + pillH / 2 + 0.5);
}

// 3D-spinning glowing Swiss cheese wedge
function drawSpinningCheese(ctx, cx, cy, size, t) {
  const phase = t * Math.PI * 2;
  const bob = Math.sin(phase * 2) * 3.5;
  const spinX = Math.cos(phase);
  const pulse = 0.65 + 0.35 * Math.sin(phase * 2);

  ctx.save();
  ctx.translate(cx, cy + bob);

  const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, size * 0.9);
  aura.addColorStop(0, `rgba(255, 224, 102, ${(0.72 * pulse).toFixed(2)})`);
  aura.addColorStop(1, "rgba(255, 183, 3, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.9, 0, Math.PI * 2);
  ctx.fill();

  drawStar(ctx, Math.cos(phase) * (size * 0.52), -size * 0.42, 4.5, "#fff8c5", pulse);
  drawStar(ctx, -Math.cos(phase) * (size * 0.5), size * 0.38, 3.5, "#ffe066", 1 - pulse * 0.4);

  const sx = Math.abs(spinX) < 0.14 ? (spinX >= 0 ? 0.14 : -0.14) : spinX;
  const s = size / 64;
  ctx.scale(s * sx, s);
  ctx.translate(-32, -32);

  ctx.beginPath();
  ctx.moveTo(6, 34);
  ctx.lineTo(48, 11);
  ctx.lineTo(58, 28);
  ctx.lineTo(58, 49);
  ctx.quadraticCurveTo(58, 54, 52, 54);
  ctx.lineTo(10, 54);
  ctx.quadraticCurveTo(6, 54, 6, 49);
  ctx.closePath();
  ctx.fillStyle = "#FFB703";
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(6, 34);
  ctx.lineTo(48, 11);
  ctx.lineTo(58, 28);
  ctx.lineTo(10, 36);
  ctx.closePath();
  ctx.fillStyle = "#FFE066";
  ctx.fill();

  const holes = [
    [22, 43, 4.8, "#D97706"],
    [40, 41, 6.2, "#D97706"],
    [50, 49, 3.2, "#B45309"],
    [33, 24, 3.4, "#F59E0B"]
  ];
  for (const [hx, hy, hr, col] of holes) {
    ctx.beginPath();
    ctx.arc(hx, hy, hr, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
  }

  ctx.restore();
}

// Bouncing rat sprite chasing the cheese
function drawBouncingRunner(ctx, img, x, y, size, t) {
  if (!img) return;
  const hop = Math.abs(Math.sin(t * Math.PI * 2)) * 8;
  const tilt = Math.sin(t * Math.PI * 4) * 0.12;

  ctx.save();
  const shScale = 1 - hop / 24;
  ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
  ctx.beginPath();
  ctx.ellipse(x, y + size * 0.38, size * 0.34 * shScale, 4.5 * shScale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(x, y - hop);
  ctx.rotate(tilt);
  ctx.drawImage(img, -size / 2, -size / 2, size, size);
  ctx.restore();
}

function fitText(ctx, text, maxW, startSize, fontFamily) {
  let str = String(text || "");
  ctx.font = `700 ${startSize}px "${fontFamily}"`;
  while (str.length > 3 && ctx.measureText(str).width > maxW) {
    str = `${str.slice(0, -2)}…`;
  }
  return str;
}

/* =========================================================================
   STYLE 1: HOLOGRAPHIC RATBELLION TRADING CARD (TCG — 440x612)
   ========================================================================= */
function drawStyleTCG(ctx, W, H, d, t) {
  ctx.clearRect(0, 0, W, H);
  const phase = t * Math.PI * 2;

  ctx.save();
  roundRect(ctx, 4, 4, W - 8, H - 8, 28);
  ctx.clip();

  // Outer Card Shell BG + Scrolling Pattern
  fillLayer(ctx, d.shellType, d.shellValue, d.shellImg, SHELL_THEMES, "cheese-dark", 0, 0, W, H, d.shellImg ? 35 : 0);
  drawPatternLayer(ctx, 0, 0, W, H, d.patternType, d.patternColor, t);

  // Top Header Strip: Rarity Diamond Sparkles (kept untouched!) + Rank + LVL
  const stars = d.lvl >= 90 ? 5 : d.lvl >= 60 ? 4 : d.lvl >= 25 ? 3 : d.lvl >= 10 ? 2 : 1;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = `700 13px "${d.font}"`;
  ctx.fillStyle = d.accentColor;
  ctx.fillText("RATBELLION FOIL", 26, 36);

  for (let i = 0; i < 5; i++) {
    const active = i < stars;
    const sc = active ? 7 + Math.sin(phase + i * 0.9) * 1.2 : 5;
    drawStar(ctx, 34 + i * 20, 58, sc, active ? "#ffe066" : "rgba(255,255,255,0.18)", active ? 1 : 0.45);
  }

  // Top-right Rank & LVL badges
  roundRect(ctx, 250, 24, 78, 42, 13);
  ctx.fillStyle = "rgba(0,0,0,0.34)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.font = `700 10px "${d.font}"`;
  ctx.fillStyle = hexToRgba(d.textColor, 0.65);
  ctx.fillText("RANK", 289, 36);
  ctx.font = `700 19px "${d.font}"`;
  ctx.fillStyle = d.textColor;
  ctx.fillText(d.rankNum ? `#${d.rankNum}` : "-", 289, 54);

  roundRect(ctx, 336, 24, 78, 42, 13);
  ctx.fillStyle = hexToRgba(d.accentColor, 0.16);
  ctx.fill();
  ctx.strokeStyle = d.accentColor;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = `700 10px "${d.font}"`;
  ctx.fillStyle = d.accentColor;
  ctx.fillText("LEVEL", 375, 36);
  ctx.font = `700 20px "${d.font}"`;
  ctx.fillStyle = "#ffe066";
  ctx.fillText(String(d.lvl), 375, 54);

  // Portrait Art Window (Custom PFP Backdrop + Dimmer + Foil Sweep)
  const artX = 24, artY = 82, artW = W - 48, artH = 244;
  ctx.save();
  roundRect(ctx, artX, artY, artW, artH, 20);
  ctx.clip();

  fillLayer(ctx, d.bgType, d.bgValue, d.bgImg, PORTRAIT_THEMES, "cheese-cave", artX, artY, artW, artH, d.overlayOpacity);

  const auraR = 104 + Math.sin(phase) * 14;
  const aura = ctx.createRadialGradient(W / 2, artY + artH / 2, 16, W / 2, artY + artH / 2, auraR);
  aura.addColorStop(0, hexToRgba(d.accentColor, 0.42));
  aura.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = aura;
  ctx.fillRect(artX, artY, artW, artH);

  const avSize = 154;
  const avX = (W - avSize) / 2;
  const avY = artY + (artH - avSize) / 2 - 4;
  ctx.save();
  roundRect(ctx, avX, avY, avSize, avSize, 32);
  ctx.clip();
  if (d.avatarImg) drawCoverRect(ctx, d.avatarImg, avX, avY, avSize, avSize);
  else { ctx.fillStyle = "#261b12"; ctx.fillRect(avX, avY, avSize, avSize); }
  ctx.restore();

  roundRect(ctx, avX - 2, avY - 2, avSize + 4, avSize + 4, 34);
  ctx.lineWidth = 5;
  ctx.strokeStyle = d.isBooster ? "#ffe066" : d.accentColor;
  ctx.stroke();

  drawFoilSweep(ctx, artX, artY, artW, artH, d.foilStyle, d.accentColor, t);

  // Twinkling corner sparkles inside portrait
  const sp1 = 0.35 + 0.65 * Math.abs(Math.sin(phase));
  const sp2 = 0.35 + 0.65 * Math.abs(Math.cos(phase));
  drawStar(ctx, artX + 34, artY + 34, 9, "#ffe066", sp1);
  drawStar(ctx, artX + artW - 36, artY + 44, 7, "#ffffff", sp2);
  drawStar(ctx, artX + 44, artY + artH - 42, 6, d.accentColor, sp2);
  drawStar(ctx, artX + artW - 34, artY + artH - 34, 10, "#ffe066", sp1);

  if (d.isBooster) {
    drawGoldenCheddarPill(ctx, artX + 12, artY + artH - 34, d.font);
  }

  ctx.restore();

  roundRect(ctx, artX, artY, artW, artH, 20);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = hexToRgba(d.accentColor, 0.7);
  ctx.stroke();

  // Username Ribbon
  const uname = fitText(ctx, d.username, W - 56, 30, d.font);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = d.textColor;
  ctx.fillText(uname, W / 2, 364);

  // Passive Ability Card Box
  const boxX = 24, boxY = 380, boxW = W - 48, boxH = 80;
  roundRect(ctx, boxX, boxY, boxW, boxH, 16);
  ctx.fillStyle = "rgba(0, 0, 0, 0.34)";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = hexToRgba(d.accentColor, 0.36);
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.font = `700 11px "${d.font}"`;
  ctx.fillStyle = d.accentColor;
  ctx.fillText("PASSIVE SKILL", boxX + 16, boxY + 22);

  ctx.font = `700 20px "${d.font}"`;
  ctx.fillStyle = d.textColor;
  ctx.fillText(fitText(ctx, d.roleLabel, boxW - 142, 20, d.font), boxX + 16, boxY + 48);

  ctx.font = `700 12px "${d.font}"`;
  ctx.fillStyle = hexToRgba(d.textColor, 0.65);
  ctx.fillText(`${d.remaining.toLocaleString()} XP to Level ${d.lvl + 1}`, boxX + 16, boxY + 68);

  ctx.textAlign = "right";
  ctx.font = `700 10px "${d.font}"`;
  ctx.fillStyle = hexToRgba(d.textColor, 0.6);
  ctx.fillText("CAREER CHEESE", boxX + boxW - 16, boxY + 26);
  ctx.font = `700 20px "${d.font}"`;
  ctx.fillStyle = "#ffe066";
  ctx.fillText(`${d.careerXp.toLocaleString()}`, boxX + boxW - 16, boxY + 52);
  ctx.font = `700 11px "${d.font}"`;
  ctx.fillStyle = hexToRgba(d.textColor, 0.6);
  ctx.fillText("TOTAL XP", boxX + boxW - 16, boxY + 68);

  // Bottom Animated Cheese-Chase XP Bar (Extra clearance above bar so rat never hits text!)
  const labelY = 494;
  const barX = 26, barY = 532, barW = W - 98, barH = 26;

  ctx.textAlign = "left";
  ctx.font = `700 12.5px "${d.font}"`;
  ctx.fillStyle = hexToRgba(d.textColor, 0.76);
  ctx.fillText(`XP PROGRESS (${d.pct}%)`, barX, labelY);
  ctx.textAlign = "right";
  ctx.fillStyle = d.textColor;
  ctx.fillText(`${d.xp.toLocaleString()} / ${d.needed.toLocaleString()}`, W - 26, labelY);

  roundRect(ctx, barX, barY, barW, barH, 13);
  ctx.fillStyle = "rgba(0, 0, 0, 0.56)";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.stroke();

  const fillW = Math.max(24, Math.round((barW - 6) * (d.pct / 100)));
  roundRect(ctx, barX + 3, barY + 3, fillW, barH - 6, 10);
  const fg = ctx.createLinearGradient(barX, 0, barX + fillW, 0);
  fg.addColorStop(0, d.accentColor);
  fg.addColorStop(1, "#ffe066");
  ctx.fillStyle = fg;
  ctx.fill();

  drawSpinningCheese(ctx, W - 44, barY + barH / 2, 42, t);
  drawBouncingRunner(ctx, d.runnerImg, barX + Math.min(barW - 16, Math.max(22, fillW)), barY + barH / 2 - 4, 40, t);

  ctx.restore();

  // Animated Outer Foil Border
  roundRect(ctx, 4, 4, W - 8, H - 8, 28);
  ctx.lineWidth = d.isBooster ? 6 : 5;
  const fOff = Math.sin(phase) * 180;
  const bGrad = ctx.createLinearGradient(fOff, 0, W + fOff, H);
  if (d.isBooster) {
    bGrad.addColorStop(0, "#ffe066");
    bGrad.addColorStop(0.35, "#f472b6");
    bGrad.addColorStop(0.7, "#38bdf8");
    bGrad.addColorStop(1, "#ffe066");
  } else {
    bGrad.addColorStop(0, d.accentColor);
    bGrad.addColorStop(0.5, "#ffe066");
    bGrad.addColorStop(1, d.accentColor);
  }
  ctx.strokeStyle = bGrad;
  ctx.stroke();
}

/* =========================================================================
   STYLE 2: RATBELLION "WANTED" CHEESE HEIST DOSSIER (480x572)
   ========================================================================= */
function drawStyleWanted(ctx, W, H, d, t) {
  ctx.clearRect(0, 0, W, H);
  const phase = t * Math.PI * 2;

  ctx.save();
  roundRect(ctx, 4, 4, W - 8, H - 8, 24);
  ctx.clip();

  // Outer Dossier Shell + Pattern
  fillLayer(ctx, d.shellType, d.shellValue, d.shellImg, SHELL_THEMES, "cheese-dark", 0, 0, W, H, d.shellImg ? 38 : 0);
  drawPatternLayer(ctx, 0, 0, W, H, d.patternType, d.patternColor, t);

  // Top Classified Header
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = `700 12px "${d.font}"`;
  if (Math.sin(phase * 2) > -0.2) {
    ctx.beginPath();
    ctx.arc(30, 32, 5, 0, Math.PI * 2);
    ctx.fillStyle = "#ef4444";
    ctx.fill();
  }
  ctx.fillStyle = hexToRgba(d.textColor, 0.85);
  ctx.fillText("RATBELLION ARCHIVE • FILE #" + (d.rankNum || "00"), 44, 32);

  if (d.isBooster) {
    drawGoldenCheddarPill(ctx, W - 166, 20, d.font);
  } else {
    ctx.textAlign = "right";
    ctx.font = `700 12px "${d.font}"`;
    ctx.fillStyle = "#ffe066";
    ctx.fillText("ACTIVE BOUNTY", W - 24, 32);
  }

  // Giant WANTED banner
  ctx.textAlign = "center";
  ctx.font = `700 44px "${d.font}"`;
  ctx.fillStyle = "#ffe066";
  ctx.fillText("W A N T E D", W / 2, 78);

  // Inner Target Backdrop Panel (uses Portrait Window BG + Dimmer + Foil!)
  const panelX = 20, panelY = 110, panelW = W - 40, panelH = 262;
  ctx.save();
  roundRect(ctx, panelX, panelY, panelW, panelH, 18);
  ctx.clip();
  fillLayer(ctx, d.bgType, d.bgValue, d.bgImg, PORTRAIT_THEMES, "cheese-cave", panelX, panelY, panelW, panelH, d.overlayOpacity);
  drawFoilSweep(ctx, panelX, panelY, panelW, panelH, d.foilStyle, d.accentColor, t);
  ctx.restore();

  roundRect(ctx, panelX, panelY, panelW, panelH, 18);
  ctx.lineWidth = 2;
  ctx.strokeStyle = hexToRgba(d.accentColor, 0.55);
  ctx.stroke();

  // Tilted Polaroid Mugshot (Left inside panel)
  ctx.save();
  ctx.translate(124, 240);
  ctx.rotate(-0.06);
  roundRect(ctx, -84, -96, 168, 200, 10);
  ctx.fillStyle = "#f5ede0";
  ctx.fill();

  ctx.save();
  roundRect(ctx, -72, -82, 144, 144, 6);
  ctx.clip();
  if (d.avatarImg) drawCoverRect(ctx, d.avatarImg, -72, -82, 144, 144);
  else { ctx.fillStyle = "#221810"; ctx.fillRect(-72, -82, 144, 144); }
  ctx.restore();

  ctx.fillStyle = "rgba(255, 224, 102, 0.58)";
  ctx.fillRect(-28, -104, 56, 16);

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.font = `700 14px "${d.font}"`;
  ctx.fillStyle = "#1c1208";
  ctx.fillText(fitText(ctx, d.username, 140, 14, d.font), 0, 86);
  ctx.restore();

  // Pulsing Agency Stamp overlapping Polaroid corner
  const stampScale = 1 + Math.sin(phase) * 0.04;
  ctx.save();
  ctx.translate(168, 326);
  ctx.rotate(-0.2);
  ctx.scale(stampScale, stampScale);
  const stampTxt = d.roleLabel.replace(/^@/, "").toUpperCase();
  ctx.font = `700 12.5px "${d.font}"`;
  const stW = Math.min(180, ctx.measureText(stampTxt).width + 24);
  roundRect(ctx, -stW / 2, -15, stW, 30, 6);
  ctx.fillStyle = "rgba(16, 9, 6, 0.88)";
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = d.accentColor;
  ctx.stroke();
  ctx.fillStyle = d.accentColor;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(fitText(ctx, stampTxt, stW - 14, 12.5, d.font), 0, 1);
  ctx.restore();

  // Right Side Dossier Intel inside panel
  const rx = 236;
  const rw = W - rx - 32;

  roundRect(ctx, rx, 130, rw, 84, 14);
  ctx.fillStyle = "rgba(14, 9, 6, 0.72)";
  ctx.fill();
  ctx.strokeStyle = hexToRgba(d.accentColor, 0.5);
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = `700 11px "${d.font}"`;
  ctx.fillStyle = hexToRgba(d.textColor, 0.65);
  ctx.fillText("THREAT LEVEL", rx + 14, 152);
  ctx.font = `700 38px "${d.font}"`;
  ctx.fillStyle = d.accentColor;
  ctx.fillText(`LVL ${d.lvl}`, rx + 14, 198);

  roundRect(ctx, rx, 228, rw, 124, 14);
  ctx.fillStyle = "rgba(14, 9, 6, 0.72)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 224, 102, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.font = `700 11px "${d.font}"`;
  ctx.fillStyle = hexToRgba(d.textColor, 0.65);
  ctx.fillText("GLOBAL RANK", rx + 14, 250);
  ctx.font = `700 22px "${d.font}"`;
  ctx.fillStyle = d.textColor;
  ctx.fillText(d.rankNum ? `#${d.rankNum} WANTED` : "UNRANKED", rx + 14, 278);

  ctx.font = `700 11px "${d.font}"`;
  ctx.fillStyle = hexToRgba(d.textColor, 0.65);
  ctx.fillText("CHEESE BOUNTY", rx + 14, 308);
  ctx.font = `700 21px "${d.font}"`;
  ctx.fillStyle = "#ffe066";
  ctx.fillText(`${d.careerXp.toLocaleString()} XP`, rx + 14, 336);

  // Bottom Laser Vault Heist Track (plenty of clearance above bar!)
  const labelY = 418;
  const barX = 28, barY = 458, barW = W - 104, barH = 30;
  ctx.textAlign = "left";
  ctx.font = `700 13px "${d.font}"`;
  ctx.fillStyle = "#ffe066";
  ctx.fillText("VAULT HEIST PROGRESS", barX, labelY);
  ctx.textAlign = "right";
  ctx.fillStyle = d.textColor;
  ctx.fillText(`${d.xp.toLocaleString()} / ${d.needed.toLocaleString()} XP (${d.pct}%)`, W - 28, labelY);

  roundRect(ctx, barX, barY, barW, barH, 15);
  ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(255, 183, 3, 0.35)";
  ctx.stroke();

  const fillW = Math.max(26, Math.round((barW - 6) * (d.pct / 100)));
  roundRect(ctx, barX + 3, barY + 3, fillW, barH - 6, 12);
  const fg = ctx.createLinearGradient(barX, 0, barX + fillW, 0);
  fg.addColorStop(0, "#ef4444");
  fg.addColorStop(0.5, d.accentColor);
  fg.addColorStop(1, "#ffe066");
  ctx.fillStyle = fg;
  ctx.fill();

  drawSpinningCheese(ctx, W - 48, barY + barH / 2, 44, t);
  drawBouncingRunner(ctx, d.runnerImg, barX + Math.min(barW - 16, Math.max(22, fillW)), barY + barH / 2 - 4, 42, t);

  ctx.textAlign = "center";
  ctx.font = `700 12px "${d.font}"`;
  ctx.fillStyle = hexToRgba(d.textColor, 0.68);
  ctx.fillText(`${d.remaining.toLocaleString()} XP until Level ${d.lvl + 1}`, W / 2, 530);

  ctx.restore();

  roundRect(ctx, 4, 4, W - 8, H - 8, 24);
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = d.isBooster ? "#ffe066" : d.accentColor;
  ctx.stroke();
}

/* =========================================================================
   STYLE 3: "MIKEBOY" HANDHELD ARCADE CONSOLE (540x444)
   ========================================================================= */
function drawStyleArcade(ctx, W, H, d, t) {
  ctx.clearRect(0, 0, W, H);
  const phase = t * Math.PI * 2;

  ctx.save();
  roundRect(ctx, 4, 4, W - 8, H - 8, 34);
  ctx.clip();

  // Outer Handheld Shell BG + Pattern
  fillLayer(ctx, d.shellType, d.shellValue, d.shellImg, SHELL_THEMES, "cheese-dark", 0, 0, W, H, d.shellImg ? 35 : 0);
  drawPatternLayer(ctx, 0, 0, W, H, d.patternType, d.patternColor, t);

  // Top Bezel Header & Blinking Power LED
  const ledOn = Math.sin(phase) > -0.3;
  ctx.beginPath();
  ctx.arc(36, 30, 6, 0, Math.PI * 2);
  ctx.fillStyle = ledOn ? "#34d399" : "#065f46";
  ctx.fill();
  if (ledOn) {
    const lg = ctx.createRadialGradient(36, 30, 1, 36, 30, 16);
    lg.addColorStop(0, "rgba(52, 211, 153, 0.7)");
    lg.addColorStop(1, "rgba(52, 211, 153, 0)");
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.arc(36, 30, 16, 0, Math.PI * 2); ctx.fill();
  }

  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = `700 13px "${d.font}"`;
  ctx.fillStyle = "#ffe066";
  ctx.fillText(d.isBooster ? "MIKEBOY • GOLDEN CHEDDAR" : "MIKEBOY CHEESE-OS", 52, 30);

  ctx.textAlign = "right";
  ctx.font = `700 13px "${d.font}"`;
  ctx.fillStyle = hexToRgba(d.textColor, 0.85);
  ctx.fillText(`RANK ${d.rankNum ? "#" + d.rankNum : "-"}  •  LVL ${d.lvl}`, W - 26, 30);

  // Recessed Dark Glass Screen Frame
  const scX = 24, scY = 52, scW = W - 48, scH = 272;
  roundRect(ctx, scX - 4, scY - 4, scW + 8, scH + 8, 22);
  ctx.fillStyle = "#090705";
  ctx.fill();

  ctx.save();
  roundRect(ctx, scX, scY, scW, scH, 18);
  ctx.clip();

  fillLayer(ctx, d.bgType, d.bgValue, d.bgImg, PORTRAIT_THEMES, "cheese-cave", scX, scY, scW, scH, d.overlayOpacity);
  drawFoilSweep(ctx, scX, scY, scW, scH, d.foilStyle, d.accentColor, t);

  // Screen Top Player Strip
  const avSize = 94;
  const avX = scX + 18, avY = scY + 18;
  ctx.save();
  roundRect(ctx, avX, avY, avSize, avSize, 20);
  ctx.clip();
  if (d.avatarImg) drawCoverRect(ctx, d.avatarImg, avX, avY, avSize, avSize);
  else { ctx.fillStyle = "#1d140c"; ctx.fillRect(avX, avY, avSize, avSize); }
  ctx.restore();

  roundRect(ctx, avX - 1, avY - 1, avSize + 2, avSize + 2, 21);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = d.accentColor;
  ctx.stroke();

  const tx = avX + avSize + 16;
  const maxNameW = scX + scW - tx - 16;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = d.textColor;
  ctx.fillText(fitText(ctx, d.username, maxNameW, 28, d.font), tx, avY + 34);

  ctx.font = `700 15px "${d.font}"`;
  ctx.fillStyle = d.accentColor;
  ctx.fillText(fitText(ctx, d.roleLabel, maxNameW, 15, d.font), tx, avY + 58);

  ctx.font = `700 13px "${d.font}"`;
  ctx.fillStyle = "#ffe066";
  ctx.fillText(`SCORE: ${d.careerXp.toLocaleString()} XP`, tx, avY + 84);

  // 2D Platformer XP Stage inside screen (clean spacing!)
  const labelY = scY + 164;
  const stageY = scY + 204;
  const barX = scX + 20, barW = scW - 92, barH = 26;

  ctx.font = `700 12px "${d.font}"`;
  ctx.fillStyle = hexToRgba(d.textColor, 0.78);
  ctx.fillText(`STAGE ${d.lvl} → ${d.lvl + 1}`, barX, labelY);
  ctx.textAlign = "right";
  ctx.fillStyle = d.textColor;
  ctx.fillText(`${d.xp.toLocaleString()} / ${d.needed.toLocaleString()} XP (${d.pct}%)`, scX + scW - 20, labelY);

  roundRect(ctx, barX, stageY, barW, barH, 13);
  ctx.fillStyle = "rgba(0, 0, 0, 0.66)";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = hexToRgba(d.accentColor, 0.55);
  ctx.stroke();

  const fillW = Math.max(24, Math.round((barW - 6) * (d.pct / 100)));
  roundRect(ctx, barX + 3, stageY + 3, fillW, barH - 6, 10);
  const fg = ctx.createLinearGradient(barX, 0, barX + fillW, 0);
  fg.addColorStop(0, d.accentColor);
  fg.addColorStop(1, "#ffe066");
  ctx.fillStyle = fg;
  ctx.fill();

  const tileOff = Math.floor(t * 24);
  ctx.fillStyle = "rgba(255, 183, 3, 0.14)";
  for (let gx = scX - tileOff; gx < scX + scW; gx += 24) {
    ctx.fillRect(gx, scY + scH - 16, 12, 16);
  }

  drawSpinningCheese(ctx, scX + scW - 38, stageY + barH / 2 - 2, 42, t);
  drawBouncingRunner(ctx, d.runnerImg, barX + Math.min(barW - 14, Math.max(22, fillW)), stageY - 6, 42, t);

  ctx.restore();

  // Bottom Handheld Console Controls
  const ctrlY = 382;
  ctx.fillStyle = "#120d08";
  roundRect(ctx, 50, ctrlY - 11, 58, 22, 5); ctx.fill();
  roundRect(ctx, 68, ctrlY - 29, 22, 58, 5); ctx.fill();
  ctx.strokeStyle = "rgba(255,198,73,0.28)";
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(79, ctrlY, 6, 0, Math.PI * 2); ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 12px "${d.font}"`;
  ctx.fillStyle = hexToRgba(d.textColor, 0.68);
  ctx.fillText(`${d.remaining.toLocaleString()} XP TO NEXT STAGE`, W / 2, ctrlY - 14);
  for (let s = -2; s <= 2; s++) {
    roundRect(ctx, W / 2 + s * 16 - 4, ctrlY + 6, 8, 20, 4);
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fill();
  }

  const aPulse = 0.75 + 0.25 * Math.sin(phase);
  ctx.beginPath(); ctx.arc(W - 104, ctrlY + 8, 17, 0, Math.PI * 2);
  ctx.fillStyle = "#b45309"; ctx.fill();
  ctx.fillStyle = "#fff8eb"; ctx.font = `700 14px "${d.font}"`; ctx.fillText("B", W - 104, ctrlY + 9);

  ctx.beginPath(); ctx.arc(W - 60, ctrlY - 8, 17, 0, Math.PI * 2);
  ctx.fillStyle = d.isBooster ? "#ffe066" : d.accentColor;
  ctx.globalAlpha = aPulse; ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = "#180d07"; ctx.fillText("A", W - 60, ctrlY - 7);

  ctx.restore();

  roundRect(ctx, 4, 4, W - 8, H - 8, 34);
  ctx.lineWidth = 5;
  ctx.strokeStyle = d.isBooster ? "#ffe066" : "#ffb703";
  ctx.stroke();
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = (searchParams.get("id") || "").trim();
    const userQuery = (searchParams.get("user") || "").trim().toLowerCase();
    const styleParam = (searchParams.get("style") || "").trim().toLowerCase();
    const previewVip = searchParams.get("vip") === "1";

    const [font, lbRes] = await Promise.all([
      ensureFont(),
      fetch(
        `${SUPABASE_URL}/rest/v1/leaderboard?select=*&order=level.desc,xp.desc`,
        { headers: { apikey: SUPABASE_KEY, Accept: "application/json" } }
      )
    ]);

    const rows = lbRes.ok ? await lbRes.json() : [];

    let rankIdx = -1;
    if (userId) rankIdx = rows.findIndex(r => String(r.user_id) === userId);
    else if (userQuery) rankIdx = rows.findIndex(r => String(r.username || "").toLowerCase() === userQuery);

    const member = rankIdx >= 0 ? rows[rankIdx] : null;
    const rankNum = rankIdx >= 0 ? rankIdx + 1 : 0;
    const lvl = member ? Number(member.level) || 0 : 0;
    const xp = member ? Number(member.xp) || 0 : 0;
    const isBooster = previewVip || Boolean(member?.is_booster);
    const needed = (lvl + 1) * 100;
    const pct = Math.min(100, Math.max(0, Math.round((xp / needed) * 100)));
    const remaining = Math.max(0, needed - xp);
    const careerXp = 50 * lvl * (lvl + 1) + xp;
    const tier = getTier(lvl);

    let cardCfg = null;
    if (member) {
      try {
        const cfgRes = await fetch(
          `${SUPABASE_URL}/rest/v1/rank_cards?user_id=eq.${encodeURIComponent(member.user_id)}&select=*&limit=1`,
          { headers: { apikey: SUPABASE_KEY, Accept: "application/json" } }
        );
        if (cfgRes.ok) {
          const arr = await cfgRes.json();
          if (arr && arr.length) cardCfg = arr[0];
        }
      } catch {}
    }

    // Read saved style & enforce Golden Cheddar fallback if role was lost
    let style = styleParam || cardCfg?.card_style || "tcg";
    if (!["tcg", "wanted", "arcade"].includes(style)) style = "tcg";
    if (style === "arcade" && !styleParam && !isBooster && lvl < 25) style = "tcg";

    let bgType = cardCfg?.bg_type || "theme";
    let bgValue = cardCfg?.bg_value || "cheese-cave";
    if (!isBooster && ["gradient", "banner", "upload"].includes(bgType)) {
      bgType = "theme";
      bgValue = "cheese-cave";
    }

    let shellType = cardCfg?.shell_type || "theme";
    let shellValue = cardCfg?.shell_value || "cheese-dark";
    if (!isBooster && ["solid", "gradient", "upload"].includes(shellType)) {
      shellType = "theme";
      shellValue = "cheese-dark";
    }

    const textColor = safeHex(cardCfg?.text_color, "#fff8eb");
    const accentColor = safeHex(cardCfg?.accent_color, tier ? tier.color : "#ffb703");
    const overlayOpacity = Math.min(85, Math.max(0, Number(cardCfg?.overlay_opacity ?? 45)));

    let patternType = cardCfg?.pattern_type || (style === "wanted" ? "grid" : "stripes");
    if (!isBooster && patternType === "scanlines") patternType = "stripes";

    const patternColor = isBooster && /^#[0-9A-Fa-f]{6}$/.test(cardCfg?.pattern_color || "")
      ? cardCfg.pattern_color
      : accentColor;

    let foilStyle = cardCfg?.foil_style || (isBooster ? "rainbow" : "gold");
    if (!isBooster && ["rainbow", "laser"].includes(foilStyle)) foilStyle = "gold";

    let bgImageUrl = null;
    if (bgType === "theme" && bgValue === "mike-banner") bgImageUrl = `${SITE_BASE}/banner.jpg`;
    else if (bgType === "banner" && bgValue.startsWith("https://cdn.discordapp.com/")) bgImageUrl = toSafeDiscordPng(bgValue, 1024);
    else if (bgType === "upload" && bgValue.startsWith(`${SUPABASE_URL}/storage/v1/object/public/rank-bgs/`)) bgImageUrl = bgValue;

    let shellImageUrl = null;
    if (shellType === "upload" && shellValue.startsWith(`${SUPABASE_URL}/storage/v1/object/public/rank-bgs/`)) {
      shellImageUrl = shellValue;
    }

    const chosenBadge = cardCfg?.badge_icon && /\.(png|jpg|jpeg|gif)$/i.test(cardCfg.badge_icon)
      ? `${SITE_BASE}/${cardCfg.badge_icon}`
      : (tier ? `${SITE_BASE}/${tier.icon}` : `${SITE_BASE}/emojis/232305-mouse.png`);

    const [avatarImg, bgImg, shellImg, runnerImg] = await Promise.all([
      fetchCanvasImage(toSafeDiscordPng(member?.avatar_url, 256))
        .then(im => im || fetchCanvasImage(`${SITE_BASE}/pfp.jpg`)),
      bgImageUrl ? fetchCanvasImage(bgImageUrl) : Promise.resolve(null),
      shellImageUrl ? fetchCanvasImage(shellImageUrl) : Promise.resolve(null),
      fetchCanvasImage(chosenBadge)
        .then(im => im || fetchCanvasImage(`${SITE_BASE}/emojis/232305-mouse.png`))
    ]);

    const data = {
      font,
      username: member ? String(member.username) : "Unranked Rat",
      roleLabel: tier ? `@${tier.name}` : "Fresh Cheese Recruit",
      rankNum, lvl, xp, needed, pct, remaining, careerXp,
      isBooster, bgType, bgValue, shellType, shellValue,
      patternType, patternColor, foilStyle,
      textColor, accentColor, overlayOpacity,
      avatarImg, bgImg, shellImg, runnerImg
    };

    const [W, H] = style === "wanted" ? [480, 572] : style === "arcade" ? [540, 444] : [440, 612];
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext("2d");

    const FRAMES = 12;
    const rawFrames = [];

    for (let i = 0; i < FRAMES; i++) {
      const t = i / FRAMES;
      if (style === "wanted") drawStyleWanted(ctx, W, H, data, t);
      else if (style === "arcade") drawStyleArcade(ctx, W, H, data, t);
      else drawStyleTCG(ctx, W, H, data, t);
      rawFrames.push(new Uint8Array(ctx.getImageData(0, 0, W, H).data));
    }

    const sampleFrames = [rawFrames[0], rawFrames[4], rawFrames[8]];
    const step = 16;
    const sampleLen = sampleFrames.reduce((acc, f) => acc + Math.ceil(f.length / step) * 4, 0);
    const sample = new Uint8Array(sampleLen);
    let ptr = 0;
    for (const f of sampleFrames) {
      for (let p = 0; p < f.length; p += step) {
        sample[ptr++] = f[p];
        sample[ptr++] = f[p + 1];
        sample[ptr++] = f[p + 2];
        sample[ptr++] = f[p + 3];
      }
    }

    const palette = quantize(sample, 256, { format: "rgba4444", oneBitAlpha: true });
    const transparentIndex = palette.findIndex(c => c[3] === 0);

    const gif = GIFEncoder();
    for (let i = 0; i < FRAMES; i++) {
      const index = applyPalette(rawFrames[i], palette, "rgba4444");
      gif.writeFrame(index, W, H, {
        palette: i === 0 ? palette : undefined,
        delay: 95,
        repeat: 0,
        transparent: transparentIndex !== -1,
        transparentIndex: transparentIndex !== -1 ? transparentIndex : 0
      });
    }
    gif.finish();

    return new Response(gif.bytes(), {
      status: 200,
      headers: {
        "Content-Type": "image/gif",
        "Cache-Control": "public, max-age=15, s-maxage=15"
      }
    });
  } catch (err) {
    return new Response(`Rank Card Error: ${err?.message || String(err)}`, {
      status: 500,
      headers: { "Content-Type": "text/plain" }
    });
  }
}
