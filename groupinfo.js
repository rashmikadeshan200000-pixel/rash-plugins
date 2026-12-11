const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "groupinfo": {
    name: "groupinfo",
    category: 'Commands',
    description: "Show group metadata summary",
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
        const count = (meta.participants || []).length;
        const admins = (meta.participants || []).filter(p => p.admin).length;
        await replyText(`👥 *Group Info*\n• *Name:* ${meta.subject || 'Group'}\n• *Members:* ${count}\n• *Admins:* ${admins}\n• *ID:* \`${meta.id}\`${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .groupinfo:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
