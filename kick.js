const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "kick": {
    name: "kick",
    category: 'Commands',
    description: "Remove mentioned or replied member",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        if (!from.endsWith('@g.us')) return replyText(`❌ *Groups only.*${FOOTER}`);
        const ctx = msg.message?.extendedTextMessage?.contextInfo;
        const target = ctx?.mentionedJid?.[0] || ctx?.participant;
        if (!target) return replyText(`❌ *Mention or reply to a user to kick.*${FOOTER}`);
        await sock.groupParticipantsUpdate(from, [target], 'remove');
        await replyText(`👢 *Removed:* @${target.split('@')[0]}${FOOTER}`, [target]);
      } catch (err) {
        return replyText(`❌ *Error in .kick:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
