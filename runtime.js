const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "runtime": {
    name: "runtime",
    category: 'Commands',
    description: "Show bot process uptime",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const sec = Math.floor(process.uptime());
        const h = Math.floor(sec / 3600);
        const m = Math.floor((sec % 3600) / 60);
        const s = sec % 60;
        await replyText(`⏱️ *Uptime:* \`${h}h ${m}m ${s}s\`${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .runtime:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
