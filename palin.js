const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "palin": {
    name: "palin",
    category: 'Commands',
    description: "Check if palindrome",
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
        const clean = q.toLowerCase().replace(/[^a-z0-9]/g, '');
        const isPal = clean.length > 0 && clean === [...clean].reverse().join('');
        await replyText(`🔁 *Palindrome (${q}):* ${isPal ? 'Yes ✅' : 'No ❌'}${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .palin:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
