// 播放器核心模块
class MusicPlayer {
  constructor() {
    this.audio = new Audio();
    this.audioContext = null;
    this.analyser = null;
    this.sourceNode = null;
    this.currentSong = null;
    this.playlist = [];
    this.currentIndex = -1;
    this.isPlaying = false;
    this.isShuffle = false;
    this.repeatMode = 'none'; // none, one, all
    this.volume = 0.8;
    this.listeners = {};

    this.audio.volume = this.volume;
    this.setupAudioEvents();
  }

  setupAudioEvents() {
    this.audio.addEventListener('play', () => {
      this.isPlaying = true;
      this.emit('play', this.currentSong);
    });

    this.audio.addEventListener('pause', () => {
      this.isPlaying = false;
      this.emit('pause');
    });

    this.audio.addEventListener('ended', () => {
      this.handleEnded();
    });

    this.audio.addEventListener('timeupdate', () => {
      this.emit('timeupdate', {
        current: this.audio.currentTime,
        duration: this.audio.duration || 0
      });
    });

    this.audio.addEventListener('loadedmetadata', () => {
      this.emit('loadedmetadata', {
        duration: this.audio.duration
      });
    });

    this.audio.addEventListener('error', (e) => {
      console.error('Audio error:', e);
      this.emit('error', e);
    });
  }

  initAudioContext() {
    if (this.audioContext) return;
    this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    this.analyser = this.audioContext.createAnalyser();
    this.analyser.fftSize = 256;
    this.sourceNode = this.audioContext.createMediaElementSource(this.audio);
    this.sourceNode.connect(this.analyser);
    this.analyser.connect(this.audioContext.destination);
  }

  getAnalyser() {
    return this.analyser;
  }

  play(song, playlist) {
    if (playlist) {
      this.playlist = playlist;
      this.currentIndex = playlist.findIndex(s => s.id === song.id);
    }

    this.currentSong = song;
    this.audio.src = `file:///${song.path.replace(/\\/g, '/')}`;
    this.audio.play().catch(e => console.error('Play failed:', e));
    this.emit('songChange', song);
  }

  togglePlay() {
    if (!this.currentSong) return;
    if (this.isPlaying) {
      this.audio.pause();
    } else {
      this.audio.play().catch(e => console.error('Play failed:', e));
    }
  }

  next() {
    if (this.playlist.length === 0) return;

    let nextIndex;
    if (this.isShuffle) {
      nextIndex = Math.floor(Math.random() * this.playlist.length);
    } else {
      nextIndex = (this.currentIndex + 1) % this.playlist.length;
    }

    this.play(this.playlist[nextIndex]);
  }

  prev() {
    if (this.playlist.length === 0) return;

    let prevIndex;
    if (this.isShuffle) {
      prevIndex = Math.floor(Math.random() * this.playlist.length);
    } else {
      prevIndex = (this.currentIndex - 1 + this.playlist.length) % this.playlist.length;
    }

    this.play(this.playlist[prevIndex]);
  }

  handleEnded() {
    if (this.repeatMode === 'one') {
      this.audio.currentTime = 0;
      this.audio.play();
    } else if (this.repeatMode === 'all' || this.currentIndex < this.playlist.length - 1) {
      this.next();
    } else {
      this.isPlaying = false;
      this.emit('pause');
    }
  }

  seek(time) {
    this.audio.currentTime = time;
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, vol));
    this.audio.volume = this.volume;
    this.emit('volumeChange', this.volume);
  }

  toggleShuffle() {
    this.isShuffle = !this.isShuffle;
    this.emit('shuffleChange', this.isShuffle);
  }

  toggleRepeat() {
    const modes = ['none', 'all', 'one'];
    const idx = modes.indexOf(this.repeatMode);
    this.repeatMode = modes[(idx + 1) % modes.length];
    this.emit('repeatChange', this.repeatMode);
  }

  on(event, callback) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(callback);
  }

  emit(event, data) {
    if (this.listeners[event]) {
      this.listeners[event].forEach(cb => cb(data));
    }
  }

  getCurrentTime() {
    return this.audio.currentTime || 0;
  }

  getDuration() {
    return this.audio.duration || 0;
  }
}

window.MusicPlayer = MusicPlayer;
