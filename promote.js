const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "promote": {
    name: "promote",
    category: 'Commands',
    description: "Promote user to group admin",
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
        if (!target) return replyText(`❌ *Mention or reply to a user to promote.*${FOOTER}`);
        await sock.groupParticipantsUpdate(from, [target], 'promote');
        await replyText(`⬆️ *Promoted:* @${target.split('@')[0]}${FOOTER}`, [target]);
      } catch (err) {
        return replyText(`❌ *Error in .promote:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
