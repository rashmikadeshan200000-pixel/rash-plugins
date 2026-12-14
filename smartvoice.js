import fs from 'fs';
import path from 'path';

// 1. Local audio files තියෙන තැන් (තිබුණොත් එතනින් ගන්නවා)
const LOCAL_AUDIO_DIRS = [
  path.resolve(process.cwd(), 'media'),
  path.resolve(process.cwd(), 'plugins', 'media'),
  path.resolve(process.cwd(), 'plugins'),
  process.cwd()
];

// 2. GitHub Repo එකේ තියෙන Audio files වල Base URL එක
// (උදා: https://raw.githubusercontent.com/rashmikadeshan200000-pixel/rash-plugins/main/media/)
const GITHUB_AUDIO_BASE_URL =
  'https://raw.githubusercontent.com/rashmikadeshan200000-pixel/rash-plugins/main/';

// Message text එකට ගැළපෙන Audio files
// (උඹේ repo එකේ file name එකට ගැළපෙන විදිහට දකුණු පැත්තේ name එක වෙනස් කරගන්න)
const AUDIO_RULES = [
  {
    keywords: ['gn', 'good night', 'goodnight', 'gd night', 'gdnt'],
    files: ['Gn(tbg).mp3', 'gn.mp3']
  },
  {
    keywords: ['gm', 'good morning', 'goodmorning', 'gd morning'],
    files: ['GM(tbg).mp3', 'gm.mp3']
  },
  {
    keywords: ['hi', 'hii', 'hiii', 'hy', 'hey'],
    files: ['hi.mp3', 'plugins_bgm_hi.mp3', 'plugins_bgm_hy.mp3']
  },
  {
    keywords: ['hello', 'halo', 'helo'],
    files: ['Hello hello(tbg).mp3', 'plugins_bgm_helo.mp3']
  },
  {
    keywords: ['hmm', 'hm', 'hmmm'],
    files: ['Hmm(tbg).mp3', 'plugins_bgm_hmm.mp3']
  },
  {
    keywords: ['i love you', 'i love u', 'love u', 'love you', 'ily'],
    files: ['I love u(tbg).mp3']
  },
  {
    keywords: ['kawa', 'kawada', 'kanna'],
    files: ['kawa.mp3']
  },
  {
    keywords: ['pissuda', 'pissu'],
    files: ['pissuda.mp3']
  },
  {
    keywords: ['welcome', 'wc'],
    files: ['welcome.mp3', 'Welcome(tbg).mp3']
  },
  {
    keywords: ['bye', 'by', 'tata'],
    files: ['plugins_bgm_bye.mp3']
  }
];

const COOLDOWN_MS = 8000;
const cooldownMap = new Map();

function extractIncomingText(msg) {
  const m = msg?.message;
  if (!m) return '';
  return (
    m?.conversation ||
    m?.extendedTextMessage?.text ||
    m?.imageMessage?.caption ||
    m?.videoMessage?.caption ||
    ''
  )
    .toLowerCase()
    .trim();
}

function normalizeText(str = '') {
  return str
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchRuleForMessage(rawText = '') {
  const normalized = normalizeText(rawText);
  if (!normalized) return null;

  const words = new Set(normalized.split(' ').filter(Boolean));

  for (const rule of AUDIO_RULES) {
    for (const kw of rule.keywords) {
      const cleanKw = normalizeText(kw);
      if (!cleanKw) continue;

      if (cleanKw.includes(' ')) {
        if (normalized.includes(cleanKw)) return rule;
      } else {
        if (normalized === cleanKw || words.has(cleanKw)) return rule;
      }
    }
  }

  return null;
}

function findLocalAudio(fileCandidates = []) {
  for (const fileName of fileCandidates) {
    for (const dir of LOCAL_AUDIO_DIRS) {
      const fullPath = path.join(dir, fileName);
      if (fs.existsSync(fullPath)) {
        return { buffer: fs.readFileSync(fullPath), fileName };
      }
    }
  }
  return null;
}

async function fetchRemoteAudio(fileCandidates = []) {
  if (!GITHUB_AUDIO_BASE_URL) return null;

  const base = GITHUB_AUDIO_BASE_URL.endsWith('/')
    ? GITHUB_AUDIO_BASE_URL
    : `${GITHUB_AUDIO_BASE_URL}/`;

  for (const fileName of fileCandidates) {
    try {
      const encodedName = encodeURIComponent(fileName);
      const url = `${base}${encodedName}`;
      const res = await fetch(url);
      if (res.ok) {
        const arrBuf = await res.arrayBuffer();
        const buf = Buffer.from(arrBuf);
        if (buf.length > 0) {
          return { buffer: buf, fileName };
        }
      }
    } catch {
      // try next candidate
    }
  }

  return null;
}

function getAudioOptions(fileName = '') {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.opus') || lower.endsWith('.ogg')) {
    return { mimetype: 'audio/ogg; codecs=opus', ptt: true };
  }
  return { mimetype: 'audio/mpeg', ptt: false };
}

async function handleAutoAudio({ sock, from, msg }) {
  try {
    if (!sock || !from || !msg) return;
    if (from === 'status@broadcast' || msg?.key?.fromMe) return;

    const text = extractIncomingText(msg);
    if (!text || text.startsWith('.')) return;

    const matchedRule = matchRuleForMessage(text);
    if (!matchedRule) return;

    const ruleKey = matchedRule.keywords[0];
    const cdKey = `${from}:${ruleKey}`;
    const now = Date.now();
    if (now - (cooldownMap.get(cdKey) || 0) < COOLDOWN_MS) return;

    let audioData = findLocalAudio(matchedRule.files);
    if (!audioData) {
      audioData = await fetchRemoteAudio(matchedRule.files);
    }
    if (!audioData) return;

    const audioOpts = getAudioOptions(audioData.fileName);

    await sock.sendMessage(
      from,
      {
        audio: audioData.buffer,
        mimetype: audioOpts.mimetype,
        ptt: audioOpts.ptt
      },
      { quoted: msg }
    );

    cooldownMap.set(cdKey, now);
  } catch {
    // ignore errors
  }
}

export default {
  smartvoice: {
    name: 'smartvoice',
    category: 'Auto',
    description: 'Auto reply incoming keywords (like gn, good night, hi) with MP3 audio',
    onMessage: handleAutoAudio,
    run: async ({ sock, from, msg }) => {
      await handleAutoAudio({ sock, from, msg });
    }
  }
};
