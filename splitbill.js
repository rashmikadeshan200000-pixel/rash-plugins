const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "splitbill": {
    name: "splitbill",
    category: 'Commands',
    description: "Split total among N people",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const total = Number(args[0]), people = Number(args[1]);
        if (!Number.isFinite(total) || !Number.isFinite(people) || people <= 0) return replyText(`❌ *Example:* .splitbill 4500 3${FOOTER}`);
        await replyText(`🧾 *Total:* ${total} ÷ ${people} = *${(total / people).toFixed(2)}* each${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .splitbill:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
