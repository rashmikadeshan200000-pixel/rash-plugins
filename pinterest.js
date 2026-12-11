const FOOTER = '\n\n*Rash MD💋*';

function extractMetaContent(html = '', propName = '') {
  const escaped = propName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m1 = html.match(
    new RegExp(`<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`, 'i')
  );
  if (m1?.[1]) return m1[1].trim();

  const m2 = html.match(
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`, 'i')
  );
  return m2?.[1] ? m2[1].trim() : '';
}

function extractPinImages(html = '') {
  const matches = [...html.matchAll(/https?:\/\/i\.pinimg\.com\/[^\s"'<>]+/gi)];
  const unique = [];
  for (const m of matches) {
    const cleanUrl = m[0].replace(/&amp;/g, '&').trim();
    if (!unique.includes(cleanUrl)) {
      unique.push(cleanUrl);
    }
  }
  return unique;
}

async function downloadBuffer(url) {
  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      Referer: 'https://www.pinterest.com/'
    }
  });
  if (!res.ok) {
    throw new Error(`Media fetch failed (HTTP ${res.status})`);
  }
  return Buffer.from(await res.arrayBuffer());
}

async function runPinterest({ sock, from, msg, args, sendBrandReply }) {
  const input = (args || []).join(' ').trim();

  if (!input) {
    const helpText = `📌 *Usage:* \`.pinterest <URL or search term>\`${FOOTER}`;
    if (typeof sendBrandReply === 'function') {
      return sendBrandReply(sock, from, msg, helpText, { withImage: false });
    }
    return sock.sendMessage(from, { text: helpText }, { quoted: msg });
  }

  const waitText = `📌 *Fetching from Pinterest...*${FOOTER}`;
  if (typeof sendBrandReply === 'function') {
    await sendBrandReply(sock, from, msg, waitText, { withImage: false });
  } else {
    await sock.sendMessage(from, { text: waitText }, { quoted: msg });
  }

  try {
    const headers = {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
    };

    if (/^https?:\/\//i.test(input) && input.toLowerCase().includes('pinterest')) {
      const res = await fetch(input, { headers });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const html = await res.text();

      const vid = extractMetaContent(html, 'og:video') || extractMetaContent(html, 'og:video:secure_url');
      const img = extractMetaContent(html, 'og:image');

      if (vid) {
        const buf = await downloadBuffer(vid);
        return sock.sendMessage(
          from,
          {
            video: buf,
            mimetype: 'video/mp4',
            caption: `📌 *Pinterest Video*${FOOTER}`
          },
          { quoted: msg }
        );
      }

      if (img) {
        const buf = await downloadBuffer(img);
        return sock.sendMessage(
          from,
          {
            image: buf,
            caption: `📌 *Pinterest Image*${FOOTER}`
          },
          { quoted: msg }
        );
      }

      const noMediaText = `⚠️ *Could not extract media from that Pinterest URL.*${FOOTER}`;
      if (typeof sendBrandReply === 'function') {
        return sendBrandReply(sock, from, msg, noMediaText, { withImage: false });
      }
      return sock.sendMessage(from, { text: noMediaText }, { quoted: msg });
    }

    const searchUrl = `https://www.pinterest.com/search/pins/?q=${encodeURIComponent(input)}`;
    const res = await fetch(searchUrl, { headers });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const html = await res.text();

    const imgs = extractPinImages(html);
    if (!imgs.length) {
      const noResText = `⚠️ *No results found. Try a direct Pinterest URL.*${FOOTER}`;
      if (typeof sendBrandReply === 'function') {
        return sendBrandReply(sock, from, msg, noResText, { withImage: false });
      }
      return sock.sendMessage(from, { text: noResText }, { quoted: msg });
    }

    const pick = imgs[0].replace('/236x/', '/originals/');
    const buf = await downloadBuffer(pick);

    return sock.sendMessage(
      from,
      {
        image: buf,
        caption: `📌 *Pinterest:* ${input}${FOOTER}`
      },
      { quoted: msg }
    );
  } catch (err) {
    const errText = `❌ *Pinterest error:* \`${err?.message || 'Unknown error'}\`${FOOTER}`;
    if (typeof sendBrandReply === 'function') {
      return sendBrandReply(sock, from, msg, errText, { withImage: false });
    }
    return sock.sendMessage(from, { text: errText }, { quoted: msg });
  }
}

export default {
  pinterest: {
    name: 'pinterest',
    category: 'Downloader',
    description: 'Download Pinterest image or video (.pinterest <URL or query>)',
    run: runPinterest
  },
  pinimg: {
    name: 'pinimg',
    category: 'Downloader',
    description: 'Alias for .pinterest',
    run: runPinterest
  }
};
