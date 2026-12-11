const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "gb2mb": {
    name: "gb2mb",
    category: 'Commands',
    description: "Convert GB to MB",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const gb = Number(args[0]);
        if (!Number.isFinite(gb)) return replyText(`❌ *Example:* .gb2mb 2${FOOTER}`);
        await replyText(`💾 *${gb} GB* = *${(gb * 1024).toFixed(0)} MB*${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .gb2mb:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
