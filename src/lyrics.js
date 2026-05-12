// 歌词解析与显示模块
class LyricsManager {
  constructor() {
    this.lyrics = []; // [{ time: number, text: string }]
    this.currentIndex = -1;
    this.container = null;
  }

  setContainer(el) {
    this.container = el;
  }

  async loadForSong(songPath) {
    this.lyrics = [];
    this.currentIndex = -1;

    const lrcContent = await window.electronAPI.readLrc(songPath);
    if (lrcContent) {
      this.lyrics = this.parseLrc(lrcContent);
    }

    this.render();
    return this.lyrics.length > 0;
  }

  parseLrc(text) {
    const lines = text.split('\n');
    const result = [];
    const timeRegex = /\[(\d{2}):(\d{2})\.(\d{2,3})\]/g;

    for (const line of lines) {
      const times = [];
      let match;
      while ((match = timeRegex.exec(line)) !== null) {
        const min = parseInt(match[1]);
        const sec = parseInt(match[2]);
        const ms = parseInt(match[3].padEnd(3, '0'));
        times.push(min * 60 + sec + ms / 1000);
      }

      const text = line.replace(/\[\d{2}:\d{2}\.\d{2,3}\]/g, '').trim();
      if (text && times.length > 0) {
        for (const time of times) {
          result.push({ time, text });
        }
      }
    }

    result.sort((a, b) => a.time - b.time);
    return result;
  }

  update(currentTime) {
    if (this.lyrics.length === 0) return;

    let newIndex = -1;
    for (let i = this.lyrics.length - 1; i >= 0; i--) {
      if (currentTime >= this.lyrics[i].time) {
        newIndex = i;
        break;
      }
    }

    if (newIndex !== this.currentIndex) {
      this.currentIndex = newIndex;
      this.highlightLine(newIndex);
    }
  }

  highlightLine(index) {
    if (!this.container) return;

    const lines = this.container.querySelectorAll('.lyrics-line');
    lines.forEach((line, i) => {
      line.classList.toggle('active', i === index);
    });

    // 滚动到当前行
    if (lines[index]) {
      lines[index].scrollIntoView({
        behavior: 'smooth',
        block: 'center'
      });
    }
  }

  render() {
    if (!this.container) return;

    if (this.lyrics.length === 0) {
      this.container.innerHTML = '<div class="lyrics-empty">暂无歌词</div>';
      return;
    }

    this.container.innerHTML = this.lyrics.map((l, i) =>
      `<div class="lyrics-line" data-index="${i}">${this.escapeHtml(l.text)}</div>`
    ).join('');
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  hasLyrics() {
    return this.lyrics.length > 0;
  }
}

window.LyricsManager = LyricsManager;
