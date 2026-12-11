const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "calc": {
    name: "calc",
    category: 'Commands',
    description: "Safe math expression evaluator",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const expr = args.join(' ').trim();
        if (!expr) return replyText(`❌ *Example:* .calc (25 + 15) * 2${FOOTER}`);
        if (!/^[0-9+\-*/().%\s^]+$/.test(expr)) return replyText(`❌ *Only numbers and math operators allowed.*${FOOTER}`);
        const normalized = expr.replace(/\^/g, '**');
        const result = Function(`'use strict'; return (${normalized});`)();
        if (typeof result !== 'number' || !Number.isFinite(result)) return replyText(`❌ *Invalid calculation.*${FOOTER}`);
        await replyText(`🧮 *Calc:* \`${expr}\` = *${result}*${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .calc:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
