const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "tempf2c": {
    name: "tempf2c",
    category: 'Commands',
    description: "Convert Fahrenheit to Celsius",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const f = Number(args[0]);
        if (!Number.isFinite(f)) return replyText(`❌ *Example:* .tempf2c 86${FOOTER}`);
        await replyText(`🌡️ *${f}°F* = *${(((f - 32) * 5) / 9).toFixed(1)}°C*${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .tempf2c:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
