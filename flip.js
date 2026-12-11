import crypto from 'crypto';
const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "flip": {
    name: "flip",
    category: 'Commands',
    description: "Flip a coin",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const v = crypto.randomInt(0, 2) === 0 ? 'Heads 🪙' : 'Tails 🪙';
        await replyText(`🪙 *Coin Flip:* *${v}*${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .flip:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
