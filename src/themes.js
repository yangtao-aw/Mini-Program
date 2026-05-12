// 主题管理模块
class ThemeManager {
  constructor() {
    this.themes = {
      dark: {
        name: '暗色',
        vars: {
          '--bg-primary': '#0a0a0f',
          '--bg-secondary': '#12121a',
          '--bg-tertiary': '#1a1a25',
          '--bg-hover': '#22222f',
          '--text-primary': '#e8e8f0',
          '--text-secondary': '#8888a0',
          '--text-muted': '#555570',
          '--accent-primary': '#00d4ff',
          '--accent-secondary': '#7b2fff',
          '--border': '#2a2a3a',
          '--shadow': 'rgba(0, 0, 0, 0.4)',
          '--glass': 'rgba(18, 18, 26, 0.8)',
          '--glass-border': 'rgba(255, 255, 255, 0.06)'
        }
      },
      light: {
        name: '亮色',
        vars: {
          '--bg-primary': '#f5f5fa',
          '--bg-secondary': '#ffffff',
          '--bg-tertiary': '#eeeef3',
          '--bg-hover': '#e0e0ea',
          '--text-primary': '#1a1a2e',
          '--text-secondary': '#666680',
          '--text-muted': '#9999aa',
          '--accent-primary': '#0088cc',
          '--accent-secondary': '#6633cc',
          '--border': '#d0d0dd',
          '--shadow': 'rgba(0, 0, 0, 0.1)',
          '--glass': 'rgba(255, 255, 255, 0.9)',
          '--glass-border': 'rgba(0, 0, 0, 0.08)'
        }
      },
      cyberpunk: {
        name: '赛博朋克',
        vars: {
          '--bg-primary': '#0d0221',
          '--bg-secondary': '#150538',
          '--bg-tertiary': '#1a0a45',
          '--bg-hover': '#250e55',
          '--text-primary': '#f0e6ff',
          '--text-secondary': '#b088ff',
          '--text-muted': '#7055aa',
          '--accent-primary': '#ff00ff',
          '--accent-secondary': '#00ffff',
          '--border': '#3a1570',
          '--shadow': 'rgba(255, 0, 255, 0.2)',
          '--glass': 'rgba(13, 2, 33, 0.85)',
          '--glass-border': 'rgba(255, 0, 255, 0.15)'
        }
      },
      forest: {
        name: '森林',
        vars: {
          '--bg-primary': '#0a1a0f',
          '--bg-secondary': '#0f2518',
          '--bg-tertiary': '#152e1f',
          '--bg-hover': '#1c3828',
          '--text-primary': '#d8f0e0',
          '--text-secondary': '#70a880',
          '--text-muted': '#4a7058',
          '--accent-primary': '#00ff88',
          '--accent-secondary': '#00aa55',
          '--border': '#1e3a28',
          '--shadow': 'rgba(0, 255, 100, 0.1)',
          '--glass': 'rgba(10, 26, 15, 0.85)',
          '--glass-border': 'rgba(0, 255, 136, 0.1)'
        }
      }
    };
    this.currentTheme = 'dark';
  }

  async load() {
    const config = await window.electronAPI.loadConfig();
    this.currentTheme = config.theme || 'dark';
    this.apply(this.currentTheme);
    return this.currentTheme;
  }

  apply(themeName) {
    if (!this.themes[themeName]) return;
    this.currentTheme = themeName;
    const theme = this.themes[themeName];
    const root = document.documentElement;
    Object.entries(theme.vars).forEach(([key, value]) => {
      root.style.setProperty(key, value);
    });
  }

  async switchTheme(themeName) {
    this.apply(themeName);
    const config = await window.electronAPI.loadConfig();
    config.theme = themeName;
    await window.electronAPI.saveConfig(config);
  }

  getThemes() {
    return Object.entries(this.themes).map(([key, val]) => ({
      id: key,
      name: val.name
    }));
  }

  getCurrent() {
    return this.currentTheme;
  }
}

window.ThemeManager = ThemeManager;
