// 音频可视化模块
class AudioVisualizer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.analyser = null;
    this.animationId = null;
    this.isRunning = false;
    this.barCount = 64;
    this.smoothData = new Float32Array(this.barCount).fill(0);
  }

  setAnalyser(analyser) {
    this.analyser = analyser;
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.draw();
  }

  stop() {
    this.isRunning = false;
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
    this.clearCanvas();
  }

  draw() {
    if (!this.isRunning) return;
    this.animationId = requestAnimationFrame(() => this.draw());

    const { width, height } = this.canvas;
    this.ctx.clearRect(0, 0, width, height);

    if (!this.analyser) return;

    const bufferLength = this.analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    this.analyser.getByteFrequencyData(dataArray);

    const step = Math.floor(bufferLength / this.barCount);
    const barWidth = (width / this.barCount) * 0.7;
    const gap = (width / this.barCount) * 0.3;

    // 获取当前主题颜色
    const style = getComputedStyle(document.documentElement);
    const primaryColor = style.getPropertyValue('--accent-primary').trim() || '#00d4ff';
    const secondaryColor = style.getPropertyValue('--accent-secondary').trim() || '#7b2fff';

    for (let i = 0; i < this.barCount; i++) {
      const idx = i * step;
      const value = dataArray[idx] / 255;

      // 平滑过渡
      this.smoothData[i] += (value - this.smoothData[i]) * 0.3;

      const barHeight = this.smoothData[i] * height * 0.85;
      const x = i * (barWidth + gap) + gap / 2;
      const y = height - barHeight;

      // 渐变色
      const gradient = this.ctx.createLinearGradient(x, height, x, y);
      gradient.addColorStop(0, primaryColor);
      gradient.addColorStop(1, secondaryColor);

      this.ctx.fillStyle = gradient;
      this.ctx.beginPath();
      this.ctx.roundRect(x, y, barWidth, barHeight, [barWidth / 2, barWidth / 2, 0, 0]);
      this.ctx.fill();

      // 顶部光点
      this.ctx.fillStyle = '#fff';
      this.ctx.globalAlpha = 0.6;
      this.ctx.beginPath();
      this.ctx.arc(x + barWidth / 2, y, barWidth / 3, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.globalAlpha = 1;
    }
  }

  clearCanvas() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.canvas.width = rect.width;
    this.canvas.height = rect.height;
  }
}

window.AudioVisualizer = AudioVisualizer;
