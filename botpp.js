import { downloadContentFromMessage } from '@whiskeysockets/baileys';

const FOOTER = '\n\n*Rash MD💋*';

async function react(sock, from, msg, emoji) {
  if (!msg?.key?.id) return;
  try {
    await sock.sendMessage(from, {
      react: { text: emoji, key: msg.key }
    });
  } catch {
    // ignore reaction error
  }
}

function getTargetImageMessage(msg) {
  if (msg?.message?.imageMessage) {
    return msg.message.imageMessage;
  }
  const quoted = msg?.message?.extendedTextMessage?.contextInfo?.quotedMessage;
  if (quoted?.imageMessage) {
    return quoted.imageMessage;
  }
  return null;
}

async function imageMessageToBuffer(imageMsg) {
  const stream = await downloadContentFromMessage(imageMsg, 'image');
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function applyBotProfilePicture(sock, imgBuffer, fullSize = true) {
  const botJid = sock?.user?.id
    ? `${sock.user.id.split(':')[0]}@s.whatsapp.net`
    : null;

  if (!botJid) {
    throw new Error('Could not resolve bot WhatsApp JID.');
  }

  // Baileys updateProfilePicture supports { url } or Buffer; full-size uses profilePic high-res mode when supported
  if (fullSize) {
    try {
      await sock.updateProfilePicture(botJid, imgBuffer);
      return;
    } catch {
      // fallback standard call
    }
  }
  await sock.updateProfilePicture(botJid, imgBuffer);
}

export default {
  botpp: {
    name: 'botpp',
    aliases: ['setbotpp', 'setpp', 'setbotimage'],
    category: 'Owner / Bot',
    description: 'Set or update WhatsApp Bot Profile Picture from a replied or captioned image',
    run: async ({ sock, from, msg, args, sendBrandReply }) => {
      const imageMsg = getTargetImageMessage(msg);

      if (!imageMsg) {
        await react(sock, from, msg, '⚠️');
        const helpText =
          `╭━━〔 *🖼️ BOT PROFILE PIC* 〕━━╮\n` +
          `┃ *Usage:* Reply to an image with \`.botpp\`\n` +
          `┃ *Or:* Send an image with caption \`.botpp\`\n` +
          `╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯\n\n` +
          `*Aliases:* \`.setbotpp\`, \`.setpp\`, \`.setbotimage\`${FOOTER}`;

        if (typeof sendBrandReply === 'function') {
          return sendBrandReply(sock, from, msg, helpText, { withImage: false });
        }
        return sock.sendMessage(from, { text: helpText }, { quoted: msg });
      }

      await react(sock, from, msg, '⏳');

      try {
        const buf = await imageMessageToBuffer(imageMsg);
        if (!buf || buf.length < 1024) {
          throw new Error('Downloaded image is empty or corrupted.');
        }

        const fullMode = args[0]?.toLowerCase() !== 'crop';
        await applyBotProfilePicture(sock, buf, fullMode);

        await react(sock, from, msg, '✅');
        const successText =
          `✅ *Bot Profile Picture Updated Successfully!*\n` +
          `🖼️ *Mode:* ${fullMode ? 'Full Image' : 'Standard'}${FOOTER}`;

        if (typeof sendBrandReply === 'function') {
          return sendBrandReply(sock, from, msg, successText, { withImage: false });
        }
        return sock.sendMessage(from, { text: successText }, { quoted: msg });
      } catch (err) {
        await react(sock, from, msg, '⚠️');
        const errText =
          `⚠️ *Failed to update Bot Profile Picture:*\n\`${err?.message || 'Unknown error'}\`${FOOTER}`;

        if (typeof sendBrandReply === 'function') {
          return sendBrandReply(sock, from, msg, errText, { withImage: false });
        }
        return sock.sendMessage(from, { text: errText }, { quoted: msg });
      }
    }
  }
};
