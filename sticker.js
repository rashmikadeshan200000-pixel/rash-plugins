import * as baileys from '@whiskeysockets/baileys';

const FOOTER = '\n\n*Rash MD💋*';
const { downloadContentFromMessage } = baileys;

async function streamToBuffer(stream) {
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  return Buffer.concat(chunks);
}

function getTargetImageMessage(msg) {
  const m = msg?.message;
  if (!m) return null;
  if (m.imageMessage) return m.imageMessage;
  const ctx = m.extendedTextMessage?.contextInfo || m.imageMessage?.contextInfo || null;
  return (
    ctx?.quotedMessage?.imageMessage ||
    ctx?.quotedMessage?.viewOnceMessage?.message?.imageMessage ||
    ctx?.quotedMessage?.viewOnceMessageV2?.message?.imageMessage ||
    null
  );
}

async function runSticker({ sock, from, msg }) {
  const imgMsg = getTargetImageMessage(msg);
  if (!imgMsg) {
    return sock.sendMessage(
      from,
      { text: `❌ *Reply to an image with \`.sticker\` (or \`.s\`).*${FOOTER}` },
      { quoted: msg }
    );
  }
  const stream = await downloadContentFromMessage(imgMsg, 'image');
  const buffer = await streamToBuffer(stream);
  return sock.sendMessage(from, { sticker: buffer }, { quoted: msg });
}

export default {
  sticker: {
    name: 'sticker',
    category: 'Commands',
    description: 'Create a sticker from a replied or sent image',
    run: runSticker
  },
  s: {
    name: 's',
    category: 'Commands',
    description: 'Alias for .sticker',
    run: runSticker
  }
};
