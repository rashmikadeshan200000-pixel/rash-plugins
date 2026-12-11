const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "lower": {
    name: "lower",
    category: 'Commands',
    description: "Convert text to lowercase",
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
        await replyText(`${q.toLowerCase()}${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .lower:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
