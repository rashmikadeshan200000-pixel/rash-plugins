const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "mi2km": {
    name: "mi2km",
    category: 'Commands',
    description: "Convert miles to km",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const mi = Number(args[0]);
        if (!Number.isFinite(mi)) return replyText(`❌ *Example:* .mi2km 10${FOOTER}`);
        await replyText(`📏 *${mi} mi* = *${(mi * 1.60934).toFixed(2)} km*${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .mi2km:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
