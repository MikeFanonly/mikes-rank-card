import { ImageResponse } from "@vercel/og";

export const config = {
  runtime: "edge"
};

const SUPABASE_URL = "https://aedbztuxppynhfcnxqws.supabase.co";
const SUPABASE_KEY = "sb_publishable_1mi-O5wUR5AR8XS7U0Ev2Q_bSKUpyZ8";
const SITE_BASE = "https://mikefanonly.github.io/mikes-fanclub";

const THEMES = {
  "cheese-cave": "linear-gradient(135deg, #2a1d0f 0%, #140e08 58%, #3b240b 100%)",
  "midnight-rat": "linear-gradient(135deg, #0f172a 0%, #1e1b4b 55%, #090d16 100%)",
  "golden-vault": "linear-gradient(135deg, #451a03 0%, #78350f 48%, #1c1005 100%)",
  "toxic-cheese": "linear-gradient(135deg, #052e16 0%, #0f172a 58%, #064e3b 100%)",
  "crimson-chaos": "linear-gradient(135deg, #450a0a 0%, #1f0914 55%, #2e1065 100%)",
  "royal-dorime": "linear-gradient(135deg, #2e1065 0%, #170b2e 55%, #422006 100%)"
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

function h(type, props = {}, ...children) {
  const flat = children.flat().filter(c => c !== null && c !== undefined && c !== false);
  const style = type === "div" ? { display: "flex", ...(props.style || {}) } : props.style;
  return {
    type,
    key: null,
    props: {
      ...props,
      ...(style ? { style } : {}),
      ...(flat.length === 1 ? { children: flat[0] } : flat.length > 1 ? { children: flat } : {})
    }
  };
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

function arrayBufferToBase64(buf) {
  const bytes = new Uint8Array(buf);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function fetchDataUri(url) {
  if (!url) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3500);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) return null;
    const ct = (res.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    if (ct !== "image/png" && ct !== "image/jpeg" && ct !== "image/jpg") return null;
    const buf = await res.arrayBuffer();
    if (buf.byteLength > 2_500_000) return null;
    const b64 = arrayBufferToBase64(buf);
    return `data:${ct === "image/jpg" ? "image/jpeg" : ct};base64,${b64}`;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = (searchParams.get("id") || "").trim();
    const userQuery = (searchParams.get("user") || "").trim().toLowerCase();

    let rows = [];
    try {
      const lbRes = await fetch(
        `${SUPABASE_URL}/rest/v1/leaderboard?select=user_id,username,avatar_url,level,xp&order=level.desc,xp.desc`,
        { headers: { apikey: SUPABASE_KEY, Accept: "application/json" } }
      );
      if (lbRes.ok) rows = await lbRes.json();
    } catch {}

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
    let rootBgStyle = { backgroundImage: THEMES["cheese-cave"] };

    if (bgType === "theme") {
      if (bgValue === "mike-banner") {
        bgImageUrl = `${SITE_BASE}/banner.jpg`;
      } else {
        rootBgStyle = { backgroundImage: THEMES[bgValue] || THEMES["cheese-cave"] };
      }
    } else if (bgType === "solid") {
      rootBgStyle = { backgroundColor: safeHex(bgValue, "#1a140e") };
    } else if (bgType === "gradient") {
      const parts = String(bgValue).split(",").map(s => s.trim());
      const c1 = safeHex(parts[0], "#2a1d0f");
      const c2 = safeHex(parts[1], "#110d09");
      rootBgStyle = { backgroundImage: `linear-gradient(135deg, ${c1} 0%, ${c2} 100%)` };
    } else if (bgType === "banner" && bgValue.startsWith("https://cdn.discordapp.com/")) {
      bgImageUrl = toSafeDiscordPng(bgValue, 1024);
    }

    const chosenBadge = cardCfg?.badge_icon && /\.(png|jpg|jpeg)$/i.test(cardCfg.badge_icon)
      ? `${SITE_BASE}/${cardCfg.badge_icon}`
      : (tier ? `${SITE_BASE}/${tier.png}` : `${SITE_BASE}/hisrat.png`);

    const [avatarUri, bgUri, badgeUri] = await Promise.all([
      fetchDataUri(toSafeDiscordPng(member?.avatar_url, 256))
        .then(u => u || fetchDataUri(`${SITE_BASE}/pfp.jpg`)),
      bgImageUrl ? fetchDataUri(bgImageUrl) : Promise.resolve(null),
      fetchDataUri(chosenBadge)
    ]);

    const username = member ? String(member.username).slice(0, 22) : "Unranked Rat";
    const roleLabel = tier ? `@${tier.name}` : "Fresh Cheese Recruit";
    const careerXp = 50 * lvl * (lvl + 1) + xp;

    const cardTree = h(
      "div",
      {
        style: {
          width: "100%",
          height: "100%",
          position: "relative",
          borderRadius: 28,
          overflow: "hidden",
          alignItems: "center",
          padding: "28px 36px",
          color: textColor,
          border: `3px solid ${accentColor}`,
          ...rootBgStyle
        }
      },
      bgUri && h("img", {
        src: bgUri,
        width: 934,
        height: 282,
        style: { position: "absolute", top: 0, left: 0, width: 934, height: 282, objectFit: "cover" }
      }),
      h("div", {
        style: {
          position: "absolute",
          top: 0,
          left: 0,
          width: 934,
          height: 282,
          backgroundColor: `rgba(12, 9, 6, ${(overlayOpacity / 100).toFixed(2)})`
        }
      }),
      h("div", {
        style: {
          position: "relative",
          width: "100%",
          height: "100%",
          flexDirection: "row",
          alignItems: "center"
        }
      },
        // Left: Avatar with glowing accent ring
        h("div", {
          style: {
            width: 168,
            height: 168,
            borderRadius: 84,
            border: `5px solid ${accentColor}`,
            backgroundColor: "#201811",
            overflow: "hidden",
            flexShrink: 0,
            alignItems: "center",
            justifyContent: "center",
            marginRight: 32
          }
        },
          avatarUri
            ? h("img", { src: avatarUri, width: 158, height: 158, style: { width: 158, height: 158, objectFit: "cover" } })
            : h("div", { style: { fontSize: 64, fontWeight: 700, color: accentColor } }, username[0]?.toUpperCase() || "M")
        ),

        // Right: Info & XP Progress
        h("div", {
          style: {
            flex: 1,
            flexDirection: "column",
            justifyContent: "center",
            height: "100%"
          }
        },
          // Top row: Server tag + Rank + Level
          h("div", {
            style: {
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "flex-end",
              marginBottom: 8
            }
          },
            h("div", { style: { flexDirection: "column" } },
              h("div", {
                style: {
                  fontSize: 15,
                  fontWeight: 700,
                  letterSpacing: 1,
                  color: accentColor,
                  marginBottom: 4
                }
              }, "MIKE'S FANCLUB • RICHARD RAT"),
              h("div", { style: { flexDirection: "row", alignItems: "center" } },
                h("div", { style: { fontSize: 40, fontWeight: 700, color: textColor, marginRight: 12 } }, username),
                badgeUri && h("img", {
                  src: badgeUri,
                  width: 38,
                  height: 38,
                  style: { width: 38, height: 38, objectFit: "contain", borderRadius: 8 }
                })
              )
            ),
            h("div", { style: { flexDirection: "row", alignItems: "flex-end" } },
              h("div", { style: { flexDirection: "row", alignItems: "flex-end", marginRight: 22 } },
                h("div", { style: { fontSize: 18, fontWeight: 700, opacity: 0.72, marginRight: 6, marginBottom: 5 } }, "RANK"),
                h("div", { style: { fontSize: 42, fontWeight: 700, color: textColor } }, rankNum ? `#${rankNum}` : "-")
              ),
              h("div", { style: { flexDirection: "row", alignItems: "flex-end" } },
                h("div", { style: { fontSize: 18, fontWeight: 700, opacity: 0.72, marginRight: 6, marginBottom: 6 } }, "LVL"),
                h("div", { style: { fontSize: 46, fontWeight: 700, color: accentColor } }, String(lvl))
              )
            )
          ),

          // Middle row: Role pill + XP counter
          h("div", {
            style: {
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              marginTop: 6,
              marginBottom: 14
            }
          },
            h("div", {
              style: {
                padding: "6px 16px",
                borderRadius: 999,
                backgroundColor: "rgba(255, 255, 255, 0.10)",
                border: `2px solid ${accentColor}`,
                fontSize: 19,
                fontWeight: 700,
                color: accentColor
              }
            }, roleLabel),
            h("div", { style: { flexDirection: "row", alignItems: "flex-end" } },
              h("div", { style: { fontSize: 23, fontWeight: 700, color: textColor, marginRight: 6 } }, xp.toLocaleString()),
              h("div", { style: { fontSize: 19, fontWeight: 700, opacity: 0.72 } }, `/ ${needed.toLocaleString()} XP (${pct}%)`)
            )
          ),

          // XP Progress Bar
          h("div", {
            style: {
              width: "100%",
              height: 28,
              borderRadius: 14,
              backgroundColor: "rgba(255, 255, 255, 0.14)",
              overflow: "hidden",
              padding: 3
            }
          },
            h("div", {
              style: {
                width: `${Math.max(4, pct)}%`,
                height: 22,
                borderRadius: 11,
                backgroundColor: accentColor
              }
            })
          ),

          // Bottom caption
          h("div", {
            style: {
              flexDirection: "row",
              justifyContent: "space-between",
              marginTop: 10,
              fontSize: 15,
              fontWeight: 700,
              opacity: 0.72
            }
          },
            h("div", {}, member ? `Total Career Cheese: ${careerXp.toLocaleString()} XP` : "Chat in Mike's Fanclub to start earning XP!"),
            h("div", {}, "mikefanonly.github.io/mikes-fanclub")
          )
        )
      )
    );

    const imgRes = new ImageResponse(cardTree, { width: 934, height: 282 });
    const pngBuffer = await imgRes.arrayBuffer();

    return new Response(pngBuffer, {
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
