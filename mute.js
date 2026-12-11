const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "mute": {
    name: "mute",
    category: 'Commands',
    description: "Set group to admin-only chat",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        if (!from.endsWith('@g.us')) return replyText(`❌ *Groups only.*${FOOTER}`);
        await sock.groupSettingUpdate(from, 'announcement');
        await replyText(`🔇 *Group muted (admins only).*${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .mute:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
