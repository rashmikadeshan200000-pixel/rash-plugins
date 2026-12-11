const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "colombo": {
    name: "colombo",
    category: 'Commands',
    description: "Sri Lanka (Asia/Colombo) time",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const now = new Date().toLocaleString('en-LK', { timeZone: 'Asia/Colombo', dateStyle: 'full', timeStyle: 'medium' });
        await replyText(`🇱🇰 *Colombo Time:*\n${now}${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .colombo:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
