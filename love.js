const FOOTER = '\n\n*Rash MD💋*';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export default {
  love: {
    name: 'love',
    category: 'Fun',
    description: 'Long animated romantic live-edit love letter',
    run: async ({ sock, from, msg, args }) => {
      const name = args.join(' ').trim() || 'My Love';

      const frames = [
        `🖤 *Opening a secret heart note...*\n\`[█░░░░░░░░░] 10%\``,
        `🤍 *Tuning into every little memory of ${name}...*\n\`[██░░░░░░░░] 22%\``,
        `🩷 *The way your smile changes my whole day...*\n\`[████░░░░░░] 38%\``,
        `💘 *Every late-night thought somehow finds its way back to you...*\n\`[█████░░░░░] 54%\``,
        `💓 *Even in quiet moments, my heart speaks only your name...*\n\`[███████░░░] 71%\``,
        `❤️‍🔥 *Out of the whole world, choosing you is still my favorite thing...*\n\`[█████████░] 88%\``,
        `💖 *Almost there — wrapping every feeling into words for ${name}...*\n\`[██████████] 100%\``,
        `╭━━〔 *💌 A NOTE FOR ${name.toUpperCase()}* 〕━━╮\n` +
          `┃ 🌹 *Feeling:* Deeper than words\n` +
          `┃ ✨ *Vibe:* Warm, true & endless\n` +
          `┃ ♾️ *Promise:* Through every season\n` +
          `╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯\n\n` +
          `Some feelings are too soft to rush and too deep to hide. ` +
          `Being with you makes ordinary days feel special, and even miles or busy hours ` +
          `can never quiet what I feel for you.\n\n` +
          `Thank you for being my calm, my spark, and my favorite place to be. 💕${FOOTER}`
      ];

      const sent = await sock.sendMessage(from, { text: frames[0] }, { quoted: msg });

      for (let i = 1; i < frames.length; i++) {
        await sleep(1400);
        await sock.sendMessage(
          from,
          {
            text: frames[i],
            edit: sent.key
          }
        );
      }
    }
  }
};
