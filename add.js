const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "add": {
    name: "add",
    category: 'Commands',
    description: "Add a phone number to group",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        if (!from.endsWith('@g.us')) return replyText(`❌ *Groups only.*${FOOTER}`);
        const num = (args[0] || '').replace(/[^0-9]/g, '');
        if (!num) return replyText(`❌ *Provide phone number with country code.*${FOOTER}`);
        const jid = `${num}@s.whatsapp.net`;
        await sock.groupParticipantsUpdate(from, [jid], 'add');
        await replyText(`➕ *Added:* +${num}${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .add:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
