import crypto from 'crypto';
const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "uuid": {
    name: "uuid",
    category: 'Commands',
    description: "Generate random UUID v4",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const q = crypto.randomUUID();
        await replyText(`🆔 *UUID:* \`${q}\`${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .uuid:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
