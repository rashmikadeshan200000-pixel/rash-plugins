const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "unmute": {
    name: "unmute",
    category: 'Commands',
    description: "Allow all members to chat",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        if (!from.endsWith('@g.us')) return replyText(`❌ *Groups only.*${FOOTER}`);
        await sock.groupSettingUpdate(from, 'not_announcement');
        await replyText(`🔊 *Group unmuted (all members).*${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .unmute:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
