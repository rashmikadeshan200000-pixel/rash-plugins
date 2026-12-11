import crypto from 'crypto';
const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "rps": {
    name: "rps",
    category: 'Commands',
    description: "Rock Paper Scissors",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const choices = ['rock', 'paper', 'scissors'];
        const user = (args[0] || '').toLowerCase();
        if (!choices.includes(user)) return replyText(`❌ *Choose:* .rps rock | paper | scissors${FOOTER}`);
        const bot = choices[crypto.randomInt(0, 3)];
        let res = 'Draw 🤝';
        if ((user === 'rock' && bot === 'scissors') || (user === 'paper' && bot === 'rock') || (user === 'scissors' && bot === 'paper')) res = 'You Win 🎉';
        else if (user !== bot) res = 'Bot Wins 🤖';
        await replyText(`✊✋✌️ *You:* ${user} | *Bot:* ${bot}\n*Result:* ${res}${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .rps:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
