const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "owner": {
    name: "owner",
    category: 'Commands',
    description: "Show bot owner info",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const ownerNum = (process.env.OWNER_NUMBER || '').replace(/[^0-9]/g, '');
        await replyText(`👑 *Bot Owner:* ${ownerNum ? '+' + ownerNum : 'Configured via ENV'}${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .owner:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
