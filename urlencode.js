const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "urlencode": {
    name: "urlencode",
    category: 'Commands',
    description: "URL-encode text",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const q = args.join(' ');
        if (!q) return replyText(`❌ *Provide text.*${FOOTER}`);
        await replyText(`🔗 *Encoded:* \`${encodeURIComponent(q)}\`${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .urlencode:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
