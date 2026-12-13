/* ==========================================================================
   Scroll-Assembling 3D Segmented Snowman Engine
   Matches the Blender multi-part Snowman (12 segments + drifting snow).
   Pieces start separated and smoothly converge as you scroll down the page.
   ========================================================================== */

(function () {
  function clamp01(v) {
    return Math.max(0, Math.min(1, v));
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function segProgress(globalP, start, end) {
    return easeOutCubic(clamp01((globalP - start) / (end - start)));
  }

  class SnowmanEngine {
    constructor() {
      this.canvases = [
        document.getElementById('snowman-canvas-rail'),
        document.getElementById('snowman-canvas-inline')
      ].filter(Boolean);

      this.railPctEl = document.getElementById('rail-assembly-pct');
      this.railBarEl = document.getElementById('rail-assembly-bar');
      this.railStatusEl = document.getElementById('rail-assembly-status');
      this.heroPctEl = document.getElementById('hero-snowman-pct');

      this.inlinePctEl = document.getElementById('inline-assembly-pct');
      this.inlineBarEl = document.getElementById('inline-assembly-bar');
      this.manualRange = document.getElementById('snowman-manual-range');
      this.btnExplode = document.getElementById('btn-explode-snow');
      this.btnAssemble = document.getElementById('btn-assemble-snow');
      this.btnSyncScroll = document.getElementById('btn-sync-scroll');
      this.partsListEl = document.getElementById('snowman-parts-list');

      this.lang = 'en';
      this.syncMode = 'scroll'; // 'scroll' | 'manual'
      this.targetProgress = 0;
      this.currentProgress = 0;
      this.yaw = 0.25;          // radians
      this.targetYaw = 0.25;
      this.isDragging = false;
      this.lastX = 0;
      this.time = 0;

      // Ambient drifting snow particles
      this.flakes = Array.from({ length: 34 }, () => ({
        x: Math.random(),
        y: Math.random(),
        r: 1 + Math.random() * 2.1,
        speed: 0.0012 + Math.random() * 0.0022,
        drift: Math.random() * Math.PI * 2
      }));

      this.bindEvents();
      this.updateScrollTarget();
      this.startLoop();
    }

    setLang(lang) {
      this.lang = lang;
      this.renderPartsLegend();
      this.updateUI();
    }

    bindEvents() {
      window.addEventListener('scroll', () => {
        if (this.syncMode === 'scroll') {
          this.updateScrollTarget();
        }
      }, { passive: true });

      window.addEventListener('resize', () => {
        if (this.syncMode === 'scroll') {
          this.updateScrollTarget();
        }
      });

      this.canvases.forEach((canvas) => {
        canvas.addEventListener('pointerdown', (e) => {
          this.isDragging = true;
          this.lastX = e.clientX;
          canvas.setPointerCapture(e.pointerId);
        });

        canvas.addEventListener('pointermove', (e) => {
          if (!this.isDragging) return;
          const dx = e.clientX - this.lastX;
          this.lastX = e.clientX;
          this.targetYaw += dx * 0.015;
        });

        const end = () => { this.isDragging = false; };
        canvas.addEventListener('pointerup', end);
        canvas.addEventListener('pointercancel', end);
      });

      if (this.manualRange) {
        this.manualRange.addEventListener('input', (e) => {
          this.syncMode = 'manual';
          this.targetProgress = Number(e.target.value) / 100;
        });
      }

      if (this.btnExplode) {
        this.btnExplode.addEventListener('click', () => {
          this.syncMode = 'manual';
          this.targetProgress = 0;
        });
      }

      if (this.btnAssemble) {
        this.btnAssemble.addEventListener('click', () => {
          this.syncMode = 'manual';
          this.targetProgress = 1;
        });
      }

      if (this.btnSyncScroll) {
        this.btnSyncScroll.addEventListener('click', () => {
          this.syncMode = 'scroll';
          this.updateScrollTarget();
        });
      }
    }

    updateScrollTarget() {
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const raw = clamp01(window.scrollY / maxScroll);
      // Reach full assembly comfortably near the bottom 90% of scroll
      this.targetProgress = clamp01(raw / 0.90);
    }

    renderPartsLegend() {
      if (!this.partsListEl || !window.SNOWMAN_PARTS) return;
      this.partsListEl.innerHTML = '';
      window.SNOWMAN_PARTS.forEach((part) => {
        const li = document.createElement('li');
        li.dataset.threshold = String(part.threshold);
        li.innerHTML = `<span class="part-dot"></span><span>${part[this.lang]}</span>`;
        this.partsListEl.appendChild(li);
      });
    }

    updateUI() {
      const pct = Math.round(this.currentProgress * 100);
      const pctText = `${pct}%`;

      if (this.railPctEl) this.railPctEl.textContent = pctText;
      if (this.railBarEl) this.railBarEl.style.width = pctText;
      if (this.heroPctEl) this.heroPctEl.textContent = pctText;
      if (this.inlinePctEl) this.inlinePctEl.textContent = pctText;
      if (this.inlineBarEl) this.inlineBarEl.style.width = pctText;
      if (this.manualRange && document.activeElement !== this.manualRange) {
        this.manualRange.value = String(pct);
      }

      if (this.railStatusEl && window.I18N) {
        const dict = window.I18N[this.lang];
        if (pct < 18) this.railStatusEl.textContent = dict.railStatusStart;
        else if (pct < 95) this.railStatusEl.textContent = dict.railStatusMid;
        else this.railStatusEl.textContent = dict.railStatusDone;
      }

      if (this.partsListEl) {
        this.partsListEl.querySelectorAll('li').forEach((li) => {
          const thr = Number(li.dataset.threshold || 1);
          li.classList.toggle('locked', this.currentProgress >= thr);
        });
      }
    }

    startLoop() {
      const tick = () => {
        this.time += 0.016;
        this.currentProgress += (this.targetProgress - this.currentProgress) * 0.12;
        if (Math.abs(this.targetProgress - this.currentProgress) < 0.001) {
          this.currentProgress = this.targetProgress;
        }

        if (!this.isDragging) {
          this.targetYaw += 0.004;
        }
        this.yaw += (this.targetYaw - this.yaw) * 0.14;

        this.updateUI();
        this.canvases.forEach((canvas) => this.drawSnowman(canvas));
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }

    /* Project 3D world point (x, y up, z toward viewer) to 2D canvas */
    project(x, y, z, cx, cy, scale) {
      const cosY = Math.cos(this.yaw);
      const sinY = Math.sin(this.yaw);
      const rx = x * cosY - z * sinY;
      const rz = x * sinY + z * cosY;

      const camDist = 6.2;
      const persp = camDist / Math.max(1.5, camDist - rz);
      return {
        sx: cx + rx * scale * persp,
        sy: cy - y * scale * persp,
        depth: rz,
        persp
      };
    }

    drawSnowball(ctx, sx, sy, rx, ry, isLocked) {
      ctx.save();
      const grad = ctx.createRadialGradient(
        sx - rx * 0.34, sy - ry * 0.36, rx * 0.08,
        sx, sy, Math.max(rx, ry) * 1.08
      );
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.55, '#eef4fb');
      grad.addColorStop(0.85, '#c7d6e8');
      grad.addColorStop(1, '#92a8c2');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle icy rim light
      ctx.strokeStyle = isLocked ? 'rgba(255,255,255,0.72)' : 'rgba(240,188,199,0.62)';
      ctx.lineWidth = isLocked ? 1 : 1.5;
      ctx.stroke();
      ctx.restore();
    }

    drawSnowman(canvas) {
      const ctx = canvas.getContext('2d');
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const p = this.currentProgress;
      const bob = Math.sin(this.time * 2.1) * 0.03 * (1 - p * 0.7);
      const scale = Math.min(w, h) * 0.19;
      const cx = w * 0.5;
      const cy = h * 0.68;

      // Background falling snow particles
      ctx.save();
      ctx.fillStyle = 'rgba(235, 245, 255, 0.48)';
      this.flakes.forEach((f) => {
        f.y = (f.y + f.speed) % 1;
        const fx = (f.x * w + Math.sin(this.time * 1.4 + f.drift) * 6 + w) % w;
        const fy = f.y * h;
        ctx.beginPath();
        ctx.arc(fx, fy, f.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();

      // Ground contact shadow
      ctx.save();
      ctx.fillStyle = `rgba(0, 0, 0, ${0.22 + p * 0.25})`;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 0.92 * scale, (0.7 + p * 0.35) * scale, 0.14 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Segment interpolation factors
      const pBase = segProgress(p, 0.00, 0.28);
      const pTorso = segProgress(p, 0.08, 0.42);
      const pHead = segProgress(p, 0.16, 0.54);
      const pButtons = segProgress(p, 0.24, 0.62);
      const pScarf = segProgress(p, 0.32, 0.72);
      const pArms = segProgress(p, 0.42, 0.80);
      const pFace = segProgress(p, 0.52, 0.88);
      const pHat = segProgress(p, 0.62, 0.96);

      // Build depth-sorted draw list
      const primitives = [];

      // 1. Base sphere
      const basePos = {
        x: lerp(-0.85, 0, pBase),
        y: lerp(-0.55, 0.0, pBase) + bob * (1 - pBase),
        z: lerp(0.45, 0, pBase)
      };
      const baseProj = this.project(basePos.x, basePos.y, basePos.z, cx, cy, scale);
      primitives.push({
        depth: baseProj.depth,
        draw: () => this.drawSnowball(ctx, baseProj.sx, baseProj.sy, 0.84 * scale * baseProj.persp, 0.76 * scale * baseProj.persp, pBase > 0.95)
      });

      // 2. Torso sphere
      const torsoPos = {
        x: lerp(0.95, 0, pTorso),
        y: lerp(1.15, 1.08, pTorso) - bob * (1 - pTorso),
        z: lerp(-0.4, 0, pTorso)
      };
      const torsoProj = this.project(torsoPos.x, torsoPos.y, torsoPos.z, cx, cy, scale);
      primitives.push({
        depth: torsoProj.depth,
        draw: () => this.drawSnowball(ctx, torsoProj.sx, torsoProj.sy, 0.61 * scale * torsoProj.persp, 0.57 * scale * torsoProj.persp, pTorso > 0.95)
      });

      // 3. Head sphere
      const headPos = {
        x: lerp(-0.75, 0, pHead),
        y: lerp(2.55, 1.94, pHead) + bob * 1.2 * (1 - pHead),
        z: lerp(-0.35, 0, pHead)
      };
      const headProj = this.project(headPos.x, headPos.y, headPos.z, cx, cy, scale);
      primitives.push({
        depth: headProj.depth,
        draw: () => this.drawSnowball(ctx, headProj.sx, headProj.sy, 0.43 * scale * headProj.persp, 0.41 * scale * headProj.persp, pHead > 0.95)
      });

      // 4. Coal Buttons (3)
      [1.24, 1.06, 0.88].forEach((by, idx) => {
        const bx = lerp((idx - 1) * 0.7, 0, pButtons);
        const bz = lerp(1.25, 0.58 - Math.abs(idx - 1) * 0.03, pButtons);
        const yOff = lerp(by + 0.35, by, pButtons);
        const bp = this.project(bx, yOff, bz, cx, cy, scale);
        primitives.push({
          depth: bp.depth + 0.02,
          draw: () => {
            ctx.save();
            const r = 0.052 * scale * bp.persp;
            const g = ctx.createRadialGradient(bp.sx - r * 0.3, bp.sy - r * 0.3, 1, bp.sx, bp.sy, r);
            g.addColorStop(0, '#4f5561');
            g.addColorStop(1, '#111318');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(bp.sx, bp.sy, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        });
      });

      // 5. Crimson Scarf Collar & Hanging Tail
      const scarfPos = {
        x: lerp(1.05, 0, pScarf),
        y: lerp(1.92, 1.54, pScarf),
        z: lerp(0.55, 0.02, pScarf)
      };
      const scarfProj = this.project(scarfPos.x, scarfPos.y, scarfPos.z, cx, cy, scale);
      const tailProj = this.project(scarfPos.x + 0.22, scarfPos.y - 0.30, scarfPos.z + 0.46, cx, cy, scale);
      primitives.push({
        depth: scarfProj.depth + 0.06,
        draw: () => {
          ctx.save();
          const sw = 0.43 * scale * scarfProj.persp;
          const sh = 0.11 * scale * scarfProj.persp;
          const sg = ctx.createLinearGradient(scarfProj.sx - sw, scarfProj.sy, scarfProj.sx + sw, scarfProj.sy);
          sg.addColorStop(0, '#8f4f5e');
          sg.addColorStop(0.5, '#e2a3b0');
          sg.addColorStop(1, '#8f4f5e');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.ellipse(scarfProj.sx, scarfProj.sy, sw, sh, 0, 0, Math.PI * 2);
          ctx.fill();

          // Scarf tail if facing front-ish
          if (tailProj.depth > -0.1) {
            ctx.save();
            ctx.translate(tailProj.sx, tailProj.sy);
            ctx.rotate(-0.18);
            const tw = 0.14 * scale * tailProj.persp;
            const th = 0.46 * scale * tailProj.persp;
            ctx.fillStyle = '#c98895';
            ctx.beginPath();
            ctx.roundRect(-tw / 2, -th * 0.35, tw, th, 4);
            ctx.fill();
            ctx.restore();
          }
          ctx.restore();
        }
      });

      // 6. Wooden Twig Arms (Left & Right)
      [-1, 1].forEach((side) => {
        const armShift = lerp(side * 1.15, 0, pArms);
        const armYShift = lerp(0.65, 0, pArms);
        const sh = this.project(side * 0.50 + armShift, 1.20 + armYShift, 0, cx, cy, scale);
        const wr = this.project(side * 1.24 + armShift, 1.66 + armYShift, 0.08, cx, cy, scale);
        const f1 = this.project(side * 1.44 + armShift, 1.82 + armYShift, 0.10, cx, cy, scale);
        const f2 = this.project(side * 1.46 + armShift, 1.66 + armYShift, 0.06, cx, cy, scale);
        const f3 = this.project(side * 1.34 + armShift, 1.88 + armYShift, 0.09, cx, cy, scale);

        primitives.push({
          depth: (sh.depth + wr.depth) * 0.5,
          draw: () => {
            ctx.save();
            ctx.strokeStyle = '#5a3a22';
            ctx.lineCap = 'round';
            ctx.lineWidth = Math.max(2.5, 0.055 * scale * sh.persp);
            ctx.beginPath();
            ctx.moveTo(sh.sx, sh.sy);
            ctx.lineTo(wr.sx, wr.sy);
            ctx.stroke();

            ctx.lineWidth = Math.max(1.5, 0.03 * scale * wr.persp);
            [f1, f2, f3].forEach((tip) => {
              ctx.beginPath();
              ctx.moveTo(wr.sx, wr.sy);
              ctx.lineTo(tip.sx, tip.sy);
              ctx.stroke();
            });
            ctx.restore();
          }
        });
      });

      // 7. Carrot Nose & Coal Eyes / Smile
      const noseBase = this.project(
        lerp(0.0, 0.0, pFace),
        lerp(2.55, 1.94, pFace),
        lerp(1.25, 0.41, pFace),
        cx, cy, scale
      );
      const noseTip = this.project(
        lerp(0.0, 0.0, pFace),
        lerp(2.55, 1.92, pFace),
        lerp(1.58, 0.74, pFace),
        cx, cy, scale
      );
      primitives.push({
        depth: Math.max(noseBase.depth, noseTip.depth) + 0.04,
        draw: () => {
          if (noseBase.depth < -0.18) return;
          ctx.save();
          const nr = 0.058 * scale * noseBase.persp;
          const ng = ctx.createLinearGradient(noseBase.sx, noseBase.sy, noseTip.sx, noseTip.sy);
          ng.addColorStop(0, '#f06c18');
          ng.addColorStop(1, '#ff9838');
          ctx.fillStyle = ng;
          ctx.beginPath();
          ctx.moveTo(noseBase.sx, noseBase.sy - nr);
          ctx.lineTo(noseTip.sx, noseTip.sy);
          ctx.lineTo(noseBase.sx, noseBase.sy + nr);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      });

      // Coal Eyes
      [-0.14, 0.14].forEach((ex) => {
        const ep = this.project(
          lerp(ex * 3.5, ex, pFace),
          lerp(2.75, 2.06, pFace),
          lerp(1.1, 0.39, pFace),
          cx, cy, scale
        );
        primitives.push({
          depth: ep.depth + 0.03,
          draw: () => {
            if (ep.depth < -0.05) return;
            ctx.save();
            ctx.fillStyle = '#15181f';
            ctx.beginPath();
            ctx.arc(ep.sx, ep.sy, 0.044 * scale * ep.persp, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(ep.sx - 1.4, ep.sy - 1.4, 0.014 * scale * ep.persp, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        });
      });

      // Coal Smile dots
      [-2, -1, 0, 1, 2].forEach((s) => {
        const ang = s * 0.22;
        const sp = this.project(
          lerp(s * 0.35, Math.sin(ang) * 0.24, pFace),
          lerp(2.25, 1.79 - Math.cos(ang) * 0.03 + Math.abs(s) * 0.015, pFace),
          lerp(1.05, Math.cos(ang) * 0.40, pFace),
          cx, cy, scale
        );
        primitives.push({
          depth: sp.depth + 0.03,
          draw: () => {
            if (sp.depth < -0.05) return;
            ctx.save();
            ctx.fillStyle = '#181a20';
            ctx.beginPath();
            ctx.arc(sp.sx, sp.sy, 0.024 * scale * sp.persp, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        });
      });

      // 8. Top Hat (Brim + Crown + Gold Band)
      const hatPos = {
        x: lerp(-0.55, 0.02, pHat),
        y: lerp(3.45, 2.38, pHat) + bob * 1.4 * (1 - pHat),
        z: lerp(-0.25, 0.0, pHat)
      };
      const hatProj = this.project(hatPos.x, hatPos.y, hatPos.z, cx, cy, scale);
      primitives.push({
        depth: hatProj.depth + 0.08,
        draw: () => {
          ctx.save();
          ctx.translate(hatProj.sx, hatProj.sy);
          ctx.rotate(0.11 * Math.cos(this.yaw));

          const s = scale * hatProj.persp;
          // Brim
          ctx.fillStyle = '#1a1c22';
          ctx.beginPath();
          ctx.ellipse(0, 0, 0.46 * s, 0.11 * s, 0, 0, Math.PI * 2);
          ctx.fill();

          // Crown
          const cg = ctx.createLinearGradient(-0.28 * s, 0, 0.28 * s, 0);
          cg.addColorStop(0, '#13151a');
          cg.addColorStop(0.45, '#343844');
          cg.addColorStop(1, '#121419');
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.roundRect(-0.28 * s, -0.44 * s, 0.56 * s, 0.44 * s, [6, 6, 2, 2]);
          ctx.fill();

          // Sapphire Blue & Cashmere Band
          const bg = ctx.createLinearGradient(-0.28 * s, 0, 0.28 * s, 0);
          bg.addColorStop(0, '#306ad6');
          bg.addColorStop(0.5, '#7cb0ff');
          bg.addColorStop(1, '#306ad6');
          ctx.fillStyle = bg;
          ctx.fillRect(-0.285 * s, -0.10 * s, 0.57 * s, 0.08 * s);

          // Crown top ellipse
          ctx.fillStyle = '#252831';
          ctx.beginPath();
          ctx.ellipse(0, -0.44 * s, 0.28 * s, 0.06 * s, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      });

      // Painter's algorithm sort back-to-front
      primitives.sort((a, b) => a.depth - b.depth);
      primitives.forEach((item) => item.draw());

      // Celebratory Cashmere & Blue ring glow when 100% assembled
      if (p > 0.98) {
        ctx.save();
        ctx.strokeStyle = `rgba(240, 188, 199, ${0.30 + Math.sin(this.time * 4) * 0.14})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy + 0.92 * scale, 1.12 * scale, 0.18 * scale, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  window.SnowmanEngine = SnowmanEngine;
})();
