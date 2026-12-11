const SUPABASE_URL = "https://aedbztuxppynhfcnxqws.supabase.co";
const CARD_BASE = "https://mikes-rank-card.vercel.app/api/rank";
const COOLDOWN_MS = 60_000;

// We'll plug your real Discord Role IDs in here during Step 5 (Kite JSONs)
const ROLE_TIERS = [
  { level: 5,   name: "Left The Nest",       role_id: "" },
  { level: 10,  name: "Brain Loading...",    role_id: "" },
  { level: 15,  name: "Brick Wall Talker",   role_id: "" },
  { level: 20,  name: "Floor Collapser",     role_id: "" },
  { level: 25,  name: "Meme Pirate",         role_id: "" },
  { level: 30,  name: "Wheeze Master",       role_id: "" },
  { level: 35,  name: "Street Wanderer",     role_id: "" },
  { level: 40,  name: "Live Mike Reactor",   role_id: "" },
  { level: 45,  name: "Scheming Rodent",     role_id: "" },
  { level: 50,  name: "World Explorer",      role_id: "" },
  { level: 60,  name: "Blue Jacket Legend",  role_id: "" },
  { level: 70,  name: "Certified Chaos Rat", role_id: "" },
  { level: 80,  name: "Mike Approved",       role_id: "" },
  { level: 90,  name: "Lore Keeper",         role_id: "" },
  { level: 100, name: "The Ultimate Mike",   role_id: "" }
];

function getTierForLevel(lvl) {
  let cur = null;
  for (const t of ROLE_TIERS) if (lvl >= t.level) cur = t;
  return cur;
}

function isWeekendUTC() {
  const day = new Date().getUTCDay(); // 0 = Sun, 6 = Sat
  return day === 0 || day === 6;
}

function parseBool(val) {
  if (typeof val === "boolean") return val;
  const s = String(val ?? "").trim().toLowerCase();
  return s === "true" || s === "1" || s === "yes";
}

// Quick status check so you can verify env vars in Chrome (never leaks secrets)
export async function GET() {
  return Response.json({
    status: "online",
    configured: {
      bot_secret: Boolean(process.env.BOT_SECRET),
      supabase_service_key: Boolean(process.env.SUPABASE_SERVICE_KEY)
    },
    weekend_boost_active: isWeekendUTC()
  });
}

export async function POST(request) {
  try {
    const botSecret = process.env.BOT_SECRET;
    const serviceKey = process.env.SUPABASE_SERVICE_KEY;

    if (!botSecret || !serviceKey) {
      return Response.json(
        { ok: false, error: "Missing BOT_SECRET or SUPABASE_SERVICE_KEY in Vercel." },
        { status: 500 }
      );
    }

    let body = {};
    try {
      body = await request.json();
    } catch {
      return Response.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
    }

    const headerSecret = request.headers.get("x-bot-secret") || "";
    const providedSecret = headerSecret || String(body.secret || "");
    if (providedSecret !== botSecret) {
      return Response.json({ ok: false, error: "Unauthorized." }, { status: 401 });
    }

    const userId = String(body.user_id || "").trim();
    if (!userId) {
      return Response.json({ ok: false, error: "Missing user_id." }, { status: 400 });
    }

    const username = String(body.username || "").trim().slice(0, 40);
    const avatarUrl = String(body.avatar_url || "").trim();
    const hasBoosterField = body.is_booster !== undefined && body.is_booster !== null && body.is_booster !== "";
    const isBoosterInput = parseBool(body.is_booster);

    const sbHeaders = {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
      Accept: "application/json"
    };

    // 1. Fetch existing member row
    const getRes = await fetch(
      `${SUPABASE_URL}/rest/v1/leaderboard?user_id=eq.${encodeURIComponent(userId)}&select=*&limit=1`,
      { headers: sbHeaders }
    );
    if (!getRes.ok) {
      return Response.json({ ok: false, error: `Supabase read failed: ${await getRes.text()}` }, { status: 500 });
    }
    const existingArr = await getRes.json();
    const existing = existingArr?.[0] || null;

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const finalBooster = hasBoosterField ? isBoosterInput : Boolean(existing?.is_booster);

    // 2. Check 1-minute cooldown (still syncs Golden Cheddar status if it changed)
    if (existing?.last_xp_at) {
      const lastMs = Date.parse(existing.last_xp_at);
      if (!Number.isNaN(lastMs) && nowMs - lastMs < COOLDOWN_MS) {
        if (hasBoosterField && Boolean(existing.is_booster) !== finalBooster) {
          await fetch(
            `${SUPABASE_URL}/rest/v1/leaderboard?user_id=eq.${encodeURIComponent(userId)}`,
            {
              method: "PATCH",
              headers: sbHeaders,
              body: JSON.stringify({ is_booster: finalBooster })
            }
          );
        }
        return Response.json({
          ok: true,
          on_cooldown: true,
          leveled_up: false,
          level: Number(existing.level) || 0,
          xp: Number(existing.xp) || 0,
          is_booster: finalBooster
        });
      }
    }

    // 3. Roll XP (15–25 base, 1.5x on Sat/Sun UTC for Golden Cheddar)
    const baseXp = Math.floor(Math.random() * 11) + 15;
    const weekendBoost = finalBooster && isWeekendUTC();
    const xpGained = weekendBoost ? Math.round(baseXp * 1.5) : baseXp;

    const oldLevel = existing ? Number(existing.level) || 0 : 0;
    let level = oldLevel;
    let xp = (existing ? Number(existing.xp) || 0 : 0) + xpGained;

    while (xp >= (level + 1) * 100) {
      xp -= (level + 1) * 100;
      level += 1;
    }

    const leveledUp = level > oldLevel;
    const oldTier = getTierForLevel(oldLevel);
    const newTier = getTierForLevel(level);
    const tierUnlocked = Boolean(newTier && (!oldTier || newTier.level > oldTier.level));

    const payload = {
      user_id: userId,
      username: username || existing?.username || "Rat Member",
      avatar_url: avatarUrl || existing?.avatar_url || "",
      level,
      xp,
      is_booster: finalBooster,
      last_xp_at: nowIso
    };

    // 4. Save updated row to Supabase
    const writeRes = existing
      ? await fetch(
          `${SUPABASE_URL}/rest/v1/leaderboard?user_id=eq.${encodeURIComponent(userId)}`,
          { method: "PATCH", headers: sbHeaders, body: JSON.stringify(payload) }
        )
      : await fetch(
          `${SUPABASE_URL}/rest/v1/leaderboard`,
          { method: "POST", headers: sbHeaders, body: JSON.stringify(payload) }
        );

    if (!writeRes.ok) {
      return Response.json({ ok: false, error: `Supabase write failed: ${await writeRes.text()}` }, { status: 500 });
    }

    return Response.json({
      ok: true,
      on_cooldown: false,
      leveled_up: leveledUp,
      old_level: oldLevel,
      level,
      xp,
      needed: (level + 1) * 100,
      xp_gained: xpGained,
      is_booster: finalBooster,
      weekend_boost: weekendBoost,
      tier_unlocked: tierUnlocked,
      tier_name: newTier ? newTier.name : "",
      role_id: newTier ? newTier.role_id : "",
      card_url: `${CARD_BASE}?id=${encodeURIComponent(userId)}&v=${nowMs}`
    });
  } catch (err) {
    return Response.json({ ok: false, error: err?.message || String(err) }, { status: 500 });
  }
}
