const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "test": {
    name: "test",
    category: 'Commands',
    description: "Test command reply",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        await replyText('ok..ok.. nice brow 💋');
      } catch (err) {
        return replyText(`❌ *Error in .test:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
