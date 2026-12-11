const FOOTER = '\n\n*Rash MD💋*';

function getBotBareJid(sock) {
  const raw = sock?.user?.id || '';
  return raw.replace(/:\d+@/, '@');
}

function getQuotedContext(msg) {
  const m = msg?.message;
  if (!m) return null;
  return (
    m.extendedTextMessage?.contextInfo ||
    m.imageMessage?.contextInfo ||
    m.videoMessage?.contextInfo ||
    m.documentMessage?.contextInfo ||
    m.audioMessage?.contextInfo ||
    m.stickerMessage?.contextInfo ||
    null
  );
}

async function runDelete({ sock, from, msg, sendBrandReply }) {
  const replyText = async (content) => {
    if (typeof sendBrandReply === 'function') {
      return sendBrandReply(sock, from, msg, content, { withImage: false });
    }
    return sock.sendMessage(from, { text: content }, { quoted: msg });
  };

  const ctx = getQuotedContext(msg);
  if (!ctx?.stanzaId || !ctx?.quotedMessage) {
    return replyText(`❌ *Reply/tag a message to delete it.*${FOOTER}`);
  }

  const botJid = getBotBareJid(sock);
  const quotedParticipant = (ctx.participant || '').replace(/:\d+@/, '@');
  const isGroup = from.endsWith('@g.us');
  const isQuotedFromBot = !isGroup ? Boolean(msg?.key?.fromMe) : quotedParticipant === botJid;

  if (isQuotedFromBot) {
    await sock.sendMessage(from, {
      delete: { remoteJid: from, fromMe: true, id: ctx.stanzaId }
    });
    return;
  }

  if (!isGroup) {
    return replyText(`❌ *Cannot delete another user's message in private chat.*${FOOTER}`);
  }

  const meta = await sock.groupMetadata(from);
  const participants = meta?.participants || [];
  const senderJid = (msg?.key?.participant || '').replace(/:\d+@/, '@');
  const botMember = participants.find((p) => (p.id || '').replace(/:\d+@/, '@') === botJid);
  const senderMember = participants.find((p) => (p.id || '').replace(/:\d+@/, '@') === senderJid);

  if (!botMember?.admin) {
    return replyText(`❌ *I need to be a group admin to delete members' messages.*${FOOTER}`);
  }
  if (!senderMember?.admin && !msg?.key?.fromMe) {
    return replyText(`❌ *Only group admins can delete other members' messages.*${FOOTER}`);
  }

  await sock.sendMessage(from, {
    delete: {
      remoteJid: from,
      fromMe: false,
      id: ctx.stanzaId,
      participant: ctx.participant
    }
  });
}

export default {
  delete: {
    name: 'delete',
    category: 'Commands',
    description: 'Delete a tagged/replied message for everyone',
    run: runDelete
  },
  d: {
    name: 'd',
    category: 'Commands',
    description: 'Alias for .delete',
    run: runDelete
  }
};
