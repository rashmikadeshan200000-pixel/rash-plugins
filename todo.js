const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "todo": {
    name: "todo",
    category: 'Commands',
    description: "Format task item",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const task = args.join(' ').trim();
        if (!task) return replyText(`❌ *Example:* .todo Revise notes${FOOTER}`);
        await replyText(`☑️ *Task:* ${task}\n• *Status:* Pending${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .todo:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
