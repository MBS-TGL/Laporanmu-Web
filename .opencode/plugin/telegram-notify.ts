/**
 * Notifikasi Telegram untuk OpenCode.
 *
 * Salinan dari Esceha.id memakai `Plugin.define({ id, setup })` (@opencode/plugin 2.x)
 * dan event `session.execution.*`. OpenCode 1.19.3 yang terpasang hanya menerima
 * default export `{ id, server() }` dan memancarkan `session.idle` / `session.error`,
 * jadi plugin ini ditulis ulang mengikuti API yang benar-benar ada.
 *
 * Bentuk laporan:
 *   ✅ Tugas selesai · 6m 31s
 *   📁 Laporanmu-Web · #a1b2c3
 *   📨 Diminta    ← permintaan user terakhir
 *   💬 Hasil      ← paragraf pertama terlihat, sisanya di kutipan yang bisa dibuka
 *   🔧 14 aksi · #selesai #Laporanmu_Web
 *
 * Kredensial: env TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID, atau
 * `secrets.json` di sebelah file ini (sudah di-gitignore).
 * Opsi tambahan dibaca dari file yang sama: minSeconds, silentUnderSeconds,
 * maxResultChars, hashtags, pingOnLoad.
 *
 * Tanpa kredensial, plugin diam (no-op).
 */

import { readFileSync, statSync } from "node:fs";

const ID = "telegram-notify";
const API = "https://api.telegram.org/bot";

let cache = null;
let cacheKey = "";

function currentSecrets() {
  const envToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const envChat = process.env.TELEGRAM_CHAT_ID?.trim();
  if (envToken && envChat) return { token: envToken, chatId: envChat };

  try {
    const url = new URL("./telegram-notify.secrets.json", import.meta.url);
    const st = statSync(url);
    const key = `${st.mtimeMs}:${st.size}`;
    if (cache && cacheKey === key) return cache;
    const parsed = JSON.parse(readFileSync(url, "utf8").replace(/^\uFEFF/, ""));
    cache = { ...parsed, token: parsed.token?.trim(), chatId: String(parsed.chatId ?? "").trim() };
    cacheKey = key;
    return cache;
  } catch {
    cache = null;
    cacheKey = "";
    return {};
  }
}

// ---------- helpers murni ----------

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escAttr = (s) => esc(s).replace(/"/g, "&quot;");

function stripHtml(html) {
  return html
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");
}

function fmtDuration(ms) {
  if (!Number.isFinite(ms) || ms < 0) return "";
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rest = s % 60;
  if (m < 60) return rest ? `${m}m ${rest}s` : `${m}m`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

function baseName(p) {
  if (!p) return "";
  const parts = p.replace(/[\\/]+$/, "").split(/[\\/]/);
  return parts[parts.length - 1] || p;
}

function clipMarkdown(md, max) {
  if (md.length <= max) return { text: md, cut: false };
  let t = md.slice(0, max);
  const code = t.charCodeAt(t.length - 1);
  if (code >= 0xd800 && code <= 0xdbff) t = t.slice(0, -1);
  const nl = t.lastIndexOf("\n");
  if (nl > max * 0.6) t = t.slice(0, nl);
  if ((t.match(/```/g) ?? []).length % 2 === 1) t += "\n```";
  return { text: t.trimEnd(), cut: true };
}

const FILE_RE = /(?<![\w/:.@-])(?:[\w.@[\]-]+\/)*[A-Za-z_][\w-]*(?:\.[A-Za-z][\w-]+)+(?![\w/-])/g;

/** Markdown → HTML yang diterima Telegram. */
function mdToHtml(md, inQuote = false) {
  const stash = [];
  const keep = (html) => {
    stash.push(html);
    return `\uE000${stash.length - 1}\uE001`;
  };

  let t = md.replace(/\r\n?/g, "\n");

  t = t.replace(/```[^\n]*\n([\s\S]*?)```/g, (_m, code) => {
    const body = code.replace(/\n$/, "");
    if (inQuote) return keep(body.split("\n").map((l) => (l ? `<code>${esc(l)}</code>` : "")).join("\n"));
    return keep(`<pre>${esc(body)}</pre>`);
  });
  t = t.replace(/```/g, "");

  t = t.replace(/`([^`\n]+)`/g, (_m, c) => keep(`<code>${esc(c)}</code>`));

  t = t.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, (_m, label, url) =>
    keep(`<a href="${escAttr(url)}">${esc(label)}</a>`)
  );

  t = esc(t);

  const isSep = (l) => /^\s*\|?(\s*:?-+:?\s*\|)+(\s*:?-+:?\s*)?$/.test(l);
  const lines = t.split("\n");
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    let l = lines[i] ?? "";

    if (/^\s*\|.*\|\s*$/.test(l)) {
      if (isSep(l)) continue;
      const cells = l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      const header = i + 1 < lines.length && isSep(lines[i + 1] ?? "");
      out.push(header ? `<b>${cells.join(" · ")}</b>` : `• ${cells.join(" — ")}`);
      continue;
    }

    const h = l.match(/^\s{0,3}#{1,6}\s+(.*)$/);
    if (h) {
      out.push(`<b>${(h[1] ?? "").replace(/\*\*/g, "")}</b>`);
      continue;
    }

    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) {
      out.push("──────");
      continue;
    }

    const b = l.match(/^(\s*)[-*+]\s+(.*)$/);
    if (b) {
      const lvl = Math.min(3, Math.floor((b[1] ?? "").length / 2));
      l = `${"  ".repeat(lvl)}${lvl ? "◦" : "•"} ${b[2] ?? ""}`;
    } else {
      l = l.replace(/^(\s*)&gt;\s?/, "$1▎");
    }
    out.push(l);
  }
  t = out.join("\n");

  t = t.replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>");
  t = t.replace(FILE_RE, (m) => `<code>${m}</code>`);

  for (let pass = 0; pass < 3 && /\uE000\d+\uE001/.test(t); pass++) {
    t = t.replace(/\uE000(\d+)\uE001/g, (_m, i) => stash[Number(i)] ?? "");
  }
  return t.replace(/\n{3,}/g, "\n\n").trim();
}

function splitResult(md, max) {
  const { text, cut } = clipMarkdown(md.trim(), max);
  const m = text.match(/^([\s\S]*?)(?:\n\s*\n|$)/);
  let head = (m?.[1] ?? text).trim();
  let rest = text.slice(head.length).trim();

  if (head.length > 420) {
    const window = head.slice(0, 360);
    const at = Math.max(window.lastIndexOf(". "), window.lastIndexOf("\n"));
    const cutAt = at > 120 ? at + 1 : 360;
    rest = `${head.slice(cutAt).trim()}${rest ? `\n\n${rest}` : ""}`;
    head = head.slice(0, cutAt).trim();
  }
  return { head, rest, cut };
}

function clipOne(s, max) {
  const one = s.replace(/\s+/g, " ").trim();
  return one.length > max ? `${one.slice(0, max - 1)}…` : one;
}

function errText(e) {
  if (e == null) return "tidak diketahui";
  if (typeof e === "string") return e;
  if (e instanceof Error) return e.message;
  if (typeof e === "object") {
    if (typeof e.message === "string") return e.message;
    try {
      return JSON.stringify(e).slice(0, 500);
    } catch {
      return String(e);
    }
  }
  return String(e);
}

function buildReport(r) {
  const head =
    r.kind === "succeeded" ? "✅ <b>Tugas selesai</b>" : r.kind === "failed" ? "❌ <b>Tugas gagal</b>" : "⏹ <b>Tugas dihentikan</b>";
  const lines = [`${head}${r.duration ? ` · ${esc(r.duration)}` : ""}`];

  const where = [r.dir ? `<code>${esc(r.dir)}</code>` : "", r.sid ? `<code>#${esc(r.sid)}</code>` : ""].filter(Boolean).join(" · ");
  if (where) lines.push(`📁 ${where}`);

  const ask = r.ask ? clipMarkdown(r.ask.trim(), 400).text : "";
  if (ask) lines.push("", "📨 <b>Diminta</b>", `<blockquote>${mdToHtml(ask, true)}</blockquote>`);

  if (r.done.trim()) {
    const { head: h, rest, cut } = splitResult(r.done, r.maxResult);
    lines.push("", "💬 <b>Hasil</b>", mdToHtml(h));
    if (rest) lines.push(`<blockquote expandable>${mdToHtml(rest, true)}</blockquote>`);
    if (cut) lines.push("<i>… dipotong, lengkapnya ada di OpenCode</i>");
  }

  if (r.kind === "failed") {
    lines.push("", "⚠️ <b>Error</b>", `<pre>${esc(clipOne(r.error ?? "tidak diketahui", 600))}</pre>`);
  }

  const status = r.kind === "succeeded" ? "selesai" : r.kind === "failed" ? "gagal" : "dihentikan";
  const tag = r.dir.replace(/[^A-Za-z0-9_]+/g, "_").replace(/^_+|_+$/g, "");
  const tail = [
    r.tools > 0 ? `🔧 ${r.tools} aksi` : "",
    r.hashtags ? [`#${status}`, tag ? `#${tag}` : ""].filter(Boolean).join(" ") : "",
  ]
    .filter(Boolean)
    .join(" · ");
  if (tail) lines.push("", tail);

  return lines.join("\n");
}

// ---------- kirim ----------

async function send(token, chatId, html, silent) {
  const post = (text, parseMode) =>
    fetch(`${API}${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: parseMode,
        disable_web_page_preview: true,
        disable_notification: silent || undefined,
      }),
    });

  let res = await post(html, "HTML");

  if (res.status === 429) {
    const j = await res.json().catch(() => null);
    const wait = Math.min(Number(j?.parameters?.retry_after ?? 2), 8);
    await new Promise((r) => setTimeout(r, wait * 1000));
    res = await post(html, "HTML");
  }

  if (res.status === 400) {
    const body = await res.text().catch(() => "");
    if (/parse entities|can't parse/i.test(body)) {
      res = await post(stripHtml(html).slice(0, 4000));
    } else {
      console.error(`[${ID}] Telegram 400: ${body.slice(0, 200)}`);
      return;
    }
  }

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.error(`[${ID}] Telegram ${res.status}: ${body.slice(0, 200)}`);
  }
}

/**
 * Turn terakhir lewat SDK 1.19.x:
 * `client.session.messages({ path: { id } })` → [{ info, parts }].
 * `info.role` = "user" | "assistant"; teks ada di `parts[].type === "text"`.
 */
async function describeTurn(client, sessionID) {
  const empty = { ask: "", done: "", tools: 0, startedAt: 0 };
  let list;
  try {
    const res = await client.session.messages({ path: { id: sessionID } });
    list = res?.data;
  } catch {
    return empty;
  }
  if (!Array.isArray(list)) return empty;

  const msgs = list.map((m) => ({
    role: m?.info?.role,
    parts: Array.isArray(m?.parts) ? m.parts : [],
    at: Number(m?.info?.time?.created ?? 0),
  }));

  let lastUser = -1;
  for (let i = msgs.length - 1; i >= 0; i--) {
    if (msgs[i].role === "user") {
      lastUser = i;
      break;
    }
  }
  if (lastUser < 0) return empty;

  const ask = msgs[lastUser].parts
    .filter((p) => p?.type === "text" && typeof p.text === "string")
    .map((p) => p.text.trim())
    .filter(Boolean)
    .join("\n\n");

  let done = "";
  let tools = 0;
  for (let i = lastUser + 1; i < msgs.length; i++) {
    if (msgs[i].role !== "assistant") continue;
    for (const p of msgs[i].parts) {
      if (p?.type === "tool") tools++;
    }
  }
  for (let i = msgs.length - 1; i > lastUser && !done; i--) {
    if (msgs[i].role !== "assistant") continue;
    for (let k = msgs[i].parts.length - 1; k >= 0; k--) {
      const p = msgs[i].parts[k];
      if (p?.type === "text" && typeof p.text === "string" && p.text.trim()) {
        done = p.text.trim();
        break;
      }
    }
  }

  return { ask, done, tools, startedAt: msgs[lastUser].at };
}

export default {
  id: ID,
  async server({ client, directory }) {
    const cfg = currentSecrets();

    const notify = (html, silent = false) => {
      const { token, chatId } = currentSecrets();
      if (!token || !chatId) return;
      send(token, chatId, html, silent).catch((e) => console.error(`[${ID}]`, e));
    };

    if (cfg.pingOnLoad) notify("🔔 <b>Notifikasi OpenCode aktif.</b>");

    return {
      async event({ event }) {
        const type = event?.type;
        if (type !== "session.idle" && type !== "session.error") return;

        const sessionID = event?.properties?.sessionID;
        if (!sessionID) return;

        let info = {};
        try {
          const res = await client.session.get({ path: { id: sessionID } });
          info = res?.data ?? {};
        } catch {
          /* sesi mungkin sudah terhapus */
        }

        if (info.parentID) return;

        const turn = await describeTurn(client, sessionID);
        // Durasi dari waktu pesan user terakhir; `session.idle` tidak didahului
        // event "started" di 1.19.x, jadi tidak ada state yang bisa dipegang.
        const duration = turn.startedAt ? Date.now() - turn.startedAt : 0;

        if (cfg.minSeconds && duration < cfg.minSeconds * 1000) return;

        const kind = type === "session.error" ? "failed" : "succeeded";

        const html = buildReport({
          kind,
          duration: fmtDuration(duration),
          dir: baseName(info.directory ?? directory),
          sid: sessionID.slice(-6),
          ask: turn.ask,
          done: turn.done,
          tools: turn.tools,
          error: kind === "failed" ? errText(event?.properties?.error) : undefined,
          maxResult: cfg.maxResultChars && cfg.maxResultChars > 200 ? cfg.maxResultChars : 1800,
          hashtags: cfg.hashtags !== false,
        });

        const silent = !!cfg.silentUnderSeconds && duration / 1000 < cfg.silentUnderSeconds;
        notify(html, silent);
      },
    };
  },
};
