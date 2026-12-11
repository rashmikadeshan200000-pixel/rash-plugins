import crypto from 'crypto';
const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "pin": {
    name: "pin",
    category: 'Commands',
    description: "Generate numeric PIN",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const len = Math.min(12, Math.max(4, Number(args[0]) || 6));
        let pin = '';
        for (let i = 0; i < len; i++) pin += crypto.randomInt(0, 10).toString();
        await replyText(`🔢 *PIN:* \`${pin}\`${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .pin:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
