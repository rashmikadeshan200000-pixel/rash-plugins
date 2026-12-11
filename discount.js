const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "discount": {
    name: "discount",
    category: 'Commands',
    description: "Calculate discounted price",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const price = Number(args[0]), pct = Number(args[1]);
        if (!Number.isFinite(price) || !Number.isFinite(pct)) return replyText(`❌ *Example:* .discount 2500 20${FOOTER}`);
        const saved = (price * pct) / 100;
        await replyText(`🏷️ *Original:* ${price}\n• *Discount (${pct}%):* -${saved}\n• *Final:* *${price - saved}*${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .discount:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
