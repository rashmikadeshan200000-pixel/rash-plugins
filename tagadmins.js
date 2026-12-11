const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "tagadmins": {
    name: "tagadmins",
    category: 'Commands',
    description: "Tag all group admins",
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
        const admins = (meta.participants || []).filter(p => p.admin === 'admin' || p.admin === 'superadmin').map(p => p.id).filter(Boolean);
        if (!admins.length) return replyText(`⚠️ *No admins found.*${FOOTER}`);
        const note = args.join(' ').trim();
        const head = note ? `🛡️ *${note}*\n\n` : `🛡️ *Admins (${admins.length})*\n\n`;
        const body = admins.map((j, i) => `${i + 1}. @${j.split('@')[0]}`).join('\n');
        await replyText(`${head}${body}${FOOTER}`, admins);
      } catch (err) {
        return replyText(`❌ *Error in .tagadmins:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
