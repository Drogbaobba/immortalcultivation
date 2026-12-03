/**
 * PixelRenderer: 2D pixel-art Oriental Xianxia scene renderer (320x180 crisp virtual resolution).
 * Keeps the cultivator encapsulated as an independent renderable actor (CultivatorSprite)
 * cleanly separated from background/midground layers so it never overlaps or clips.
 */
(function (global) {
  'use strict';

  const IC = (global.IC = global.IC || {});

  const VIRTUAL_W = 320;
  const VIRTUAL_H = 180;

  /**
   * Independent cultivator sprite renderer (lightweight precursor to future CharacterVisual/Controller).
   * Draws a refined seated pixel cultivator (~34x40 virtual px) with calm meditation animation:
   * breathing rise/fall, synchronized mudra lift, Danjeon Qi glow pulse, gentle sash/hair sway,
   * and rhythmic ground Qi ripple.
   */
  class CultivatorSprite {
    constructor(x, y) {
      this.x = x;
      this.y = y; // base Y resting on top of the meditation cushion
      this.pose = 'meditate';
      this.animTime = 0;
    }

    setPosition(x, y) {
      this.x = x;
      this.y = y;
    }

    update(dt, isAutoActive) {
      const rate = isAutoActive ? 1.45 : 1.0;
      this.animTime += dt * rate;
    }

    render(ctx, profile) {
      const cx = Math.floor(this.x);
      const baseY = Math.floor(this.y);
      const auraColor = profile.auraColor || '#5fd3bc';
      const auraSecondary = profile.auraSecondary || '#a4f3e2';
      const auraTier = profile.auraTier || 0;
      const isAutoActive = Boolean(profile.isAutoActive);

      const px = (x, y, w, h, color) => {
        ctx.fillStyle = color;
        ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
      };

      // Smooth meditation breathing & breeze cycles
      const breathWave = Math.sin(this.animTime * 1.9);
      const breath = breathWave > 0.35 ? -1 : 0;
      const handLift = breathWave > 0.55 ? -1 : 0;
      const qiPulse = 0.5 + 0.5 * Math.sin(this.animTime * 1.9 - 0.5);

      // Smooth 3-step breeze sway (-1, 0, +1)
      const swayRaw = Math.sin(this.animTime * 1.6);
      const sway = swayRaw > 0.45 ? 1 : swayRaw < -0.45 ? -1 : 0;

      // 1. Soft elemental ground & body aura (behind cultivator)
      this._drawAura(ctx, cx, baseY, auraColor, auraSecondary, auraTier, qiPulse, isAutoActive);

      // 2. Rhythmic expanding meditation Qi ripple along cushion plane
      const ripplePhase = (this.animTime * 0.42) % 1;
      const rippleRadius = Math.round(14 + ripplePhase * 18);
      const rippleAlpha = (1 - ripplePhase) * (isAutoActive ? 0.48 : 0.28);
      ctx.save();
      ctx.globalAlpha = Number(rippleAlpha.toFixed(2));
      ctx.fillStyle = auraSecondary;
      ctx.fillRect(cx - rippleRadius, baseY + 1, rippleRadius * 2, 1);
      ctx.restore();

      // 3. Flowing lower Taoist robe & crossed lotus legs (wider, grounded silhouette)
      px(cx - 14, baseY - 4, 28, 5, '#1d3142');
      px(cx - 12, baseY - 6, 24, 5, '#253e54');
      px(cx - 10, baseY - 7, 20, 3, '#2f4d66');
      // Folded knee highlights & robe pleats
      px(cx - 12, baseY - 4, 8, 2, '#355670');
      px(cx + 4, baseY - 4, 8, 2, '#355670');
      px(cx - 5, baseY - 2, 10, 2, '#182836');
      // Inner ivory hem peeking beneath knees
      px(cx - 8, baseY, 16, 1, '#cfc5ad');

      // Flowing elemental sash ribbons draping off cushion sides
      px(cx - 16 + sway, baseY - 1, 4, 2, auraColor);
      px(cx - 17 + sway, baseY + 1, 3, 2, auraSecondary);
      px(cx + 12 - sway, baseY - 1, 4, 2, auraColor);
      px(cx + 14 - sway, baseY + 1, 3, 2, auraSecondary);

      // 4. Torso, wide Taoist sleeves, Y-lapel & waist belt (moves with breathing)
      const ty = baseY - 21 + breath;
      // Wide draped sleeves
      px(cx - 11, ty + 4, 4, 10, '#213649');
      px(cx + 7, ty + 4, 4, 10, '#213649');
      px(cx - 12, ty + 8, 3, 6, '#2a455c');
      px(cx + 9, ty + 8, 3, 6, '#2a455c');
      // Sleeve cuff trim
      px(cx - 12, ty + 13, 4, 1, '#cfc5ad');
      px(cx + 8, ty + 13, 4, 1, '#cfc5ad');

      // Main chest & shoulders
      px(cx - 8, ty + 1, 16, 14, '#2a465e');
      px(cx - 9, ty + 3, 18, 11, '#233b50');
      // Shoulder highlight
      px(cx - 7, ty + 1, 14, 2, '#365874');
      // Classic Xianxia overlapping ivory inner collar (교임 우임)
      px(cx - 3, ty + 1, 6, 8, '#e5dcc6');
      px(cx - 2, ty + 4, 4, 6, '#cdc2a8');
      px(cx - 1, ty + 2, 2, 2, '#d8b45c'); // collar clasp

      // Gold-trimmed Daoist waist sash + jade pendant
      px(cx - 8, ty + 11, 16, 3, '#b88e3f');
      px(cx - 7, ty + 11, 14, 1, '#e3be6d');
      px(cx - 2, ty + 11, 4, 3, auraColor);
      px(cx - 1, ty + 12, 2, 1, auraSecondary);

      // 5. Folded meditation hands (수인) + breathing Danjeon Qi core glow
      const handY = ty + 10 + handLift;
      px(cx - 5, handY, 10, 3, '#ecc8a6');
      px(cx - 4, handY + 2, 8, 1, '#d3ab87');

      ctx.save();
      ctx.globalAlpha = Number((0.28 + qiPulse * 0.45).toFixed(2));
      ctx.fillStyle = auraColor;
      ctx.fillRect(cx - 4, handY - 2, 8, 4);
      ctx.globalAlpha = Number((0.45 + qiPulse * 0.5).toFixed(2));
      ctx.fillStyle = auraSecondary;
      ctx.fillRect(cx - 2, handY - 1, 4, 2);
      ctx.restore();

      // 6. Head, serene face, long flowing hair, Daoist topknot & jade hairpin
      const hy = ty - 10;
      // Back hair silhouette flowing over shoulders
      px(cx - 6, hy + 2, 12, 9, '#12161f');
      px(cx - 7 + sway, hy + 8, 2, 7, '#141924');
      px(cx + 5 - sway, hy + 8, 2, 7, '#141924');

      // Face
      px(cx - 4, hy + 1, 8, 9, '#efd0b1');
      px(cx - 5, hy + 2, 10, 7, '#efd0b1');
      // Subtle cheek & chin shading
      px(cx - 4, hy + 8, 8, 1, '#dcb795');
      // Serene closed meditation eyes (gentle horizontal lines)
      px(cx - 3, hy + 5, 2, 1, '#2b201d');
      px(cx + 1, hy + 5, 2, 1, '#2b201d');
      // Subtle serene mouth
      px(cx - 1, hy + 7, 2, 1, '#c9997b');

      // Hair crown & sideburns
      px(cx - 5, hy - 1, 10, 4, '#141821');
      px(cx - 5, hy + 2, 1, 5, '#141821');
      px(cx + 4, hy + 2, 1, 5, '#141821');
      // Topknot bun (상투) + gold/jade crown band (옥관)
      px(cx - 3, hy - 5, 6, 4, '#141821');
      px(cx - 2, hy - 4, 4, 2, '#283042');
      px(cx - 3, hy - 2, 6, 1, '#d8b45c');
      // Hairpin (비녀)
      px(cx - 6, hy - 4, 12, 1, '#e6c56e');
      px(cx - 6, hy - 4, 2, 1, auraSecondary);
      px(cx + 4, hy - 4, 2, 1, auraSecondary);
    }

    _drawAura(ctx, cx, baseY, auraColor, auraSecondary, auraTier, pulse, isAutoActive) {
      const tierBoost = Math.min(0.24, auraTier * 0.03);
      const activeBoost = isAutoActive ? 0.07 : 0;

      ctx.save();
      // Ground aura beneath cushion
      ctx.globalAlpha = 0.14 + pulse * 0.1 + tierBoost + activeBoost;
      ctx.fillStyle = auraColor;
      ctx.fillRect(cx - 26, baseY - 2, 52, 6);
      ctx.globalAlpha = 0.2 + pulse * 0.12 + tierBoost + activeBoost;
      ctx.fillStyle = auraSecondary;
      ctx.fillRect(cx - 18, baseY - 1, 36, 4);

      // Soft vertical spiritual halo behind seated silhouette
      ctx.globalAlpha = 0.08 + pulse * 0.06 + tierBoost + activeBoost;
      ctx.fillStyle = auraColor;
      ctx.fillRect(cx - 18, baseY - 36, 36, 38);
      ctx.globalAlpha = 0.11 + pulse * 0.07 + activeBoost;
      ctx.fillStyle = auraSecondary;
      ctx.fillRect(cx - 12, baseY - 32, 24, 30);
      ctx.restore();
    }
  }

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

      // Independent cultivator actor positioned on the elevated central meditation dais
      this.daisCenterX = 160;
      this.daisTopY = 128;
      this.cultivator = new CultivatorSprite(this.daisCenterX, this.daisTopY - 2);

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
          y: Math.floor(Math.random() * 68),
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
          y: 42 + i * 10 + (Math.random() * 5 - 2.5),
          w: 44 + Math.floor(Math.random() * 48),
          h: 5 + Math.floor(Math.random() * 4),
          speed: 2.2 + Math.random() * 3.5,
          alpha: 0.08 + Math.random() * 0.09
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
      const radius = 14 + Math.random() * 26;
      return {
        angle,
        radius,
        yOffset: randomHeight ? Math.random() * 52 : 0,
        speedY: 7 + Math.random() * 11,
        orbitSpeed: (Math.random() < 0.5 ? 1 : -1) * (0.4 + Math.random() * 0.8),
        maxY: 48 + Math.random() * 26,
        size: Math.random() < 0.28 ? 2 : 1
      };
    }

    _createFireflies(count) {
      const list = [];
      for (let i = 0; i < count; i += 1) {
        list.push({
          baseX: 30 + Math.random() * (VIRTUAL_W - 60),
          baseY: 88 + Math.random() * 48,
          phase: Math.random() * Math.PI * 2,
          ampX: 6 + Math.random() * 12,
          ampY: 3 + Math.random() * 6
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

      if (this.showCultivator) {
        this.cultivator.update(dt, this.isAutoActive);
      }

      const effectBoost =
        this.activeEffect === 'meditation' || this.activeEffect === 'major_breakthrough' ? 2.4 : 1.0;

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
        { y: 0, h: 22, color: '#08101c' },
        { y: 22, h: 22, color: '#0d192b' },
        { y: 44, h: 22, color: '#13243b' },
        { y: 66, h: 22, color: '#1a314c' },
        { y: 88, h: 24, color: '#213d59' },
        { y: 112, h: 68, color: '#182b3f' }
      ];
      skyBands.forEach((b) => this._px(0, b.y, VIRTUAL_W, b.h, b.color));

      // 2. Twinkling pixel stars
      this.stars.forEach((s) => {
        const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(this.time * s.speed + s.phase));
        ctx.fillStyle = `rgba(235, 240, 255, ${twinkle.toFixed(2)})`;
        ctx.fillRect(s.x, s.y, s.size, s.size);
      });

      // 3. Full moon framed cleanly in upper-right open sky
      this._drawMoon(192, 26);

      // 4. Far ink-wash mountain range
      this._drawMountainLayer(
        [
          [0, 98], [24, 74], [44, 84], [72, 60], [102, 80], [132, 56],
          [164, 78], [198, 54], [228, 78], [262, 62], [292, 76], [320, 68]
        ],
        '#112032',
        132
      );

      // Distant mountain pavilion silhouette on left peak
      this._drawDistantPavilion(128, 50);

      // 5. Drifting sea-of-clouds
      this.clouds.forEach((c) => {
        ctx.fillStyle = `rgba(182, 212, 232, ${c.alpha.toFixed(2)})`;
        ctx.fillRect(Math.floor(c.x), Math.floor(c.y), c.w, c.h);
        ctx.fillRect(Math.floor(c.x + 6), Math.floor(c.y - 2), Math.max(8, c.w - 14), 2);
      });

      // 6. Mid-range ink mountains
      this._drawMountainLayer(
        [
          [0, 110], [32, 86], [68, 100], [108, 78], [148, 104],
          [184, 90], [226, 106], [272, 80], [320, 96]
        ],
        '#16293d',
        142
      );

      // Valley mist band separating background from sanctuary terrace
      ctx.fillStyle = 'rgba(130, 185, 200, 0.12)';
      ctx.fillRect(0, 102, VIRTUAL_W, 18);
      ctx.fillStyle = 'rgba(130, 185, 200, 0.08)';
      ctx.fillRect(0, 95, VIRTUAL_W, 7);

      // 7. Sanctuary cliff terrace (positioned cleanly above bottom UI bars)
      this._drawTerrace();

      // 8. Midground props framed cleanly around the central open sanctuary zone (x=124..196 clear!)
      this._drawHermitHut(44, 90);
      this._drawPineTree(206, 72);
      this._drawStoneLantern(108, 114);

      // 9. Elevated central meditation dais
      this._drawMeditationMat(this.daisCenterX, this.daisTopY);

      // 10. Independent cultivator actor + Qi particles + transient effects
      if (this.showCultivator) {
        this.cultivator.render(ctx, {
          auraColor: this.auraColor,
          auraSecondary: this.auraSecondary,
          auraTier: this.auraTier,
          isAutoActive: this.isAutoActive
        });
        this._drawQiParticles(this.cultivator.x, this.cultivator.y);
        this._drawTransientEffect(this.cultivator.x, this.cultivator.y - 12);
      }

      // 11. Ambient forest fireflies
      this._drawFireflies();
    }

    _drawTransientEffect(cx, cy) {
      if (!this.activeEffect || this.effectDuration <= 0) return;
      const progress = 1 - this.effectTimer / this.effectDuration;
      const fade = Math.sin(progress * Math.PI);
      const ctx = this.ctx;

      ctx.save();
      if (this.activeEffect === 'major_breakthrough' || this.activeEffect === 'breakthrough') {
        const isMajor = this.activeEffect === 'major_breakthrough';
        const pillarW = isMajor ? Math.round(34 * fade) : Math.round(18 * fade);
        ctx.globalAlpha = (isMajor ? 0.45 : 0.3) * fade;
        ctx.fillStyle = '#ffe58f';
        ctx.fillRect(Math.floor(cx - pillarW / 2), 0, pillarW, cy + 20);

        ctx.globalAlpha = 0.65 * fade;
        ctx.fillStyle = '#fff7d6';
        const coreW = Math.max(2, Math.round(pillarW * 0.4));
        ctx.fillRect(Math.floor(cx - coreW / 2), 0, coreW, cy + 18);

        const ringR = Math.round(14 + progress * (isMajor ? 56 : 38));
        ctx.globalAlpha = 0.7 * (1 - progress);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(cx - ringR, cy + 12, ringR * 2, 2);
      } else if (this.activeEffect === 'meditation') {
        const ringR = Math.round(16 + progress * 30);
        ctx.globalAlpha = 0.55 * (1 - progress);
        ctx.fillStyle = this.auraSecondary;
        ctx.fillRect(cx - ringR, cy + 12, ringR * 2, 2);
        ctx.globalAlpha = 0.25 * fade;
        ctx.fillStyle = this.auraColor;
        ctx.fillRect(cx - 20, cy - 26, 40, 40);
      } else if (this.activeEffect === 'body') {
        ctx.globalAlpha = 0.58 * fade;
        ctx.fillStyle = '#f2b154';
        const spread = Math.round(12 + progress * 20);
        ctx.fillRect(cx - spread, cy - 8, 3, 2);
        ctx.fillRect(cx + spread - 3, cy - 8, 3, 2);
        ctx.fillRect(cx - spread + 4, cy - 20, 2, 2);
        ctx.fillRect(cx + spread - 6, cy - 20, 2, 2);
        ctx.globalAlpha = 0.22 * fade;
        ctx.fillRect(cx - 18, cy - 20, 36, 32);
      } else if (this.activeEffect === 'breakthrough_fail') {
        ctx.globalAlpha = 0.4 * fade;
        ctx.fillStyle = '#e05247';
        ctx.fillRect(cx - 22, cy - 24, 44, 38);
      }
      ctx.restore();
    }

    _drawMoon(cx, cy) {
      const ctx = this.ctx;
      const rings = [
        { r: 21, color: 'rgba(228, 215, 170, 0.05)' },
        { r: 15, color: 'rgba(235, 224, 185, 0.09)' },
        { r: 11, color: 'rgba(244, 236, 204, 0.16)' }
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
      // Main sanctuary cliff platform
      this._px(0, 120, VIRTUAL_W, 60, '#101b27');
      this._px(8, 117, 304, 5, '#192938');
      this._px(20, 115, 280, 4, '#223648');

      // Stone sanctuary courtyard paving
      this._px(54, 122, 212, 22, '#1b2c3b');
      this._px(66, 124, 188, 18, '#23384a');

      for (let tx = 70; tx < 250; tx += 18) {
        this._px(tx, 124, 1, 18, '#182735');
      }
      this._px(66, 133, 188, 1, '#182735');

      // Cliff-edge moss tufts
      const grassCoords = [18, 34, 48, 66, 250, 268, 286, 298];
      grassCoords.forEach((gx) => {
        this._px(gx, 116, 5, 2, '#244a42');
        this._px(gx + 1, 114, 2, 2, '#2e6357');
      });

      // Lower dark cliff bevel behind bottom UI dock
      this._px(0, 148, VIRTUAL_W, 32, '#0b121b');
      for (let rx = 12; rx < VIRTUAL_W; rx += 26) {
        this._px(rx, 146, 14, 3, '#13202e');
      }
    }

    _drawHermitHut(x, y) {
      this._px(x - 6, y + 10, 52, 3, '#1c2b3a');
      this._px(x - 3, y + 7, 46, 3, '#25394c');
      this._px(x + 2, y + 4, 36, 3, '#2d455b');
      this._px(x + 7, y + 2, 26, 2, '#38546d');
      this._px(x - 8, y + 9, 4, 2, '#2d455b');
      this._px(x + 44, y + 9, 4, 2, '#2d455b');

      this._px(x + 2, y + 13, 36, 17, '#17222e');
      this._px(x + 2, y + 13, 3, 17, '#3b2e26');
      this._px(x + 35, y + 13, 3, 17, '#3b2e26');
      this._px(x + 19, y + 13, 2, 17, '#3b2e26');

      const glow = 0.72 + 0.14 * Math.sin(this.time * 3.1);
      this.ctx.fillStyle = `rgba(238, 186, 98, ${glow.toFixed(2)})`;
      this.ctx.fillRect(x + 8, y + 17, 8, 7);
      this._px(x + 12, y + 17, 1, 7, '#3b2e26');
      this._px(x + 8, y + 20, 8, 1, '#3b2e26');

      this._px(x + 24, y + 17, 8, 13, '#241c18');
      this._px(x + 25, y + 18, 6, 12, '#2e241f');
    }

    _drawPineTree(x, y) {
      // Positioned cleanly to the right of the sanctuary dais
      this._px(x + 14, y + 24, 6, 26, '#2f2622');
      this._px(x + 12, y + 16, 5, 14, '#3a2f2a');
      this._px(x + 6, y + 14, 10, 4, '#3a2f2a');
      this._px(x + 18, y + 20, 12, 3, '#3a2f2a');
      this._px(x + 15, y + 24, 1, 24, '#4c3e37');

      const pads = [
        { px: x - 6, py: y + 8, w: 28, h: 6 },
        { px: x + 2, py: y + 1, w: 30, h: 7 },
        { px: x + 14, py: y + 12, w: 26, h: 6 },
        { px: x + 6, py: y - 5, w: 22, h: 6 }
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
      // Elevated two-tier stone dais + jade-trimmed meditation cushion
      this._px(cx - 28, y + 5, 56, 4, '#14222d');
      this._px(cx - 25, y + 2, 50, 4, '#1f3342');
      this._px(cx - 22, y, 44, 3, '#2d495c');
      // Cushion with gold trim
      this._px(cx - 17, y - 2, 34, 4, '#36586b');
      this._px(cx - 15, y - 2, 30, 1, '#49738a');
      this._px(cx - 21, y + 2, 42, 1, '#9d7d42');
    }

    _drawQiParticles(cx, baseY) {
      const ctx = this.ctx;
      this.qiParticles.forEach((p) => {
        const progress = p.yOffset / p.maxY;
        const alpha = progress < 0.2 ? progress / 0.2 : Math.max(0, 1 - (progress - 0.2) / 0.8);
        const radius = p.radius * (1 - progress * 0.4);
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

  IC.CultivatorSprite = CultivatorSprite;
  IC.PixelRenderer = PixelRenderer;
})(window);
