const FOOTER = '\n\n*Rash MD💋*';

function decodeHtml(str = '') {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

/**
 * npm package නැතුව YouTube search results ගන්න helper එක
 */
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

  // ytInitialData JSON තුළින් videoRenderers අල්ලගැනීම
  const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/s) || html.match(/ytInitialData\s*=\s*(\{.*?\});/s);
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
              url: `https://youtu.be/${id}`
            });
          }
        }

        for (const val of Object.values(cur)) {
          if (val && typeof val === 'object') stack.push(val);
        }
      }
    } catch {
      // fallback regex below
    }
  }

  // Fallback regex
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
          url: `https://youtu.be/${id}`
        });
      }
    }
  }

  return results;
}

/**
 * Public endpoints හරහා MP4 / MP3 buffer ගන්න helper එක
 */
async function fetchYouTubeMedia(ytUrl, mode = 'mp4') {
  const encoded = encodeURIComponent(ytUrl);
  const endpoints =
    mode === 'mp3'
      ? [
          `https://api.siputzx.my.id/api/d/ytmp3?url=${encoded}`,
          `https://api.ryzendesu.vip/api/downloader/ytmp3?url=${encoded}`,
          `https://widipe.com/download/ytmp3?url=${encoded}`
        ]
      : [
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

function parsePickAndQuery(args = []) {
  let pickIndex = 0;
  let queryParts = [...args];

  if (queryParts.length > 1 && /^[1-5]$/.test(queryParts[0])) {
    pickIndex = Number(queryParts[0]) - 1;
    queryParts = queryParts.slice(1);
  }

  const query = queryParts.join(' ').trim();
  return { pickIndex, query };
}

export default {
  yt: {
    name: 'yt',
    category: 'Media',
    description: 'Search YouTube & download from list (.yt [1-5] <query or url>)',
    run: async ({ sock, from, msg, args, sendBrandReply }) => {
      const { pickIndex, query } = parsePickAndQuery(args);

      if (!query) {
        return sendBrandReply(
          sock,
          from,
          msg,
          `⚠️ *Usage:*\n• \`.yt song name\` (searches & tries #1)\n• \`.yt 2 song name\` (searches & tries #2)\n• \`.yt https://youtu.be/... \``,
          { withImage: true }
        );
      }

      await sendBrandReply(sock, from, msg, `🔍 *Searching YouTube:* \`${query}\`...`, {
        withImage: false
      });

      const isDirectUrl = /^https?:\/\/(www\.)?(youtube\.com|youtu\.be)\//i.test(query);
      const videos = isDirectUrl
        ? [{ title: 'Direct YouTube Link', duration: 'N/A', views: '', url: query }]
        : await searchYouTubeNoPkg(query);

      if (!videos.length) {
        return sendBrandReply(sock, from, msg, `❌ No results found for \`${query}\`.`, {
          withImage: true
        });
      }

      const chosen = videos[Math.min(pickIndex, videos.length - 1)];
      const listText = videos
        .slice(0, 5)
        .map((v, idx) => {
          const mark = idx === Math.min(pickIndex, videos.length - 1) ? '👉 ' : '';
          return (
            `${mark}*${idx + 1}.* ${v.title}\n` +
            `    ⏱️ ${v.duration}${v.views ? ` | 👁️ ${v.views}` : ''}\n` +
            `    🔗 ${v.url}`
          );
        })
        .join('\n\n');

      await sendBrandReply(
        sock,
        from,
        msg,
        `╭━━〔 *🎬 YOUTUBE SEARCH* 〕━━╮\n` +
          `┃ 🔎 *Query:* ${query}\n` +
          `┃ 🎯 *Selected:* #${Math.min(pickIndex, videos.length - 1) + 1}\n` +
          `╰━━━━━━━━━━━━━━━━━━━━━━━━━╯\n\n` +
          `${listText}\n\n` +
          `⏳ _Downloading selected video:_ *${chosen.title}*...`,
        { withImage: true }
      );

      const dl = await fetchYouTubeMedia(chosen.url, 'mp4');
      if (dl.ok) {
        await sock.sendMessage(
          from,
          {
            video: dl.buffer,
            mimetype: 'video/mp4',
            caption: `🎬 *${chosen.title}*\n⏱️ *Duration:* ${chosen.duration}${FOOTER}`
          },
          { quoted: msg }
        );
      } else {
        await sendBrandReply(
          sock,
          from,
          msg,
          `⚠️ *Direct video download is currently blocked/unavailable on cloud servers.*\n\n` +
            `🎬 *Selected:* ${chosen.title}\n` +
            `🔗 *Link:* ${chosen.url}`,
          { withImage: true }
        );
      }
    }
  },

  ytmp3: {
    name: 'ytmp3',
    category: 'Media',
    description: 'Download YouTube MP3 (.ytmp3 [1-5] <query or url>)',
    run: async ({ sock, from, msg, args, sendBrandReply }) => {
      const { pickIndex, query } = parsePickAndQuery(args);

      if (!query) {
        return sendBrandReply(
          sock,
          from,
          msg,
          `⚠️ *Usage:* \`.ytmp3 [1-5] song name or link\``,
          { withImage: true }
        );
      }

      const isDirectUrl = /^https?:\/\/(www\.)?(youtube\.com|youtu\.be)\//i.test(query);
      const videos = isDirectUrl
        ? [{ title: 'Direct YouTube Link', duration: 'N/A', url: query }]
        : await searchYouTubeNoPkg(query);

      if (!videos.length) {
        return sendBrandReply(sock, from, msg, `❌ No audio results found for \`${query}\`.`, {
          withImage: true
        });
      }

      const chosen = videos[Math.min(pickIndex, videos.length - 1)];

      await sendBrandReply(
        sock,
        from,
        msg,
        `🎵 *Fetching MP3 (#${Math.min(pickIndex, videos.length - 1) + 1}):* *${chosen.title}*...`,
        { withImage: false }
      );

      const dl = await fetchYouTubeMedia(chosen.url, 'mp3');
      if (dl.ok) {
        await sock.sendMessage(
          from,
          {
            audio: dl.buffer,
            mimetype: 'audio/mpeg',
            ptt: false
          },
          { quoted: msg }
        );
        await sendBrandReply(sock, from, msg, `✅ *Sent MP3:* *${chosen.title}*`, {
          withImage: true
        });
      } else {
        await sendBrandReply(
          sock,
          from,
          msg,
          `⚠️ *MP3 download couldn't complete right now.*\n🔗 ${chosen.url}`,
          { withImage: true }
        );
      }
    }
  }
};
