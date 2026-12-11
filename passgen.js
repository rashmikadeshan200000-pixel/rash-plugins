import crypto from 'crypto';
const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "passgen": {
    name: "passgen",
    category: 'Commands',
    description: "Generate strong password",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const len = Math.min(64, Math.max(8, Number(args[0]) || 16));
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*';
        const bytes = crypto.randomBytes(len);
        let pw = '';
        for (let i = 0; i < len; i++) pw += chars[bytes[i] % chars.length];
        await replyText(`🛡️ *Password (${len}):* \`${pw}\`${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .passgen:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
