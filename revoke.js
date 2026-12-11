const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "revoke": {
    name: "revoke",
    category: 'Commands',
    description: "Reset group invite link",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        if (!from.endsWith('@g.us')) return replyText(`❌ *Groups only.*${FOOTER}`);
        const code = await sock.groupRevokeInvite(from);
        await replyText(`♻️ *Invite link reset!*\nhttps://chat.whatsapp.com/${code}${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .revoke:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
