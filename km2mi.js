const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "km2mi": {
    name: "km2mi",
    category: 'Commands',
    description: "Convert km to miles",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const km = Number(args[0]);
        if (!Number.isFinite(km)) return replyText(`❌ *Example:* .km2mi 10${FOOTER}`);
        await replyText(`📏 *${km} km* = *${(km * 0.621371).toFixed(2)} mi*${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .km2mi:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
