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
  "cheese-cave": ["#2a1d0f", "#140e08", "#3b240b"],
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
            const buf = Buffer.from(await res.arrayBuffer());
            writeFileSync(FONT_PATH, buf);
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
    if (buf.byteLength === 0 || buf.byteLength > 3_000_000) return null;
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

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = (searchParams.get("id") || "").trim();
    const userQuery = (searchParams.get("user") || "").trim().toLowerCase();

    const [fontFamily, lbRes] = await Promise.all([
      ensureFont(),
      fetch(
        `${SUPABASE_URL}/rest/v1/leaderboard?select=user_id,username,avatar_url,level,xp&order=level.desc,xp.desc`,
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
    const needed = (lvl + 1) * 100;
    const pct = Math.min(100, Math.max(0, Math.round((xp / needed) * 100)));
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
    }

    const chosenBadge = cardCfg?.badge_icon && /\.(png|jpg|jpeg)$/i.test(cardCfg.badge_icon)
      ? `${SITE_BASE}/${cardCfg.badge_icon}`
      : (tier ? `${SITE_BASE}/${tier.png}` : `${SITE_BASE}/hisrat.png`);

    const [avatarImg, bgImg, badgeImg] = await Promise.all([
      fetchCanvasImage(toSafeDiscordPng(member?.avatar_url, 256))
        .then(im => im || fetchCanvasImage(`${SITE_BASE}/pfp.jpg`)),
      bgImageUrl ? fetchCanvasImage(bgImageUrl) : Promise.resolve(null),
      fetchCanvasImage(chosenBadge)
    ]);

    const W = 934;
    const H = 282;
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext("2d");

    // Outer rounded clip
    ctx.save();
    roundRect(ctx, 2, 2, W - 4, H - 4, 28);
    ctx.clip();

    // Background fill
    if (bgImg) {
      drawCover(ctx, bgImg, W, H);
    } else if (bgType === "solid") {
      ctx.fillStyle = safeHex(bgValue, "#1a140e");
      ctx.fillRect(0, 0, W, H);
    } else if (bgType === "gradient") {
      const parts = String(bgValue).split(",").map(s => s.trim());
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, safeHex(parts[0], "#2a1d0f"));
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

    // Dimmer overlay
    ctx.fillStyle = `rgba(12, 9, 6, ${(overlayOpacity / 100).toFixed(2)})`;
    ctx.fillRect(0, 0, W, H);

    // Subtle glowing accent corner bloom
    const bloom = ctx.createRadialGradient(122, 141, 10, 122, 141, 160);
    bloom.addColorStop(0, `${accentColor}44`);
    bloom.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, W, H);

    // Left circular avatar
    const avX = 122;
    const avY = 141;
    const avR = 78;

    ctx.save();
    ctx.beginPath();
    ctx.arc(avX, avY, avR, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = "#201811";
    ctx.fill();
    ctx.clip();
    if (avatarImg) {
      ctx.drawImage(avatarImg, avX - avR, avY - avR, avR * 2, avR * 2);
    } else {
      ctx.fillStyle = accentColor;
      ctx.font = `700 64px "${fontFamily}"`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText((member?.username || "M")[0].toUpperCase(), avX, avY + 2);
    }
    ctx.restore();

    // Avatar ring
    ctx.beginPath();
    ctx.arc(avX, avY, avR + 3, 0, Math.PI * 2);
    ctx.lineWidth = 6;
    ctx.strokeStyle = accentColor;
    ctx.stroke();

    // Right column geometry
    const leftX = 236;
    const rightX = W - 40;
    const barW = rightX - leftX;

    // Server tag
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = accentColor;
    ctx.font = `700 14px "${fontFamily}"`;
    ctx.fillText("MIKE'S FANCLUB  •  RICHARD RAT", leftX, 60);

    // Rank & Level top-right
    const lvlStr = String(lvl);
    const rankStr = rankNum ? `#${rankNum}` : "-";

    ctx.textAlign = "right";
    ctx.font = `700 44px "${fontFamily}"`;
    ctx.fillStyle = accentColor;
    ctx.fillText(lvlStr, rightX, 108);
    const lvlNumW = ctx.measureText(lvlStr).width;

    ctx.font = `700 17px "${fontFamily}"`;
    ctx.fillStyle = `${textColor}b8`;
    ctx.fillText("LVL", rightX - lvlNumW - 8, 104);
    const lvlLblW = ctx.measureText("LVL").width;

    const rankRightX = rightX - lvlNumW - lvlLblW - 28;
    ctx.font = `700 40px "${fontFamily}"`;
    ctx.fillStyle = textColor;
    ctx.fillText(rankStr, rankRightX, 108);
    const rankNumW = ctx.measureText(rankStr).width;

    ctx.font = `700 17px "${fontFamily}"`;
    ctx.fillStyle = `${textColor}b8`;
    ctx.fillText("RANK", rankRightX - rankNumW - 8, 104);

    // Username + badge (clipped nicely so it never collides with Rank)
    const maxNameW = Math.max(140, rankRightX - rankNumW - 95 - leftX);
    let username = member ? String(member.username) : "Unranked Rat";
    ctx.textAlign = "left";
    ctx.font = `700 36px "${fontFamily}"`;
    while (username.length > 3 && ctx.measureText(username).width > maxNameW) {
      username = `${username.slice(0, -2)}…`;
    }
    ctx.fillStyle = textColor;
    ctx.fillText(username, leftX, 106);

    if (badgeImg) {
      const nameW = ctx.measureText(username).width;
      ctx.drawImage(badgeImg, leftX + nameW + 12, 72, 38, 38);
    }

    // Role pill
    const roleLabel = tier ? `@${tier.name}` : "Fresh Cheese Recruit";
    ctx.font = `700 18px "${fontFamily}"`;
    const pillTextW = ctx.measureText(roleLabel).width;
    const pillW = pillTextW + 32;
    const pillH = 36;
    const pillY = 128;

    roundRect(ctx, leftX, pillY, pillW, pillH, 18);
    ctx.fillStyle = "rgba(255, 255, 255, 0.10)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = accentColor;
    ctx.stroke();

    ctx.fillStyle = accentColor;
    ctx.textBaseline = "middle";
    ctx.fillText(roleLabel, leftX + 16, pillY + pillH / 2 + 1);

    // XP Counter right-aligned on same row
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "right";
    const xpSub = ` / ${needed.toLocaleString()} XP (${pct}%)`;
    ctx.font = `700 18px "${fontFamily}"`;
    ctx.fillStyle = `${textColor}b8`;
    ctx.fillText(xpSub, rightX, 155);
    const xpSubW = ctx.measureText(xpSub).width;

    ctx.font = `700 22px "${fontFamily}"`;
    ctx.fillStyle = textColor;
    ctx.fillText(xp.toLocaleString(), rightX - xpSubW, 155);

    // XP Progress bar track
    const barY = 184;
    const barH = 30;
    roundRect(ctx, leftX, barY, barW, barH, 15);
    ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
    ctx.fill();

    // XP Progress bar fill
    const fillW = Math.max(24, Math.round((barW - 6) * (pct / 100)));
    roundRect(ctx, leftX + 3, barY + 3, fillW, barH - 6, 12);
    ctx.fillStyle = accentColor;
    ctx.fill();

    // Bottom footer captions
    const careerXp = 50 * lvl * (lvl + 1) + xp;
    ctx.font = `700 14px "${fontFamily}"`;
    ctx.fillStyle = `${textColor}b0`;
    ctx.textAlign = "left";
    ctx.fillText(
      member ? `Total Career Cheese: ${careerXp.toLocaleString()} XP` : "Chat in Mike's Fanclub to start earning XP!",
      leftX,
      242
    );
    ctx.textAlign = "right";
    ctx.fillText("mikefanonly.github.io/mikes-fanclub", rightX, 242);

    ctx.restore();

    // Outer glowing border stroke
    roundRect(ctx, 2, 2, W - 4, H - 4, 28);
    ctx.lineWidth = 4;
    ctx.strokeStyle = accentColor;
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
