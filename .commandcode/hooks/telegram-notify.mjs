#!/usr/bin/env node
/**
 * Kirim laporan ke Telegram saat sesi Command Code dimulai dan saat satu turn selesai.
 *
 * Dipasang lewat `.commandcode/settings.json`:
 *   SessionStart → 🚀 sesi dimulai
 *   Stop         → ✅ tugas selesai (durasi, folder, permintaan, hasil, jumlah aksi)
 *
 * Kredensial, urut prioritas:
 *   1. env TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID
 *   2. .commandcode/hooks/telegram-secrets.json  { "token": "...", "chatId": "..." }
 *
 * Kunci opsional di file yang sama:
 *   notifyStart        (default true)  kirim pesan saat sesi mulai
 *   silentStart        (default true)  pesan mulai tanpa bunyi
 *   minSeconds         (default 0)     abaikan turn yang lebih singkat dari ini
 *   silentUnderSeconds (default 20)    turn lebih singkat dikirim tanpa bunyi
 *   maxResultChars     (default 1800)
 *   hashtags           (default true)
 *
 * Tanpa kredensial, hook diam (exit 0, tidak menghalangi apa pun).
 */

import { readFileSync, existsSync } from "node:fs";
import { basename, join } from "node:path";

const API = "https://api.telegram.org/bot";
const ID = "telegram-notify";

// ---------- kredensial & opsi ----------

function loadSettings() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  if (token && chatId) return { token, chatId };

  const projectDir = process.env.COMMANDCODE_PROJECT_DIR || process.cwd();
  const file = join(projectDir, ".commandcode", "hooks", "telegram-secrets.json");
  if (!existsSync(file)) return {};
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8"));
    return { ...parsed, token: parsed.token?.trim(), chatId: String(parsed.chatId ?? "").trim() };
  } catch {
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

function clipOne(s, max) {
  const one = s.replace(/\s+/g, " ").trim();
  return one.length > max ? `${one.slice(0, max - 1)}…` : one;
}

const FILE_RE = /(?<![\w/:.@-])(?:[\w.@[\]-]+\/)*[A-Za-z_][\w-]*(?:\.[A-Za-z][\w-]+)+(?![\w/-])/g;

/** Markdown → HTML yang diterima Telegram. */
function mdToHtml(md, inQuote = false) {
  const stash = [];
  const keep = (html) => {
    stash.push(html);
    return `\u0001${stash.length - 1}\u0002`;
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

  for (let pass = 0; pass < 3 && /\u0001\d+\u0002/.test(t); pass++) {
    t = t.replace(/\u0001(\d+)\u0002/g, (_m, i) => stash[Number(i)] ?? "");
  }
  return t.replace(/\n{3,}/g, "\n\n").trim();
}

/** Kepala = paragraf pertama yang selalu terlihat; sisa bisa dibuka. */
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

// ---------- transkrip ----------

/**
 * Turn terakhir dari transcript JSONL Command Code:
 * permintaan user terakhir (source "user"), lalu teks asisten sesudahnya.
 * Durasi dihitung dari timestamp pesan user tersebut — tidak perlu state.
 */
function describeTurn(transcriptPath) {
  const empty = { ask: "", done: "", tools: 0, startedAt: 0 };
  if (!transcriptPath || !existsSync(transcriptPath)) return empty;

  let lines;
  try {
    lines = readFileSync(transcriptPath, "utf8").split("\n");
  } catch {
    return empty;
  }

  const msgs = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    let rec;
    try {
      rec = JSON.parse(line);
    } catch {
      continue;
    }
    if (rec?.type !== "message") continue;
    const role = rec.message?.role;
    if (role !== "user" && role !== "assistant") continue;
    msgs.push({
      role,
      source: rec.message?.meta?.source,
      blocks: Array.isArray(rec.message?.content) ? rec.message.content : [],
      at: Date.parse(rec.timestamp ?? "") || 0,
    });
  }

  let lastUser = -1;
  for (let i = msgs.length - 1; i >= 0; i--) {
    if (msgs[i].role === "user" && msgs[i].source === "user") {
      lastUser = i;
      break;
    }
  }
  if (lastUser < 0) return empty;

  const ask = msgs[lastUser].blocks
    .filter((b) => b?.type === "text" && typeof b.text === "string")
    .map((b) => b.text.trim())
    .filter(Boolean)
    .join("\n\n");

  let done = "";
  let tools = 0;
  for (let i = lastUser + 1; i < msgs.length; i++) {
    const m = msgs[i];
    if (m.role !== "assistant") continue;
    for (const b of m.blocks) {
      if (b?.type === "tool_use") tools++;
    }
  }
  for (let i = msgs.length - 1; i > lastUser && !done; i--) {
    const m = msgs[i];
    if (m.role !== "assistant") continue;
    for (let k = m.blocks.length - 1; k >= 0; k--) {
      const b = m.blocks[k];
      if (b?.type === "text" && typeof b.text === "string" && b.text.trim()) {
        done = b.text.trim();
        break;
      }
    }
  }

  return { ask, done, tools, startedAt: msgs[lastUser].at };
}

// ---------- laporan ----------

function buildDoneReport({ duration, dir, sid, ask, done, tools, maxResult, hashtags }) {
  const lines = [`✅ <b>Tugas selesai</b>${duration ? ` · ${esc(duration)}` : ""}`];

  const where = [dir ? `<code>${esc(dir)}</code>` : "", sid ? `<code>#${esc(sid)}</code>` : ""].filter(Boolean).join(" · ");
  if (where) lines.push(`📁 ${where}`);

  const askText = ask ? clipMarkdown(ask.trim(), 400).text : "";
  if (askText) lines.push("", "📨 <b>Diminta</b>", `<blockquote>${mdToHtml(askText, true)}</blockquote>`);

  if (done) {
    const { head, rest, cut } = splitResult(done, maxResult);
    lines.push("", "💬 <b>Hasil</b>", mdToHtml(head));
    if (rest) lines.push(`<blockquote expandable>${mdToHtml(rest, true)}</blockquote>`);
    if (cut) lines.push("<i>… dipotong, lengkapnya ada di Command Code</i>");
  }

  const tag = dir.replace(/[^A-Za-z0-9_]+/g, "_").replace(/^_+|_+$/g, "");
  const tail = [
    tools > 0 ? `🔧 ${tools} aksi` : "",
    hashtags ? ["#selesai", tag ? `#${tag}` : ""].filter(Boolean).join(" ") : "",
  ]
    .filter(Boolean)
    .join(" · ");
  if (tail) lines.push("", tail);

  return lines.join("\n");
}

// ---------- kirim ----------

async function send(token, chatId, html, silent) {
  if (process.env.TELEGRAM_DEBUG === "1") {
    console.error(`[${ID}] dry-run, tidak dikirim:\n${html}`);
    return;
  }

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

// ---------- main ----------

async function main() {
  const cfg = loadSettings();
  if (!cfg.token || !cfg.chatId) return;

  const raw = await new Promise((resolve) => {
    let buf = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (c) => (buf += c));
    process.stdin.on("end", () => resolve(buf));
    process.stdin.on("error", () => resolve(buf));
  });

  let payload = {};
  try {
    payload = JSON.parse(raw);
  } catch {
    payload = {};
  }

  const event = payload.hook_event_name || process.env.COMMANDCODE_HOOK_EVENT || "";
  const cwd = payload.cwd || process.env.COMMANDCODE_PROJECT_DIR || process.cwd();
  const dir = basename(cwd);
  const sessionId = payload.session_id || process.env.COMMANDCODE_SESSION_ID || "";
  const sid = sessionId ? sessionId.slice(-6) : "";

  if (event === "SessionStart") {
    if (cfg.notifyStart === false) return;
    const source = payload.source ? ` · ${esc(payload.source)}` : "";
    const where = [dir ? `<code>${esc(dir)}</code>` : "", sid ? `<code>#${esc(sid)}</code>` : ""].filter(Boolean).join(" · ");
    const html = [`🚀 <b>Sesi dimulai</b>${source}`, where ? `📁 ${where}` : "", "", "#mulai"].filter(Boolean).join("\n");
    await send(cfg.token, cfg.chatId, html, cfg.silentStart !== false);
    return;
  }

  if (event !== "Stop") return;

  const turn = describeTurn(payload.transcript_path);
  const durationMs = turn.startedAt ? Date.now() - turn.startedAt : 0;
  const seconds = durationMs / 1000;

  if (cfg.minSeconds && seconds < cfg.minSeconds) return;

  const html = buildDoneReport({
    duration: fmtDuration(durationMs),
    dir,
    sid,
    ask: turn.ask,
    done: turn.done,
    tools: turn.tools,
    maxResult: cfg.maxResultChars && cfg.maxResultChars > 200 ? cfg.maxResultChars : 1800,
    hashtags: cfg.hashtags !== false,
  });

  const silent = !!cfg.silentUnderSeconds && seconds < cfg.silentUnderSeconds;
  await send(cfg.token, cfg.chatId, html, silent);
}

main()
  .catch((e) => console.error(`[${ID}]`, e))
  .finally(() => process.exit(0));
