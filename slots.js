import crypto from 'crypto';
const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "slots": {
    name: "slots",
    category: 'Commands',
    description: "Spin slot machine",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const syms = ['🍒', '🍋', '🔔', '💎', '7️⃣'];
        const r = [0, 1, 2].map(() => syms[crypto.randomInt(0, syms.length)]);
        const win = r[0] === r[1] && r[1] === r[2];
        await replyText(`🎰 [ ${r.join(' | ')} ]\n${win ? '🎉 *JACKPOT!*' : 'Try again!'}${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .slots:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
