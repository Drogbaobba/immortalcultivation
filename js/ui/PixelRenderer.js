/**
 * PixelRenderer: 2D pixel-art Oriental Xianxia scene renderer (320x180 crisp virtual resolution).
 * Renders ink-wash mountains, moon, drifting clouds, pine tree, pavilion, flickering stone lantern,
 * animated meditating pixel cultivator sprite, elemental Qi aura, and cultivation/breakthrough effects.
 */
(function (global) {
  'use strict';

  const IC = (global.IC = global.IC || {});

  const VIRTUAL_W = 320;
  const VIRTUAL_H = 180;

  class PixelRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.canvas.width = VIRTUAL_W;
      this.canvas.height = VIRTUAL_H;
      this.ctx = canvas.getContext('2d');
      this.ctx.imageSmoothingEnabled = false;

      this.rafId = null;
      this.time = 0;
      this.lastTimestamp = 0;

      // Visual state driven by current character or creation preview
      this.auraColor = '#5fd3bc';
      this.auraSecondary = '#a4f3e2';
      this.auraTier = 0;
      this.showCultivator = true;
      this.isAutoActive = false;

      // Transient effect state ('meditation' | 'body' | 'breakthrough' | 'major_breakthrough' | 'breakthrough_fail')
      this.activeEffect = null;
      this.effectTimer = 0;
      this.effectDuration = 0;

      this.stars = this._createStars(38);
      this.clouds = this._createClouds(6);
      this.qiParticles = this._createQiParticles(26);
      this.fireflies = this._createFireflies(8);
    }

    setVisualProfile(profile) {
      if (!profile) {
        this.auraColor = '#5fd3bc';
        this.auraSecondary = '#a4f3e2';
        this.auraTier = 0;
        this.isAutoActive = false;
        return;
      }
      this.auraColor = profile.color || '#5fd3bc';
      this.auraSecondary = profile.auraColor || '#a4f3e2';
      this.auraTier = typeof profile.auraTier === 'number' ? profile.auraTier : 0;
      if (typeof profile.isAutoActive === 'boolean') {
        this.isAutoActive = profile.isAutoActive;
      }
    }

    triggerEffect(type) {
      this.activeEffect = type;
      if (type === 'major_breakthrough') {
        this.effectDuration = 2.2;
      } else if (type === 'breakthrough') {
        this.effectDuration = 1.5;
      } else if (type === 'breakthrough_fail') {
        this.effectDuration = 1.2;
      } else {
        this.effectDuration = 1.1;
      }
      this.effectTimer = this.effectDuration;
    }

    start() {
      if (this.rafId !== null) return;
      this.lastTimestamp = performance.now();
      const loop = (now) => {
        const dt = Math.min(0.05, (now - this.lastTimestamp) / 1000);
        this.lastTimestamp = now;
        this.time += dt;
        this._update(dt);
        this._render();
        this.rafId = global.requestAnimationFrame(loop);
      };
      this.rafId = global.requestAnimationFrame(loop);
    }

    stop() {
      if (this.rafId !== null) {
        global.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    _createStars(count) {
      const list = [];
      for (let i = 0; i < count; i += 1) {
        list.push({
          x: Math.floor(Math.random() * VIRTUAL_W),
          y: Math.floor(Math.random() * 72),
          phase: Math.random() * Math.PI * 2,
          speed: 1.2 + Math.random() * 2.2,
          size: Math.random() < 0.2 ? 2 : 1
        });
      }
      return list;
    }

    _createClouds(count) {
      const list = [];
      for (let i = 0; i < count; i += 1) {
        list.push({
          x: Math.random() * VIRTUAL_W,
          y: 44 + i * 11 + (Math.random() * 6 - 3),
          w: 44 + Math.floor(Math.random() * 48),
          h: 5 + Math.floor(Math.random() * 4),
          speed: 2.2 + Math.random() * 3.5,
          alpha: 0.08 + Math.random() * 0.1
        });
      }
      return list;
    }

    _createQiParticles(count) {
      const list = [];
      for (let i = 0; i < count; i += 1) {
        list.push(this._spawnQiParticle(true));
      }
      return list;
    }

    _spawnQiParticle(randomHeight) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 10 + Math.random() * 28;
      return {
        angle,
        radius,
        yOffset: randomHeight ? Math.random() * 48 : 0,
        speedY: 7 + Math.random() * 11,
        orbitSpeed: (Math.random() < 0.5 ? 1 : -1) * (0.4 + Math.random() * 0.8),
        life: randomHeight ? Math.random() : 0,
        maxY: 42 + Math.random() * 26,
        size: Math.random() < 0.28 ? 2 : 1
      };
    }

    _createFireflies(count) {
      const list = [];
      for (let i = 0; i < count; i += 1) {
        list.push({
          baseX: 20 + Math.random() * (VIRTUAL_W - 40),
          baseY: 95 + Math.random() * 55,
          phase: Math.random() * Math.PI * 2,
          ampX: 6 + Math.random() * 12,
          ampY: 3 + Math.random() * 7
        });
      }
      return list;
    }

    _update(dt) {
      const speedMult = this.isAutoActive ? 1.8 : 1.0;

      if (this.effectTimer > 0) {
        this.effectTimer = Math.max(0, this.effectTimer - dt);
        if (this.effectTimer === 0) {
          this.activeEffect = null;
        }
      }

      const effectBoost = this.activeEffect === 'meditation' || this.activeEffect === 'major_breakthrough' ? 2.4 : 1.0;

      this.clouds.forEach((c) => {
        c.x += c.speed * speedMult * dt;
        if (c.x - c.w > VIRTUAL_W) {
          c.x = -c.w;
        }
      });

      this.qiParticles.forEach((p, idx) => {
        p.yOffset += p.speedY * speedMult * effectBoost * dt;
        p.angle += p.orbitSpeed * speedMult * effectBoost * dt;
        if (p.yOffset > p.maxY) {
          this.qiParticles[idx] = this._spawnQiParticle(false);
        }
      });
    }

    _px(x, y, w, h, color) {
      this.ctx.fillStyle = color;
      this.ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
    }

    _render() {
      const ctx = this.ctx;
      ctx.imageSmoothingEnabled = false;

      // 1. Stepped night-twilight Xianxia sky bands
      const skyBands = [
        { y: 0, h: 24, color: '#08101c' },
        { y: 24, h: 24, color: '#0d192b' },
        { y: 48, h: 24, color: '#13243b' },
        { y: 72, h: 24, color: '#1a314c' },
        { y: 96, h: 24, color: '#213d59' },
        { y: 120, h: 60, color: '#182b3f' }
      ];
      skyBands.forEach((b) => this._px(0, b.y, VIRTUAL_W, b.h, b.color));

      // 2. Twinkling pixel stars
      this.stars.forEach((s) => {
        const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(this.time * s.speed + s.phase));
        ctx.fillStyle = `rgba(235, 240, 255, ${twinkle.toFixed(2)})`;
        ctx.fillRect(s.x, s.y, s.size, s.size);
      });

      // 3. Full moon + concentric pixel halo (framed within central safe zone)
      this._drawMoon(196, 30);

      // 4. Far ink-wash mountain range
      this._drawMountainLayer(
        [
          [0, 108], [24, 82], [44, 92], [72, 66], [102, 88], [134, 62],
          [164, 84], [198, 58], [228, 86], [262, 68], [292, 82], [320, 74]
        ],
        '#112032',
        140
      );

      // Distant mountain pavilion silhouette on peak near x=134
      this._drawDistantPavilion(130, 56);

      // 5. Drifting mountain sea-of-clouds
      this.clouds.forEach((c) => {
        ctx.fillStyle = `rgba(182, 212, 232, ${c.alpha.toFixed(2)})`;
        ctx.fillRect(Math.floor(c.x), Math.floor(c.y), c.w, c.h);
        ctx.fillRect(Math.floor(c.x + 6), Math.floor(c.y - 2), Math.max(8, c.w - 14), 2);
      });

      // 6. Mid-range ink mountains
      this._drawMountainLayer(
        [
          [0, 118], [32, 92], [68, 108], [108, 84], [148, 112],
          [184, 96], [226, 114], [272, 86], [320, 104]
        ],
        '#16293d',
        150
      );

      // Valley mist band
      ctx.fillStyle = 'rgba(130, 185, 200, 0.12)';
      ctx.fillRect(0, 114, VIRTUAL_W, 18);
      ctx.fillStyle = 'rgba(130, 185, 200, 0.08)';
      ctx.fillRect(0, 106, VIRTUAL_W, 8);

      // 7. Foreground sanctuary cliff terrace (청운산 수련처)
      this._drawTerrace();

      // 8. Left hermitage thatched hut / small Daoist pavilion
      this._drawHermitHut(62, 104);

      // 9. Right gnarled pixel pine tree
      this._drawPineTree(196, 86);

      // 10. Stone lantern near the meditation mat
      this._drawStoneLantern(122, 126);

      // 11. Stone meditation mat + elemental Qi aura + pixel cultivator
      const centerX = 160;
      const matY = 142;
      this._drawMeditationMat(centerX, matY);
      if (this.showCultivator) {
        this._drawAura(centerX, matY - 6);
        this._drawCultivator(centerX, matY - 2);
        this._drawQiParticles(centerX, matY - 2);
        this._drawTransientEffect(centerX, matY - 8);
      }

      // 12. Ambient forest fireflies
      this._drawFireflies();
    }

    _drawTransientEffect(cx, cy) {
      if (!this.activeEffect || this.effectDuration <= 0) return;
      const progress = 1 - this.effectTimer / this.effectDuration; // 0 -> 1
      const fade = Math.sin(progress * Math.PI);
      const ctx = this.ctx;

      ctx.save();
      if (this.activeEffect === 'major_breakthrough' || this.activeEffect === 'breakthrough') {
        const isMajor = this.activeEffect === 'major_breakthrough';
        const pillarW = isMajor ? Math.round(30 * fade) : Math.round(16 * fade);
        ctx.globalAlpha = (isMajor ? 0.45 : 0.3) * fade;
        ctx.fillStyle = '#ffe58f';
        ctx.fillRect(Math.floor(cx - pillarW / 2), 0, pillarW, cy + 16);

        ctx.globalAlpha = 0.65 * fade;
        ctx.fillStyle = '#fff7d6';
        const coreW = Math.max(2, Math.round(pillarW * 0.4));
        ctx.fillRect(Math.floor(cx - coreW / 2), 0, coreW, cy + 14);

        // Expanding golden Qi shockwave ring
        const ringR = Math.round(10 + progress * (isMajor ? 52 : 34));
        ctx.globalAlpha = 0.7 * (1 - progress);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(cx - ringR, cy + 6, ringR * 2, 2);
      } else if (this.activeEffect === 'meditation') {
        const ringR = Math.round(14 + progress * 26);
        ctx.globalAlpha = 0.55 * (1 - progress);
        ctx.fillStyle = this.auraSecondary;
        ctx.fillRect(cx - ringR, cy + 6, ringR * 2, 2);
        ctx.globalAlpha = 0.25 * fade;
        ctx.fillStyle = this.auraColor;
        ctx.fillRect(cx - 16, cy - 26, 32, 34);
      } else if (this.activeEffect === 'body') {
        // Golden-amber kinetic body-tempering aura sparks
        ctx.globalAlpha = 0.55 * fade;
        ctx.fillStyle = '#f2b154';
        const spread = Math.round(8 + progress * 18);
        ctx.fillRect(cx - spread, cy - 10, 3, 2);
        ctx.fillRect(cx + spread - 3, cy - 10, 3, 2);
        ctx.fillRect(cx - spread + 4, cy - 20, 2, 2);
        ctx.fillRect(cx + spread - 6, cy - 20, 2, 2);
        ctx.globalAlpha = 0.22 * fade;
        ctx.fillRect(cx - 14, cy - 18, 28, 26);
      } else if (this.activeEffect === 'breakthrough_fail') {
        // Crimson backlash flash
        ctx.globalAlpha = 0.4 * fade;
        ctx.fillStyle = '#e05247';
        ctx.fillRect(cx - 20, cy - 22, 40, 32);
      }
      ctx.restore();
    }

    _drawMoon(cx, cy) {
      const ctx = this.ctx;
      const rings = [
        { r: 22, color: 'rgba(228, 215, 170, 0.05)' },
        { r: 16, color: 'rgba(235, 224, 185, 0.09)' },
        { r: 12, color: 'rgba(244, 236, 204, 0.16)' }
      ];
      rings.forEach((ring) => {
        ctx.fillStyle = ring.color;
        ctx.fillRect(cx - ring.r, cy - ring.r, ring.r * 2, ring.r * 2);
      });
      this._px(cx - 5, cy - 8, 10, 16, '#f4ecc8');
      this._px(cx - 7, cy - 6, 14, 12, '#f4ecc8');
      this._px(cx - 8, cy - 4, 16, 8, '#f4ecc8');
      this._px(cx + 1, cy - 4, 3, 2, '#ded4aa');
      this._px(cx - 4, cy + 1, 2, 2, '#ded4aa');
      this._px(cx + 2, cy + 2, 2, 3, '#e4dbb4');
    }

    _drawMountainLayer(points, color, bottomY) {
      const ctx = this.ctx;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(points[0][0], bottomY);
      points.forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.lineTo(VIRTUAL_W, bottomY);
      ctx.closePath();
      ctx.fill();
    }

    _drawDistantPavilion(x, y) {
      this._px(x - 1, y + 4, 10, 1, '#0b1420');
      this._px(x, y + 3, 8, 1, '#0b1420');
      this._px(x + 2, y + 1, 4, 2, '#0b1420');
      this._px(x + 1, y + 5, 1, 4, '#0b1420');
      this._px(x + 6, y + 5, 1, 4, '#0b1420');
      this._px(x + 3, y + 6, 2, 2, 'rgba(240, 198, 105, 0.7)');
    }

    _drawTerrace() {
      this._px(0, 134, VIRTUAL_W, 46, '#101b27');
      this._px(10, 131, 300, 5, '#192938');
      this._px(24, 129, 272, 4, '#223648');

      this._px(58, 136, 204, 18, '#1b2c3b');
      this._px(70, 138, 180, 14, '#23384a');

      for (let tx = 74; tx < 246; tx += 18) {
        this._px(tx, 138, 1, 14, '#182735');
      }
      this._px(70, 145, 180, 1, '#182735');

      const grassCoords = [18, 34, 48, 66, 250, 268, 286, 298];
      grassCoords.forEach((gx) => {
        this._px(gx, 130, 5, 2, '#244a42');
        this._px(gx + 1, 128, 2, 2, '#2e6357');
      });

      this._px(0, 158, VIRTUAL_W, 22, '#0b121b');
      for (let rx = 12; rx < VIRTUAL_W; rx += 26) {
        this._px(rx, 156, 14, 3, '#13202e');
      }
    }

    _drawHermitHut(x, y) {
      this._px(x - 6, y + 10, 56, 3, '#1c2b3a');
      this._px(x - 3, y + 7, 50, 3, '#25394c');
      this._px(x + 2, y + 4, 40, 3, '#2d455b');
      this._px(x + 8, y + 2, 28, 2, '#38546d');
      this._px(x - 8, y + 9, 4, 2, '#2d455b');
      this._px(x + 48, y + 9, 4, 2, '#2d455b');

      this._px(x + 2, y + 13, 40, 18, '#17222e');
      this._px(x + 2, y + 13, 3, 18, '#3b2e26');
      this._px(x + 39, y + 13, 3, 18, '#3b2e26');
      this._px(x + 20, y + 13, 2, 18, '#3b2e26');

      const glow = 0.72 + 0.14 * Math.sin(this.time * 3.1);
      this.ctx.fillStyle = `rgba(238, 186, 98, ${glow.toFixed(2)})`;
      this.ctx.fillRect(x + 8, y + 17, 9, 8);
      this._px(x + 12, y + 17, 1, 8, '#3b2e26');
      this._px(x + 8, y + 21, 9, 1, '#3b2e26');

      this._px(x + 26, y + 17, 9, 14, '#241c18');
      this._px(x + 27, y + 18, 7, 13, '#2e241f');
    }

    _drawPineTree(x, y) {
      this._px(x + 12, y + 24, 6, 26, '#2f2622');
      this._px(x + 10, y + 16, 5, 14, '#3a2f2a');
      this._px(x + 4, y + 14, 10, 4, '#3a2f2a');
      this._px(x + 16, y + 20, 12, 3, '#3a2f2a');
      this._px(x + 13, y + 24, 1, 24, '#4c3e37');

      const pads = [
        { px: x - 14, py: y + 8, w: 30, h: 6 },
        { px: x - 4, py: y + 1, w: 32, h: 7 },
        { px: x + 12, py: y + 12, w: 28, h: 6 },
        { px: x + 2, py: y - 5, w: 22, h: 6 }
      ];
      pads.forEach((pad) => {
        this._px(pad.px, pad.py + 2, pad.w, pad.h, '#14332d');
        this._px(pad.px + 2, pad.py, pad.w - 4, pad.h - 1, '#1d4a40');
        this._px(pad.px + 5, pad.py, pad.w - 10, 2, '#286355');
      });
    }

    _drawStoneLantern(x, y) {
      const flicker = 0.65 + 0.35 * Math.sin(this.time * 6.5 + 1.2);
      this.ctx.fillStyle = `rgba(245, 190, 92, ${(0.14 * flicker).toFixed(2)})`;
      this.ctx.fillRect(x - 7, y - 5, 20, 16);
      this.ctx.fillStyle = `rgba(245, 190, 92, ${(0.25 * flicker).toFixed(2)})`;
      this.ctx.fillRect(x - 3, y - 1, 12, 9);

      this._px(x, y + 10, 6, 3, '#465869');
      this._px(x + 1, y + 4, 4, 6, '#394857');
      this._px(x, y, 6, 4, '#566b7e');
      this._px(x + 1, y + 1, 4, 2, '#ffd98a');
      this._px(x - 2, y - 2, 10, 2, '#5c7286');
      this._px(x + 1, y - 4, 4, 2, '#4c6073');
    }

    _drawMeditationMat(cx, y) {
      this._px(cx - 18, y + 1, 36, 5, '#192a36');
      this._px(cx - 15, y - 1, 30, 5, '#2b4554');
      this._px(cx - 12, y, 24, 3, '#3b5d6e');
      this._px(cx - 14, y + 3, 28, 1, '#8f723c');
    }

    _drawAura(cx, cy) {
      const ctx = this.ctx;
      const pulse = 0.5 + 0.5 * Math.sin(this.time * (this.isAutoActive ? 3.8 : 2.4));
      const tierBoost = Math.min(0.28, this.auraTier * 0.035);
      const activeBoost = this.isAutoActive ? 0.08 : 0;

      ctx.save();
      ctx.globalAlpha = 0.14 + pulse * 0.1 + tierBoost + activeBoost;
      ctx.fillStyle = this.auraColor;
      ctx.fillRect(cx - 22, cy + 5, 44, 5);
      ctx.globalAlpha = 0.22 + pulse * 0.12 + tierBoost + activeBoost;
      ctx.fillStyle = this.auraSecondary;
      ctx.fillRect(cx - 16, cy + 6, 32, 3);

      ctx.globalAlpha = 0.09 + pulse * 0.06 + tierBoost + activeBoost;
      ctx.fillStyle = this.auraColor;
      ctx.fillRect(cx - 14, cy - 22, 28, 28);
      ctx.globalAlpha = 0.12 + pulse * 0.08 + activeBoost;
      ctx.fillStyle = this.auraSecondary;
      ctx.fillRect(cx - 9, cy - 18, 18, 20);
      ctx.restore();
    }

    _drawCultivator(cx, baseY) {
      const breath = Math.sin(this.time * 2.2) > 0.35 ? -1 : 0;
      const sashWave = Math.sin(this.time * 3.2) > 0 ? 1 : 0;

      this._px(cx - 9, baseY - 3, 18, 4, '#243a4d');
      this._px(cx - 11, baseY - 1, 22, 3, '#1d3040');
      this._px(cx - 7, baseY - 2, 14, 1, '#36546e');

      this._px(cx - 12 - sashWave, baseY, 3, 2, this.auraColor);
      this._px(cx + 9 + sashWave, baseY, 3, 2, this.auraColor);

      const ty = baseY - 13 + breath;
      this._px(cx - 6, ty + 1, 12, 10, '#2a4459');
      this._px(cx - 7, ty + 3, 14, 7, '#22384a');
      this._px(cx - 2, ty + 1, 4, 6, '#ded6c1');
      this._px(cx - 1, ty + 3, 2, 5, '#c6bca4');
      this._px(cx - 6, ty + 8, 12, 2, '#c9a14e');
      this._px(cx - 1, ty + 8, 2, 2, this.auraSecondary);

      this._px(cx - 4, ty + 7, 8, 2, '#e8c4a2');
      this._px(cx - 2, ty + 6, 4, 1, this.auraSecondary);

      const hy = ty - 7;
      this._px(cx - 3, hy, 6, 7, '#ecc8a6');
      this._px(cx - 4, hy + 1, 8, 5, '#ecc8a6');
      this._px(cx - 2, hy + 3, 1, 1, '#2a1f1c');
      this._px(cx + 1, hy + 3, 1, 1, '#2a1f1c');

      this._px(cx - 4, hy - 1, 8, 3, '#141820');
      this._px(cx - 4, hy + 1, 1, 4, '#141820');
      this._px(cx + 3, hy + 1, 1, 4, '#141820');
      this._px(cx - 2, hy - 4, 4, 3, '#141820');
      this._px(cx - 1, hy - 3, 2, 1, '#2d3544');
      this._px(cx - 4, hy - 3, 8, 1, '#d8b45c');
      this._px(cx - 5 - sashWave, hy + 5, 1, 5, '#141820');
      this._px(cx + 4 + sashWave, hy + 5, 1, 5, '#141820');
    }

    _drawQiParticles(cx, baseY) {
      const ctx = this.ctx;
      this.qiParticles.forEach((p) => {
        const progress = p.yOffset / p.maxY;
        const alpha = progress < 0.2 ? progress / 0.2 : Math.max(0, 1 - (progress - 0.2) / 0.8);
        const radius = p.radius * (1 - progress * 0.45);
        const px = cx + Math.cos(p.angle) * radius;
        const py = baseY - p.yOffset;

        ctx.save();
        ctx.globalAlpha = Number((alpha * 0.85).toFixed(2));
        ctx.fillStyle = p.size === 2 ? this.auraSecondary : this.auraColor;
        ctx.fillRect(Math.floor(px), Math.floor(py), p.size, p.size);
        ctx.restore();
      });
    }

    _drawFireflies() {
      const ctx = this.ctx;
      this.fireflies.forEach((f) => {
        const fx = f.baseX + Math.sin(this.time * 0.8 + f.phase) * f.ampX;
        const fy = f.baseY + Math.cos(this.time * 1.1 + f.phase) * f.ampY;
        const glow = 0.25 + 0.75 * Math.abs(Math.sin(this.time * 2.2 + f.phase));
        ctx.fillStyle = `rgba(215, 245, 175, ${(glow * 0.75).toFixed(2)})`;
        ctx.fillRect(Math.floor(fx), Math.floor(fy), 1, 1);
      });
    }
  }

  IC.PixelRenderer = PixelRenderer;
})(window);
