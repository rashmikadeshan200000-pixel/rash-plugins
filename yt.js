import ytSearch from 'yt-search';

const FOOTER = '\n\n*Rash MD💋*';

/**
 * Public/free video/audio downloader endpoints try කරන helper එක
 * (GitHub Actions / cloud IPs වලදි external APIs availability අනුව වැඩ කරයි)
 */
async function tryFetchMediaFromApis(ytUrl, mode = 'mp4') {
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
        const arrBuf = await dlRes.arrayBuffer();
        const buf = Buffer.from(arrBuf);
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

export default {
  yt: {
    name: 'yt',
    category: 'Media',
    description: 'Search YouTube & download video (.yt <query>)',
    run: async ({ sock, from, msg, args, sendBrandReply }) => {
      const query = args.join(' ').trim();
      if (!query) {
        return sendBrandReply(
          sock,
          from,
          msg,
          `⚠️ *Usage:* \`.yt song name or YouTube link\``,
          { withImage: true }
        );
      }

      await sendBrandReply(sock, from, msg, `🔍 *Searching YouTube for:* \`${query}\`...`, {
        withImage: false
      });

      const searchRes = await ytSearch(query);
      const videos = searchRes?.videos || [];

      if (!videos.length) {
        return sendBrandReply(sock, from, msg, `❌ No YouTube results found for \`${query}\`.`, {
          withImage: true
        });
      }

      const top = videos[0];
      const listText = videos
        .slice(0, 5)
        .map(
          (v, idx) =>
            `*${idx + 1}.* ${v.title}\n` +
            `    ⏱️ ${v.timestamp || 'N/A'} | 👁️ ${Number(v.views || 0).toLocaleString()}\n` +
            `    🔗 ${v.url}`
        )
        .join('\n\n');

      await sendBrandReply(
        sock,
        from,
        msg,
        `╭━━〔 *🎬 YOUTUBE SEARCH* 〕━━╮\n` +
          `┃ 🔎 *Query:* ${query}\n` +
          `╰━━━━━━━━━━━━━━━━━━━━━━━━━╯\n\n` +
          `${listText}\n\n` +
          `⏳ _Trying to download top result:_ *${top.title}*...`,
        { withImage: true }
      );

      const dl = await tryFetchMediaFromApis(top.url, 'mp4');
      if (dl.ok) {
        await sock.sendMessage(
          from,
          {
            video: dl.buffer,
            mimetype: 'video/mp4',
            caption: `🎬 *${top.title}*\n⏱️ *Duration:* ${top.timestamp || 'N/A'}${FOOTER}`
          },
          { quoted: msg }
        );
      } else {
        await sendBrandReply(
          sock,
          from,
          msg,
          `⚠️ *Direct video download is currently blocked/busy on cloud servers.*\n\n` +
            `🎬 *Top Match:* ${top.title}\n` +
            `🔗 *Link:* ${top.url}`,
          { withImage: true }
        );
      }
    }
  },

  ytmp3: {
    name: 'ytmp3',
    category: 'Media',
    description: 'Search & download YouTube audio MP3',
    run: async ({ sock, from, msg, args, sendBrandReply }) => {
      const query = args.join(' ').trim();
      if (!query) {
        return sendBrandReply(
          sock,
          from,
          msg,
          `⚠️ *Usage:* \`.ytmp3 song name or YouTube link\``,
          { withImage: true }
        );
      }

      const searchRes = await ytSearch(query);
      const top = searchRes?.videos?.[0];
      if (!top) {
        return sendBrandReply(sock, from, msg, `❌ No audio results found for \`${query}\`.`, {
          withImage: true
        });
      }

      await sendBrandReply(
        sock,
        from,
        msg,
        `🎵 *Downloading MP3:* *${top.title}* (${top.timestamp || 'N/A'})...`,
        { withImage: false }
      );

      const dl = await tryFetchMediaFromApis(top.url, 'mp3');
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
        await sendBrandReply(
          sock,
          from,
          msg,
          `✅ *Sent MP3:* *${top.title}*`,
          { withImage: true }
        );
      } else {
        await sendBrandReply(
          sock,
          from,
          msg,
          `⚠️ *MP3 download couldn't complete right now.*\n🔗 ${top.url}`,
          { withImage: true }
        );
      }
    }
  }
};
