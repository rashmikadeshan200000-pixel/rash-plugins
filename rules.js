const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "rules": {
    name: "rules",
    category: 'Commands',
    description: "Show bot usage rules",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        await replyText(`📜 *Bot Rules*\n1. Avoid command spam.\n2. Respect group admins & members.\n3. Use commands responsibly.${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .rules:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
