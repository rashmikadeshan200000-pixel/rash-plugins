const FOOTER = '\n\n*Rash MD💋*';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const LETTER_I = [
  '███████',
  '   ███',
  '   ███',
  '   ███',
  '███████'
].join('\n');

const HEART_ART = [
  ' ███   ███',
  '█████ █████',
  '███████████',
  ' █████████',
  '   █████',
  '     █'
].join('\n');

const LETTER_U = [
  '███   ███',
  '███   ███',
  '███   ███',
  '███   ███',
  ' ███████'
].join('\n');

export default {
  hard: {
    name: 'hard',
    category: 'Fun',
    description: 'Animated romantic I ❤️ U block art',
    run: async ({ sock, from, msg, args }) => {
      const targetName = args.join(' ').trim();
      const headerLine = targetName
        ? `💖 *I LOVE YOU, ${targetName}*`
        : `💖 *I LOVE YOU*`;

      const frames = [
        `${headerLine}\n\n${LETTER_I}`,
        `${headerLine}\n\n${LETTER_I}\n\n${HEART_ART}`,
        `${headerLine}\n\n${LETTER_I}\n\n${HEART_ART}\n\n${LETTER_U}`,
        `${headerLine}\n\n${LETTER_I}\n\n${HEART_ART}\n\n${LETTER_U}\n\n🌹 _Always & Forever_${FOOTER}`
      ];

      const sent = await sock.sendMessage(from, { text: frames[0] }, { quoted: msg });

      for (let i = 1; i < frames.length; i++) {
        await sleep(1300);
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
