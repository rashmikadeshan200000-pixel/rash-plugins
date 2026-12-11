import crypto from 'crypto';
const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "sha256": {
    name: "sha256",
    category: 'Commands',
    description: "Compute SHA-256 hash",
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
        const h = crypto.createHash('sha256').update(q).digest('hex');
        await replyText(`🔒 *SHA-256:*\n\`${h}\`${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .sha256:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
