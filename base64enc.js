const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "base64enc": {
    name: "base64enc",
    category: 'Commands',
    description: "Encode text to Base64",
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
        await replyText(`📦 *Base64:* \`${Buffer.from(q, 'utf8').toString('base64')}\`${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .base64enc:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
