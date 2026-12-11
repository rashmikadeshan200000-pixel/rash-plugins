const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "percent": {
    name: "percent",
    category: 'Commands',
    description: "Calculate X% of Y",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const a = Number(args[0]), b = Number(args[1]);
        if (!Number.isFinite(a) || !Number.isFinite(b)) return replyText(`❌ *Example:* .percent 15 200${FOOTER}`);
        await replyText(`📐 *${a}% of ${b}:* *${(a / 100) * b}*${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .percent:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
