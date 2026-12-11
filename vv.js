import { downloadContentFromMessage } from '@whiskeysockets/baileys';

const FOOTER = '\n\n*Rash MD💋*';

// Cache recent messages so deleted / view-once messages can be recovered
const messageStore = new Map();
const MAX_STORE_SIZE = 1500;

function storeIncomingMessage(msg) {
  const id = msg?.key?.id;
  if (!id || !msg?.message) return;

  if (messageStore.size >= MAX_STORE_SIZE) {
    const oldestKey = messageStore.keys().next().value;
    messageStore.delete(oldestKey);
  }

  messageStore.set(id, {
    msg,
    savedAt: Date.now()
  });
}

function getOwnerInboxJid(sock) {
  const rawId = sock?.user?.id || sock?.user?.lid || '';
  if (!rawId) return null;
  const cleanNum = rawId.split(':')[0].split('@')[0];
  if (!cleanNum) return null;
  return rawId.includes('@lid') ? `${cleanNum}@lid` : `${cleanNum}@s.whatsapp.net`;
}

async function react(sock, jid, msg, emoji) {
  if (!sock || !jid || !msg?.key?.id) return;
  try {
    await sock.sendMessage(jid, {
      react: { text: emoji, key: msg.key }
    });
  } catch {
    // ignore reaction failures
  }
}

/**
 * Unwrap viewOnceMessage / viewOnceMessageV2 / viewOnceMessageV2Extension
 */
function unwrapViewOnce(content) {
  let cur = content;
  let guard = 0;
  while (cur && guard < 6) {
    guard++;
    if (cur.viewOnceMessage?.message) {
      cur = cur.viewOnceMessage.message;
      continue;
    }
    if (cur.viewOnceMessageV2?.message) {
      cur = cur.viewOnceMessageV2.message;
      continue;
    }
    if (cur.viewOnceMessageV2Extension?.message) {
      cur = cur.viewOnceMessageV2Extension.message;
      continue;
    }
    break;
  }
  return cur || null;
}

function extractMediaDescriptor(rawMsgContent) {
  const unwrapped = unwrapViewOnce(rawMsgContent);
  if (!unwrapped) return null;

  if (unwrapped.imageMessage) {
    return {
      mediaType: 'image',
      baileysType: 'image',
      payload: unwrapped.imageMessage,
      caption: unwrapped.imageMessage.caption || '',
      mimetype: unwrapped.imageMessage.mimetype || 'image/jpeg'
    };
  }
  if (unwrapped.videoMessage) {
    return {
      mediaType: 'video',
      baileysType: 'video',
      payload: unwrapped.videoMessage,
      caption: unwrapped.videoMessage.caption || '',
      mimetype: unwrapped.videoMessage.mimetype || 'video/mp4'
    };
  }
  if (unwrapped.audioMessage) {
    return {
      mediaType: 'audio',
      baileysType: 'audio',
      payload: unwrapped.audioMessage,
      caption: '',
      mimetype: unwrapped.audioMessage.mimetype || 'audio/mpeg',
      ptt: Boolean(unwrapped.audioMessage.ptt)
    };
  }
  if (unwrapped.documentMessage) {
    return {
      mediaType: 'document',
      baileysType: 'document',
      payload: unwrapped.documentMessage,
      caption: unwrapped.documentMessage.caption || '',
      mimetype: unwrapped.documentMessage.mimetype || 'application/octet-stream',
      fileName: unwrapped.documentMessage.fileName || 'file'
    };
  }

  return null;
}

function hasViewOnceFlag(rawMsgContent) {
  if (!rawMsgContent || typeof rawMsgContent !== 'object') return false;
  if (
    rawMsgContent.viewOnceMessage ||
    rawMsgContent.viewOnceMessageV2 ||
    rawMsgContent.viewOnceMessageV2Extension
  ) {
    return true;
  }
  if (rawMsgContent.imageMessage?.viewOnce) return true;
  if (rawMsgContent.videoMessage?.viewOnce) return true;
  if (rawMsgContent.audioMessage?.viewOnce) return true;
  return false;
}

async function downloadMediaToBuffer(descriptor) {
  const stream = await downloadContentFromMessage(descriptor.payload, descriptor.baileysType);
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function sendMediaPayload(sock, targetJid, descriptor, buffer, extraCaption = '', quotedMsg = null) {
  const combinedCaption = [descriptor.caption, extraCaption].filter(Boolean).join('\n\n');

  if (descriptor.mediaType === 'image') {
    return sock.sendMessage(
      targetJid,
      {
        image: buffer,
        mimetype: descriptor.mimetype,
        caption: combinedCaption || undefined
      },
      quotedMsg ? { quoted: quotedMsg } : undefined
    );
  }

  if (descriptor.mediaType === 'video') {
    return sock.sendMessage(
      targetJid,
      {
        video: buffer,
        mimetype: descriptor.mimetype,
        caption: combinedCaption || undefined
      },
      quotedMsg ? { quoted: quotedMsg } : undefined
    );
  }

  if (descriptor.mediaType === 'audio') {
    await sock.sendMessage(
      targetJid,
      {
        audio: buffer,
        mimetype: descriptor.mimetype,
        ptt: descriptor.ptt
      },
      quotedMsg ? { quoted: quotedMsg } : undefined
    );
    if (extraCaption) {
      return sock.sendMessage(targetJid, { text: extraCaption });
    }
    return null;
  }

  return sock.sendMessage(
    targetJid,
    {
      document: buffer,
      mimetype: descriptor.mimetype,
      fileName: descriptor.fileName,
      caption: combinedCaption || undefined
    },
    quotedMsg ? { quoted: quotedMsg } : undefined
  );
}

function extractTextFromMessage(rawMsgContent) {
  const unwrapped = unwrapViewOnce(rawMsgContent);
  if (!unwrapped) return '';
  return (
    unwrapped.conversation ||
    unwrapped.extendedTextMessage?.text ||
    unwrapped.imageMessage?.caption ||
    unwrapped.videoMessage?.caption ||
    unwrapped.documentMessage?.caption ||
    ''
  ).trim();
}

function getQuotedMessageFromMsg(msg) {
  const ctx =
    msg?.message?.extendedTextMessage?.contextInfo ||
    msg?.message?.imageMessage?.contextInfo ||
    msg?.message?.videoMessage?.contextInfo ||
    msg?.message?.contextInfo;

  if (!ctx) return null;

  if (ctx.quotedMessage) {
    return {
      key: {
        remoteJid: msg.key?.remoteJid,
        fromMe: false,
        id: ctx.stanzaId,
        participant: ctx.participant
      },
      message: ctx.quotedMessage
    };
  }

  if (ctx.stanzaId && messageStore.has(ctx.stanzaId)) {
    return messageStore.get(ctx.stanzaId).msg;
  }

  return null;
}

/**
 * Handle deleted messages & auto-forward View Once messages to owner inbox
 */
async function handleBackgroundEvents({ sock, msg }) {
  const ownerJid = getOwnerInboxJid(sock);
  const from = msg?.key?.remoteJid;
  if (!from || !msg?.message) return;

  // 1. Check if message is a delete protocol message
  const protocolMsg = msg.message.protocolMessage;
  if (protocolMsg && Number(protocolMsg.type) === 0 && protocolMsg.key?.id) {
    const deletedId = protocolMsg.key.id;
    const cached = messageStore.get(deletedId);

    if (cached && ownerJid) {
      const originalMsg = cached.msg;
      const senderJid =
        originalMsg?.key?.participant ||
        protocolMsg.key?.participant ||
        originalMsg?.key?.remoteJid ||
        from;

      const textBody = extractTextFromMessage(originalMsg?.message);
      const mediaDesc = extractMediaDescriptor(originalMsg?.message);

      const headerInfo =
        `╭━━〔 *🗑️ ANTI-DELETE ALERT* 〕━━╮\n` +
        `┃ 👤 *Sender:* @${String(senderJid).split('@')[0]}\n` +
        `┃ 💬 *Chat:* ${from}\n` +
        `╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯`;

      try {
        if (mediaDesc) {
          const buf = await downloadMediaToBuffer(mediaDesc);
          await sendMediaPayload(
            sock,
            ownerJid,
            mediaDesc,
            buf,
            `${headerInfo}${textBody ? `\n📝 *Caption/Text:* ${textBody}` : ''}${FOOTER}`
          );
        } else if (textBody) {
          await sock.sendMessage(ownerJid, {
            text: `${headerInfo}\n📝 *Deleted Message:*\n${textBody}${FOOTER}`,
            mentions: [senderJid]
          });
        }
      } catch {
        // ignore anti-delete forward error
      }
    }
    return;
  }

  // 2. Store message for future anti-delete / .vv lookup
  storeIncomingMessage(msg);

  // 3. Auto-forward View Once media straight to owner inbox (skip if already from owner inbox)
  if (hasViewOnceFlag(msg.message) && ownerJid && from !== ownerJid) {
    const mediaDesc = extractMediaDescriptor(msg.message);
    if (mediaDesc) {
      const senderJid = msg?.key?.participant || from;
      try {
        const buf = await downloadMediaToBuffer(mediaDesc);
        const voHeader =
          `╭━━〔 *👁️ VIEW ONCE CAPTURED* 〕━━╮\n` +
          `┃ 👤 *From:* @${String(senderJid).split('@')[0]}\n` +
          `┃ 💬 *Chat:* ${from}\n` +
          `╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯`;

        await sendMediaPayload(
          sock,
          ownerJid,
          mediaDesc,
          buf,
          `${voHeader}${FOOTER}`
        );
      } catch {
        // ignore view-once auto-forward error
      }
    }
  }
}

export default {
  vv: {
    name: 'vv',
    aliases: ['viewonce', 'rvo', 'antidelete'],
    category: 'Tools',
    description: 'Reveal/resend replied View Once or media message & run anti-delete/view-once guards',
    run: async ({ sock, from, msg, sendBrandReply }) => {
      storeIncomingMessage(msg);

      const quotedMsg = getQuotedMessageFromMsg(msg);
      if (!quotedMsg?.message) {
        await react(sock, from, msg, '⚠️');
        const info =
          `⚠️ *Usage:* Reply / mention a *View Once* photo/video/audio message with \`.vv\` to resend it.${FOOTER}`;
        if (typeof sendBrandReply === 'function') {
          return sendBrandReply(sock, from, msg, info, { withImage: false });
        }
        return sock.sendMessage(from, { text: info }, { quoted: msg });
      }

      const mediaDesc = extractMediaDescriptor(quotedMsg.message);
      if (!mediaDesc) {
        await react(sock, from, msg, '⚠️');
        const errInfo = `⚠️ *Replied message does not contain viewable media (photo/video/audio/doc).*${FOOTER}`;
        if (typeof sendBrandReply === 'function') {
          return sendBrandReply(sock, from, msg, errInfo, { withImage: false });
        }
        return sock.sendMessage(from, { text: errInfo }, { quoted: msg });
      }

      await react(sock, from, msg, '⏳');
      try {
        const buf = await downloadMediaToBuffer(mediaDesc);
        if (!buf || !buf.length) {
          throw new Error('Could not download media buffer.');
        }

        await sendMediaPayload(sock, from, mediaDesc, buf, FOOTER, msg);
        await react(sock, from, msg, '✅');
      } catch (err) {
        await react(sock, from, msg, '⚠️');
        const failMsg = `⚠️ *Failed to send media:* \`${err?.message || 'Unknown error'}\`${FOOTER}`;
        if (typeof sendBrandReply === 'function') {
          return sendBrandReply(sock, from, msg, failMsg, { withImage: false });
        }
        return sock.sendMessage(from, { text: failMsg }, { quoted: msg });
      }
    },

    // Automatic passive hook for every incoming message (anti-delete + view-once inbox save)
    onMessage: async ({ sock, msg }) => {
      await handleBackgroundEvents({ sock, msg });
      return false;
    }
  }
};
