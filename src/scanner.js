// 音乐文件扫描模块
class MusicScanner {
  constructor() {
    this.musicFiles = [];
  }

  async scan(folderPath) {
    const files = await window.electronAPI.scanFolder(folderPath);
    this.musicFiles = [];

    for (const file of files) {
      const metadata = await window.electronAPI.parseMetadata(file.path);
      this.musicFiles.push({
        id: this.generateId(file.path),
        path: file.path,
        name: metadata.title || file.name,
        artist: metadata.artist || '未知艺术家',
        album: metadata.album || '未知专辑',
        duration: metadata.duration || 0,
        ext: file.ext
      });
    }

    return this.musicFiles;
  }

  generateId(filePath) {
    let hash = 0;
    for (let i = 0; i < filePath.length; i++) {
      const char = filePath.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash |= 0;
    }
    return 'song_' + Math.abs(hash).toString(36);
  }

  getAll() {
    return this.musicFiles;
  }

  search(query) {
    if (!query) return this.musicFiles;
    const q = query.toLowerCase();
    return this.musicFiles.filter(song =>
      song.name.toLowerCase().includes(q) ||
      song.artist.toLowerCase().includes(q) ||
      song.album.toLowerCase().includes(q)
    );
  }
}

window.MusicScanner = MusicScanner;
