import crypto from 'crypto';
const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "study": {
    name: "study",
    category: 'Commands',
    description: "Study tip",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const tips = ['Use 25-min focused blocks + 5-min breaks.', 'Summarize each topic in your own words without looking.', 'Practice past-paper questions under timed conditions.', 'Review key notes before sleeping for better retention.'];
        await replyText(`📚 *Study Tip:* ${tips[crypto.randomInt(0, tips.length)]}${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .study:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
