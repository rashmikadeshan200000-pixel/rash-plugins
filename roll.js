import crypto from 'crypto';
const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "roll": {
    name: "roll",
    category: 'Commands',
    description: "Roll a dice",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const sides = Math.min(1000, Math.max(2, Number(args[0]) || 6));
        const v = crypto.randomInt(1, sides + 1);
        await replyText(`🎲 *Rolled (d${sides}):* *${v}*${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .roll:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
