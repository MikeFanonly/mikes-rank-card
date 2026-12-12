import { createHmac, timingSafeEqual, randomBytes } from "node:crypto";

const SUPABASE_URL = "https://aedbztuxppynhfcnxqws.supabase.co";
const SITE_URL = "https://mikefanonly.github.io/mikes-fanclub/";
const ALLOWED_ORIGIN = "https://mikefanonly.github.io";
const REDIRECT_URI = "https://mikes-rank-card.vercel.app/api/auth";

const ROLE_TIERS = [
  { level: 5,   icon: "emojis/232305-mouse.png" },
  { level: 10,  icon: "emojis/facetime27.PNG" },
  { level: 15,  icon: "emojis/lickingsock.GIF" },
  { level: 20,  icon: "emojis/deadrat24.PNG" },
  { level: 25,  icon: "emojis/ratmelon.png" },
  { level: 30,  icon: "emojis/possum75.PNG" },
  { level: 35,  icon: "emojis/yeehawrat.PNG" },
  { level: 40,  icon: "emojis/ratjamming33.GIF" },
  { level: 45,  icon: "emojis/flashingeyerat.PNG" },
  { level: 50,  icon: "emojis/597125-cheesewedge.gif" },
  { level: 60,  icon: "emojis/rat81.PNG" },
  { level: 70,  icon: "emojis/darthsquirrle72.PNG" },
  { level: 80,  icon: "emojis/lenine.PNG" },
  { level: 90,  icon: "emojis/mousedorime.PNG" },
  { level: 100, icon: "emojis/ratking29.PNG" }
];

function corsHeaders(request) {
  const origin = request.headers.get("origin") || "";
  return {
    "Access-Control-Allow-Origin": origin === ALLOWED_ORIGIN ? ALLOWED_ORIGIN : ALLOWED_ORIGIN,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Vary": "Origin"
  };
}

function jsonRes(request, data, status = 200) {
  return Response.json(data, { status, headers: corsHeaders(request) });
}

function getSigningSecret() {
  const base = `${process.env.BOT_SECRET || ""}:${process.env.DISCORD_CLIENT_SECRET || ""}`;
  return createHmac("sha256", "mikes-fanclub-sign-v1").update(base).digest();
}

function signPayload(obj) {
  const data = Buffer.from(JSON.stringify(obj), "utf8").toString("base64url");
  const sig = createHmac("sha256", getSigningSecret()).update(data).digest("base64url");
  return `${data}.${sig}`;
}

function verifyPayload(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) return null;
  const [data, sig] = token.split(".");
  if (!data || !sig) return null;
  const expected = createHmac("sha256", getSigningSecret()).update(data).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
    if (parsed.exp && Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function getAuthUser(request) {
  const auth = request.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  const user = verifyPayload(token);
  return user && user.typ === "session" && user.id ? user : null;
}

function sbHeaders() {
  const key = process.env.SUPABASE_SERVICE_KEY;
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
    Accept: "application/json"
  };
}

async function getMemberRow(userId) {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/leaderboard?user_id=eq.${encodeURIComponent(userId)}&select=*&limit=1`,
    { headers: sbHeaders() }
  );
  if (!res.ok) return null;
  const arr = await res.json();
  return arr?.[0] || null;
}

export async function OPTIONS(request) {
  return new Response(null, { status: 204, headers: corsHeaders(request) });
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action") || "";
  const code = searchParams.get("code") || "";
  const state = searchParams.get("state") || "";
  const errParam = searchParams.get("error") || "";

  const clientId = process.env.DISCORD_CLIENT_ID;
  const clientSecret = process.env.DISCORD_CLIENT_SECRET;
  const serviceKey = process.env.SUPABASE_SERVICE_KEY;
  const botSecret = process.env.BOT_SECRET;

  // 1. User cancelled Discord login
  if (errParam) {
    return Response.redirect(`${SITE_URL}#auth_error=cancelled`, 302);
  }

  // 2. Start Discord OAuth (ONLY `identify` scope — never asks for email!)
  if (action === "login") {
    if (!clientId || !clientSecret || !botSecret) {
      return Response.redirect(`${SITE_URL}#auth_error=not_configured`, 302);
    }
    const csrfState = signPayload({
      typ: "state",
      n: randomBytes(8).toString("hex"),
      exp: Date.now() + 10 * 60_000
    });
    const authUrl = new URL("https://discord.com/oauth2/authorize");
    authUrl.searchParams.set("client_id", clientId);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("redirect_uri", REDIRECT_URI);
    authUrl.searchParams.set("scope", "identify");
    authUrl.searchParams.set("state", csrfState);
    return Response.redirect(authUrl.toString(), 302);
  }

  // 3. Handle Discord OAuth Callback
  if (code) {
    const validState = verifyPayload(state);
    if (!validState || validState.typ !== "state") {
      return Response.redirect(`${SITE_URL}#auth_error=invalid_state`, 302);
    }

    try {
      const tokenRes = await fetch("https://discord.com/api/oauth2/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          grant_type: "authorization_code",
          code,
          redirect_uri: REDIRECT_URI
        })
      });
      if (!tokenRes.ok) {
        return Response.redirect(`${SITE_URL}#auth_error=token_exchange_failed`, 302);
      }
      const tokenData = await tokenRes.json();

      const meRes = await fetch("https://discord.com/api/v10/users/@me", {
        headers: { Authorization: `Bearer ${tokenData.access_token}` }
      });
      if (!meRes.ok) {
        return Response.redirect(`${SITE_URL}#auth_error=profile_failed`, 302);
      }
      const u = await meRes.json();
      const id = String(u.id);
      const avatar = u.avatar
        ? `https://cdn.discordapp.com/avatars/${id}/${u.avatar}.png?size=256`
        : `https://cdn.discordapp.com/embed/avatars/${Number(BigInt(id) >> 22n) % 6}.png`;
      const banner = u.banner
        ? `https://cdn.discordapp.com/banners/${id}/${u.banner}.png?size=1024`
        : "";

      const sessionToken = signPayload({
        typ: "session",
        id,
        username: String(u.global_name || u.username || "Rat Member").slice(0, 40),
        avatar,
        banner,
        exp: Date.now() + 7 * 24 * 60 * 60_000
      });

      return Response.redirect(`${SITE_URL}#auth=${encodeURIComponent(sessionToken)}`, 302);
    } catch {
      return Response.redirect(`${SITE_URL}#auth_error=oauth_error`, 302);
    }
  }

  // 4. Health & Env Check (never leaks secrets)
  return jsonRes(request, {
    status: "online",
    scope: "identify-only (no email)",
    configured: {
      discord_client_id: Boolean(clientId),
      discord_client_secret: Boolean(clientSecret),
      supabase_service_key: Boolean(serviceKey),
      bot_secret: Boolean(botSecret)
    }
  });
}

export async function POST(request) {
  try {
    if (!process.env.SUPABASE_SERVICE_KEY || !process.env.BOT_SECRET || !process.env.DISCORD_CLIENT_SECRET) {
      return jsonRes(request, { ok: false, error: "Server auth env vars not configured." }, 500);
    }

    const body = await request.json().catch(() => ({}));
    const action = String(body.action || "");

    // Public action: Issue signed anti-cheat start token for Secret Arcade
    if (action === "arcade_start") {
      const startToken = signPayload({
        typ: "arcade",
        ts: Date.now(),
        n: randomBytes(6).toString("hex"),
        exp: Date.now() + 2 * 60 * 60_000
      });
      return jsonRes(request, { ok: true, start_token: startToken });
    }

    // All remaining actions require a valid signed Discord session
    const user = getAuthUser(request);
    if (!user) {
      return jsonRes(request, { ok: false, error: "Please log in with Discord first." }, 401);
    }

    // 1. Return verified session + fresh leaderboard & card config
    if (action === "me") {
      const [member, cfgRes] = await Promise.all([
        getMemberRow(user.id),
        fetch(
          `${SUPABASE_URL}/rest/v1/rank_cards?user_id=eq.${encodeURIComponent(user.id)}&select=*&limit=1`,
          { headers: sbHeaders() }
        )
      ]);
      const cfgArr = cfgRes.ok ? await cfgRes.json() : [];
      return jsonRes(request, {
        ok: true,
        user: { id: user.id, username: user.username, avatar: user.avatar, banner: user.banner },
        member,
        card: cfgArr?.[0] || null
      });
    }

    // 2. Upload custom background (Golden Cheddar only, server-verified image bytes)
    if (action === "upload_bg") {
      const member = await getMemberRow(user.id);
      if (!member?.is_booster) {
        return jsonRes(request, { ok: false, error: "Custom image uploads require the ★ Golden Cheddar role!" }, 403);
      }

      const slot = body.slot === "shell" ? "shell" : "bg";
      const dataUrl = String(body.image || "");
      const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        return jsonRes(request, { ok: false, error: "Invalid image format (JPEG, PNG, or WebP only)." }, 400);
      }

      const mime = match[1];
      const imgBuf = Buffer.from(match[2], "base64");
      if (imgBuf.byteLength === 0 || imgBuf.byteLength > 524_288) {
        return jsonRes(request, { ok: false, error: "Image exceeds 512 KB limit." }, 400);
      }

      // Verify real image magic bytes (blocks spoofed HTML/SVG/scripts)
      const isJpeg = imgBuf[0] === 0xff && imgBuf[1] === 0xd8 && imgBuf[2] === 0xff;
      const isPng = imgBuf[0] === 0x89 && imgBuf[1] === 0x50 && imgBuf[2] === 0x4e && imgBuf[3] === 0x47;
      const isWebp = imgBuf.subarray(0, 4).toString("ascii") === "RIFF" && imgBuf.subarray(8, 12).toString("ascii") === "WEBP";
      if (!isJpeg && !isPng && !isWebp) {
        return jsonRes(request, { ok: false, error: "Corrupted or unsupported image file." }, 400);
      }

      const fileName = `${user.id}-${slot}.jpg`;
      const upRes = await fetch(
        `${SUPABASE_URL}/storage/v1/object/rank-bgs/${encodeURIComponent(fileName)}`,
        {
          method: "POST",
          headers: {
            apikey: process.env.SUPABASE_SERVICE_KEY,
            Authorization: `Bearer ${process.env.SUPABASE_SERVICE_KEY}`,
            "Content-Type": mime,
            "x-upsert": "true"
          },
          body: imgBuf
        }
      );

      if (!upRes.ok) {
        return jsonRes(request, { ok: false, error: `Storage upload failed: ${await upRes.text()}` }, 500);
      }

      return jsonRes(request, {
        ok: true,
        url: `${SUPABASE_URL}/storage/v1/object/public/rank-bgs/${fileName}?t=${Date.now()}`
      });
    }

    // 3. Save Rank Card (full server-side Normal vs. Golden Cheddar validation)
    if (action === "save_card") {
      const member = await getMemberRow(user.id);
      if (!member) {
        return jsonRes(request, { ok: false, error: "Chat in Mike's Fanclub first to appear on the board before customizing your card!" }, 400);
      }

      const lvl = Number(member.level) || 0;
      const isGC = Boolean(member.is_booster);
      const c = body.card || {};

      const cardStyle = String(c.card_style || "tcg");
      if (!["tcg", "wanted", "arcade"].includes(cardStyle)) return jsonRes(request, { ok: false, error: "Invalid card style." }, 400);
      if (cardStyle === "arcade" && !isGC && lvl < 25) return jsonRes(request, { ok: false, error: "MikeBoy Arcade unlocks at Level 25 or with ★ Golden Cheddar!" }, 403);

      const bgType = String(c.bg_type || "theme");
      let bgValue = String(c.bg_value || "cheese-cave");
      if (!["theme", "solid", "gradient", "banner", "upload"].includes(bgType)) return jsonRes(request, { ok: false, error: "Invalid portrait background type." }, 400);
      if (["gradient", "banner", "upload"].includes(bgType) && !isGC) return jsonRes(request, { ok: false, error: "Custom gradients, Nitro banners, and uploads require ★ Golden Cheddar!" }, 403);

      if (bgType === "theme" && !/^[a-z0-9-]+$/.test(bgValue)) return jsonRes(request, { ok: false, error: "Invalid portrait theme." }, 400);
      if (bgType === "solid" && !/^#[0-9A-Fa-f]{6}$/.test(bgValue)) return jsonRes(request, { ok: false, error: "Invalid solid portrait color." }, 400);
      if (bgType === "gradient" && !/^#[0-9A-Fa-f]{6},#[0-9A-Fa-f]{6}$/.test(bgValue)) return jsonRes(request, { ok: false, error: "Invalid portrait gradient." }, 400);
      if (bgType === "banner") {
        if (!user.banner) return jsonRes(request, { ok: false, error: "No Nitro banner detected on your Discord account!" }, 400);
        bgValue = user.banner; // Always pull directly from verified Discord session
      }
      if (bgType === "upload" && !bgValue.startsWith(`${SUPABASE_URL}/storage/v1/object/public/rank-bgs/${user.id}-`)) {
        return jsonRes(request, { ok: false, error: "Invalid uploaded portrait image." }, 400);
      }

      const shellType = String(c.shell_type || "theme");
      const shellValue = String(c.shell_value || "cheese-dark");
      if (!["theme", "solid", "gradient", "upload"].includes(shellType)) return jsonRes(request, { ok: false, error: "Invalid outer shell type." }, 400);
      if (["solid", "gradient", "upload"].includes(shellType) && !isGC) return jsonRes(request, { ok: false, error: "Custom outer card shells require ★ Golden Cheddar!" }, 403);
      if (shellType === "theme" && !/^[a-z0-9-]+$/.test(shellValue)) return jsonRes(request, { ok: false, error: "Invalid shell theme." }, 400);
      if (shellType === "solid" && !/^#[0-9A-Fa-f]{6}$/.test(shellValue)) return jsonRes(request, { ok: false, error: "Invalid shell color." }, 400);
      if (shellType === "gradient" && !/^#[0-9A-Fa-f]{6},#[0-9A-Fa-f]{6}$/.test(shellValue)) return jsonRes(request, { ok: false, error: "Invalid shell gradient." }, 400);
      if (shellType === "upload" && !shellValue.startsWith(`${SUPABASE_URL}/storage/v1/object/public/rank-bgs/${user.id}-`)) {
        return jsonRes(request, { ok: false, error: "Invalid uploaded shell image." }, 400);
      }

      const patternType = String(c.pattern_type || "stripes");
      if (!["stripes", "grid", "bubbles", "scanlines", "off"].includes(patternType)) return jsonRes(request, { ok: false, error: "Invalid pattern." }, 400);
      if (patternType === "scanlines" && !isGC) return jsonRes(request, { ok: false, error: "Scanlines require ★ Golden Cheddar!" }, 403);

      const patternColor = String(c.pattern_color || "").trim();
      if (patternColor !== "") {
        if (!isGC) return jsonRes(request, { ok: false, error: "Custom pattern colors require ★ Golden Cheddar!" }, 403);
        if (!/^#[0-9A-Fa-f]{6}$/.test(patternColor)) return jsonRes(request, { ok: false, error: "Invalid pattern color." }, 400);
      }

      const foilStyle = String(c.foil_style || "gold");
      if (!["gold", "rainbow", "laser", "off"].includes(foilStyle)) return jsonRes(request, { ok: false, error: "Invalid foil style." }, 400);
      if (["rainbow", "laser"].includes(foilStyle) && !isGC) return jsonRes(request, { ok: false, error: "Rainbow Holo & Laser sweeps require ★ Golden Cheddar!" }, 403);

      const textColor = String(c.text_color || "#fff8eb");
      const accentColor = String(c.accent_color || "#ffb703");
      if (!/^#[0-9A-Fa-f]{6}$/.test(textColor) || !/^#[0-9A-Fa-f]{6}$/.test(accentColor)) {
        return jsonRes(request, { ok: false, error: "Invalid text or accent color." }, 400);
      }

      const overlayOpacity = Math.min(85, Math.max(0, Math.round(Number(c.overlay_opacity ?? 45))));
      let badgeIcon = String(c.badge_icon || "").trim();
      if (badgeIcon !== "") {
        const tier = ROLE_TIERS.find(t => t.icon === badgeIcon);
        if (!tier) return jsonRes(request, { ok: false, error: "Invalid runner sprite." }, 400);
        if (!isGC && tier.level > 5 && lvl < tier.level) {
          return jsonRes(request, { ok: false, error: `That runner unlocks at Level ${tier.level} or with ★ Golden Cheddar!` }, 403);
        }
      }

      const row = {
        user_id: user.id,
        card_style: cardStyle,
        bg_type: bgType,
        bg_value: bgValue.slice(0, 260),
        shell_type: shellType,
        shell_value: shellValue.slice(0, 260),
        pattern_type: patternType,
        pattern_color: patternColor,
        foil_style: foilStyle,
        text_color: textColor,
        accent_color: accentColor,
        overlay_opacity: overlayOpacity,
        badge_icon: badgeIcon,
        updated_at: new Date().toISOString()
      };

      const saveRes = await fetch(
        `${SUPABASE_URL}/rest/v1/rank_cards?on_conflict=user_id`,
        {
          method: "POST",
          headers: { ...sbHeaders(), Prefer: "resolution=merge-duplicates,return=representation" },
          body: JSON.stringify(row)
        }
      );

      if (!saveRes.ok) {
        return jsonRes(request, { ok: false, error: `Save failed: ${await saveRes.text()}` }, 500);
      }

      return jsonRes(request, { ok: true, card: row });
    }

    // 4. Submit Secret Arcade Score (with server-side signed duration & rate anti-cheat)
    if (action === "arcade_submit") {
      const startData = verifyPayload(String(body.start_token || ""));
      if (!startData || startData.typ !== "arcade") {
        return jsonRes(request, { ok: false, error: "Invalid or expired arcade run token." }, 400);
      }

      const score = Math.floor(Number(body.score));
      const elapsedSec = (Date.now() - Number(startData.ts)) / 1000;
      const maxPlausible = Math.round(elapsedSec * 70) + 450;

      if (!Number.isFinite(score) || score < 0 || score > 50_000 || elapsedSec < 3 || score > maxPlausible) {
        return jsonRes(request, { ok: false, error: "Score rejected by anti-cheat verification." }, 400);
      }

      const getRes = await fetch(
        `${SUPABASE_URL}/rest/v1/arcade_scores?user_id=eq.${encodeURIComponent(user.id)}&select=*&limit=1`,
        { headers: sbHeaders() }
      );
      const existingArr = getRes.ok ? await getRes.json() : [];
      const existing = existingArr?.[0] || null;
      const prevBest = existing ? Number(existing.best_score) || 0 : 0;
      const isNewRecord = !existing || score > prevBest;
      const savedBest = isNewRecord ? score : prevBest;

      const payload = {
        user_id: user.id,
        username: user.username,
        avatar_url: user.avatar,
        best_score: savedBest,
        updated_at: new Date().toISOString()
      };

      const writeRes = existing
        ? await fetch(
            `${SUPABASE_URL}/rest/v1/arcade_scores?user_id=eq.${encodeURIComponent(user.id)}`,
            { method: "PATCH", headers: sbHeaders(), body: JSON.stringify(payload) }
          )
        : await fetch(
            `${SUPABASE_URL}/rest/v1/arcade_scores`,
            { method: "POST", headers: sbHeaders(), body: JSON.stringify(payload) }
          );

      if (!writeRes.ok) {
        return jsonRes(request, { ok: false, error: `Could not save score: ${await writeRes.text()}` }, 500);
      }

      return jsonRes(request, {
        ok: true,
        saved_username: user.username,
        saved_best: savedBest,
        is_new_record: isNewRecord
      });
    }

    return jsonRes(request, { ok: false, error: "Unknown action." }, 400);
  } catch (err) {
    return jsonRes(request, { ok: false, error: err?.message || String(err) }, 500);
  }
}
