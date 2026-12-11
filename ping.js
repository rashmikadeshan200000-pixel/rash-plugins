const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "ping": {
    name: "ping",
    category: 'Commands',
    description: "Check bot latency and response time",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const t0 = Date.now();
        const ms = Date.now() - t0;
        await replyText(`⚡ *Pong!* Speed: \`${ms}ms\`${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .ping:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
