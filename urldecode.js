const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "urldecode": {
    name: "urldecode",
    category: 'Commands',
    description: "URL-decode text",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const q = args.join(' ');
        if (!q) return replyText(`❌ *Provide encoded text.*${FOOTER}`);
        await replyText(`🔓 *Decoded:* ${decodeURIComponent(q)}${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .urldecode:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
