const FOOTER = '\n\n*Rash MD💋*';

// Stage caches (keyed by bot message stanzaId + chat fallback)
const searchStageCache = new Map();
const typeStageCache = new Map();
const videoFormatStageCache = new Map();
const audioFormatStageCache = new Map();
const lastChatStage = new Map();

async function reactMsg(sock, from, targetMsg, emoji) {
  if (!targetMsg?.key?.id) return;
  try {
    await sock.sendMessage(from, {
      react: {
        text: emoji,
        key: targetMsg.key
      }
    });
  } catch {
    // ignore reaction error
  }
}

function decodeHtml(str = '') {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function parseDurationToSeconds(durStr = '') {
  if (!durStr || durStr === 'N/A') return 180;
  const parts = durStr.split(':').map((n) => Number(n.trim()));
  if (parts.some((n) => Number.isNaN(n))) return 180;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 180;
}

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return 'N/A';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  return `${mb.toFixed(1)} MB`;
}

function getEstimatedSizes(durationStr = 'N/A') {
  const sec = parseDurationToSeconds(durationStr);
  const mins = Math.max(sec / 60, 0.5);

  return {
    video: [
      { label: '1080p (Full HD)', mbPerMin: 24, quality: '1080' },
      { label: '720p (HD)', mbPerMin: 12, quality: '720' },
      { label: '480p (SD)', mbPerMin: 6.5, quality: '480' },
      { label: '360p (Low/Fast)', mbPerMin: 3.8, quality: '360' }
    ].map((q) => ({
      ...q,
      sizeText: `~${(mins * q.mbPerMin).toFixed(1)} MB`
    })),
    audio: [
      { label: 'MP3 320kbps (High)', mbPerMin: 2.4, quality: '320' },
      { label: 'MP3 128kbps (Standard)', mbPerMin: 1.0, quality: '128' }
    ].map((a) => ({
      ...a,
      sizeText: `~${(mins * a.mbPerMin).toFixed(1)} MB`
    }))
  };
}

async function searchYouTubeNoPkg(query) {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9'
    },
    signal: AbortSignal.timeout(15000)
  });

  if (!res.ok) return [];
  const html = await res.text();

  const results = [];
  const seenIds = new Set();

  const match =
    html.match(/var ytInitialData = (\{.*?\});<\/script>/s) ||
    html.match(/ytInitialData\s*=\s*(\{.*?\});/s);

  if (match && match[1]) {
    try {
      const data = JSON.parse(match[1]);
      const stack = [data];

      while (stack.length > 0 && results.length < 8) {
        const cur = stack.pop();
        if (!cur || typeof cur !== 'object') continue;

        if (cur.videoRenderer && cur.videoRenderer.videoId) {
          const vr = cur.videoRenderer;
          const id = vr.videoId;
          if (!seenIds.has(id)) {
            seenIds.add(id);
            const title =
              vr.title?.runs?.map((r) => r.text).join('') ||
              vr.title?.simpleText ||
              'YouTube Video';
            const duration =
              vr.lengthText?.simpleText ||
              vr.thumbnailOverlays?.[0]?.thumbnailOverlayTimeStatusRenderer?.text?.simpleText ||
              'N/A';
            const views =
              vr.viewCountText?.simpleText ||
              vr.shortViewCountText?.simpleText ||
              '';

            results.push({
              id,
              title: decodeHtml(title),
              duration,
              views,
              url: `https://youtu.be/${id}`,
              thumbUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
            });
          }
        }

        for (const val of Object.values(cur)) {
          if (val && typeof val === 'object') stack.push(val);
        }
      }
    } catch {
      // fallback below
    }
  }

  if (!results.length) {
    const idRegex = /"videoId":"([a-zA-Z0-9_-]{11})"/g;
    let m;
    while ((m = idRegex.exec(html)) !== null && results.length < 6) {
      const id = m[1];
      if (!seenIds.has(id)) {
        seenIds.add(id);
        results.push({
          id,
          title: `YouTube Video (${id})`,
          duration: 'N/A',
          views: '',
          url: `https://youtu.be/${id}`,
          thumbUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
        });
      }
    }
  }

  return results;
}

async function fetchBufferSafe(url, timeoutMs = 15000) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return null;
    return Buffer.from(await res.arrayBuffer());
  } catch {
    return null;
  }
}

async function fetchYouTubeMedia(ytUrl, mode = 'mp4', quality = '720') {
  const encoded = encodeURIComponent(ytUrl);
  const endpoints =
    mode === 'mp3'
      ? [
          `https://api.siputzx.my.id/api/d/ytmp3?url=${encoded}`,
          `https://api.ryzendesu.vip/api/downloader/ytmp3?url=${encoded}`,
          `https://widipe.com/download/ytmp3?url=${encoded}`
        ]
      : [
          `https://api.siputzx.my.id/api/d/ytmp4?url=${encoded}&quality=${encodeURIComponent(quality)}`,
          `https://api.siputzx.my.id/api/d/ytmp4?url=${encoded}`,
          `https://api.ryzendesu.vip/api/downloader/ytmp4?url=${encoded}`,
          `https://widipe.com/download/ytmp4?url=${encoded}`
        ];

  for (const apiUrl of endpoints) {
    try {
      const res = await fetch(apiUrl, { signal: AbortSignal.timeout(20000) });
      if (!res.ok) continue;
      const json = await res.json();

      const mediaUrl =
        json?.data?.dl ||
        json?.data?.url ||
        json?.data?.link ||
        json?.url ||
        json?.result?.download ||
        json?.result?.url ||
        '';

      if (mediaUrl && typeof mediaUrl === 'string' && mediaUrl.startsWith('http')) {
        const dlRes = await fetch(mediaUrl, { signal: AbortSignal.timeout(45000) });
        if (!dlRes.ok) continue;
        const buf = Buffer.from(await dlRes.arrayBuffer());
        if (buf.length > 50000) {
          return {
            ok: true,
            buffer: buf,
            exactSize: formatBytes(buf.length),
            title: json?.data?.title || json?.title || json?.result?.title || 'YouTube Media'
          };
        }
      }
    } catch {
      // try next endpoint
    }
  }

  return { ok: false };
}

function getQuotedId(msg) {
  return (
    msg?.message?.extendedTextMessage?.contextInfo?.stanzaId ||
    msg?.message?.contextInfo?.stanzaId ||
    msg?.message?.imageMessage?.contextInfo?.stanzaId ||
    msg?.message?.videoMessage?.contextInfo?.stanzaId ||
    null
  );
}

function getIncomingText(msg) {
  return (
    msg?.message?.conversation ||
    msg?.message?.extendedTextMessage?.text ||
    msg?.message?.imageMessage?.caption ||
    ''
  ).trim();
}

async function sendTypeChoice(sock, from, replyToMsg, videoItem) {
  const sizes = getEstimatedSizes(videoItem.duration);
  const estVidSize = sizes.video[1]?.sizeText || 'N/A';
  const estAudSize = sizes.audio[0]?.sizeText || 'N/A';

  const caption =
    `╭━━〔 *🎬 SELECTED TRACK* 〕━━╮\n` +
    `┃ 📌 *Title:* ${videoItem.title}\n` +
    `┃ ⏱️ *Duration:* ${videoItem.duration || 'N/A'}\n` +
    `╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯\n\n` +
    `*Reply with a number to this message:*\n` +
    `*1.* 🎥 *Video* (${estVidSize} est.)\n` +
    `*2.* 🎵 *Audio / MP3* (${estAudSize} est.)\n\n` +
    `_Example: Reply \`1\` for Video or \`2\` for Audio_${FOOTER}`;

  const thumbBuf = videoItem.thumbUrl ? await fetchBufferSafe(videoItem.thumbUrl, 10000) : null;

  const sent = thumbBuf
    ? await sock.sendMessage(from, { image: thumbBuf, caption }, { quoted: replyToMsg })
    : await sock.sendMessage(from, { text: caption }, { quoted: replyToMsg });

  const keyId = sent?.key?.id || `chat_${from}_${Date.now()}`;
  typeStageCache.set(keyId, {
    videoItem,
    sizes,
    createdAt: Date.now()
  });
  lastChatStage.set(from, { stageType: 'type', keyId, updatedAt: Date.now() });

  await reactMsg(sock, from, replyToMsg, '🎯');
}

async function sendVideoQualityAndModePrompt(sock, from, replyToMsg, videoItem, videoQualities) {
  const qLines = videoQualities
    .map((q, i) => `*${i + 1}.* ${q.label} — \`${q.sizeText}\``)
    .join('\n');

  const text =
    `╭━━〔 *🎥 VIDEO OPTIONS* 〕━━╮\n` +
    `┃ 📌 *Title:* ${videoItem.title}\n` +
    `┃ ⏱️ *Duration:* ${videoItem.duration || 'N/A'}\n` +
    `╰━━━━━━━━━━━━━━━━━━━━━━━━━╯\n\n` +
    `*Available Qualities & Sizes:*\n${qLines}\n\n` +
    `*How do you want the video? (Reply to this message)*\n` +
    `*1.* 🎬 *Normal Video* (Play in chat)\n` +
    `*2.* 📄 *Document Video* (Send as file)\n\n` +
    `_Tip: Reply \`1\` for Normal Video or \`2\` for Document (or \`1 720\` / \`2 480\` to pick quality)_${FOOTER}`;

  const sent = await sock.sendMessage(from, { text }, { quoted: replyToMsg });
  const keyId = sent?.key?.id || `chat_${from}_${Date.now()}`;
  videoFormatStageCache.set(keyId, {
    videoItem,
    videoQualities,
    createdAt: Date.now()
  });
  lastChatStage.set(from, { stageType: 'videoFormat', keyId, updatedAt: Date.now() });

  await reactMsg(sock, from, replyToMsg, '🎞️');
}

async function sendAudioFormatPrompt(sock, from, replyToMsg, videoItem, audioQualities) {
  const aLines = audioQualities
    .map((a, i) => `*${i + 1}.* ${a.label} — \`${a.sizeText}\``)
    .join('\n');

  const text =
    `╭━━〔 *🎵 AUDIO OPTIONS* 〕━━╮\n` +
    `┃ 📌 *Title:* ${videoItem.title}\n` +
    `┃ ⏱️ *Duration:* ${videoItem.duration || 'N/A'}\n` +
    `╰━━━━━━━━━━━━━━━━━━━━━━━━━╯\n\n` +
    `*Available Audio Qualities & Sizes:*\n${aLines}\n\n` +
    `*How do you want the audio? (Reply to this message)*\n` +
    `*1.* 🎧 *Normal MP3 Audio* (Play in chat)\n` +
    `*2.* 📁 *Document Audio* (Send as file)\n\n` +
    `_Reply \`1\` for Normal MP3 or \`2\` for Document Audio_${FOOTER}`;

  const sent = await sock.sendMessage(from, { text }, { quoted: replyToMsg });
  const keyId = sent?.key?.id || `chat_${from}_${Date.now()}`;
  audioFormatStageCache.set(keyId, {
    videoItem,
    audioQualities,
    createdAt: Date.now()
  });
  lastChatStage.set(from, { stageType: 'audioFormat', keyId, updatedAt: Date.now() });

  await reactMsg(sock, from, replyToMsg, '🎧');
}

export default {
  yt: {
    name: 'yt',
    category: 'Media',
    description: 'Interactive YouTube search & number-reply downloader with reactions',
    run: async ({ sock, from, msg, args, sendBrandReply }) => {
      const query = args.join(' ').trim();
      if (!query) {
        await reactMsg(sock, from, msg, '⚠️');
        return sendBrandReply(
          sock,
          from,
          msg,
          `⚠️ *Usage:* \`.yt <song or video name>\`\n_Then reply \`1\`–\`5\` to pick from the list!_${FOOTER}`,
          { withImage: true }
        );
      }

      await reactMsg(sock, from, msg, '🔍');

      const isDirectUrl = /^https?:\/\/(www\.)?(youtube\.com|youtu\.be)\//i.test(query);
      if (isDirectUrl) {
        const vidIdMatch = query.match(/(?:v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
        const id = vidIdMatch ? vidIdMatch[1] : '';
        await sendTypeChoice(sock, from, msg, {
          id,
          title: 'YouTube Video',
          duration: 'N/A',
          views: '',
          url: query,
          thumbUrl: id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : ''
        });
        return;
      }

      const videos = await searchYouTubeNoPkg(query);
      if (!videos.length) {
        await reactMsg(sock, from, msg, '❌');
        return sendBrandReply(
          sock,
          from,
          msg,
          `❌ No YouTube results found for \`${query}\`.${FOOTER}`,
          { withImage: true }
        );
      }

      const sliceList = videos.slice(0, 5);
      const listText = sliceList
        .map(
          (v, idx) =>
            `*${idx + 1}.* ${v.title}\n` +
            `    ⏱️ ${v.duration}${v.views ? ` | 👁️ ${v.views}` : ''}`
        )
        .join('\n\n');

      const sentList = await sendBrandReply(
        sock,
        from,
        msg,
        `╭━━〔 *🎬 YOUTUBE SEARCH* 〕━━╮\n` +
          `┃ 🔎 *Query:* ${query}\n` +
          `╰━━━━━━━━━━━━━━━━━━━━━━━━━╯\n\n` +
          `${listText}\n\n` +
          `🔢 *Reply to this message with \`1\`–\`5\` to select!_${FOOTER}`,
        { withImage: true }
      );

      const keyId = sentList?.key?.id || `chat_${from}_${Date.now()}`;
      searchStageCache.set(keyId, {
        videos: sliceList,
        createdAt: Date.now()
      });
      lastChatStage.set(from, { stageType: 'search', keyId, updatedAt: Date.now() });

      await reactMsg(sock, from, msg, '📋');
    },

    onReply: async ({ sock, from, msg, text, args, quotedId, sendBrandReply }) => {
      const qId = quotedId || getQuotedId(msg);
      const rawText = (text || args?.join(' ') || getIncomingText(msg) || '').trim();
      if (!rawText) return false;

      if (!/^[1-9]\d*(\s+\d+)?$/.test(rawText)) return false;

      let stageType = null;
      let stageData = null;

      if (qId && searchStageCache.has(qId)) {
        stageType = 'search';
        stageData = searchStageCache.get(qId);
      } else if (qId && typeStageCache.has(qId)) {
        stageType = 'type';
        stageData = typeStageCache.get(qId);
      } else if (qId && videoFormatStageCache.has(qId)) {
        stageType = 'videoFormat';
        stageData = videoFormatStageCache.get(qId);
      } else if (qId && audioFormatStageCache.has(qId)) {
        stageType = 'audioFormat';
        stageData = audioFormatStageCache.get(qId);
      } else {
        const recent = lastChatStage.get(from);
        if (recent && Date.now() - recent.updatedAt < 10 * 60 * 1000) {
          stageType = recent.stageType;
          if (stageType === 'search') stageData = searchStageCache.get(recent.keyId);
          if (stageType === 'type') stageData = typeStageCache.get(recent.keyId);
          if (stageType === 'videoFormat') stageData = videoFormatStageCache.get(recent.keyId);
          if (stageType === 'audioFormat') stageData = audioFormatStageCache.get(recent.keyId);
        }
      }

      if (!stageType || !stageData) return false;

      if (stageType === 'search') {
        const pick = Number(rawText.split(/\s+/)[0]);
        if (!pick || pick < 1 || pick > stageData.videos.length) {
          await reactMsg(sock, from, msg, '⚠️');
          await sendBrandReply(
            sock,
            from,
            msg,
            `⚠️ Reply with a number between \`1\` and \`${stageData.videos.length}\`.${FOOTER}`,
            { withImage: false }
          );
          return true;
        }
        await sendTypeChoice(sock, from, msg, stageData.videos[pick - 1]);
        return true;
      }

      if (stageType === 'type') {
        const pick = Number(rawText.split(/\s+/)[0]);
        if (pick === 1) {
          await sendVideoQualityAndModePrompt(
            sock,
            from,
            msg,
            stageData.videoItem,
            stageData.sizes.video
          );
          return true;
        }
        if (pick === 2) {
          await sendAudioFormatPrompt(
            sock,
            from,
            msg,
            stageData.videoItem,
            stageData.sizes.audio
          );
          return true;
        }
        await reactMsg(sock, from, msg, '⚠️');
        await sendBrandReply(sock, from, msg, `⚠️ Reply \`1\` for *Video* or \`2\` for *Audio*.${FOOTER}`, {
          withImage: false
        });
        return true;
      }

      if (stageType === 'videoFormat') {
        const parts = rawText.split(/\s+/);
        const modePick = Number(parts[0]);
        const qCode = parts[1] || '720';
        if (modePick !== 1 && modePick !== 2) {
          await reactMsg(sock, from, msg, '⚠️');
          await sendBrandReply(
            sock,
            from,
            msg,
            `⚠️ Reply \`1\` for *Normal Video* or \`2\` for *Document Video*.${FOOTER}`,
            { withImage: false }
          );
          return true;
        }
        const asDocument = modePick === 2;
        const chosenQ =
          stageData.videoQualities.find((q) => q.quality === qCode) || stageData.videoQualities[1];

        await reactMsg(sock, from, msg, '⏳');
        await sendBrandReply(
          sock,
          from,
          msg,
          `⏳ *Preparing ${asDocument ? 'Document Video' : 'Normal Video'} (${chosenQ.label}, ${chosenQ.sizeText})...*\n` +
            `📌 *${stageData.videoItem.title}*`,
          { withImage: false }
        );

        const dl = await fetchYouTubeMedia(stageData.videoItem.url, 'mp4', chosenQ.quality);
        if (dl.ok) {
          const safeTitle = (stageData.videoItem.title || 'video').replace(/[\\/:*?"<>|]/g, '_');
          if (asDocument) {
            await sock.sendMessage(
              from,
              {
                document: dl.buffer,
                mimetype: 'video/mp4',
                fileName: `${safeTitle} (${chosenQ.quality}p).mp4`,
                caption: `📄 *${stageData.videoItem.title}*\n🎞️ *Quality:* ${chosenQ.label}\n📦 *Size:* ${dl.exactSize}${FOOTER}`
              },
              { quoted: msg }
            );
          } else {
            await sock.sendMessage(
              from,
              {
                video: dl.buffer,
                mimetype: 'video/mp4',
                caption: `🎬 *${stageData.videoItem.title}*\n🎞️ *Quality:* ${chosenQ.label}\n📦 *Size:* ${dl.exactSize}${FOOTER}`
              },
              { quoted: msg }
            );
          }
          await reactMsg(sock, from, msg, '✅');
        } else {
          await reactMsg(sock, from, msg, '⚠️');
          await sendBrandReply(
            sock,
            from,
            msg,
            `⚠️ *Direct video download is currently blocked/unavailable on this cloud server.*\n\n` +
              `📌 *Title:* ${stageData.videoItem.title}\n` +
              `🎞️ *Requested:* ${chosenQ.label} (${asDocument ? 'Document' : 'Normal Video'})\n` +
              `📦 *Est. Size:* ${chosenQ.sizeText}\n` +
              `🔗 *Link:* ${stageData.videoItem.url}${FOOTER}`,
            { withImage: true }
          );
        }
        return true;
      }

      if (stageType === 'audioFormat') {
        const modePick = Number(rawText.split(/\s+/)[0]);
        const topAudio = stageData.audioQualities[0];
        if (modePick !== 1 && modePick !== 2) {
          await reactMsg(sock, from, msg, '⚠️');
          await sendBrandReply(
            sock,
            from,
            msg,
            `⚠️ Reply \`1\` for *Normal MP3* or \`2\` for *Document Audio*.${FOOTER}`,
            { withImage: false }
          );
          return true;
        }
        const asDocument = modePick === 2;
        await reactMsg(sock, from, msg, '⏳');
        await sendBrandReply(
          sock,
          from,
          msg,
          `⏳ *Preparing ${asDocument ? 'Document Audio' : 'Normal MP3'} (${topAudio.sizeText})...*\n` +
            `📌 *${stageData.videoItem.title}*`,
          { withImage: false }
        );

        const dl = await fetchYouTubeMedia(stageData.videoItem.url, 'mp3');
        if (dl.ok) {
          const safeTitle = (stageData.videoItem.title || 'audio').replace(/[\\/:*?"<>|]/g, '_');
          if (asDocument) {
            await sock.sendMessage(
              from,
              {
                document: dl.buffer,
                mimetype: 'audio/mpeg',
                fileName: `${safeTitle}.mp3`,
                caption: `📁 *${stageData.videoItem.title}*\n📦 *Size:* ${dl.exactSize}${FOOTER}`
              },
              { quoted: msg }
            );
          } else {
            await sock.sendMessage(
              from,
              {
                audio: dl.buffer,
                mimetype: 'audio/mpeg',
                ptt: false
              },
              { quoted: msg }
            );
            await sendBrandReply(
              sock,
              from,
              msg,
              `🎵 *${stageData.videoItem.title}*\n📦 *Size:* ${dl.exactSize}${FOOTER}`,
              { withImage: true }
            );
          }
          await reactMsg(sock, from, msg, '✅');
        } else {
          await reactMsg(sock, from, msg, '⚠️');
          await sendBrandReply(
            sock,
            from,
            msg,
            `⚠️ *Direct audio download is currently blocked/unavailable on this cloud server.*\n\n` +
              `📌 *Title:* ${stageData.videoItem.title}\n` +
              `🎧 *Format:* ${asDocument ? 'Document Audio' : 'Normal MP3'}\n` +
              `📦 *Est. Size:* ${topAudio.sizeText}\n` +
              `🔗 *Link:* ${stageData.videoItem.url}${FOOTER}`,
            { withImage: true }
          );
        }
        return true;
      }

      return false;
    }
  }
};
