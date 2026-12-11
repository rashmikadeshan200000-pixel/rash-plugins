const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "alive": {
    name: "alive",
    category: 'Commands',
    description: "Check if Rash-Md is online",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        await replyText(`⚡ *Rash-Md is alive and running!*\n• *Status:* Online & Active${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .alive:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
