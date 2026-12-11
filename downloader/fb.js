const FOOTER = '\n\n*Rash MD💋*';

function isValidFacebookUrl(rawUrl = '') {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'facebook.com' ||
      host.endsWith('.facebook.com') ||
      host === 'fb.watch' ||
      host.endsWith('.fb.watch')
    );
  } catch {
    return false;
  }
}

async function runFb({ sock, from, msg, args, sendBrandReply }) {
  const url = (args?.[0] || '').trim();

  if (!url || !isValidFacebookUrl(url)) {
    const helpText = `📘 *Usage:* \`.fb <Facebook Video URL>\`${FOOTER}`;
    if (typeof sendBrandReply === 'function') {
      return sendBrandReply(sock, from, msg, helpText, { withImage: false });
    }
    return sock.sendMessage(from, { text: helpText }, { quoted: msg });
  }

  const waitText = `⬇️ *Downloading Facebook video...*${FOOTER}`;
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
      body: JSON.stringify({ url })
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = await res.json();
    const downloadUrl = data?.url || data?.picker?.[0]?.url;

    if ((data?.status === 'stream' || data?.status === 'redirect' || data?.status === 'tunnel') && downloadUrl) {
      const vRes = await fetch(downloadUrl);
      if (!vRes.ok) {
        throw new Error(`Video fetch failed (HTTP ${vRes.status})`);
      }

      const buffer = Buffer.from(await vRes.arrayBuffer());
      return sock.sendMessage(
        from,
        {
          video: buffer,
          mimetype: 'video/mp4',
          caption: `📘 *Downloaded via RASH-MD*${FOOTER}`
        },
        { quoted: msg }
      );
    }

    const errMsg = data?.text || data?.error?.code || 'Download failed';
    const failText = `❌ ${errMsg}${FOOTER}`;
    if (typeof sendBrandReply === 'function') {
      return sendBrandReply(sock, from, msg, failText, { withImage: false });
    }
    return sock.sendMessage(from, { text: failText }, { quoted: msg });
  } catch (err) {
    const errText = `❌ *Facebook download failed:* \`${err?.message || 'Unknown error'}\`${FOOTER}`;
    if (typeof sendBrandReply === 'function') {
      return sendBrandReply(sock, from, msg, errText, { withImage: false });
    }
    return sock.sendMessage(from, { text: errText }, { quoted: msg });
  }
}

export default {
  fb: {
    name: 'fb',
    category: 'Downloader',
    description: 'Download Facebook video (.fb <URL>)',
    run: runFb
  },
  facebook: {
    name: 'facebook',
    category: 'Downloader',
    description: 'Alias for .fb',
    run: runFb
  }
};
