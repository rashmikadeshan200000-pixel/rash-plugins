const FOOTER = '\n\n*Rash MD💋*';

function isValidInstagramUrl(rawUrl = '') {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase();
    return host === 'instagram.com' || host.endsWith('.instagram.com');
  } catch {
    return false;
  }
}

async function runIg({ sock, from, msg, args, sendBrandReply }) {
  const url = (args?.[0] || '').trim();

  if (!url || !isValidInstagramUrl(url)) {
    const helpText =
      `📸 *Usage:* \`.ig https://www.instagram.com/reel/...\`${FOOTER}`;
    if (typeof sendBrandReply === 'function') {
      return sendBrandReply(sock, from, msg, helpText, { withImage: false });
    }
    return sock.sendMessage(from, { text: helpText }, { quoted: msg });
  }

  const waitText = `⬇️ *Downloading Instagram content...*${FOOTER}`;
  if (typeof sendBrandReply === 'function') {
    await sendBrandReply(sock, from, msg, waitText, { withImage: false });
  } else {
    await sock.sendMessage(from, { text: waitText }, { quoted: msg });
  }

  try {
    const res = await fetch('https://api.cobalt.tools/api/json', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify({
        url,
        vCodec: 'h264',
        vQuality: '720',
        isAudioOnly: false
      })
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = await res.json();
    const downloadUrl = data?.url || data?.picker?.[0]?.url;

    if ((data?.status === 'stream' || data?.status === 'redirect' || data?.status === 'tunnel') && downloadUrl) {
      const vRes = await fetch(downloadUrl);
      if (!vRes.ok) {
        throw new Error(`Media fetch failed (HTTP ${vRes.status})`);
      }

      const buffer = Buffer.from(await vRes.arrayBuffer());
      const contentType = (vRes.headers.get('content-type') || '').toLowerCase();
      const isImage = contentType.startsWith('image/');

      if (isImage) {
        return sock.sendMessage(
          from,
          {
            image: buffer,
            caption: `📸 *Downloaded via RASH-MD*${FOOTER}`
          },
          { quoted: msg }
        );
      }

      return sock.sendMessage(
        from,
        {
          video: buffer,
          mimetype: 'video/mp4',
          caption: `📸 *Downloaded via RASH-MD*${FOOTER}`
        },
        { quoted: msg }
      );
    }

    const errMsg = data?.text || data?.error?.code || 'Could not download';
    const failText = `❌ ${errMsg}${FOOTER}`;
    if (typeof sendBrandReply === 'function') {
      return sendBrandReply(sock, from, msg, failText, { withImage: false });
    }
    return sock.sendMessage(from, { text: failText }, { quoted: msg });
  } catch (err) {
    const errText = `❌ *Instagram download failed:* \`${err?.message || 'Unknown error'}\`${FOOTER}`;
    if (typeof sendBrandReply === 'function') {
      return sendBrandReply(sock, from, msg, errText, { withImage: false });
    }
    return sock.sendMessage(from, { text: errText }, { quoted: msg });
  }
}

export default {
  ig: {
    name: 'ig',
    category: 'Downloader',
    description: 'Download Instagram video/reel (.ig <URL>)',
    run: runIg
  },
  instagram: {
    name: 'instagram',
    category: 'Downloader',
    description: 'Alias for .ig',
    run: runIg
  }
};
