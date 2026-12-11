const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "botinfo": {
    name: "botinfo",
    category: 'Commands',
    description: "Show bot runtime and memory info",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const mem = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);
        await replyText(`🤖 *RASH-MD Bot Info*\n• *Node:* ${process.version}\n• *Platform:* ${process.platform}\n• *Memory RSS:* ${mem} MB${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .botinfo:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
