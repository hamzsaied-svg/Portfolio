/* ==========================================================================
   360° Interactive Viewer Modal (Panorama Wrap + Spatial 360° Turntable)
   ========================================================================== */

(function () {
  class Viewer360 {
    constructor() {
      this.modal = document.getElementById('viewer-360-modal');
      this.stage = document.getElementById('viewer-stage');
      this.canvas = document.getElementById('viewer-360-canvas');
      this.ctx = this.canvas ? this.canvas.getContext('2d') : null;

      this.titleEl = document.getElementById('viewer-title');
      this.descEl = document.getElementById('viewer-desc');
      this.compassEl = document.getElementById('viewer-compass');
      this.counterEl = document.getElementById('viewer-counter');

      this.btnPanorama = document.getElementById('mode-panorama');
      this.btnSpatial = document.getElementById('mode-spatial');
      this.btnAutoOrbit = document.getElementById('btn-auto-orbit');
      this.btnZoomIn = document.getElementById('btn-zoom-in');
      this.btnZoomOut = document.getElementById('btn-zoom-out');
      this.btnReset = document.getElementById('btn-reset-view');
      this.btnClose = document.getElementById('viewer-close-btn');
      this.btnPrev = document.getElementById('viewer-prev');
      this.btnNext = document.getElementById('viewer-next');

      this.works = [];
      this.currentIndex = 0;
      this.lang = 'en';
      this.mode = 'panorama'; // 'panorama' | 'spatial'

      this.isOpen = false;
      this.autoOrbit = true;
      this.yaw = 0;       // 0 .. 360 degrees
      this.pitch = 0;     // -28 .. 28 degrees
      this.zoom = 1.0;    // 0.8 .. 2.4
      this.velYaw = 0;
      this.velPitch = 0;

      this.isDragging = false;
      this.lastX = 0;
      this.lastY = 0;

      this.img = null;
      this.panoBuffer = null;
      this.rafId = null;

      this.bindEvents();
    }

    setWorks(works) {
      this.works = works;
    }

    setLang(lang) {
      this.lang = lang;
      if (this.isOpen) {
        this.updateMeta();
      }
    }

    bindEvents() {
      if (!this.modal || !this.canvas) return;

      this.btnClose.addEventListener('click', () => this.close());
      this.modal.querySelectorAll('[data-close-viewer]').forEach((el) => {
        el.addEventListener('click', () => this.close());
      });

      this.btnPrev.addEventListener('click', () => this.navigate(-1));
      this.btnNext.addEventListener('click', () => this.navigate(1));

      this.btnPanorama.addEventListener('click', () => this.setMode('panorama'));
      this.btnSpatial.addEventListener('click', () => this.setMode('spatial'));

      this.btnAutoOrbit.addEventListener('click', () => {
        this.autoOrbit = !this.autoOrbit;
        this.btnAutoOrbit.classList.toggle('active', this.autoOrbit);
      });

      this.btnZoomIn.addEventListener('click', () => {
        this.zoom = Math.min(2.4, this.zoom + 0.22);
      });

      this.btnZoomOut.addEventListener('click', () => {
        this.zoom = Math.max(0.8, this.zoom - 0.22);
      });

      this.btnReset.addEventListener('click', () => this.resetCamera());

      // Pointer drag (Mouse + Touch unified)
      this.canvas.addEventListener('pointerdown', (e) => {
        this.isDragging = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        this.velYaw = 0;
        this.velPitch = 0;
        this.canvas.setPointerCapture(e.pointerId);
      });

      this.canvas.addEventListener('pointermove', (e) => {
        if (!this.isDragging) return;
        const dx = e.clientX - this.lastX;
        const dy = e.clientY - this.lastY;
        this.lastX = e.clientX;
        this.lastY = e.clientY;

        const sens = this.mode === 'panorama' ? 0.26 : 0.42;
        this.velYaw = -dx * sens;
        this.velPitch = dy * 0.18;

        this.yaw = (this.yaw + this.velYaw + 360) % 360;
        this.pitch = Math.max(-28, Math.min(28, this.pitch + this.velPitch));
      });

      const endDrag = () => {
        this.isDragging = false;
      };
      this.canvas.addEventListener('pointerup', endDrag);
      this.canvas.addEventListener('pointercancel', endDrag);

      this.stage.addEventListener('wheel', (e) => {
        e.preventDefault();
        const delta = e.deltaY > 0 ? -0.12 : 0.12;
        this.zoom = Math.max(0.8, Math.min(2.4, this.zoom + delta));
      }, { passive: false });

      window.addEventListener('resize', () => {
        if (this.isOpen) this.resizeCanvas();
      });

      window.addEventListener('keydown', (e) => {
        if (!this.isOpen) return;
        if (e.key === 'Escape') this.close();
        else if (e.key === 'ArrowLeft') this.navigate(this.lang === 'ar' ? 1 : -1);
        else if (e.key === 'ArrowRight') this.navigate(this.lang === 'ar' ? -1 : 1);
        else if (e.key === ' ') {
          e.preventDefault();
          this.autoOrbit = !this.autoOrbit;
          this.btnAutoOrbit.classList.toggle('active', this.autoOrbit);
        }
      });
    }

    setMode(mode) {
      this.mode = mode;
      this.btnPanorama.classList.toggle('active', mode === 'panorama');
      this.btnSpatial.classList.toggle('active', mode === 'spatial');
      this.resetCamera();
    }

    resetCamera() {
      this.yaw = this.mode === 'panorama' ? 28 : 16;
      this.pitch = 0;
      this.zoom = 1.0;
      this.velYaw = 0;
      this.velPitch = 0;
    }

    openById(workId) {
      const idx = this.works.findIndex((w) => w.id === workId);
      if (idx === -1) return;
      this.currentIndex = idx;
      this.isOpen = true;
      this.modal.hidden = false;
      document.body.style.overflow = 'hidden';
      this.resetCamera();
      this.resizeCanvas();
      this.loadCurrentImage();
      this.startLoop();
      this.btnClose.focus();
    }

    close() {
      this.isOpen = false;
      this.modal.hidden = true;
      document.body.style.overflow = '';
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    navigate(step) {
      if (!this.works.length) return;
      this.currentIndex = (this.currentIndex + step + this.works.length) % this.works.length;
      this.resetCamera();
      this.loadCurrentImage();
    }

    updateMeta() {
      const work = this.works[this.currentIndex];
      if (!work) return;
      this.titleEl.textContent = work.title[this.lang];
      this.descEl.textContent = `${work.tool} — ${work.desc[this.lang]}`;
      this.counterEl.textContent = `${this.currentIndex + 1} / ${this.works.length}`;
    }

    loadCurrentImage() {
      const work = this.works[this.currentIndex];
      if (!work) return;
      this.updateMeta();
      this.panoBuffer = null;

      const img = new Image();
      img.onload = () => {
        this.img = img;
        this.buildSeamlessPanorama(img);
      };
      img.src = work.src;
    }

    /* Builds a seamless mirrored 360° horizontal strip [Normal | Mirrored]
       so continuous 360° panning has zero hard edges */
    buildSeamlessPanorama(img) {
      const w = img.naturalWidth || 1024;
      const h = img.naturalHeight || 768;
      const buf = document.createElement('canvas');
      buf.width = w * 2;
      buf.height = h;
      const bctx = buf.getContext('2d');
      bctx.drawImage(img, 0, 0, w, h);
      bctx.save();
      bctx.translate(w * 2, 0);
      bctx.scale(-1, 1);
      bctx.drawImage(img, 0, 0, w, h);
      bctx.restore();
      this.panoBuffer = buf;
    }

    resizeCanvas() {
      const rect = this.stage.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.max(320, Math.floor(rect.width * dpr));
      this.canvas.height = Math.max(240, Math.floor(rect.height * dpr));
    }

    startLoop() {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      const tick = () => {
        if (!this.isOpen) return;
        this.updatePhysics();
        this.render();
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    updatePhysics() {
      if (!this.isDragging) {
        if (Math.abs(this.velYaw) > 0.01) {
          this.yaw = (this.yaw + this.velYaw + 360) % 360;
          this.velYaw *= 0.93;
        } else if (this.autoOrbit) {
          const speed = this.mode === 'panorama' ? 0.16 : 0.42;
          this.yaw = (this.yaw + speed) % 360;
        }
        this.velPitch *= 0.9;
      }
      if (this.compassEl) {
        this.compassEl.textContent = `${Math.round(this.yaw)}° / 360°`;
      }
    }

    render() {
      const ctx = this.ctx;
      const cw = this.canvas.width;
      const ch = this.canvas.height;
      ctx.clearRect(0, 0, cw, ch);

      if (!this.img) {
        ctx.fillStyle = '#cbbeb2';
        ctx.font = '600 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Loading 360° Scene...', cw / 2, ch / 2);
        return;
      }

      if (this.mode === 'panorama') {
        this.renderPanorama(ctx, cw, ch);
      } else {
        this.renderSpatialTurntable(ctx, cw, ch);
      }
    }

    renderPanorama(ctx, cw, ch) {
      const pano = this.panoBuffer;
      if (!pano) return;

      const pw = pano.width;
      const ph = pano.height;

      // Cylindrical slice projection for realistic wide-angle 360° curvature
      const slices = 72;
      const fovFrac = 0.46 / this.zoom;
      const viewW = pw * fovFrac;
      const startX = (this.yaw / 360) * pw;
      const pitchShift = (this.pitch / 28) * (ph * 0.16);
      const cropH = ph / Math.max(1.0, this.zoom * 0.95);
      const sy = Math.max(0, Math.min(ph - cropH, (ph - cropH) / 2 - pitchShift));

      const sliceDestW = cw / slices;

      for (let i = 0; i < slices; i++) {
        const u = i / slices;
        const normX = (u - 0.5) * 2; // -1 .. 1
        // Subtle cylindrical lens curve
        const curveScale = 1 + 0.055 * (normX * normX);
        const destH = ch * curveScale;
        const destY = (ch - destH) * 0.5;

        let sx = (startX + u * viewW) % pw;
        if (sx < 0) sx += pw;
        const sw = Math.max(1, viewW / slices);
        const drawSw = Math.min(sw, pw - sx);

        ctx.drawImage(
          pano,
          sx, sy, drawSw, cropH,
          i * sliceDestW, destY, sliceDestW + 1.2, destH
        );
      }

      // Soft studio vignette + 360° horizon ticks
      const grad = ctx.createRadialGradient(cw / 2, ch / 2, cw * 0.28, cw / 2, ch / 2, cw * 0.72);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(8,6,5,0.48)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, cw, ch);

      this.drawHorizonCompass(ctx, cw, ch);
    }

    drawHorizonCompass(ctx, cw, ch) {
      const barW = Math.min(360, cw * 0.45);
      const barX = (cw - barW) / 2;
      const barY = ch - 26;

      ctx.save();
      ctx.strokeStyle = 'rgba(240, 188, 199, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(barX, barY);
      ctx.lineTo(barX + barW, barY);
      ctx.stroke();

      const markerX = barX + (this.yaw / 360) * barW;
      ctx.fillStyle = '#f0bcc7';
      ctx.beginPath();
      ctx.arc(markerX, barY, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    renderSpatialTurntable(ctx, cw, ch) {
      // Midnight Sapphire & Cashmere architectural stage
      const bg = ctx.createRadialGradient(cw / 2, ch * 0.4, 30, cw / 2, ch * 0.5, cw * 0.65);
      bg.addColorStop(0, '#162d59');
      bg.addColorStop(1, '#061024');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, cw, ch);

      // Perspective turntable ring on floor
      ctx.save();
      ctx.strokeStyle = 'rgba(240, 188, 199, 0.32)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cw / 2, ch * 0.84, cw * 0.24 * this.zoom, ch * 0.055 * this.zoom, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      const rad = (this.yaw * Math.PI) / 180;
      const cosY = Math.cos(rad);
      const sinY = Math.sin(rad);
      const isBack = cosY < 0;

      const aspect = this.img.naturalWidth / Math.max(1, this.img.naturalHeight);
      const baseH = ch * 0.62 * this.zoom;
      const baseW = Math.min(cw * 0.72 * this.zoom, baseH * aspect);
      const drawW = Math.max(10, Math.abs(cosY) * baseW);
      const drawH = baseH;

      const cx = cw / 2;
      const cy = ch * 0.47 + (this.pitch / 28) * 32;

      // Cast floor shadow
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(cx, ch * 0.84, Math.max(24, drawW * 0.52), ch * 0.032, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Trapezoid perspective skew for authentic 3D spin
      ctx.save();
      ctx.translate(cx, cy);
      const skewY = sinY * 0.14;
      ctx.transform(1, skewY, 0, 1, 0, 0);

      const x0 = -drawW / 2;
      const y0 = -drawH / 2;

      // 3D frame edge thickness
      const edgeThick = Math.abs(sinY) * 18;
      ctx.fillStyle = '#203b70';
      ctx.fillRect(x0 + (sinY > 0 ? -edgeThick : drawW), y0, edgeThick, drawH);

      if (!isBack) {
        ctx.drawImage(this.img, x0, y0, drawW, drawH);
        // Dynamic specular reflection sweep
        const sheenGrad = ctx.createLinearGradient(x0, y0, x0 + drawW, y0 + drawH);
        sheenGrad.addColorStop(0, 'rgba(255,255,255,0)');
        sheenGrad.addColorStop(0.5, `rgba(255,255,255,${Math.abs(sinY) * 0.2})`);
        sheenGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = sheenGrad;
        ctx.fillRect(x0, y0, drawW, drawH);
      } else {
        // Reverse side: Midnight Blue & Cashmere exhibition plaque
        const backGrad = ctx.createLinearGradient(x0, y0, x0 + drawW, y0 + drawH);
        backGrad.addColorStop(0, '#0c1c3a');
        backGrad.addColorStop(1, '#261f3b');
        ctx.fillStyle = backGrad;
        ctx.fillRect(x0, y0, drawW, drawH);

        if (drawW > 90) {
          const work = this.works[this.currentIndex];
          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'center';
          ctx.font = `700 ${Math.max(12, Math.floor(drawW * 0.045))}px Outfit, sans-serif`;
          ctx.fillText('HAMZA SAYED MAHMOUD', 0, -18);
          ctx.fillStyle = '#f0bcc7';
          ctx.font = `500 ${Math.max(10, Math.floor(drawW * 0.032))}px Outfit, sans-serif`;
          ctx.fillText(work ? work.tool : '3D Visualization', 0, 14);
          ctx.fillStyle = '#4c8dff';
          ctx.fillRect(-drawW * 0.18, 32, drawW * 0.36, 3);
        }
      }

      // Cashmere & Glass border
      ctx.strokeStyle = '#f0bcc7';
      ctx.lineWidth = 3;
      ctx.strokeRect(x0, y0, drawW, drawH);
      ctx.restore();
    }
  }

  window.Viewer360 = Viewer360;
})();
