const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "base64dec": {
    name: "base64dec",
    category: 'Commands',
    description: "Decode Base64 text",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const q = args.join(' ').trim();
        if (!q) return replyText(`❌ *Provide Base64 string.*${FOOTER}`);
        await replyText(`📂 *Decoded:* ${Buffer.from(q, 'base64').toString('utf8')}${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .base64dec:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
