const FOOTER = "\\n\\n*Rash MD💋*";

export default {
  "bmi": {
    name: "bmi",
    category: 'Commands',
    description: "Calculate BMI",
    run: async ({ sock, from, msg, args, text, sendBrandReply }) => {
      const replyText = async (content, mentions = []) => {
        if (typeof sendBrandReply === 'function' && !mentions.length) {
          return sendBrandReply(sock, from, msg, content, { withImage: false });
        }
        return sock.sendMessage(from, { text: content, mentions }, { quoted: msg });
      };
      try {
        const kg = Number(args[0]), cm = Number(args[1]);
        if (!Number.isFinite(kg) || !Number.isFinite(cm) || cm <= 0) return replyText(`❌ *Example:* .bmi 65 172${FOOTER}`);
        const m = cm / 100;
        const bmi = kg / (m * m);
        const cat = bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Normal' : bmi < 30 ? 'Overweight' : 'Obese';
        await replyText(`⚖️ *BMI:* *${bmi.toFixed(1)}* (${cat})${FOOTER}`);
      } catch (err) {
        return replyText(`❌ *Error in .bmi:* \`${err?.message || 'Execution failed'}\`${FOOTER}`);
      }
    }
  }
};
