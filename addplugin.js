import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';

const FOOTER = '\n\n*Rash MD💋*';
const HARDCODED_ALLOWED_NUMBERS = ['0704692361', '0704390461'];

const TARGET_DIRS = [
  path.resolve(process.cwd(), 'plugins'),
  path.resolve(process.cwd(), 'commands')
];

function getTargetDir() {
  for (const dir of TARGET_DIRS) {
    if (fs.existsSync(dir)) return dir;
  }
  const fallback = TARGET_DIRS[0];
  fs.mkdirSync(fallback, { recursive: true });
  return fallback;
}

function normalizePhoneDigits(value = '') {
  const str = String(value || '');
  const beforeAt = str.split('@')[0];
  const beforeColon = beforeAt.split(':')[0];
  let digits = beforeColon.replace(/[^0-9]/g, '');

  // Convert local LK 07XXXXXXXX format to 947XXXXXXXX
  if (digits.length === 10 && digits.startsWith('0')) {
    digits = `94${digits.slice(1)}`;
  }

  return digits;
}

function getAllowedNumbers() {
  const allowed = new Set();

  for (const num of HARDCODED_ALLOWED_NUMBERS) {
    const digits = normalizePhoneDigits(num);
    if (digits.length >= 7) allowed.add(digits);
  }

  const envSources = [
    process.env.OWNER_NUMBER || '',
    process.env.OWNER_JID || '',
    process.env.ALLOWED_DEV_NUMBERS || ''
  ];

  for (const raw of envSources) {
    for (const part of String(raw).split(',')) {
      const digits = normalizePhoneDigits(part);
      if (digits.length >= 7) allowed.add(digits);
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
    const digits = normalizePhoneDigits(item);
    if (digits.length >= 7) candidates.add(digits);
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

function getQuotedMessageObj(msg) {
  const m = msg?.message;
  if (!m) return null;

  const ctx =
    m?.extendedTextMessage?.contextInfo ||
    m?.imageMessage?.contextInfo ||
    m?.videoMessage?.contextInfo ||
    m?.documentMessage?.contextInfo ||
    m?.audioMessage?.contextInfo ||
    null;

  return ctx?.quotedMessage || null;
}

function extractQuotedText(msg) {
  const q = getQuotedMessageObj(msg);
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

async function extractQuotedDocumentCode(sock, msg) {
  const q = getQuotedMessageObj(msg);
  const doc = q?.documentMessage;
  if (!doc) return { code: '', suggestedName: '' };

  const suggestedName = doc.fileName || '';
  if (typeof sock?.downloadMediaMessage !== 'function') {
    return { code: '', suggestedName };
  }

  try {
    const buffer = await sock.downloadMediaMessage(
      { key: msg?.key, message: q },
      'buffer',
      {},
      { reuploadRequest: sock.updateMediaMessage }
    );
    const text = Buffer.isBuffer(buffer) ? buffer.toString('utf8') : '';
    return { code: text, suggestedName };
  } catch {
    return { code: '', suggestedName };
  }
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

async function pushToPluginRepo(fileName, code) {
  const token = (process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '').trim();
  const owner = (process.env.PLUGIN_REPO_OWNER || process.env.GITHUB_OWNER || '').trim();
  const repo = (process.env.PLUGIN_REPO_NAME || process.env.PLUGIN_REPO || '').trim();
  const branch = (process.env.PLUGIN_REPO_BRANCH || 'main').trim();
  const repoDir = (process.env.PLUGIN_REPO_DIR || '').trim().replace(/^\/+|\/+$/g, '');

  if (!token || !owner || !repo) {
    return {
      pushed: false,
      reason: 'Missing GITHUB_TOKEN, PLUGIN_REPO_OWNER, or PLUGIN_REPO_NAME env'
    };
  }

  const repoPath = repoDir ? `${repoDir}/${fileName}` : fileName;
  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(
    repo
  )}/contents/${repoPath.split('/').map(encodeURIComponent).join('/')}`;

  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'User-Agent': 'RASH-Md-AddPlugin'
  };

  let existingSha = '';
  try {
    const getRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(branch)}`, { headers });
    if (getRes.ok) {
      const existing = await getRes.json();
      if (existing?.sha) existingSha = existing.sha;
    }
  } catch {
    // file does not exist yet
  }

  const body = {
    message: `feat(plugin): ${existingSha ? 'update' : 'add'} ${fileName} via WhatsApp`,
    content: Buffer.from(code, 'utf8').toString('base64'),
    branch
  };
  if (existingSha) body.sha = existingSha;

  const putRes = await fetch(apiUrl, {
    method: 'PUT',
    headers,
    body: JSON.stringify(body)
  });

  if (!putRes.ok) {
    const errText = await putRes.text();
    throw new Error(`GitHub push failed (HTTP ${putRes.status}): ${errText.slice(0, 140)}`);
  }

  return { pushed: true, repoPath: `${owner}/${repo}/${repoPath}` };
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
      `⛔ *Access Denied:* Only \`0704692361\` and \`0704390461\` can add or modify plugins.${FOOTER}`,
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
  } else {
    const docResult = await extractQuotedDocumentCode(sock, msg);
    if (docResult.code) {
      code = cleanCodeBlock(docResult.code);
      if (!rawFileName) {
        rawFileName = docResult.suggestedName || 'custom_plugin.js';
      }
    } else if (args?.length >= 2) {
      code = cleanCodeBlock(args.slice(1).join(' '));
    }
  }

  if (!rawFileName || !code) {
    return replySafe(
      sock,
      from,
      msg,
      `🧩 *Usage:*\n` +
        `1. Reply to a code message or \`.js\` file with: \`.addplugin filename.js\`\n` +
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

    let repoStatus = '';
    try {
      const gh = await pushToPluginRepo(fileName, code);
      repoStatus = gh.pushed
        ? `\n🌐 *Plugin Repo:* \`${gh.repoPath}\` (pushed ✅)`
        : `\n⚠️ *Plugin Repo:* Local only (${gh.reason})`;
    } catch (ghErr) {
      repoStatus = `\n⚠️ *Plugin Repo Push Failed:* \`${ghErr?.message || 'GitHub error'}\``;
    }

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
        `📁 *Local:* \`${path.relative(process.cwd(), fullPath)}\`${repoStatus}${statusNote}${FOOTER}`,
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
    description: 'Add a JS plugin to plugin repo & bot from WhatsApp (.addplugin <file.js>)',
    run: runAddPlugin
  },
  install: {
    name: 'install',
    category: 'Owner',
    description: 'Alias for .addplugin',
    run: runAddPlugin
  }
};
