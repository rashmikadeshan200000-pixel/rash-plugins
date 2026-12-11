import { downloadContentFromMessage } from '@whiskeysockets/baileys';

const FOOTER = '\n\n*Rash MD💋*';

// Store recent messages so deleted / view-once messages can be recovered
const messageStore = new Map();
const MAX_STORE_SIZE = 3000;

// Prevent duplicate processing if both sock listener & plugin router fire
const processedEventIds = new Set();
const MAX_PROCESSED_IDS = 4000;

function markProcessed(eventKey) {
  if (!eventKey) return false;
  if (processedEventIds.has(eventKey)) return true;
  if (processedEventIds.size >= MAX_PROCESSED_IDS) {
    const firstKey = processedEventIds.values().next().value;
    processedEventIds.delete(firstKey);
  }
  processedEventIds.add(eventKey);
  return false;
}

function normalizeUserJid(rawJid, preferLid = false) {
  if (!rawJid || typeof rawJid !== 'string') return null;
  const base = rawJid.split(':')[0].trim();
  if (!base) return null;
  const num = base.split('@')[0];
  if (!num) return null;
  if (preferLid || base.endsWith('@lid')) return `${num}@lid`;
  return `${num}@s.whatsapp.net`;
}

function getOwnerTargets(sock) {
  const targets = [];
  const pushUnique = (jid) => {
    if (jid && !targets.includes(jid)) targets.push(jid);
  };

  if (sock?.user?.id) {
    pushUnique(normalizeUserJid(sock.user.id, false));
    pushUnique(normalizeUserJid(sock.user.id, true));
  }
  if (sock?.user?.lid) {
    pushUnique(normalizeUserJid(sock.user.lid, true));
    pushUnique(normalizeUserJid(sock.user.lid, false));
  }
  return targets;
}

async function sendToOwnerInbox(sock, payload) {
  const targets = getOwnerTargets(sock);
  for (const target of targets) {
    try {
      const sent = await sock.sendMessage(target, payload);
      if (sent?.key?.id) return sent;
    } catch {
      // try next JID format
    }
  }
  return null;
}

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

async function react(sock, jid, msg, emoji) {
  if (!sock || !jid || !msg?.key?.id) return;
  try {
    await sock.sendMessage(jid, {
      react: { text: emoji, key: msg.key }
    });
  } catch {
    // ignore reaction error
  }
}

function sendCleanText(sock, from, msg, sendBrandReply, text) {
  if (typeof sendBrandReply === 'function') {
    return sendBrandReply(sock, from, msg, text, { withImage: false });
  }
  return sock.sendMessage(from, { text }, { quoted: msg });
}

function unwrapViewOnce(content) {
  let cur = content;
  let guard = 0;
  while (cur && guard < 8) {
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
    if (cur.ephemeralMessage?.message) {
      cur = cur.ephemeralMessage.message;
      continue;
    }
    if (cur.documentWithCaptionMessage?.message) {
      cur = cur.documentWithCaptionMessage.message;
      continue;
    }
    break;
  }
  return cur || null;
}

function hasMediaDownloadFields(payload) {
  if (!payload || typeof payload !== 'object') return false;
  return Boolean(
    payload.url ||
      payload.directPath ||
      payload.mediaKey ||
      payload.fileEncSha256 ||
      payload.jpegThumbnail
  );
}

function extractMediaDescriptor(rawMsgContent) {
  const unwrapped = unwrapViewOnce(rawMsgContent);
  if (!unwrapped || typeof unwrapped !== 'object') return null;

  if (unwrapped.imageMessage && hasMediaDownloadFields(unwrapped.imageMessage)) {
    return {
      mediaType: 'image',
      baileysType: 'image',
      payload: unwrapped.imageMessage,
      caption: unwrapped.imageMessage.caption || '',
      mimetype: unwrapped.imageMessage.mimetype || 'image/jpeg'
    };
  }
  if (unwrapped.videoMessage && hasMediaDownloadFields(unwrapped.videoMessage)) {
    return {
      mediaType: 'video',
      baileysType: 'video',
      payload: unwrapped.videoMessage,
      caption: unwrapped.videoMessage.caption || '',
      mimetype: unwrapped.videoMessage.mimetype || 'video/mp4'
    };
  }
  if (unwrapped.audioMessage && hasMediaDownloadFields(unwrapped.audioMessage)) {
    return {
      mediaType: 'audio',
      baileysType: 'audio',
      payload: unwrapped.audioMessage,
      caption: '',
      mimetype: unwrapped.audioMessage.mimetype || 'audio/mpeg',
      ptt: Boolean(unwrapped.audioMessage.ptt)
    };
  }
  if (unwrapped.documentMessage && hasMediaDownloadFields(unwrapped.documentMessage)) {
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
    rawMsgContent.viewOnceMessageV2Extension ||
    rawMsgContent.ephemeralMessage?.message?.viewOnceMessage ||
    rawMsgContent.ephemeralMessage?.message?.viewOnceMessageV2
  ) {
    return true;
  }
  if (rawMsgContent.imageMessage?.viewOnce) return true;
  if (rawMsgContent.videoMessage?.viewOnce) return true;
  if (rawMsgContent.audioMessage?.viewOnce) return true;
  return false;
}

async function downloadMediaToBuffer(descriptor) {
  const payload = descriptor.payload;
  const normalizedPayload = { ...payload };

  if (!normalizedPayload.directPath && typeof normalizedPayload.url === 'string') {
    try {
      const parsed = new URL(normalizedPayload.url);
      if (parsed.pathname) {
        normalizedPayload.directPath = parsed.pathname;
      }
    } catch {
      // ignore invalid URL
    }
  }

  try {
    const stream = await downloadContentFromMessage(normalizedPayload, descriptor.baileysType);
    const chunks = [];
    for await (const chunk of stream) {
      chunks.push(chunk);
    }
    const buf = Buffer.concat(chunks);
    if (buf.length > 0) return buf;
  } catch (err) {
    if (descriptor.mediaType === 'image' && payload.jpegThumbnail) {
      if (Buffer.isBuffer(payload.jpegThumbnail) && payload.jpegThumbnail.length > 0) {
        return payload.jpegThumbnail;
      }
      if (typeof payload.jpegThumbnail === 'string') {
        const b64 = Buffer.from(payload.jpegThumbnail, 'base64');
        if (b64.length > 0) return b64;
      }
      if (payload.jpegThumbnail instanceof Uint8Array) {
        const b = Buffer.from(payload.jpegThumbnail);
        if (b.length > 0) return b;
      }
    }
    throw err;
  }

  throw new Error('Empty media stream');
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

  if (ctx.stanzaId && messageStore.has(ctx.stanzaId)) {
    return messageStore.get(ctx.stanzaId).msg;
  }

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

  return null;
}

async function deliverMediaToTarget(sock, targetJid, descriptor, buffer, captionText = '', quotedMsg = null) {
  if (descriptor.mediaType === 'image') {
    return sock.sendMessage(
      targetJid,
      {
        image: buffer,
        mimetype: descriptor.mimetype,
        caption: captionText || undefined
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
        caption: captionText || undefined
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
    if (captionText) {
      return sock.sendMessage(targetJid, { text: captionText });
    }
    return null;
  }
  return sock.sendMessage(
    targetJid,
    {
      document: buffer,
      mimetype: descriptor.mimetype,
      fileName: descriptor.fileName,
      caption: captionText || undefined
    },
    quotedMsg ? { quoted: quotedMsg } : undefined
  );
}

/**
 * Process a deleted message target (works for both messages.upsert protocolMessage & messages.update)
 */
async function handleDeletedTarget({ sock, chatJid, deletedId, actorJid }) {
  if (!deletedId) return;
  const dedupeKey = `del:${chatJid || ''}:${deletedId}`;
  if (markProcessed(dedupeKey)) return;

  const cached = messageStore.get(deletedId);
  if (!cached?.msg) return;

  const originalMsg = cached.msg;
  const senderJid =
    actorJid ||
    originalMsg?.key?.participant ||
    originalMsg?.key?.remoteJid ||
    chatJid ||
    'unknown';

  const senderNum = String(senderJid).split('@')[0];
  const chatDisplay = chatJid || originalMsg?.key?.remoteJid || 'Chat';
  const textBody = extractTextFromMessage(originalMsg?.message);
  const mediaDesc = extractMediaDescriptor(originalMsg?.message);

  const header =
    `╭━━〔 *🗑️ ANTI-DELETE ALERT* 〕━━╮\n` +
    `┃ 👤 *Sender:* @${senderNum}\n` +
    `┃ 💬 *Chat:* ${chatDisplay}\n` +
    `╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯`;

  try {
    if (mediaDesc) {
      const buf = await downloadMediaToBuffer(mediaDesc);
      const fullCap = `${header}${textBody ? `\n📝 *Caption:* ${textBody}` : ''}${FOOTER}`;
      if (mediaDesc.mediaType === 'image') {
        await sendToOwnerInbox(sock, {
          image: buf,
          mimetype: mediaDesc.mimetype,
          caption: fullCap,
          mentions: [senderJid]
        });
      } else if (mediaDesc.mediaType === 'video') {
        await sendToOwnerInbox(sock, {
          video: buf,
          mimetype: mediaDesc.mimetype,
          caption: fullCap,
          mentions: [senderJid]
        });
      } else if (mediaDesc.mediaType === 'audio') {
        await sendToOwnerInbox(sock, {
          audio: buf,
          mimetype: mediaDesc.mimetype,
          ptt: mediaDesc.ptt
        });
        await sendToOwnerInbox(sock, {
          text: fullCap,
          mentions: [senderJid]
        });
      } else {
        await sendToOwnerInbox(sock, {
          document: buf,
          mimetype: mediaDesc.mimetype,
          fileName: mediaDesc.fileName,
          caption: fullCap,
          mentions: [senderJid]
        });
      }
    } else if (textBody) {
      await sendToOwnerInbox(sock, {
        text: `${header}\n📝 *Deleted Message:*\n${textBody}${FOOTER}`,
        mentions: [senderJid]
      });
    } else {
      await sendToOwnerInbox(sock, {
        text: `${header}\n📝 *Deleted Message:* [Unsupported / Empty message content]${FOOTER}`,
        mentions: [senderJid]
      });
    }
  } catch {
    // ignore anti-delete delivery error
  }
}

/**
 * Main incoming message handler for storing messages, catching deletes & forwarding view-once
 */
async function processIncomingVvMessage({ sock, msg }) {
  if (!msg?.message) return;
  const from = msg.key?.remoteJid;
  if (!from) return;

  const ownerTargets = getOwnerTargets(sock);
  const isFromOwnerInbox = ownerTargets.includes(from);

  // 1. Detect protocol delete message (type 0 = REVOKE)
  const proto = msg.message.protocolMessage;
  if (proto && (Number(proto.type) === 0 || proto.type === 'REVOKE')) {
    const deletedId = proto.key?.id || proto.key?.stanzaId;
    const actorJid = proto.key?.participant || msg.key?.participant || msg.key?.remoteJid;
    await handleDeletedTarget({
      sock,
      chatJid: proto.key?.remoteJid || from,
      deletedId,
      actorJid
    });
    return;
  }

  // 2. Store normal incoming message so if it gets deleted later we have it
  storeIncomingMessage(msg);

  // 3. Auto-forward View Once media straight to owner inbox
  if (hasViewOnceFlag(msg.message) && !isFromOwnerInbox) {
    const voKey = `vo:${msg.key?.id || ''}`;
    if (markProcessed(voKey)) return;

    const mediaDesc = extractMediaDescriptor(msg.message);
    if (mediaDesc) {
      const senderJid = msg.key?.participant || from;
      const senderNum = String(senderJid).split('@')[0];
      const voHeader =
        `╭━━〔 *👁️ VIEW ONCE CAPTURED* 〕━━╮\n` +
        `┃ 👤 *From:* @${senderNum}\n` +
        `┃ 💬 *Chat:* ${from}\n` +
        `╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯` +
        (mediaDesc.caption ? `\n📝 *Caption:* ${mediaDesc.caption}` : '') +
        FOOTER;

      try {
        const buf = await downloadMediaToBuffer(mediaDesc);
        if (mediaDesc.mediaType === 'image') {
          await sendToOwnerInbox(sock, {
            image: buf,
            mimetype: mediaDesc.mimetype,
            caption: voHeader,
            mentions: [senderJid]
          });
        } else if (mediaDesc.mediaType === 'video') {
          await sendToOwnerInbox(sock, {
            video: buf,
            mimetype: mediaDesc.mimetype,
            caption: voHeader,
            mentions: [senderJid]
          });
        } else if (mediaDesc.mediaType === 'audio') {
          await sendToOwnerInbox(sock, {
            audio: buf,
            mimetype: mediaDesc.mimetype,
            ptt: mediaDesc.ptt
          });
          await sendToOwnerInbox(sock, {
            text: voHeader,
            mentions: [senderJid]
          });
        } else {
          await sendToOwnerInbox(sock, {
            document: buf,
            mimetype: mediaDesc.mimetype,
            fileName: mediaDesc.fileName,
            caption: voHeader,
            mentions: [senderJid]
          });
        }
      } catch {
        // ignore view-once forward error
      }
    }
  }
}

/**
 * Attach directly to Baileys socket if index.js doesn't call plugin onMessage hooks
 */
export function attachVvListeners(sock) {
  if (!sock?.ev || sock.__vvAttached) return;
  sock.__vvAttached = true;

  sock.ev.on('messages.upsert', async ({ messages }) => {
    for (const m of messages || []) {
      await processIncomingVvMessage({ sock, msg: m });
    }
  });

  sock.ev.on('messages.update', async (updates) => {
    for (const u of updates || []) {
      const deletedId = u?.key?.id;
      const chatJid = u?.key?.remoteJid;
      const isRevoke =
        u?.update?.message === null ||
        u?.update?.messageStubType === 1 || // REVOKE stub
        u?.update?.messageStubType === 'REVOKE' ||
        Number(u?.update?.protocolMessage?.type) === 0;

      if (isRevoke && deletedId) {
        await handleDeletedTarget({
          sock,
          chatJid,
          deletedId,
          actorJid: u?.key?.participant || chatJid
        });
      }
    }
  });
}

export default {
  vv: {
    name: 'vv',
    aliases: ['viewonce', 'rvo', 'antidelete'],
    category: 'Tools',
    description: 'Resend replied View Once/media & forward deleted/view-once messages to inbox',
    run: async ({ sock, from, msg, sendBrandReply }) => {
      attachVvListeners(sock);
      storeIncomingMessage(msg);

      const quotedMsg = getQuotedMessageFromMsg(msg);
      if (!quotedMsg?.message) {
        await react(sock, from, msg, '⚠️');
        return sendCleanText(
          sock,
          from,
          msg,
          sendBrandReply,
          `⚠️ *Usage:* Reply to a *View Once* photo/video/audio message with \`.vv\` to resend it.`
        );
      }

      const mediaDesc = extractMediaDescriptor(quotedMsg.message);
      if (!mediaDesc) {
        await react(sock, from, msg, '⚠️');
        return sendCleanText(
          sock,
          from,
          msg,
          sendBrandReply,
          `⚠️ *Replied message does not contain downloadable media.*`
        );
      }

      await react(sock, from, msg, '⏳');
      try {
        const buf = await downloadMediaToBuffer(mediaDesc);
        if (!buf || !buf.length) {
          throw new Error('Could not download media buffer.');
        }

        await deliverMediaToTarget(sock, from, mediaDesc, buf, '', msg);
        await react(sock, from, msg, '✅');
      } catch (err) {
        await react(sock, from, msg, '⚠️');
        return sendCleanText(
          sock,
          from,
          msg,
          sendBrandReply,
          `⚠️ *Failed to send media:* \`${err?.message || 'Unknown error'}\``
        );
      }
    },

    onMessage: async ({ sock, msg }) => {
      attachVvListeners(sock);
      await processIncomingVvMessage({ sock, msg });
      return false;
    }
  }
};
