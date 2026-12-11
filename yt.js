import ytSearch from 'yt-search';
import ytdl from 'ytdl-core';

const FOOTER = '\n\n*Rash MD💋*';
const MAX_VIDEO_SECONDS = 300; // 5 minutes max for video
const searchSessions = new Map();

function formatDuration(sec) {
  const s = Number(sec) || 0;
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

function getUserKey(from, msg) {
  const sender = msg?.key?.participant || msg?.key?.remoteJid || 'user';
  return `${from}::${sender}`;
}

async function safeReply(sock, from, msg, sendBrandReply, text, withImage = false) {
  if (typeof sendBrandReply === 'function') {
    return sendBrandReply(sock, from, msg, text, { withImage });
  }
  return sock.sendMessage(from, { text }, { quoted: msg });
}

async function downloadAndSendMp4(sock, from, msg, sendBrandReply, url, presetTitle = '') {
  await reactSafe(sock, from, msg, '⏳');

  let title = presetTitle || 'YouTube Video';
  let duration = 0;

  try {
    const info = await ytdl.getInfo(url);
    title = info?.videoDetails?.title || title;
    duration = parseInt(info?.videoDetails?.lengthSeconds || '0', 10) || 0;
  } catch {
    // if getInfo has partial metadata, proceed carefully
  }

  if (duration > MAX_VIDEO_SECONDS) {
    await reactSafe(sock, from, msg, '⚠️');
    return safeReply(
      sock,
      from,
      msg,
      sendBrandReply,
      `⏱️ *Video too long (max 5 min for video).*${FOOTER}`
    );
  }

  await safeReply(
    sock,
    from,
    msg,
    sendBrandReply,
    `⬇️ *Downloading:* *${title}*${FOOTER}`
  );

  const chunks = [];
  await new Promise((resolve, reject) => {
    const stream = ytdl(url, {
      filter: 'videoandaudio',
      quality: 'lowest'
    });
    stream.on('data', (chunk) => chunks.push(chunk));
    stream.on('end', resolve);
    stream.on('error', reject);
  });

  const videoBuffer = Buffer.concat(chunks);
  if (!videoBuffer.length) {
    throw new Error('Downloaded video buffer is empty.');
  }

  await sock.sendMessage(
    from,
    {
      video: videoBuffer,
      caption: `🎬 *${title}*${FOOTER}`,
      mimetype: 'video/mp4'
    },
    { quoted: msg }
  );

  await reactSafe(sock, from, msg, '✅');
}

async function reactSafe(sock, from, msg, emoji) {
  if (!sock || !from || !msg?.key?.id) return;
  try {
    await sock.sendMessage(from, {
      react: { text: emoji, key: msg.key }
    });
  } catch {
    // ignore reaction error
  }
}

async function runVideoCommand({ sock, from, msg, args, sendBrandReply }) {
  const query = (args || []).join(' ').trim();
  if (!query) {
    return safeReply(
      sock,
      from,
      msg,
      sendBrandReply,
      `🎬 *Usage:* \`.ytmp4 [YouTube URL or title]\`\n*Aliases:* \`.video\`, \`.ytvideo\`${FOOTER}`
    );
  }

  await safeReply(sock, from, msg, sendBrandReply, `🔍 *Finding video...*${FOOTER}`);

  try {
    let url = '';
    let title = '';

    if (ytdl.validateURL(query)) {
      url = query;
    } else {
      const searchRes = await ytSearch(query);
      const firstVideo = searchRes?.videos?.[0];
      if (!firstVideo?.url) {
        await reactSafe(sock, from, msg, '❌');
        return safeReply(sock, from, msg, sendBrandReply, `❌ *Video not found.*${FOOTER}`);
      }
      url = firstVideo.url;
      title = firstVideo.title || '';
    }

    await downloadAndSendMp4(sock, from, msg, sendBrandReply, url, title);
  } catch (err) {
    await reactSafe(sock, from, msg, '❌');
    return safeReply(
      sock,
      from,
      msg,
      sendBrandReply,
      `❌ *Failed:* \`${err?.message || 'Unknown error'}\`${FOOTER}`
    );
  }
}

async function runSearchCommand({ sock, from, msg, args, sendBrandReply }) {
  const query = (args || []).join(' ').trim();
  if (!query) {
    return safeReply(
      sock,
      from,
      msg,
      sendBrandReply,
      `🔎 *Usage:* \`.yt [search title or URL]\`\n*Or direct MP4:* \`.ytmp4 [URL or title]\`${FOOTER}`
    );
  }

  if (ytdl.validateURL(query)) {
    return runVideoCommand({ sock, from, msg, args: [query], sendBrandReply });
  }

  await reactSafe(sock, from, msg, '🔎');
  try {
    const searchRes = await ytSearch(query);
    const videos = (searchRes?.videos || []).slice(0, 5);

    if (!videos.length) {
      await reactSafe(sock, from, msg, '❌');
      return safeReply(sock, from, msg, sendBrandReply, `❌ *No videos found for:* \`${query}\`${FOOTER}`);
    }

    const sessionKey = getUserKey(from, msg);
    searchSessions.set(sessionKey, {
      videos,
      createdAt: Date.now()
    });

    const listLines = videos
      .map(
        (v, idx) =>
          `*${idx + 1}.* ${v.title}\n   ⏱️ \`${v.timestamp || formatDuration(v.seconds)}\` | 👤 ${v.author?.name || 'YouTube'}`
      )
      .join('\n\n');

    await reactSafe(sock, from, msg, '✅');
    return safeReply(
      sock,
      from,
      msg,
      sendBrandReply,
      `╭━━〔 *🎬 YOUTUBE SEARCH* 〕━━╮\n` +
        `┃ *Query:* ${query}\n` +
        `╰━━━━━━━━━━━━━━━━━━━━━━━━╯\n\n` +
        `${listLines}\n\n` +
        `Reply with *1–5* to download MP4 video.${FOOTER}`
    );
  } catch (err) {
    await reactSafe(sock, from, msg, '❌');
    return safeReply(
      sock,
      from,
      msg,
      sendBrandReply,
      `❌ *Search failed:* \`${err?.message || 'Unknown error'}\`${FOOTER}`
    );
  }
}

export const ytmp4 = {
  name: 'ytmp4',
  aliases: ['video', 'ytvideo'],
  category: 'downloader',
  description: 'Download YouTube video as MP4',
  usage: '.ytmp4 [URL or title]',
  public: true,
  run: runVideoCommand
};

export const yt = {
  name: 'yt',
  aliases: ['yts', 'ytsearch'],
  category: 'downloader',
  description: 'Search YouTube videos and download selected result as MP4',
  usage: '.yt [URL or title]',
  public: true,
  run: runSearchCommand,
  onReply: async ({ sock, from, msg, text, sendBrandReply }) => {
    const pick = Number(String(text || '').trim());
    if (!Number.isInteger(pick) || pick < 1 || pick > 5) {
      return false;
    }

    const sessionKey = getUserKey(from, msg);
    const session = searchSessions.get(sessionKey);
    if (!session || !Array.isArray(session.videos)) {
      return false;
    }

    // Expire after 5 minutes
    if (Date.now() - session.createdAt > 5 * 60 * 1000) {
      searchSessions.delete(sessionKey);
      return false;
    }

    const chosen = session.videos[pick - 1];
    if (!chosen?.url) return false;

    searchSessions.delete(sessionKey);

    try {
      await downloadAndSendMp4(sock, from, msg, sendBrandReply, chosen.url, chosen.title || '');
      return true;
    } catch (err) {
      await reactSafe(sock, from, msg, '❌');
      await safeReply(
        sock,
        from,
        msg,
        sendBrandReply,
        `❌ *Failed:* \`${err?.message || 'Unknown error'}\`${FOOTER}`
      );
      return true;
    }
  }
};

export default {
  ytmp4,
  yt
};
