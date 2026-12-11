const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "note": {
    name: "note",
    category: 'Commands',
    description: "Timestamped note",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const body = args.join(' ').trim();
        if (!body) return replyText(`❌ *Example:* .note Check logs${FOOTER}`);
        const ts = new Date().toLocaleTimeString('en-LK', { timeZone: 'Asia/Colombo', hour12: true });
        await replyText(`🗒️ *Note (${ts}):*\n${body}${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .note:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
