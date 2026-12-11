const FOOTER = '\n\n*Rash MD💋*';

function extractYouTubeVideoId(input = '') {
  const trimmed = input.trim();
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/i,
    /^([a-zA-Z0-9_-]{11})$/
  ];
  for (const re of patterns) {
    const m = trimmed.match(re);
    if (m?.[1]) return m[1];
  }
  return null;
}

async function resolveYouTubeQuery(query) {
  const videoId = extractYouTubeVideoId(query);
  if (videoId) {
    return {
      videoId,
      title: `YouTube Video (${videoId})`,
      watchUrl: `https://www.youtube.com/watch?v=${videoId}`
    };
  }

  // Search via YouTube search HTML/initial data without external packages
  const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
  const res = await fetch(searchUrl, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9'
    }
  });

  if (!res.ok) {
    throw new Error(`YouTube search failed (HTTP ${res.status})`);
  }

  const html = await res.text();
  const idMatch = html.match(/"videoId":"([a-zA-Z0-9_-]{11})"/);
  if (!idMatch?.[1]) {
    return null;
  }

  const foundId = idMatch[1];
  const titleMatch = html.match(
    new RegExp(`"videoId":"${foundId}"[^}]*?"title":\\{"runs":\\[\\{"text":"([^"]+)"`)
  );
  const title = titleMatch?.[1]
    ? titleMatch[1].replace(/\\u0026/g, '&').replace(/\\"/g, '"')
    : `YouTube Video (${foundId})`;

  return {
    videoId: foundId,
    title,
    watchUrl: `https://www.youtube.com/watch?v=${foundId}`
  };
}

async function fetchMp4Buffer(watchUrl) {
  const res = await fetch('https://api.cobalt.tools/api/json', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: JSON.stringify({
      url: watchUrl,
      vCodec: 'h264',
      vQuality: '480',
      isAudioOnly: false
    })
  });

  if (!res.ok) {
    throw new Error(`Downloader API error (HTTP ${res.status})`);
  }

  const data = await res.json();
  const downloadUrl = data?.url || data?.picker?.[0]?.url;

  if ((data?.status === 'stream' || data?.status === 'redirect' || data?.status === 'tunnel') && downloadUrl) {
    const vRes = await fetch(downloadUrl);
    if (!vRes.ok) {
      throw new Error(`Video stream failed (HTTP ${vRes.status})`);
    }
    const buf = Buffer.from(await vRes.arrayBuffer());
    if (!buf.length) {
      throw new Error('Empty video file received');
    }
    return buf;
  }

  throw new Error(data?.text || data?.error?.code || 'Could not fetch MP4 stream');
}

async function runYtMp4({ sock, from, msg, args, sendBrandReply }) {
  const query = (args || []).join(' ').trim();

  if (!query) {
    const helpText = `🎬 *Usage:* \`.ytmp4 <YouTube URL or title>\`${FOOTER}`;
    if (typeof sendBrandReply === 'function') {
      return sendBrandReply(sock, from, msg, helpText, { withImage: false });
    }
    return sock.sendMessage(from, { text: helpText }, { quoted: msg });
  }

  const searchText = `🔍 *Finding video...*${FOOTER}`;
  if (typeof sendBrandReply === 'function') {
    await sendBrandReply(sock, from, msg, searchText, { withImage: false });
  } else {
    await sock.sendMessage(from, { text: searchText }, { quoted: msg });
  }

  try {
    const found = await resolveYouTubeQuery(query);
    if (!found?.watchUrl) {
      const notFoundText = `❌ *Video not found.*${FOOTER}`;
      if (typeof sendBrandReply === 'function') {
        return sendBrandReply(sock, from, msg, notFoundText, { withImage: false });
      }
      return sock.sendMessage(from, { text: notFoundText }, { quoted: msg });
    }

    const dlText = `⬇️ *Downloading:* *${found.title}*${FOOTER}`;
    if (typeof sendBrandReply === 'function') {
      await sendBrandReply(sock, from, msg, dlText, { withImage: false });
    } else {
      await sock.sendMessage(from, { text: dlText }, { quoted: msg });
    }

    const videoBuffer = await fetchMp4Buffer(found.watchUrl);

    return sock.sendMessage(
      from,
      {
        video: videoBuffer,
        mimetype: 'video/mp4',
        caption: `🎬 *${found.title}*${FOOTER}`
      },
      { quoted: msg }
    );
  } catch (err) {
    const errText = `❌ *Failed:* \`${err?.message || 'Unknown error'}\`${FOOTER}`;
    if (typeof sendBrandReply === 'function') {
      return sendBrandReply(sock, from, msg, errText, { withImage: false });
    }
    return sock.sendMessage(from, { text: errText }, { quoted: msg });
  }
}

export default {
  ytmp4: {
    name: 'ytmp4',
    category: 'Downloader',
    description: 'Download YouTube video as MP4 (.ytmp4 <URL or title>)',
    run: runYtMp4
  },
  ytvideo: {
    name: 'ytvideo',
    category: 'Downloader',
    description: 'Alias for .ytmp4',
    run: runYtMp4
  }
};
