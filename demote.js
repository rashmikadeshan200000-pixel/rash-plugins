const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "demote": {
    name: "demote",
    category: 'Commands',
    description: "Demote group admin to member",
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
        if (!target) return replyText(`❌ *Mention or reply to an admin to demote.*${FOOTER}`);
        await sock.groupParticipantsUpdate(from, [target], 'demote');
        await replyText(`⬇️ *Demoted:* @${target.split('@')[0]}${FOOTER}`, [target]);
      } catch (err) {
        return replyText(`❌ *Error in .demote:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
