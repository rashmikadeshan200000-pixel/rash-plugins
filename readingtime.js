const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "readingtime": {
    name: "readingtime",
    category: 'Commands',
    description: "Estimate reading time in minutes",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const q = args.join(' ').trim();
        if (!q) return replyText(`❌ *Provide text.*${FOOTER}`);
        const words = q.split(/\s+/).filter(Boolean).length;
        const mins = Math.max(1, Math.ceil(words / 200));
        await replyText(`📖 *Words:* ${words} | *Est. Read:* ~${mins} min${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .readingtime:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
