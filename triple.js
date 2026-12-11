const FOOTER = '\n\n*Rash MD💋*';
const MAX_BURST = 50;
const DELAY_MS = 100;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function replySafe(sock, from, msg, text, sendBrandReply) {
  if (typeof sendBrandReply === 'function') {
    return sendBrandReply(sock, from, msg, text, { withImage: false });
  }
  return sock.sendMessage(from, { text }, { quoted: msg });
}

async function runTriple({ sock, from, msg, args, sendBrandReply }) {
  const rawFirst = (args?.[0] || '').trim();
  const parsedNum = parseInt(rawFirst, 10);

  let count = MAX_BURST;
  let messageText = '';

  if (!Number.isNaN(parsedNum) && String(parsedNum) === rawFirst) {
    if (parsedNum <= 0) {
      return replySafe(
        sock,
        from,
        msg,
        `⚠️ *Usage:* \`.triple [1-50] <message>\`\nExample: \`.bug 50 Love💗\``,
        sendBrandReply
      );
    }
    count = Math.min(parsedNum, MAX_BURST);
    messageText = (args || []).slice(1).join(' ').trim();
  } else {
    messageText = (args || []).join(' ').trim();
  }

  if (!messageText) {
    messageText = '❤️ I love you';
  }

  for (let i = 1; i <= count; i++) {
    await sock.sendMessage(from, {
      text: `${messageText}${FOOTER}`
    });
    if (i < count) {
      await sleep(DELAY_MS);
    }
  }
}

export default {
  triple: {
    name: 'bug 50',
    category: 'Fun & Utility',
    description: 'Send up to 50 messages with a short delay (.triple [1-50] [text])',
    run: runbug 50
  }
};
