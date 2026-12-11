const FOOTER = '\n\n*Rash MD💋*';
const SESSION_TTL_MS = 60 * 60 * 1000; // 1 hour
const MAX_HISTORY_TURNS = 12; // 12 user+model pairs = 24 messages
const chatMemory = new Map();

function getSessionKey(from, msg) {
  const sender = msg?.key?.participant || msg?.key?.remoteJid || 'user';
  return `${from}::${sender}`;
}

function getHistory(sessionKey) {
  const entry = chatMemory.get(sessionKey);
  if (!entry) return [];
  if (Date.now() - entry.updatedAt > SESSION_TTL_MS) {
    chatMemory.delete(sessionKey);
    return [];
  }
  return entry.turns;
}

function saveHistory(sessionKey, turns) {
  const trimmed = turns.slice(-MAX_HISTORY_TURNS * 2);
  chatMemory.set(sessionKey, {
    turns: trimmed,
    updatedAt: Date.now()
  });
}

async function reactSafe(sock, from, msg, emoji) {
  if (!sock || !from || !msg?.key?.id) return;
  try {
    await sock.sendMessage(from, {
      react: { text: emoji, key: msg.key }
    });
  } catch {
    // ignore reaction failures
  }
}

async function safeReply(sock, from, msg, sendBrandReply, text) {
  if (typeof sendBrandReply === 'function') {
    return sendBrandReply(sock, from, msg, text, { withImage: false });
  }
  return sock.sendMessage(from, { text }, { quoted: msg });
}

function extractQuotedImageInfo(msg) {
  const ctx =
    msg?.message?.extendedTextMessage?.contextInfo ||
    msg?.message?.imageMessage?.contextInfo ||
    msg?.message?.contextInfo;

  const quotedImg =
    ctx?.quotedMessage?.imageMessage ||
    ctx?.quotedMessage?.viewOnceMessage?.message?.imageMessage ||
    ctx?.quotedMessage?.viewOnceMessageV2?.message?.imageMessage ||
    null;

  if (!quotedImg) return null;

  return {
    mimetype: quotedImg.mimetype || 'image/jpeg',
    caption: quotedImg.caption || ''
  };
}

async function callGemini({ apiKey, model, contents, systemInstruction }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const payload = {
    contents,
    systemInstruction: {
      parts: [{ text: systemInstruction }]
    },
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 700
    }
  };

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const errMsg = data?.error?.message || `HTTP ${res.status}`;
    throw new Error(errMsg);
  }

  const text =
    data?.candidates?.[0]?.content?.parts
      ?.map((p) => p?.text || '')
      .join('')
      .trim() || '';

  if (!text) {
    throw new Error('Empty response from Gemini.');
  }

  return text;
}

async function runAiCommand({ sock, from, msg, args, sendBrandReply }) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const model = (process.env.GEMINI_MODEL || 'gemini-2.0-flash').trim();

  if (!apiKey) {
    return safeReply(
      sock,
      from,
      msg,
      sendBrandReply,
      `⚠️ *GEMINI_API_KEY* is not set in environment / GitHub Secrets.${FOOTER}`
    );
  }

  const promptText = (args || []).join(' ').trim();
  const quotedImg = extractQuotedImageInfo(msg);

  if (!promptText && !quotedImg) {
    return safeReply(
      sock,
      from,
      msg,
      sendBrandReply,
      `🤖 *Usage:* \`.ai [your question]\`\n*Aliases:* \`.ask\`, \`.gpt\`\n*Clear chat:* \`.clearai\`${FOOTER}`
    );
  }

  const sessionKey = getSessionKey(from, msg);
  const existingTurns = getHistory(sessionKey);

  const systemInstruction =
    `You are Rash MD, a fast, helpful, and direct WhatsApp AI assistant. ` +
    `Keep replies clear and concise for WhatsApp. Match the user's language (Sinhala or English naturally).`;

  const userParts = [];
  if (quotedImg) {
    userParts.push({
      text:
        promptText ||
        quotedImg.caption ||
        'Describe this image clearly and concisely.'
    });
  } else {
    userParts.push({ text: promptText });
  }

  const contents = [
    ...existingTurns,
    {
      role: 'user',
      parts: userParts
    }
  ];

  await reactSafe(sock, from, msg, '⏳');

  try {
    const reply = await callGemini({
      apiKey,
      model,
      contents,
      systemInstruction
    });

    const updatedTurns = [
      ...existingTurns,
      { role: 'user', parts: [{ text: promptText || '[Image prompt]' }] },
      { role: 'model', parts: [{ text: reply }] }
    ];
    saveHistory(sessionKey, updatedTurns);

    await reactSafe(sock, from, msg, '✅');
    return safeReply(sock, from, msg, sendBrandReply, `${reply}${FOOTER}`);
  } catch (err) {
    await reactSafe(sock, from, msg, '❌');
    return safeReply(
      sock,
      from,
      msg,
      sendBrandReply,
      `❌ *AI Error:* \`${err?.message || 'Request failed'}\`${FOOTER}`
    );
  }
}

export const ai = {
  name: 'ai',
  aliases: ['ask', 'gpt', 'gemini'],
  category: 'AI',
  description: 'Chat with Gemini AI with per-user session memory',
  usage: '.ai [question]',
  public: true,
  run: runAiCommand
};

export const clearai = {
  name: 'clearai',
  aliases: ['resetai'],
  category: 'AI',
  description: 'Clear current AI chat memory for this user',
  usage: '.clearai',
  public: true,
  run: async ({ sock, from, msg, sendBrandReply }) => {
    const sessionKey = getSessionKey(from, msg);
    chatMemory.delete(sessionKey);
    await reactSafe(sock, from, msg, '🧹');
    return safeReply(
      sock,
      from,
      msg,
      sendBrandReply,
      `🧹 *AI chat memory cleared.*${FOOTER}`
    );
  }
};

export default {
  ai,
  clearai
};
