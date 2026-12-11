const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "mb2gb": {
    name: "mb2gb",
    category: 'Commands',
    description: "Convert MB to GB",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const mb = Number(args[0]);
        if (!Number.isFinite(mb)) return replyText(`❌ *Example:* .mb2gb 2048${FOOTER}`);
        await replyText(`💾 *${mb} MB* = *${(mb / 1024).toFixed(2)} GB*${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .mb2gb:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
