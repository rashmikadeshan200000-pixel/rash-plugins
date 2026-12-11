const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "upper": {
    name: "upper",
    category: 'Commands',
    description: "Convert text to UPPERCASE",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const q = args.join(' ').trim();
        if (!q) return replyText(`❌ *Provide text.*${FOOTER}`);
        await replyText(`${q.toUpperCase()}${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .upper:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
