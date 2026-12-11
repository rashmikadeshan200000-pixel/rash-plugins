const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "wordcount": {
    name: "wordcount",
    category: 'Commands',
    description: "Count words in text",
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
        const n = q.split(/\s+/).filter(Boolean).length;
        await replyText(`📝 *Word Count:* ${n}${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .wordcount:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
