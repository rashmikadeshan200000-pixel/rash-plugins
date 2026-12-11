const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "jsonfmt": {
    name: "jsonfmt",
    category: 'Commands',
    description: "Format valid JSON string",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const q = args.join(' ').trim();
        if (!q) return replyText(`❌ *Provide JSON.*${FOOTER}`);
        const parsed = JSON.parse(q);
        await replyText(`🧩 *Formatted JSON:*\n\`\`\`json\n${JSON.stringify(parsed, null, 2)}\n\`\`\`${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .jsonfmt:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
