// 歌单管理模块
class PlaylistManager {
  constructor() {
    this.playlists = [];
  }

  async load() {
    this.playlists = await window.electronAPI.loadPlaylists() || [];
    return this.playlists;
  }

  async save() {
    await window.electronAPI.savePlaylists(this.playlists);
  }

  getAll() {
    return this.playlists;
  }

  create(name, songs = []) {
    const playlist = {
      id: 'pl_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      name,
      songs: songs.map(s => ({ id: s.id, path: s.path, name: s.name, artist: s.artist, album: s.album, duration: s.duration, ext: s.ext })),
      createdAt: Date.now()
    };
    this.playlists.push(playlist);
    this.save();
    return playlist;
  }

  delete(playlistId) {
    this.playlists = this.playlists.filter(p => p.id !== playlistId);
    this.save();
  }

  rename(playlistId, newName) {
    const pl = this.playlists.find(p => p.id === playlistId);
    if (pl) {
      pl.name = newName;
      this.save();
    }
  }

  addSong(playlistId, song) {
    const pl = this.playlists.find(p => p.id === playlistId);
    if (pl && !pl.songs.find(s => s.id === song.id)) {
      pl.songs.push({ id: song.id, path: song.path, name: song.name, artist: song.artist, album: song.album, duration: song.duration, ext: song.ext });
      this.save();
      return true;
    }
    return false;
  }

  removeSong(playlistId, songId) {
    const pl = this.playlists.find(p => p.id === playlistId);
    if (pl) {
      pl.songs = pl.songs.filter(s => s.id !== songId);
      this.save();
    }
  }

  getSongs(playlistId) {
    const pl = this.playlists.find(p => p.id === playlistId);
    return pl ? pl.songs : [];
  }

  getById(playlistId) {
    return this.playlists.find(p => p.id === playlistId);
  }
}

window.PlaylistManager = PlaylistManager;
