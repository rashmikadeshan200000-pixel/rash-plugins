import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';

const FOOTER = '\n\n*Rash MD💋*';
const HARDCODED_ALLOWED_NUMBERS = ['94704692361'];

const TARGET_DIRS = [
  path.resolve(process.cwd(), 'commands'),
  path.resolve(process.cwd(), 'plugins')
];

function getTargetDir() {
  for (const dir of TARGET_DIRS) {
    if (fs.existsSync(dir)) return dir;
  }
  const fallback = TARGET_DIRS[0];
  fs.mkdirSync(fallback, { recursive: true });
  return fallback;
}

function extractDigits(value = '') {
  const str = String(value || '');
  const beforeAt = str.split('@')[0];
  const beforeColon = beforeAt.split(':')[0];
  return beforeColon.replace(/[^0-9]/g, '');
}

function getAllowedNumbers() {
  const allowed = new Set();

  for (const num of HARDCODED_ALLOWED_NUMBERS) {
    const digits = extractDigits(num);
    if (digits.length >= 7) {
      allowed.add(digits);
    }
  }

  const envSources = [
    process.env.OWNER_NUMBER || '',
    process.env.OWNER_JID || '',
    process.env.ALLOWED_DEV_NUMBERS || ''
  ];

  for (const raw of envSources) {
    for (const part of String(raw).split(',')) {
      const digits = extractDigits(part);
      if (digits.length >= 7) {
        allowed.add(digits);
      }
    }
  }

  return allowed;
}

function getSenderCandidates(sock, msg, from) {
  const candidates = new Set();

  const rawList = [
    msg?.key?.participant,
    msg?.participant,
    msg?.key?.fromMe ? sock?.user?.id : null,
    !from?.endsWith('@g.us') ? msg?.key?.remoteJid : null,
    !from?.endsWith('@g.us') ? from : null
  ].filter(Boolean);

  for (const item of rawList) {
    const digits = extractDigits(item);
    if (digits.length >= 7) {
      candidates.add(digits);
    }
  }

  return candidates;
}

function isAuthorized(sock, msg, from) {
  const allowed = getAllowedNumbers();
  if (allowed.size === 0) return false;

  const senders = getSenderCandidates(sock, msg, from);
  for (const s of senders) {
    if (allowed.has(s)) return true;
  }

  return false;
}

function extractQuotedText(msg) {
  const m = msg?.message;
  if (!m) return '';

  const ctx =
    m?.extendedTextMessage?.contextInfo ||
    m?.imageMessage?.contextInfo ||
    m?.videoMessage?.contextInfo ||
    m?.documentMessage?.contextInfo ||
    null;

  const q = ctx?.quotedMessage;
  if (!q) return '';

  return (
    q?.conversation ||
    q?.extendedTextMessage?.text ||
    q?.imageMessage?.caption ||
    q?.videoMessage?.caption ||
    q?.documentMessage?.caption ||
    ''
  );
}

function cleanCodeBlock(raw = '') {
  let code = String(raw || '').trim();
  const fenced = code.match(/^```(?:javascript|js|esm)?\s*\n([\s\S]*?)\n```$/i);
  if (fenced?.[1]) {
    code = fenced[1].trim();
  }
  return code;
}

function hasUnsafePatterns(code = '') {
  const forbidden = [
    /\beval\s*\(/i,
    /\bnew\s+Function\s*\(/i,
    /\bchild_process\b/i,
    /\bprocess\.exit\s*\(/i
  ];
  return forbidden.some((re) => re.test(code));
}

async function replySafe(sock, from, msg, text, sendBrandReply) {
  if (typeof sendBrandReply === 'function') {
    return sendBrandReply(sock, from, msg, text, { withImage: false });
  }
  return sock.sendMessage(from, { text }, { quoted: msg });
}

async function runAddPlugin({ sock, from, msg, args, sendBrandReply, commandsMap, syncPluginsWithGitHub }) {
  if (!isAuthorized(sock, msg, from)) {
    return replySafe(
      sock,
      from,
      msg,
      `⛔ *Access Denied:* Only \`94704692361\` can add or modify plugins.${FOOTER}`,
      sendBrandReply
    );
  }

  let rawFileName = (args?.[0] || '').trim();
  let code = '';

  const quotedText = extractQuotedText(msg);

  if (quotedText) {
    code = cleanCodeBlock(quotedText);
    if (!rawFileName) {
      const nameMatch = code.match(/name\s*:\s*['"`]([a-zA-Z0-9_-]+)['"`]/);
      rawFileName = nameMatch?.[1] ? `${nameMatch[1]}.js` : 'custom_plugin.js';
    }
  } else if (args?.length >= 2) {
    code = cleanCodeBlock(args.slice(1).join(' '));
  }

  if (!rawFileName || !code) {
    return replySafe(
      sock,
      from,
      msg,
      `🧩 *Usage:*\n` +
        `1. Reply to a code message with: \`.addplugin filename.js\`\n` +
        `2. Or send: \`.addplugin filename.js <code>\`${FOOTER}`,
      sendBrandReply
    );
  }

  const safeBase = path.basename(rawFileName).replace(/[^a-zA-Z0-9._-]/g, '_');
  const fileName = safeBase.endsWith('.js') ? safeBase : `${safeBase}.js`;

  if (hasUnsafePatterns(code)) {
    return replySafe(
      sock,
      from,
      msg,
      `🛡️ *Blocked:* Code contains unsafe patterns (\`eval\`, \`Function\`, \`child_process\`, or \`process.exit\`).${FOOTER}`,
      sendBrandReply
    );
  }

  const targetDir = getTargetDir();
  const fullPath = path.join(targetDir, fileName);

  try {
    fs.writeFileSync(fullPath, code, 'utf8');

    let loadedCount = 0;
    const fileUrl = `${pathToFileURL(fullPath).href}?t=${Date.now()}`;
    const imported = await import(fileUrl);
    const exported = imported?.default;

    if (exported && typeof exported === 'object' && commandsMap instanceof Map) {
      for (const [cmdName, cmdObj] of Object.entries(exported)) {
        if (cmdObj && typeof cmdObj.run === 'function') {
          commandsMap.set(cmdName.toLowerCase(), cmdObj);
          loadedCount++;
        }
      }
    }

    if (typeof syncPluginsWithGitHub === 'function') {
      try {
        await syncPluginsWithGitHub();
      } catch {
        // ignore background sync error if local file already saved
      }
    }

    const hasExportDefault = /\bexport\s+default\b/.test(code);
    const statusNote = !hasExportDefault
      ? `\n⚠️ *Note:* No \`export default\` found. Run \`.restart\` or check ESM export.`
      : loadedCount > 0
      ? `\n⚡ *Live loaded:* ${loadedCount} command(s) ready immediately!`
      : `\n🔄 *Saved:* Run \`.restart\` to register commands.`;

    return replySafe(
      sock,
      from,
      msg,
      `✅ *Plugin Saved:* \`${fileName}\`\n` +
        `📁 *Path:* \`${path.relative(process.cwd(), fullPath)}\`${statusNote}${FOOTER}`,
      sendBrandReply
    );
  } catch (err) {
    return replySafe(
      sock,
      from,
      msg,
      `❌ *Failed to save/load plugin:* \`${err?.message || 'Unknown error'}\`${FOOTER}`,
      sendBrandReply
    );
  }
}

export default {
  addplugin: {
    name: 'addplugin',
    category: 'Owner',
    description: 'Add a JS plugin/command directly from WhatsApp (.addplugin <file.js>)',
    run: runAddPlugin
  },
  install: {
    name: 'install',
    category: 'Owner',
    description: 'Alias for .addplugin',
    run: runAddPlugin
  }
};
