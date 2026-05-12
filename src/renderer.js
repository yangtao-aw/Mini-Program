// 渲染进程主逻辑 - 整合所有模块
(function () {
  // 模块实例
  const scanner = new MusicScanner();
  const player = new MusicPlayer();
  const playlistMgr = new PlaylistManager();
  const lyricsMgr = new LyricsManager();
  const themeMgr = new ThemeManager();

  let visualizer = null;
  let selectMode = false;
  let selectedSongs = new Set();
  let currentView = 'all'; // 'all' or 'playlist:<id>'
  let allSongs = [];

  // 封面缓存 (path -> dataURL)
  const coverCache = new Map();

  // ===== DOM 引用 =====
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  // ===== 初始化 =====
  async function init() {
    await themeMgr.load();
    await playlistMgr.load();
    renderPlaylistSidebar();
    setupWindowControls();
    setupPlayerControls();
    setupSearch();
    setupThemeModal();
    setupPlaylistModal();
    setupAddToPlaylistModal();
    setupLyricsPanel();
    setupSelectMode();

    // 全部音乐点击（只绑定一次）
    $('[data-view="all"]').addEventListener('click', () => showView('all'));

    // 可视化
    const canvas = $('#visualizer-canvas');
    visualizer = new AudioVisualizer(canvas);
    resizeVisualizer();
    window.addEventListener('resize', resizeVisualizer);

    // 播放器事件
    player.on('songChange', onSongChange);
    player.on('play', onPlay);
    player.on('pause', onPause);
    player.on('timeupdate', onTimeUpdate);
    player.on('volumeChange', onVolumeChange);
    player.on('shuffleChange', onShuffleChange);
    player.on('repeatChange', onRepeatChange);

    // 文件夹扫描
    $('#btn-scan').addEventListener('click', async () => {
      const folder = await window.electronAPI.selectFolder();
      if (!folder) return;
      $('#btn-scan').textContent = '扫描中...';
      allSongs = await scanner.scan(folder);
      $('#btn-scan').innerHTML = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z"/></svg>
        选择文件夹`;
      $('#badge-total').textContent = allSongs.length;
      showView('all');
      renderSongList(allSongs);
      loadCoversBatch(allSongs);
    });
  }

  // ===== 窗口控制 =====
  function setupWindowControls() {
    $('#btn-minimize').addEventListener('click', () => window.electronAPI.minimize());
    $('#btn-maximize').addEventListener('click', () => window.electronAPI.maximize());
    $('#btn-close').addEventListener('click', () => window.electronAPI.close());
  }

  // ===== 播放控制 =====
  function setupPlayerControls() {
    $('#btn-play').addEventListener('click', () => {
      if (!player.currentSong && allSongs.length > 0) {
        player.play(allSongs[0], allSongs);
      } else {
        player.togglePlay();
      }
    });

    $('#btn-prev').addEventListener('click', () => player.prev());
    $('#btn-next').addEventListener('click', () => player.next());
    $('#btn-shuffle').addEventListener('click', () => player.toggleShuffle());
    $('#btn-repeat').addEventListener('click', () => player.toggleRepeat());

    // 进度条
    const progressTrack = $('#progress-track');
    let isDragging = false;

    progressTrack.addEventListener('mousedown', (e) => {
      isDragging = true;
      seekFromEvent(e);
    });

    document.addEventListener('mousemove', (e) => {
      if (isDragging) seekFromEvent(e);
    });

    document.addEventListener('mouseup', () => {
      isDragging = false;
    });

    function seekFromEvent(e) {
      const rect = progressTrack.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      player.seek(ratio * player.getDuration());
    }

    // 音量
    const volumeTrack = $('#volume-track');
    volumeTrack.addEventListener('click', (e) => {
      const rect = volumeTrack.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      player.setVolume(ratio);
    });

    $('#btn-volume').addEventListener('click', () => {
      player.setVolume(player.volume > 0 ? 0 : 0.8);
    });
  }

  // ===== 搜索 =====
  function setupSearch() {
    const input = $('#search-input');
    let debounceTimer;

    input.addEventListener('input', () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        const query = input.value.trim();
        if (currentView === 'all') {
          renderSongList(scanner.search(query));
        } else {
          const plId = currentView.replace('playlist:', '');
          const songs = playlistMgr.getSongs(plId);
          if (query) {
            const q = query.toLowerCase();
            renderSongList(songs.filter(s =>
              s.name.toLowerCase().includes(q) ||
              s.artist.toLowerCase().includes(q) ||
              s.album.toLowerCase().includes(q)
            ));
          } else {
            renderSongList(songs);
          }
        }
      }, 200);
    });
  }

  // ===== 主题弹窗 =====
  function setupThemeModal() {
    const modal = $('#theme-modal');

    $('#btn-theme').addEventListener('click', () => {
      renderThemeList();
      modal.style.display = 'flex';
    });

    $('#btn-close-theme-modal').addEventListener('click', () => {
      modal.style.display = 'none';
    });

    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.style.display = 'none';
    });
  }

  function renderThemeList() {
    const list = $('#theme-list');
    const themes = themeMgr.getThemes();
    const current = themeMgr.getCurrent();

    list.innerHTML = themes.map(t => `
      <div class="theme-option ${t.id === current ? 'active' : ''}" data-theme="${t.id}">
        <div class="theme-preview">
          <div style="background:${getThemePreviewColor(t.id, 0)}"></div>
          <div style="background:${getThemePreviewColor(t.id, 1)}"></div>
          <div style="background:${getThemePreviewColor(t.id, 2)}"></div>
        </div>
        <span class="theme-name">${t.name}</span>
      </div>
    `).join('');

    list.querySelectorAll('.theme-option').forEach(el => {
      el.addEventListener('click', async () => {
        await themeMgr.switchTheme(el.dataset.theme);
        list.querySelectorAll('.theme-option').forEach(o => o.classList.remove('active'));
        el.classList.add('active');
      });
    });
  }

  function getThemePreviewColor(theme, idx) {
    const colors = {
      dark: ['#0a0a0f', '#12121a', '#00d4ff'],
      light: ['#f5f5fa', '#ffffff', '#0088cc'],
      cyberpunk: ['#0d0221', '#150538', '#ff00ff'],
      forest: ['#0a1a0f', '#0f2518', '#00ff88']
    };
    return (colors[theme] || colors.dark)[idx];
  }

  // ===== 歌单弹窗 =====
  function setupPlaylistModal() {
    const modal = $('#playlist-modal');
    let editingPlaylistId = null;

    $('#btn-create-playlist').addEventListener('click', () => {
      editingPlaylistId = null;
      $('#playlist-modal-title').textContent = '创建歌单';
      $('#playlist-name-input').value = '';
      modal.style.display = 'flex';
      $('#playlist-name-input').focus();
    });

    $('#btn-create-from-selection').addEventListener('click', () => {
      if (selectedSongs.size === 0) return;
      editingPlaylistId = null;
      $('#playlist-modal-title').textContent = '创建歌单';
      $('#playlist-name-input').value = '';
      modal.style.display = 'flex';
      $('#playlist-name-input').focus();
    });

    $('#btn-close-playlist-modal').addEventListener('click', () => modal.style.display = 'none');
    $('#btn-cancel-playlist').addEventListener('click', () => modal.style.display = 'none');

    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.style.display = 'none';
    });

    $('#btn-confirm-playlist').addEventListener('click', async () => {
      const name = $('#playlist-name-input').value.trim();
      if (!name) return;

      if (editingPlaylistId) {
        playlistMgr.rename(editingPlaylistId, name);
      } else {
        const songs = selectMode
          ? allSongs.filter(s => selectedSongs.has(s.id))
          : [];
        playlistMgr.create(name, songs);

        if (selectMode) {
          exitSelectMode();
        }
      }

      modal.style.display = 'none';
      renderPlaylistSidebar();
    });

    // 暴露给歌单项的编辑功能
    window._editPlaylist = (id) => {
      const pl = playlistMgr.getById(id);
      if (!pl) return;
      editingPlaylistId = id;
      $('#playlist-modal-title').textContent = '重命名歌单';
      $('#playlist-name-input').value = pl.name;
      modal.style.display = 'flex';
      $('#playlist-name-input').focus();
    };
  }

  // ===== 添加到歌单弹窗 =====
  function setupAddToPlaylistModal() {
    const modal = $('#add-to-playlist-modal');
    let pendingSong = null;

    $('#btn-close-add-modal').addEventListener('click', () => modal.style.display = 'none');
    $('#btn-cancel-add').addEventListener('click', () => modal.style.display = 'none');
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.style.display = 'none';
    });

    window._showAddToPlaylist = (song) => {
      pendingSong = song;
      const list = $('#add-playlist-list');
      const playlists = playlistMgr.getAll();

      if (playlists.length === 0) {
        list.innerHTML = '<div style="text-align:center;color:var(--text-muted);padding:20px">暂无歌单，请先创建</div>';
      } else {
        list.innerHTML = playlists.map(pl => `
          <div class="add-playlist-item" data-id="${pl.id}">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
            <span>${escapeHtml(pl.name)}</span>
            <span style="margin-left:auto;color:var(--text-muted);font-size:12px">${pl.songs.length}首</span>
          </div>
        `).join('');

        list.querySelectorAll('.add-playlist-item').forEach(el => {
          el.addEventListener('click', () => {
            const plId = el.dataset.id;
            if (pendingSong) {
              const added = playlistMgr.addSong(plId, pendingSong);
              if (added) {
                showToast('已添加到歌单');
              } else {
                showToast('歌曲已在歌单中');
              }
            }
            modal.style.display = 'none';

            // 如果当前在查看该歌单，刷新列表
            if (currentView === `playlist:${plId}`) {
              renderSongList(playlistMgr.getSongs(plId));
            }
          });
        });
      }

      modal.style.display = 'flex';
    };
  }

  // ===== 歌词面板 =====
  function setupLyricsPanel() {
    const panel = $('#lyrics-panel');
    lyricsMgr.setContainer($('#lyrics-container'));

    $('#btn-lyrics').addEventListener('click', () => {
      panel.style.display = panel.style.display === 'none' ? 'flex' : 'none';
    });

    $('#btn-close-lyrics').addEventListener('click', () => {
      panel.style.display = 'none';
    });
  }

  // ===== 多选模式 =====
  function setupSelectMode() {
    $('#btn-select-mode').addEventListener('click', () => {
      if (selectMode) {
        exitSelectMode();
      } else {
        enterSelectMode();
      }
    });
  }

  function enterSelectMode() {
    selectMode = true;
    selectedSongs.clear();
    $('#btn-select-mode').textContent = '取消多选';
    $('#btn-create-from-selection').style.display = 'inline-flex';
    $('#song-list').classList.add('select-mode');
    $$('.song-check').forEach(el => el.style.display = 'flex');
    renderSongList(getCurrentViewSongs());
  }

  function exitSelectMode() {
    selectMode = false;
    selectedSongs.clear();
    $('#btn-select-mode').textContent = '多选';
    $('#btn-create-from-selection').style.display = 'none';
    $('#song-list').classList.remove('select-mode');
    $$('.song-check').forEach(el => el.style.display = 'none');
    renderSongList(getCurrentViewSongs());
  }

  // ===== 视图切换 =====
  function showView(view) {
    currentView = view;
    $$('.nav-item').forEach(el => el.classList.toggle('active', el.dataset.view === view));
    $$('.playlist-item').forEach(el => el.classList.toggle('active', `playlist:${el.dataset.id}` === view));

    if (view === 'all') {
      $('#view-title').textContent = '全部音乐';
      renderSongList(allSongs);
    } else if (view.startsWith('playlist:')) {
      const plId = view.replace('playlist:', '');
      const pl = playlistMgr.getById(plId);
      if (pl) {
        $('#view-title').textContent = pl.name;
        renderSongList(pl.songs);
        loadCoversBatch(pl.songs);
      }
    }
  }

  function getCurrentViewSongs() {
    if (currentView === 'all') return allSongs;
    const plId = currentView.replace('playlist:', '');
    return playlistMgr.getSongs(plId);
  }

  // ===== 封面加载 =====
  async function loadCover(songPath) {
    if (coverCache.has(songPath)) return coverCache.get(songPath);
    try {
      const url = await window.electronAPI.getCover(songPath);
      coverCache.set(songPath, url || '');
      return url || '';
    } catch (e) {
      coverCache.set(songPath, '');
      return '';
    }
  }

  function applyCoversToVisibleSongs() {
    const items = $$('.song-item');
    items.forEach(async (el) => {
      const songId = el.dataset.id;
      const song = allSongs.find(s => s.id === songId) ||
        getCurrentViewSongs().find(s => s.id === songId);
      if (!song) return;
      const coverUrl = await loadCover(song.path);
      if (coverUrl) {
        const img = el.querySelector('.song-cover');
        if (img) { img.src = coverUrl; img.style.display = ''; }
      }
    });
  }

  async function loadCoversBatch(songs) {
    const uncached = songs.filter(s => !coverCache.has(s.path));
    const concurrency = 3;
    for (let i = 0; i < uncached.length; i += concurrency) {
      await Promise.all(uncached.slice(i, i + concurrency).map(s => loadCover(s.path)));
    }
  }

  // ===== 歌曲列表渲染 =====
  function renderSongList(songs) {
    const container = $('#song-list');
    const emptyState = $('#empty-state');

    if (!songs || songs.length === 0) {
      container.innerHTML = '';
      container.appendChild(emptyState || createEmptyState());
      return;
    }

    const inPlaylist = currentView.startsWith('playlist:');

    container.innerHTML = songs.map((song, i) => `
      <div class="song-item ${player.currentSong && player.currentSong.id === song.id ? 'playing' : ''}"
           data-id="${song.id}" data-index="${i}" data-path="${song.path}">
        <div class="song-check" ${selectMode ? 'style="display:flex"' : ''}>
          <input type="checkbox" ${selectedSongs.has(song.id) ? 'checked' : ''} data-id="${song.id}">
        </div>
        <span class="song-index">${i + 1}</span>
        <img class="song-cover" src="${coverCache.get(song.path) || ''}" alt=""
             style="${coverCache.get(song.path) ? '' : 'display:none'}"
             onerror="this.style.display='none'">
        <span class="song-title">${escapeHtml(song.name)}</span>
        <span class="song-artist">${escapeHtml(song.artist)}</span>
        <span class="song-album">${escapeHtml(song.album)}</span>
        <span class="song-duration">${formatTime(song.duration)}</span>
        <div class="song-actions">
          ${inPlaylist
            ? `<button class="btn-icon btn-remove-from-pl" data-id="${song.id}" title="从歌单移除">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 12H4"/></svg>
              </button>`
            : `<button class="btn-icon btn-add-to-pl" data-id="${song.id}" title="添加到歌单">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
              </button>`
          }
        </div>
      </div>
    `).join('');

    // 异步加载封面
    loadCoversBatch(songs).then(() => applyCoversToVisibleSongs());

    // 绑定事件
    container.querySelectorAll('.song-item').forEach(el => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('.song-check') || e.target.closest('.song-actions')) return;
        const songId = el.dataset.id;
        const song = songs.find(s => s.id === songId);
        if (song) {
          player.initAudioContext();
          if (!visualizer.analyser) {
            visualizer.setAnalyser(player.getAnalyser());
            visualizer.start();
          }
          player.play(song, songs);
        }
      });
    });

    // 多选
    container.querySelectorAll('.song-check input').forEach(el => {
      el.addEventListener('change', (e) => {
        e.stopPropagation();
        const id = el.dataset.id;
        if (el.checked) {
          selectedSongs.add(id);
        } else {
          selectedSongs.delete(id);
        }
      });
    });

    // 添加到歌单
    container.querySelectorAll('.btn-add-to-pl').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const songId = el.dataset.id;
        const song = songs.find(s => s.id === songId);
        if (song) window._showAddToPlaylist(song);
      });
    });

    // 从歌单移除
    container.querySelectorAll('.btn-remove-from-pl').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const plId = currentView.replace('playlist:', '');
        playlistMgr.removeSong(plId, el.dataset.id);
        renderSongList(playlistMgr.getSongs(plId));
        renderPlaylistSidebar();
      });
    });
  }

  function createEmptyState() {
    const div = document.createElement('div');
    div.className = 'empty-state';
    div.id = 'empty-state';
    div.innerHTML = `
      <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
      <p>点击「选择文件夹」开始扫描音乐</p>
    `;
    return div;
  }

  // ===== 歌单侧栏渲染 =====
  function renderPlaylistSidebar() {
    const container = $('#playlist-list');
    const playlists = playlistMgr.getAll();

    container.innerHTML = playlists.map(pl => `
      <div class="playlist-item" data-id="${pl.id}">
        <svg class="playlist-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
        <span class="playlist-name">${escapeHtml(pl.name)}</span>
        <span style="font-size:11px;color:var(--text-muted)">${pl.songs.length}</span>
        <div class="playlist-actions">
          <button class="btn-icon btn-edit-pl" data-id="${pl.id}" title="重命名">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </button>
          <button class="btn-icon btn-delete-pl" data-id="${pl.id}" title="删除">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>
          </button>
        </div>
      </div>
    `).join('');

    // 绑定事件
    container.querySelectorAll('.playlist-item').forEach(el => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('.btn-edit-pl') || e.target.closest('.btn-delete-pl')) return;
        showView(`playlist:${el.dataset.id}`);
      });
    });

    container.querySelectorAll('.btn-edit-pl').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        window._editPlaylist(el.dataset.id);
      });
    });

    container.querySelectorAll('.btn-delete-pl').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        if (confirm('确定删除此歌单？')) {
          playlistMgr.delete(el.dataset.id);
          if (currentView === `playlist:${el.dataset.id}`) {
            showView('all');
          }
          renderPlaylistSidebar();
        }
      });
    });

  }

  // ===== 播放器事件回调 =====
  function onSongChange(song) {
    $('#player-song-name').textContent = song.name;
    $('#player-song-artist').textContent = song.artist;

    // 更新封面
    const coverEl = $('#player-cover');
    loadCover(song.path).then(url => {
      const existing = coverEl.querySelector('img');
      if (url) {
        if (existing) {
          existing.src = url;
        } else {
          const img = document.createElement('img');
          img.src = url;
          coverEl.appendChild(img);
        }
      } else if (existing) {
        existing.remove();
      }
    });

    // 更新列表高亮
    $$('.song-item').forEach(el => {
      el.classList.toggle('playing', el.dataset.id === song.id);
    });

    // 加载歌词
    lyricsMgr.loadForSong(song.path);
  }

  function onPlay() {
    $('#icon-play').style.display = 'none';
    $('#icon-pause').style.display = 'block';
  }

  function onPause() {
    $('#icon-play').style.display = 'block';
    $('#icon-pause').style.display = 'none';
  }

  function onTimeUpdate({ current, duration }) {
    if (!duration) return;
    const ratio = current / duration;
    $('#progress-fill').style.width = `${ratio * 100}%`;
    $('#progress-thumb').style.left = `${ratio * 100}%`;
    $('#time-current').textContent = formatTime(current);
    $('#time-total').textContent = formatTime(duration);

    // 更新歌词
    lyricsMgr.update(current);
  }

  function onVolumeChange(vol) {
    $('#volume-fill').style.width = `${vol * 100}%`;
    // 更新音量图标
    const icon = $('#icon-volume');
    if (vol === 0) {
      icon.innerHTML = '<path d="M11 5L6 9H2v6h4l5 4V5z"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>';
    } else {
      icon.innerHTML = '<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M19.07 4.93a10 10 0 010 14.14M15.54 8.46a5 5 0 010 7.07"/>';
    }
  }

  function onShuffleChange(isShuffle) {
    $('#btn-shuffle').style.color = isShuffle ? 'var(--accent-primary)' : '';
  }

  function onRepeatChange(mode) {
    const btn = $('#btn-repeat');
    const badge = $('#repeat-badge');
    btn.style.color = mode !== 'none' ? 'var(--accent-primary)' : '';
    badge.style.display = mode === 'one' ? 'block' : 'none';
  }

  // ===== 可视化 =====
  function resizeVisualizer() {
    if (visualizer) visualizer.resize();
  }

  // ===== 工具函数 =====
  function formatTime(seconds) {
    if (!seconds || isNaN(seconds)) return '0:00';
    const min = Math.floor(seconds / 60);
    const sec = Math.floor(seconds % 60);
    return `${min}:${sec.toString().padStart(2, '0')}`;
  }

  function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  function showToast(message) {
    const toast = document.createElement('div');
    toast.textContent = message;
    toast.style.cssText = `
      position: fixed; bottom: 100px; left: 50%; transform: translateX(-50%);
      background: var(--accent-primary); color: #000; padding: 8px 20px;
      border-radius: 20px; font-size: 13px; font-weight: 500;
      z-index: 1000; animation: fadeInOut 2s ease;
    `;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2000);
  }

  // 添加 toast 动画
  const style = document.createElement('style');
  style.textContent = `
    @keyframes fadeInOut {
      0% { opacity: 0; transform: translateX(-50%) translateY(10px); }
      15% { opacity: 1; transform: translateX(-50%) translateY(0); }
      85% { opacity: 1; transform: translateX(-50%) translateY(0); }
      100% { opacity: 0; transform: translateX(-50%) translateY(-10px); }
    }
  `;
  document.head.appendChild(style);

  // 启动
  init();
})();
