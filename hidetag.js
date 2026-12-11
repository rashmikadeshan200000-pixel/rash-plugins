const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "hidetag": {
    name: "hidetag",
    category: 'Commands',
    description: "Tag all members in a message",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        if (!from.endsWith('@g.us')) return replyText(`❌ *Groups only.*${FOOTER}`);
        const meta = await sock.groupMetadata(from);
        const mentions = (meta.participants || []).map(p => p.id).filter(Boolean);
        const textOut = (args.join(' ').trim() || '📢 Attention everyone!') + FOOTER;
        await replyText(textOut, mentions);
      } catch (err) {
        return replyText(`❌ *Error in .hidetag:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
