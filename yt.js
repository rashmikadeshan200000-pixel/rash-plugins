export const ytReplyHandler = {
  onReply: async ({ sock, from, msg, text, quotedId, sendBrandReply }) => {
    const rawText = (text || '').trim();
    if (!rawText) return false;

    // Only treat pure numbers or "1 720" style option replies here
    if (!/^[1-9]\d*(\s+\d+)?$/.test(rawText)) return false;

    let stageType = null;
    let stageData = null;

    if (quotedId && searchStageCache.has(quotedId)) {
      stageType = 'search';
      stageData = searchStageCache.get(quotedId);
    } else if (quotedId && typeStageCache.has(quotedId)) {
      stageType = 'type';
      stageData = typeStageCache.get(quotedId);
    } else if (quotedId && videoFormatStageCache.has(quotedId)) {
      stageType = 'videoFormat';
      stageData = videoFormatStageCache.get(quotedId);
    } else if (quotedId && audioFormatStageCache.has(quotedId)) {
      stageType = 'audioFormat';
      stageData = audioFormatStageCache.get(quotedId);
    } else {
      const recent = lastChatStage.get(from);
      if (recent && Date.now() - recent.updatedAt < 10 * 60 * 1000) {
        stageType = recent.stageType;
        if (stageType === 'search') stageData = searchStageCache.get(recent.keyId);
        if (stageType === 'type') stageData = typeStageCache.get(recent.keyId);
        if (stageType === 'videoFormat') stageData = videoFormatStageCache.get(recent.keyId);
        if (stageType === 'audioFormat') stageData = audioFormatStageCache.get(recent.keyId);
      }
    }

    if (!stageType || !stageData) return false;

    // Delegate to existing stage logic cleanly
    if (stageType === 'search') {
      const pick = Number(rawText.split(/\s+/)[0]);
      if (!pick || pick < 1 || pick > stageData.videos.length) {
        await reactMsg(sock, from, msg, '⚠️');
        await sendBrandReply(
          sock,
          from,
          msg,
          `⚠️ Reply with a number between \`1\` and \`${stageData.videos.length}\`.${FOOTER}`,
          { withImage: false }
        );
        return true;
      }
      await sendTypeChoice(sock, from, msg, stageData.videos[pick - 1]);
      return true;
    }

    if (stageType === 'type') {
      const pick = Number(rawText.split(/\s+/)[0]);
      if (pick === 1) {
        await sendVideoQualityAndModePrompt(sock, from, msg, stageData.videoItem, stageData.sizes.video);
        return true;
      }
      if (pick === 2) {
        await sendAudioFormatPrompt(sock, from, msg, stageData.videoItem, stageData.sizes.audio);
        return true;
      }
      await reactMsg(sock, from, msg, '⚠️');
      await sendBrandReply(sock, from, msg, `⚠️ Reply \`1\` for *Video* or \`2\` for *Audio*.${FOOTER}`, {
        withImage: false
      });
      return true;
    }

    if (stageType === 'videoFormat') {
      const parts = rawText.split(/\s+/);
      const modePick = Number(parts[0]);
      const qCode = parts[1] || '720';
      if (modePick !== 1 && modePick !== 2) {
        await reactMsg(sock, from, msg, '⚠️');
        await sendBrandReply(
          sock,
          from,
          msg,
          `⚠️ Reply \`1\` for *Normal Video* or \`2\` for *Document Video*.${FOOTER}`,
          { withImage: false }
        );
        return true;
      }
      const asDocument = modePick === 2;
      const chosenQ =
        stageData.videoQualities.find((q) => q.quality === qCode) || stageData.videoQualities[1];

      await reactMsg(sock, from, msg, '⏳');
      await sendBrandReply(
        sock,
        from,
        msg,
        `⏳ *Preparing ${asDocument ? 'Document Video' : 'Normal Video'} (${chosenQ.label}, ${chosenQ.sizeText})...*\n` +
          `📌 *${stageData.videoItem.title}*`,
        { withImage: false }
      );

      const dl = await fetchYouTubeMedia(stageData.videoItem.url, 'mp4', chosenQ.quality);
      if (dl.ok) {
        const safeTitle = (stageData.videoItem.title || 'video').replace(/[\\/:*?"<>|]/g, '_');
        if (asDocument) {
          await sock.sendMessage(
            from,
            {
              document: dl.buffer,
              mimetype: 'video/mp4',
              fileName: `${safeTitle} (${chosenQ.quality}p).mp4`,
              caption: `📄 *${stageData.videoItem.title}*\n🎞️ *Quality:* ${chosenQ.label}\n📦 *Size:* ${dl.exactSize}${FOOTER}`
            },
            { quoted: msg }
          );
        } else {
          await sock.sendMessage(
            from,
            {
              video: dl.buffer,
              mimetype: 'video/mp4',
              caption: `🎬 *${stageData.videoItem.title}*\n🎞️ *Quality:* ${chosenQ.label}\n📦 *Size:* ${dl.exactSize}${FOOTER}`
            },
            { quoted: msg }
          );
        }
        await reactMsg(sock, from, msg, '✅');
      } else {
        await reactMsg(sock, from, msg, '⚠️');
        await sendBrandReply(
          sock,
          from,
          msg,
          `⚠️ *Direct video download is currently blocked/unavailable on this cloud server.*\n\n` +
            `📌 *Title:* ${stageData.videoItem.title}\n` +
            `🎞️ *Requested:* ${chosenQ.label} (${asDocument ? 'Document' : 'Normal Video'})\n` +
            `📦 *Est. Size:* ${chosenQ.sizeText}\n` +
            `🔗 *Link:* ${stageData.videoItem.url}${FOOTER}`,
          { withImage: true }
        );
      }
      return true;
    }

    if (stageType === 'audioFormat') {
      const modePick = Number(rawText.split(/\s+/)[0]);
      const topAudio = stageData.audioQualities[0];
      if (modePick !== 1 && modePick !== 2) {
        await reactMsg(sock, from, msg, '⚠️');
        await sendBrandReply(
          sock,
          from,
          msg,
          `⚠️ Reply \`1\` for *Normal MP3* or \`2\` for *Document Audio*.${FOOTER}`,
          { withImage: false }
        );
        return true;
      }
      const asDocument = modePick === 2;
      await reactMsg(sock, from, msg, '⏳');
      await sendBrandReply(
        sock,
        from,
        msg,
        `⏳ *Preparing ${asDocument ? 'Document Audio' : 'Normal MP3'} (${topAudio.sizeText})...*\n` +
          `📌 *${stageData.videoItem.title}*`,
        { withImage: false }
      );

      const dl = await fetchYouTubeMedia(stageData.videoItem.url, 'mp3');
      if (dl.ok) {
        const safeTitle = (stageData.videoItem.title || 'audio').replace(/[\\/:*?"<>|]/g, '_');
        if (asDocument) {
          await sock.sendMessage(
            from,
            {
              document: dl.buffer,
              mimetype: 'audio/mpeg',
              fileName: `${safeTitle}.mp3`,
              caption: `📁 *${stageData.videoItem.title}*\n📦 *Size:* ${dl.exactSize}${FOOTER}`
            },
            { quoted: msg }
          );
        } else {
          await sock.sendMessage(
            from,
            {
              audio: dl.buffer,
              mimetype: 'audio/mpeg',
              ptt: false
            },
            { quoted: msg }
          );
          await sendBrandReply(
            sock,
            from,
            msg,
            `🎵 *${stageData.videoItem.title}*\n📦 *Size:* ${dl.exactSize}${FOOTER}`,
            { withImage: true }
          );
        }
        await reactMsg(sock, from, msg, '✅');
      } else {
        await reactMsg(sock, from, msg, '⚠️');
        await sendBrandReply(
          sock,
          from,
          msg,
          `⚠️ *Direct audio download is currently blocked/unavailable on this cloud server.*\n\n` +
            `📌 *Title:* ${stageData.videoItem.title}\n` +
            `🎧 *Format:* ${asDocument ? 'Document Audio' : 'Normal MP3'}\n` +
            `📦 *Est. Size:* ${topAudio.sizeText}\n` +
            `🔗 *Link:* ${stageData.videoItem.url}${FOOTER}`,
          { withImage: true }
        );
      }
      return true;
    }

    return false;
  }
};
