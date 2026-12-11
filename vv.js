import { downloadContentFromMessage } from '@whiskeysockets/baileys';

const FOOTER = '\n\n*Rash MD💋*';

export const messageStore = new Map();
const MAX_STORE_SIZE = 3000;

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
      // try next target format
    }
  }
  return null;
}

export function storeIncomingMessage(msg) {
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

export function getStoredMessageById(id) {
  if (!id) return null;
  return messageStore.get(id)?.msg || null;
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

function deepFindMediaMessage(obj, depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 9) return null;

  if (obj.imageMessage && typeof obj.imageMessage === 'object') {
    return { mediaType: 'image', baileysType: 'image', payload: obj.imageMessage };
  }
  if (obj.videoMessage && typeof obj.videoMessage === 'object') {
    return { mediaType: 'video', baileysType: 'video', payload: obj.videoMessage };
  }
  if (obj.audioMessage && typeof obj.audioMessage === 'object') {
    return { mediaType: 'audio', baileysType: 'audio', payload: obj.audioMessage };
  }
  if (obj.documentMessage && typeof obj.documentMessage === 'object') {
    return { mediaType: 'document', baileysType: 'document', payload: obj.documentMessage };
  }

  for (const val of Object.values(obj)) {
    if (val && typeof val === 'object') {
      const found = deepFindMediaMessage(val, depth + 1);
      if (found) return found;
    }
  }
  return null;
}

function hasUsableRemoteLocation(payload) {
  if (!payload || typeof payload !== 'object') return false;
  return Boolean(
    (typeof payload.url === 'string' && payload.url.trim()) ||
      (typeof payload.directPath === 'string' && payload.directPath.trim())
  );
}

function extractThumbnailBuffer(payload) {
  const thumb = payload?.jpegThumbnail;
  if (!thumb) return null;
  if (Buffer.isBuffer(thumb) && thumb.length > 0) return thumb;
  if (thumb instanceof Uint8Array && thumb.length > 0) return Buffer.from(thumb);
  if (typeof thumb === 'string' && thumb.trim()) {
    const clean = thumb.includes(',') ? thumb.split(',')[1] : thumb;
    const buf = Buffer.from(clean, 'base64');
    if (buf.length > 0) return buf;
  }
  return null;
}

function extractMediaDescriptor(rawMsgContent) {
  const found = deepFindMediaMessage(rawMsgContent);
  if (!found) return null;

  const p = found.payload;
  return {
    mediaType: found.mediaType,
    baileysType: found.baileysType,
    payload: p,
    caption: p.caption || '',
    mimetype:
      p.mimetype ||
      (found.mediaType === 'image'
        ? 'image/jpeg'
        : found.mediaType === 'video'
          ? 'video/mp4'
          : found.mediaType === 'audio'
            ? 'audio/mpeg'
            : 'application/octet-stream'),
    ptt: Boolean(p.ptt),
    fileName: p.fileName || 'recovered_file'
  };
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
  const found = deepFindMediaMessage(rawMsgContent);
  return Boolean(found?.payload?.viewOnce);
}

function extractTextFromMessage(rawMsgContent, depth = 0) {
  if (!rawMsgContent || typeof rawMsgContent !== 'object' || depth > 8) return '';

  const direct =
    rawMsgContent.conversation ||
    rawMsgContent.extendedTextMessage?.text ||
    rawMsgContent.imageMessage?.caption ||
    rawMsgContent.videoMessage?.caption ||
    rawMsgContent.documentMessage?.caption;

  if (typeof direct === 'string' && direct.trim()) {
    return direct.trim();
  }

  for (const val of Object.values(rawMsgContent)) {
    if (val && typeof val === 'object') {
      const nested = extractTextFromMessage(val, depth + 1);
      if (nested) return nested;
    }
  }
  return '';
}

function findBestStoredMediaMessage(chatJid, stanzaId) {
  if (stanzaId && messageStore.has(stanzaId)) {
    return messageStore.get(stanzaId).msg;
  }

  const entries = Array.from(messageStore.values()).reverse();
  for (const item of entries) {
    const m = item?.msg;
    if (!m?.message) continue;
    if (chatJid && m.key?.remoteJid !== chatJid) continue;
    const desc = extractMediaDescriptor(m.message);
    if (desc && hasUsableRemoteLocation(desc.payload)) {
      return m;
    }
  }
  return null;
}

function getQuotedMessageFromMsg(msg) {
  const ctx =
    msg?.message?.extendedTextMessage?.contextInfo ||
    msg?.message?.imageMessage?.contextInfo ||
    msg?.message?.videoMessage?.contextInfo ||
    msg?.message?.documentMessage?.contextInfo ||
    msg?.message?.contextInfo;

  if (!ctx) return null;

  const chatJid = msg.key?.remoteJid;
  const storedCandidate = findBestStoredMediaMessage(chatJid, ctx.stanzaId);

  if (ctx.quotedMessage) {
    const quotedObj = {
      key: {
        remoteJid: chatJid,
        fromMe: false,
        id: ctx.stanzaId,
        participant: ctx.participant
      },
      message: ctx.quotedMessage
    };

    const quotedDesc = extractMediaDescriptor(ctx.quotedMessage);
    if (storedCandidate) {
      const storedDesc = extractMediaDescriptor(storedCandidate.message);
      if (storedDesc && (!quotedDesc || !hasUsableRemoteLocation(quotedDesc.payload))) {
        return storedCandidate;
      }
    }

    return quotedObj;
  }

  return storedCandidate;
}

async function downloadMediaToBuffer(descriptor) {
  const payload = descriptor?.payload || {};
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

  if (!normalizedPayload.url && typeof normalizedPayload.directPath === 'string' && normalizedPayload.directPath.trim()) {
    const cleanPath = normalizedPayload.directPath.startsWith('/')
      ? normalizedPayload.directPath
      : `/${normalizedPayload.directPath}`;
    normalizedPayload.url = `https://mmg.whatsapp.net${cleanPath}`;
  }

  if (hasUsableRemoteLocation(normalizedPayload)) {
    try {
      const stream = await downloadContentFromMessage(normalizedPayload, descriptor.baileysType);
      const chunks = [];
      for await (const chunk of stream) {
        chunks.push(chunk);
      }
      const buf = Buffer.concat(chunks);
      if (buf.length > 0) return buf;
    } catch (err) {
      const thumbBuf = extractThumbnailBuffer(payload);
      if (thumbBuf) return thumbBuf;
      throw err;
    }
  }

  const thumbBuf = extractThumbnailBuffer(payload);
  if (thumbBuf) return thumbBuf;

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
      if (buf && buf.length > 0) {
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
          text: `${fullCap}\n📝 *Deleted Text:* ${textBody}`,
          mentions: [senderJid]
        });
      }
    } else if (textBody) {
      await sendToOwnerInbox(sock, {
        text: `${header}\n📝 *Deleted Message:*\n${textBody}${FOOTER}`,
        mentions: [senderJid]
      });
    }
  } catch {
    // ignore anti-delete error
  }
}

async function processIncomingVvMessage({ sock, msg }) {
  if (!msg?.message) return;
  const from = msg.key?.remoteJid;
  if (!from) return;

  const ownerTargets = getOwnerTargets(sock);
  const isFromOwnerInbox = ownerTargets.includes(from);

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

  storeIncomingMessage(msg);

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
        if (buf && buf.length > 0) {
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
        }
      } catch {
        // ignore view-once auto-forward error
      }
    }
  }
}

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
        u?.update?.messageStubType === 1 ||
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
          await react(sock, from, msg, 'ℹ️');
          return sendCleanText(
            sock,
            from,
            msg,
            sendBrandReply,
            `ℹ️ WhatsApp did not include media URL/path in this quote (or it was already opened). Check your *Owner Inbox* for auto-captured View Once media.`
          );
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
          `⚠️ *Could not resend media:* \`${err?.message || 'Media link unavailable'}\``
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
