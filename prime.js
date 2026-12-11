const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "prime": {
    name: "prime",
    category: 'Commands',
    description: "Check prime number",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const n = Math.floor(Number(args[0]));
        if (!Number.isFinite(n) || n < 2) return replyText(`❌ *Enter integer >= 2.*${FOOTER}`);
        let isP = true;
        for (let i = 2; i * i <= n; i++) { if (n % i === 0) { isP = false; break; } }
        await replyText(`🧮 *${n}* is *${isP ? 'Prime ✅' : 'Not Prime ❌'}*${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .prime:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
