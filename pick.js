import crypto from 'crypto';
const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "pick": {
    name: "pick",
    category: 'Commands',
    description: "Pick option from pipe list",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const opts = args.join(' ').split('|').map(s => s.trim()).filter(Boolean);
        if (opts.length < 2) return replyText(`❌ *Example:* .pick A | B | C${FOOTER}`);
        const pick = opts[crypto.randomInt(0, opts.length)];
        await replyText(`🎯 *Picked:* *${pick}*${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .pick:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
