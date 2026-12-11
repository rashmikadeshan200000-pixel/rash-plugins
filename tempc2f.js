const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "tempc2f": {
    name: "tempc2f",
    category: 'Commands',
    description: "Convert Celsius to Fahrenheit",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const c = Number(args[0]);
        if (!Number.isFinite(c)) return replyText(`❌ *Example:* .tempc2f 30${FOOTER}`);
        await replyText(`🌡️ *${c}°C* = *${((c * 9) / 5 + 32).toFixed(1)}°F*${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .tempc2f:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
