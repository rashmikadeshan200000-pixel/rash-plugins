const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "say": {
    name: "say",
    category: 'Commands',
    description: "Repeat given text",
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
        await replyText(`${q}${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .say:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
