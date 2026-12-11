const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "help": {
    name: "help",
    category: 'Commands',
    description: "Show quick command usage help",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const p = process.env.BOT_PREFIX || '.';
        await replyText(`💡 *Usage:* \`${p}command [args]\`\n• *Core:* ping, alive, test, runtime, botinfo, owner, version, rules\n• *Group:* tagall, tagadmins, hidetag, groupinfo, link, revoke, mute, unmute, kick, add, promote, demote, delete/d\n• *Media:* sticker/s\n• *Tools:* calc, percent, discount, splitbill, bmi, age, base64enc, base64dec, uuid, sha256, passgen, pin, colombo, roll, flip, pick, rps, slots, todo, note, checklist${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .help:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
