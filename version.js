const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "version": {
    name: "version",
    category: 'Commands',
    description: "Show bot version",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        await replyText(`📦 *RASH-MD Version:* \`v2.1.0-esm\`${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .version:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
