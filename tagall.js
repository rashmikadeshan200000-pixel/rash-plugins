const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "tagall": {
    name: "tagall",
    category: 'Commands',
    description: "Tag all group members",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        if (!from.endsWith('@g.us')) return replyText(`❌ *Groups only.*${FOOTER}`);
        const meta = await sock.groupMetadata(from);
        const mentions = (meta.participants || []).map(p => p.id).filter(Boolean);
        const note = args.join(' ').trim();
        const head = note ? `📢 *${note}*\n\n` : `📢 *Tag All (${mentions.length})*\n\n`;
        const body = mentions.map((j, i) => `${i + 1}. @${j.split('@')[0]}`).join('\n');
        await replyText(`${head}${body}${FOOTER}`, mentions);
      } catch (err) {
        return replyText(`❌ *Error in .tagall:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
