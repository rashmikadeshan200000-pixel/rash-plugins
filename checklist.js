const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "checklist": {
    name: "checklist",
    category: 'Commands',
    description: "Checklist from pipe items",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const items = args.join(' ').split('|').map(s => s.trim()).filter(Boolean);
        if (!items.length) return replyText(`❌ *Example:* .checklist Item 1 | Item 2${FOOTER}`);
        const lines = items.map(x => `☐ ${x}`).join('\n');
        await replyText(`📋 *Checklist*\n${lines}${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .checklist:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
