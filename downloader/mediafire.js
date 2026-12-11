const FOOTER = '\n\n*Rash MD💋*';

function isValidMediaFireUrl(rawUrl = '') {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase();
    return host === 'mediafire.com' || host.endsWith('.mediafire.com');
  } catch {
    return false;
  }
}

function extractMediaFireData(html = '') {
  const linkMatch =
    html.match(/id="downloadButton"[^>]*href="([^"]+)"/i) ||
    html.match(/class="[^"]*popsok[^"]*"[^>]*href="([^"]+)"/i) ||
    html.match(/https?:\/\/download\d*\.mediafire\.com\/[^\s"'<>]+/i);

  const link = linkMatch ? (linkMatch[1] || linkMatch[0]).trim() : '';

  const nameMatch =
    html.match(/class="filename"[^>]*>([^<]+)</i) ||
    html.match(/<div class="dl-btn-label"[^>]*>([^<]+)</i) ||
    html.match(/<title>([^<]+?)\s*-\s*MediaFire<\/title>/i);

  const name = nameMatch ? nameMatch[1].trim() : 'file';

  const sizeMatch =
    html.match(/Download\s*\(([^)]+)\)/i) ||
    html.match(/File size:\s*<\/[^>]+>\s*<[^>]+>([^<]+)</i);

  const size = sizeMatch ? sizeMatch[1].trim() : 'Unknown';

  return { link, name, size };
}

async function runMediaFire({ sock, from, msg, args, sendBrandReply }) {
  const url = (args?.[0] || '').trim();

  if (!url || !isValidMediaFireUrl(url)) {
    const helpText = `☁️ *Usage:* \`.mediafire <MediaFire URL>\`${FOOTER}`;
    if (typeof sendBrandReply === 'function') {
      return sendBrandReply(sock, from, msg, helpText, { withImage: false });
    }
    return sock.sendMessage(from, { text: helpText }, { quoted: msg });
  }

  const waitText = `☁️ *Resolving MediaFire link...*${FOOTER}`;
  if (typeof sendBrandReply === 'function') {
    await sendBrandReply(sock, from, msg, waitText, { withImage: false });
  } else {
    await sock.sendMessage(from, { text: waitText }, { quoted: msg });
  }

  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
      }
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const html = await res.text();
    const { link, name, size } = extractMediaFireData(html);

    if (!link) {
      const failText =
        `⚠️ *Could not resolve download link. File may have been removed or protected.*${FOOTER}`;
      if (typeof sendBrandReply === 'function') {
        return sendBrandReply(sock, from, msg, failText, { withImage: false });
      }
      return sock.sendMessage(from, { text: failText }, { quoted: msg });
    }

    const infoText =
      `☁️ *MediaFire Download*\n` +
      `📄 *File:* ${name}\n` +
      `📦 *Size:* ${size}\n` +
      `🔗 *Link:* ${link}${FOOTER}`;

    if (typeof sendBrandReply === 'function') {
      return sendBrandReply(sock, from, msg, infoText, { withImage: false });
    }
    return sock.sendMessage(from, { text: infoText }, { quoted: msg });
  } catch (err) {
    const errText = `❌ *MediaFire error:* \`${err?.message || 'Unknown error'}\`${FOOTER}`;
    if (typeof sendBrandReply === 'function') {
      return sendBrandReply(sock, from, msg, errText, { withImage: false });
    }
    return sock.sendMessage(from, { text: errText }, { quoted: msg });
  }
}

export default {
  mediafire: {
    name: 'mediafire',
    category: 'Downloader',
    description: 'Get direct download link from MediaFire (.mediafire <URL>)',
    run: runMediaFire
  },
  mf: {
    name: 'mf',
    category: 'Downloader',
    description: 'Alias for .mediafire',
    run: runMediaFire
  }
};
