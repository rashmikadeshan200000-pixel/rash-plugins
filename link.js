const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "link": {
    name: "link",
    category: 'Commands',
    description: "Get group invite link",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        if (!from.endsWith('@g.us')) return replyText(`❌ *Groups only.*${FOOTER}`);
        const code = await sock.groupInviteCode(from);
        await replyText(`🔗 *Group Link:*\nhttps://chat.whatsapp.com/${code}${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .link:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
