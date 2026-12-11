import { createCanvas, loadImage, GlobalFonts } from "@napi-rs/canvas";
import { writeFileSync, existsSync } from "node:fs";

const SUPABASE_URL = "https://aedbztuxppynhfcnxqws.supabase.co";
const SUPABASE_KEY = "sb_publishable_1mi-O5wUR5AR8XS7U0Ev2Q_bSKUpyZ8";
const SITE_BASE = "https://mikefanonly.github.io/mikes-fanclub";

const FONT_PATH = "/tmp/poppins-bold.ttf";
const FONT_URLS = [
  "https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/poppins/Poppins-Bold.ttf",
  "https://raw.githubusercontent.com/google/fonts/main/ofl/poppins/Poppins-Bold.ttf"
];

const THEMES = {
  "cheese-cave": ["#2c1d0e", "#140d07", "#3f260c"],
  "midnight-rat": ["#0f172a", "#1e1b4b", "#090d16"],
  "golden-vault": ["#451a03", "#78350f", "#1c1005"],
  "toxic-cheese": ["#052e16", "#0f172a", "#064e3b"],
  "crimson-chaos": ["#450a0a", "#1f0914", "#2e1065"],
  "royal-dorime": ["#2e1065", "#170b2e", "#422006"]
};

const ROLE_TIERS = [
  { level: 5,   name: "Left The Nest",       color: "#57F287", png: "emojis/232305-mouse.png" },
  { level: 10,  name: "Brain Loading...",    color: "#5DADE2", png: "emojis/facetime27.PNG" },
  { level: 15,  name: "Brick Wall Talker",   color: "#E07A3F", png: "emojis/232305-mouse.png" },
  { level: 20,  name: "Floor Collapser",     color: "#F28430", png: "emojis/deadrat24.PNG" },
  { level: 25,  name: "Meme Pirate",         color: "#EF4444", png: "emojis/ratmelon.png" },
  { level: 30,  name: "Wheeze Master",       color: "#FACC15", png: "emojis/possum75.PNG" },
  { level: 35,  name: "Street Wanderer",     color: "#818CF8", png: "emojis/yeehawrat.PNG" },
  { level: 40,  name: "Live Mike Reactor",   color: "#FB923C", png: "emojis/yeehawrat.PNG" },
  { level: 45,  name: "Scheming Rodent",     color: "#94A3B8", png: "emojis/flashingeyerat.PNG" },
  { level: 50,  name: "World Explorer",      color: "#2DD4BF", png: "emojis/flashingeyerat.PNG" },
  { level: 60,  name: "Blue Jacket Legend",  color: "#38BDF8", png: "emojis/rat81.PNG" },
  { level: 70,  name: "Certified Chaos Rat", color: "#F87171", png: "emojis/darthsquirrle72.PNG" },
  { level: 80,  name: "Mike Approved",       color: "#4ADE80", png: "emojis/lenine.PNG" },
  { level: 90,  name: "Lore Keeper",         color: "#C084FC", png: "emojis/mousedorime.PNG" },
  { level: 100, name: "The Ultimate Mike",   color: "#FFD700", png: "emojis/ratking29.PNG" }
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

function getNextTier(lvl) {
  return ROLE_TIERS.find(t => t.level > lvl) || null;
}

function safeHex(val, fallback) {
  return /^#[0-9A-Fa-f]{6}$/.test(val || "") ? val : fallback;
}

function formatCompact(n) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 100_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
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

function drawCover(ctx, img, w, h) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

function drawSwissCheeseWedge(ctx, cx, cy, size) {
  ctx.save();
  ctx.translate(cx, cy);

  // Soft golden aura behind the cheese goal
  const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, size * 0.95);
  aura.addColorStop(0, "rgba(255, 224, 102, 0.72)");
  aura.addColorStop(1, "rgba(255, 183, 3, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.95, 0, Math.PI * 2);
  ctx.fill();

  const s = size / 64;
  ctx.scale(s, s);
  ctx.translate(-32, -32);

  // Cheese body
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

  // Top light face
  ctx.beginPath();
  ctx.moveTo(6, 34);
  ctx.lineTo(48, 11);
  ctx.lineTo(58, 28);
  ctx.lineTo(10, 36);
  ctx.closePath();
  ctx.fillStyle = "#FFE066";
  ctx.fill();

  // Swiss cheese holes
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

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = (searchParams.get("id") || "").trim();
    const userQuery = (searchParams.get("user") || "").trim().toLowerCase();

    const [fontFamily, lbRes] = await Promise.all([
      ensureFont(),
      fetch(
        `${SUPABASE_URL}/rest/v1/leaderboard?select=*&order=level.desc,xp.desc`,
        { headers: { apikey: SUPABASE_KEY, Accept: "application/json" } }
      )
    ]);

    const rows = lbRes.ok ? await lbRes.json() : [];

    let rankIdx = -1;
    if (userId) {
      rankIdx = rows.findIndex(r => String(r.user_id) === userId);
    } else if (userQuery) {
      rankIdx = rows.findIndex(r => String(r.username || "").toLowerCase() === userQuery);
    }

    const member = rankIdx >= 0 ? rows[rankIdx] : null;
    const rankNum = rankIdx >= 0 ? rankIdx + 1 : 0;
    const lvl = member ? Number(member.level) || 0 : 0;
    const xp = member ? Number(member.xp) || 0 : 0;
    const isBooster = Boolean(member?.is_booster);
    const needed = (lvl + 1) * 100;
    const pct = Math.min(100, Math.max(0, Math.round((xp / needed) * 100)));
    const remaining = Math.max(0, needed - xp);
    const careerXp = 50 * lvl * (lvl + 1) + xp;
    const tier = getTier(lvl);
    const nextTier = getNextTier(lvl);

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

    const bgType = cardCfg?.bg_type || "theme";
    const bgValue = cardCfg?.bg_value || "cheese-cave";
    const textColor = safeHex(cardCfg?.text_color, "#fff8eb");
    const accentColor = safeHex(cardCfg?.accent_color, tier ? tier.color : "#ffb703");
    const overlayOpacity = Math.min(85, Math.max(0, Number(cardCfg?.overlay_opacity ?? 45)));

    let bgImageUrl = null;
    if (bgType === "theme" && bgValue === "mike-banner") {
      bgImageUrl = `${SITE_BASE}/banner.jpg`;
    } else if (bgType === "banner" && bgValue.startsWith("https://cdn.discordapp.com/")) {
      bgImageUrl = toSafeDiscordPng(bgValue, 1024);
    } else if (bgType === "upload" && bgValue.startsWith(`${SUPABASE_URL}/storage/v1/object/public/rank-bgs/`)) {
      bgImageUrl = bgValue;
    }

    const chosenBadge = cardCfg?.badge_icon && /\.(png|jpg|jpeg)$/i.test(cardCfg.badge_icon)
      ? `${SITE_BASE}/${cardCfg.badge_icon}`
      : (tier ? `${SITE_BASE}/${tier.png}` : `${SITE_BASE}/emojis/232305-mouse.png`);

    const [avatarImg, bgImg, runnerImg] = await Promise.all([
      fetchCanvasImage(toSafeDiscordPng(member?.avatar_url, 256))
        .then(im => im || fetchCanvasImage(`${SITE_BASE}/pfp.jpg`)),
      bgImageUrl ? fetchCanvasImage(bgImageUrl) : Promise.resolve(null),
      fetchCanvasImage(chosenBadge)
        .then(im => im || fetchCanvasImage(`${SITE_BASE}/emojis/232305-mouse.png`))
    ]);

    const W = 934;
    const H = 300;
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext("2d");

    // Outer rounded card clip (transparent outside so it blends seamlessly in Discord dark mode)
    ctx.save();
    roundRect(ctx, 3, 3, W - 6, H - 6, 30);
    ctx.clip();

    // 1. Background layer
    if (bgImg) {
      drawCover(ctx, bgImg, W, H);
    } else if (bgType === "solid") {
      ctx.fillStyle = safeHex(bgValue, "#1a140e");
      ctx.fillRect(0, 0, W, H);
    } else if (bgType === "gradient") {
      const parts = String(bgValue).split(",").map(s => s.trim());
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, safeHex(parts[0], "#2c1d0e"));
      grad.addColorStop(1, safeHex(parts[1], "#110d09"));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    } else {
      const stops = THEMES[bgValue] || THEMES["cheese-cave"];
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, stops[0]);
      grad.addColorStop(0.55, stops[1]);
      grad.addColorStop(1, stops[2]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    // Dimmer scrim for readability
    ctx.fillStyle = `rgba(11, 8, 5, ${(overlayOpacity / 100).toFixed(2)})`;
    ctx.fillRect(0, 0, W, H);

    // Subtle Swiss-cheese decorative circles in background corners
    ctx.fillStyle = `${accentColor}16`;
    ctx.beginPath(); ctx.arc(870, 265, 58, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(792, 286, 26, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(54, 272, 34, 0, Math.PI * 2); ctx.fill();

    // Melted-cheese wave along the top rim
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(W, 0);
    ctx.lineTo(W, 18);
    ctx.bezierCurveTo(860, 18, 845, 36, 795, 36);
    ctx.bezierCurveTo(745, 36, 735, 14, 665, 14);
    ctx.bezierCurveTo(600, 14, 590, 32, 535, 32);
    ctx.bezierCurveTo(480, 32, 470, 14, 395, 14);
    ctx.bezierCurveTo(325, 14, 315, 38, 255, 38);
    ctx.bezierCurveTo(195, 38, 185, 16, 120, 16);
    ctx.bezierCurveTo(60, 16, 45, 30, 0, 22);
    ctx.closePath();
    const dripGrad = ctx.createLinearGradient(0, 0, W, 0);
    if (isBooster) {
      dripGrad.addColorStop(0, "rgba(255, 215, 0, 0.34)");
      dripGrad.addColorStop(0.5, "rgba(244, 114, 182, 0.34)");
      dripGrad.addColorStop(1, "rgba(255, 215, 0, 0.34)");
    } else {
      dripGrad.addColorStop(0, `${accentColor}44`);
      dripGrad.addColorStop(0.5, "#ffb70333");
      dripGrad.addColorStop(1, `${accentColor}44`);
    }
    ctx.fillStyle = dripGrad;
    ctx.fill();
    ctx.restore();

    // Soft glow behind left squircle avatar
    const avSize = 166;
    const avX = 40;
    const avY = isBooster ? 54 : 67;
    const avCx = avX + avSize / 2;
    const avCy = avY + avSize / 2;

    const bloom = ctx.createRadialGradient(avCx, avCy, 20, avCx, avCy, 138);
    bloom.addColorStop(0, `${accentColor}50`);
    bloom.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, 300, H);

    // 2. Signature Mike Squircle Avatar Frame (matching website PFP)
    ctx.save();
    roundRect(ctx, avX, avY, avSize, avSize, 36);
    ctx.fillStyle = "#1c140c";
    ctx.fill();
    ctx.clip();
    if (avatarImg) {
      drawCover(ctx, avatarImg, W, H); // not used directly; draw inside squircle:
      ctx.clearRect(avX, avY, avSize, avSize);
      ctx.fillStyle = "#1c140c";
      ctx.fillRect(avX, avY, avSize, avSize);
      ctx.drawImage(avatarImg, avX, avY, avSize, avSize);
    } else {
      ctx.fillStyle = accentColor;
      ctx.font = `700 66px "${fontFamily}"`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText((member?.username || "M")[0].toUpperCase(), avCx, avCy + 2);
    }
    ctx.restore();

    // Squircle cheese-melt outer frame
    roundRect(ctx, avX - 2, avY - 2, avSize + 4, avSize + 4, 38);
    ctx.lineWidth = 6;
    if (isBooster) {
      const bGrad = ctx.createLinearGradient(avX, avY, avX + avSize, avY + avSize);
      bGrad.addColorStop(0, "#ffe066");
      bGrad.addColorStop(0.5, "#f472b6");
      bGrad.addColorStop(1, "#ffb703");
      ctx.strokeStyle = bGrad;
    } else {
      ctx.strokeStyle = accentColor;
    }
    ctx.stroke();

    // Small melted-cheese drip hanging off the squircle frame
    ctx.save();
    ctx.fillStyle = isBooster ? "#ffe066" : accentColor;
    ctx.beginPath();
    ctx.moveTo(avX + 46, avY + avSize + 1);
    ctx.quadraticCurveTo(avX + 54, avY + avSize + 17, avX + 62, avY + avSize + 1);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(avX + 104, avY + avSize + 1);
    ctx.quadraticCurveTo(avX + 111, avY + avSize + 12, avX + 118, avY + avSize + 1);
    ctx.fill();
    ctx.restore();

    // VIP Booster pill under avatar
    if (isBooster) {
      const bpW = 136;
      const bpH = 26;
      const bpX = avCx - bpW / 2;
      const bpY = avY + avSize + 18;
      roundRect(ctx, bpX, bpY, bpW, bpH, 13);
      const bpGrad = ctx.createLinearGradient(bpX, bpY, bpX + bpW, bpY);
      bpGrad.addColorStop(0, "#f472b6");
      bpGrad.addColorStop(1, "#ffb703");
      ctx.fillStyle = bpGrad;
      ctx.fill();
      ctx.fillStyle = "#180d07";
      ctx.font = `700 12px "${fontFamily}"`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("★ BOOSTER VIP", avCx, bpY + bpH / 2 + 1);
    }

    // 3. Right Side Layout
    const leftX = 242;
    const rightX = 894;
    const rightColW = rightX - leftX;

    // 3A. Modular Bento Stat Tiles (Top-Right)
    const tileH = 82;
    const tileY = 48;
    const tiles = [
      { label: "RANK",     val: rankNum ? `#${rankNum}` : "-", color: textColor,   w: 94 },
      { label: "LEVEL",    val: String(lvl),                   color: accentColor, w: 94 },
      { label: "TOTAL XP", val: formatCompact(careerXp),       color: "#ffe066",   w: 118 }
    ];
    const tileGap = 10;
    const totalTilesW = tiles.reduce((s, t) => s + t.w, 0) + tileGap * (tiles.length - 1);
    let tx = rightX - totalTilesW;

    for (const tile of tiles) {
      roundRect(ctx, tx, tileY, tile.w, tileH, 16);
      ctx.fillStyle = "rgba(18, 13, 9, 0.56)";
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = `${accentColor}55`;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.font = `700 11px "${fontFamily}"`;
      ctx.fillStyle = `${textColor}99`;
      ctx.fillText(tile.label, tx + tile.w / 2, tileY + 25);

      const fontSize = tile.val.length > 6 ? 20 : tile.val.length > 4 ? 23 : 28;
      ctx.font = `700 ${fontSize}px "${fontFamily}"`;
      ctx.fillStyle = tile.color;
      ctx.fillText(tile.val, tx + tile.w / 2, tileY + 62);

      tx += tile.w + tileGap;
    }

    // 3B. Top-Left Identity Block
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.font = `700 13px "${fontFamily}"`;
    ctx.fillStyle = accentColor;
    ctx.fillText("MIKE'S FANCLUB", leftX, 62);

    const maxNameW = Math.max(130, rightX - totalTilesW - leftX - 18);
    let username = member ? String(member.username) : "Unranked Rat";
    ctx.font = `700 34px "${fontFamily}"`;
    while (username.length > 3 && ctx.measureText(username).width > maxNameW) {
      username = `${username.slice(0, -2)}…`;
    }
    ctx.fillStyle = textColor;
    ctx.fillText(username, leftX, 100);

    // Role Badge Pill
    const roleLabel = tier ? `@${tier.name}` : "Fresh Cheese Recruit";
    ctx.font = `700 16px "${fontFamily}"`;
    const pillW = Math.min(maxNameW, ctx.measureText(roleLabel).width + 28);
    const pillH = 30;
    const pillY = 114;

    roundRect(ctx, leftX, pillY, pillW, pillH, 15);
    ctx.fillStyle = `${accentColor}22`;
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = accentColor;
    ctx.stroke();

    ctx.fillStyle = accentColor;
    ctx.textBaseline = "middle";
    ctx.fillText(roleLabel, leftX + 14, pillY + pillH / 2 + 1);

    // 4. The Cheese-Chase XP Track
    const trackHeaderY = 186;
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    ctx.font = `700 14px "${fontFamily}"`;
    ctx.fillStyle = `${textColor}b8`;
    ctx.fillText(
      nextTier ? `NEXT ROLE: @${nextTier.name.toUpperCase()} (LVL ${nextTier.level})` : "ULTIMATE MIKE • INFINITE GRIND",
      leftX,
      trackHeaderY
    );

    ctx.textAlign = "right";
    const xpRightSub = ` / ${needed.toLocaleString()} XP  (${pct}%)`;
    ctx.font = `700 16px "${fontFamily}"`;
    ctx.fillStyle = `${textColor}b0`;
    ctx.fillText(xpRightSub, rightX, trackHeaderY);
    const xpSubW = ctx.measureText(xpRightSub).width;
    ctx.font = `700 20px "${fontFamily}"`;
    ctx.fillStyle = textColor;
    ctx.fillText(xp.toLocaleString(), rightX - xpSubW, trackHeaderY);

    // Track geometry (leaves room at right end for the glowing cheese wedge)
    const barY = 204;
    const barH = 32;
    const barW = rightColW - 46;

    // Dark recessed cheese track
    roundRect(ctx, leftX, barY, barW, barH, 16);
    ctx.fillStyle = "rgba(10, 7, 4, 0.58)";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    ctx.stroke();

    // Glowing progress fill
    const minFill = 28;
    const fillW = Math.max(minFill, Math.round((barW - 6) * (pct / 100)));
    roundRect(ctx, leftX + 3, barY + 3, fillW, barH - 6, 13);
    const fillGrad = ctx.createLinearGradient(leftX, barY, leftX + fillW, barY);
    fillGrad.addColorStop(0, accentColor);
    fillGrad.addColorStop(1, "#ffe066");
    ctx.fillStyle = fillGrad;
    ctx.fill();

    // Finish-line glowing Swiss cheese wedge!
    drawSwissCheeseWedge(ctx, rightX - 18, barY + barH / 2, 42);

    // Running rat sprite right at the moving tip of the XP bar!
    if (runnerImg) {
      const rSize = 46;
      const tipX = leftX + Math.min(barW - 18, Math.max(24, fillW));
      const tipY = barY + barH / 2 - 2;
      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.65)";
      ctx.shadowBlur = 10;
      ctx.drawImage(runnerImg, tipX - rSize / 2, tipY - rSize / 2, rSize, rSize);
      ctx.restore();
    }

    // Clean bottom status caption (no website URL!)
    ctx.textAlign = "left";
    ctx.font = `700 13px "${fontFamily}"`;
    ctx.fillStyle = `${textColor}9e`;
    ctx.fillText(
      member ? `${remaining.toLocaleString()} XP needed to reach Level ${lvl + 1}` : "Chat in Mike's Fanclub to start earning XP!",
      leftX,
      268
    );

    ctx.restore();

    // Outer card border (gold/pink holo shimmer for Boosters, accent glow for normal)
    roundRect(ctx, 3, 3, W - 6, H - 6, 30);
    ctx.lineWidth = isBooster ? 5 : 4;
    if (isBooster) {
      const vipBorder = ctx.createLinearGradient(0, 0, W, H);
      vipBorder.addColorStop(0, "#ffe066");
      vipBorder.addColorStop(0.5, "#f472b6");
      vipBorder.addColorStop(1, "#ffb703");
      ctx.strokeStyle = vipBorder;
    } else {
      ctx.strokeStyle = accentColor;
    }
    ctx.stroke();

    const png = canvas.toBuffer("image/png");
    return new Response(png, {
      status: 200,
      headers: {
        "Content-Type": "image/png",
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
