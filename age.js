const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "age": {
    name: "age",
    category: 'Commands',
    description: "Calculate age from birth year",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const by = Number(args[0]);
        const nowY = new Date().getFullYear();
        if (!by || by < 1900 || by > nowY) return replyText(`❌ *Example:* .age 2004${FOOTER}`);
        await replyText(`🎂 *Approx. Age:* *${nowY - by}* years${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .age:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
