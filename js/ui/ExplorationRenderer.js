/**
 * ExplorationRenderer: 3-layer parallax 2D pixel-art renderer for exploration zones
 * (Far / Mid / Fore + Front Deco) with independent pixel objects (herb, monster, chest, ruin)
 * and asset-swappable layer hooks for future PNG background replacement.
 */
(function (global) {
  'use strict';

  const IC = (global.IC = global.IC || {});

  const VIRTUAL_W = 320;
  const VIRTUAL_H = 180;
  const GROUND_Y = 116;

  class ExplorationRenderer {
    constructor() {
      // Optional future PNG background assets registry: { [zoneId]: { far?: Image, mid?: Image, fore?: Image } }
      this.layerAssets = {};
    }

    registerLayerAsset(zoneId, layerName, image) {
      if (!this.layerAssets[zoneId]) this.layerAssets[zoneId] = {};
      this.layerAssets[zoneId][layerName] = image;
    }

    _px(ctx, x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
    }

    render(ctx, params) {
      const {
        zone,
        player,
        objectStates,
        currentTotalDays,
        nearbyObjectId,
        cultivator,
        visualProfile,
        time,
        parallaxConfig
      } = params;

      if (!zone) return;

      const parallax = parallaxConfig || { far: 0.2, mid: 0.5, fore: 1.0, frontDeco: 1.15 };
      const theme = zone.theme || {};

      // Keep camera smoothly centered on player so character & nearby objects never crop on any aspect ratio
      const cameraX = player.worldX - VIRTUAL_W / 2;

      // 1. Independent FAR Layer (sky, celestial body, distant mountains/pagodas)
      this.renderFarLayer(ctx, zone, theme, cameraX * parallax.far, time);

      // 2. Independent MID Layer (region landmarks: village roofs, misty pines, ancient floating pillars)
      this.renderMidLayer(ctx, zone, theme, cameraX * parallax.mid, time);

      // 3. Independent FORE Layer (ground, zone boundaries, independent objects, player sprite, prompt)
      this.renderForeLayer(
        ctx,
        zone,
        theme,
        cameraX * parallax.fore,
        time,
        objectStates,
        currentTotalDays,
        nearbyObjectId,
        cultivator,
        visualProfile
      );

      // 4. Subtle front grass/pebble parallax accent
      this.renderFrontDecoLayer(ctx, theme, cameraX * parallax.frontDeco);
    }

    // ---------- Layer 1: FAR (parallax 0.2) ----------

    renderFarLayer(ctx, zone, theme, scrollX, time) {
      const customImg = this.layerAssets[zone.id] && this.layerAssets[zone.id].far;
      if (customImg && customImg.complete) {
        this._drawTiledImage(ctx, customImg, scrollX, 0);
        return;
      }

      const sky = theme.sky || ['#0c1626', '#14243b', '#1d334f', '#274361'];
      const bandH = Math.ceil(116 / sky.length);
      sky.forEach((col, i) => {
        this._px(ctx, 0, i * bandH, VIRTUAL_W, bandH + 2, col);
      });

      // Deterministic subtle stars
      for (let i = 0; i < 24; i += 1) {
        const sx = ((i * 53 + 17 - Math.floor(scrollX * 0.35)) % VIRTUAL_W + VIRTUAL_W) % VIRTUAL_W;
        const sy = (i * 29 + 7) % 62;
        const twinkle = 0.35 + 0.55 * Math.abs(Math.sin(time * (1.2 + (i % 3) * 0.6) + i));
        ctx.fillStyle = `rgba(235, 240, 255, ${twinkle.toFixed(2)})`;
        ctx.fillRect(sx, sy, 1, 1);
      }

      // Celestial body (moon or ancient secret-realm celestial halo)
      const celX = Math.floor(196 - scrollX * 0.12);
      if (theme.celestial === 'halo') {
        const pulse = 0.5 + 0.5 * Math.sin(time * 1.8);
        ctx.fillStyle = `rgba(192, 132, 252, ${(0.14 + pulse * 0.1).toFixed(2)})`;
        ctx.fillRect(celX - 18, 12, 36, 36);
        ctx.fillStyle = `rgba(255, 209, 102, ${(0.22 + pulse * 0.12).toFixed(2)})`;
        ctx.fillRect(celX - 10, 20, 20, 20);
        this._px(ctx, celX - 5, 25, 10, 10, '#fff3c4');
      } else {
        ctx.fillStyle = 'rgba(244, 236, 204, 0.12)';
        ctx.fillRect(celX - 14, 14, 28, 28);
        this._px(ctx, celX - 6, 20, 12, 16, '#f4ecc8');
        this._px(ctx, celX - 8, 22, 16, 12, '#f4ecc8');
      }

      // Repeating distant mountain silhouette
      const span = 160;
      const offset = -((Math.floor(scrollX) % span) + span) % span;
      ctx.fillStyle = theme.farColor || '#122135';
      for (let base = offset - span; base < VIRTUAL_W + span; base += span) {
        ctx.beginPath();
        ctx.moveTo(base, 124);
        ctx.lineTo(base + 24, 72);
        ctx.lineTo(base + 54, 88);
        ctx.lineTo(base + 92, 58);
        ctx.lineTo(base + 126, 84);
        ctx.lineTo(base + span, 68);
        ctx.lineTo(base + span, 124);
        ctx.closePath();
        ctx.fill();
      }
    }

    // ---------- Layer 2: MID (parallax 0.5) ----------

    renderMidLayer(ctx, zone, theme, scrollX, time) {
      const customImg = this.layerAssets[zone.id] && this.layerAssets[zone.id].mid;
      if (customImg && customImg.complete) {
        this._drawTiledImage(ctx, customImg, scrollX, 0);
        return;
      }

      const style = theme.style || 'village';
      const span = 120;
      const offset = -((Math.floor(scrollX) % span) + span) % span;

      // Soft mid-range hills
      ctx.fillStyle = theme.midColor || '#1a3044';
      for (let base = offset - span; base < VIRTUAL_W + span; base += span) {
        ctx.beginPath();
        ctx.moveTo(base, 118);
        ctx.lineTo(base + 30, 82);
        ctx.lineTo(base + 70, 96);
        ctx.lineTo(base + 100, 78);
        ctx.lineTo(base + span, 92);
        ctx.lineTo(base + span, 118);
        ctx.closePath();
        ctx.fill();
      }

      // Region-specific midground landmarks
      for (let base = offset - span; base < VIRTUAL_W + span; base += span) {
        if (style === 'village' || style === 'village_valley') {
          // Distant village curved roofs & bamboo stalks
          this._px(ctx, base + 14, 84, 34, 3, '#22384c');
          this._px(ctx, base + 18, 81, 26, 3, '#2b475e');
          this._px(ctx, base + 18, 87, 26, 15, '#172533');
          this._px(ctx, base + 24, 91, 5, 5, 'rgba(240, 192, 98, 0.72)');
          // Bamboo silhouettes
          for (let b = 0; b < 3; b += 1) {
            const bx = base + 74 + b * 9;
            this._px(ctx, bx, 66 + (b % 2) * 6, 2, 38, '#1e423d');
            this._px(ctx, bx - 3, 70 + b * 4, 8, 2, '#285951');
          }
        } else if (style === 'mountain_forest' || style === 'mountain_cliff') {
          // Tall misty pines or waterfall ribbon
          this._px(ctx, base + 22, 74, 5, 32, '#2a221f');
          this._px(ctx, base + 10, 62, 28, 7, '#153830');
          this._px(ctx, base + 14, 56, 20, 6, '#1f4f44');
          if (style === 'mountain_cliff') {
            // Shimmering waterfall stripe
            const shimmer = Math.floor(time * 12) % 4;
            this._px(ctx, base + 76, 66, 8, 44, 'rgba(120, 195, 235, 0.28)');
            this._px(ctx, base + 78, 68 + shimmer, 2, 36, 'rgba(215, 244, 255, 0.42)');
          } else {
            this._px(ctx, base + 74, 78, 4, 28, '#2a221f');
            this._px(ctx, base + 64, 68, 24, 6, '#183f36');
          }
        } else {
          // Ancient secret realm floating stone pillars & glowing runes
          const floatY = Math.round(Math.sin(time * 1.5 + base * 0.05) * 2);
          this._px(ctx, base + 20, 60 + floatY, 12, 42, '#2b3159');
          this._px(ctx, base + 18, 58 + floatY, 16, 3, '#424b82');
          this._px(ctx, base + 24, 70 + floatY, 4, 8, theme.accentColor || '#c084fc');
          this._px(ctx, base + 76, 74 - floatY, 10, 30, '#252a4d');
          this._px(ctx, base + 79, 80 - floatY, 4, 4, 'rgba(255, 209, 102, 0.6)');
        }
      }

      // Drifting low valley mist separating mid from fore
      ctx.fillStyle = 'rgba(155, 205, 220, 0.1)';
      ctx.fillRect(0, 96, VIRTUAL_W, 14);
    }

    // ---------- Layer 3: FORE (parallax 1.0 — ground, boundaries, objects, cultivator) ----------

    renderForeLayer(
      ctx,
      zone,
      theme,
      scrollX,
      time,
      objectStates,
      currentTotalDays,
      nearbyObjectId,
      cultivator,
      visualProfile
    ) {
      const customImg = this.layerAssets[zone.id] && this.layerAssets[zone.id].fore;
      if (customImg && customImg.complete) {
        this._drawTiledImage(ctx, customImg, scrollX, GROUND_Y - 12);
      } else {
        // Ground mass & walking path
        this._px(ctx, 0, GROUND_Y - 4, VIRTUAL_W, 6, theme.groundTop || '#28434a');
        this._px(ctx, 0, GROUND_Y + 2, VIRTUAL_W, VIRTUAL_H - GROUND_Y, theme.groundBody || '#192b33');
        // Walking stone/earth path strip
        this._px(ctx, 0, GROUND_Y - 1, VIRTUAL_W, 9, theme.pathColor || '#3a4f5c');

        // Repeating path cobblestones scrolling at 1:1 world pace
        const tileSpan = 24;
        const tileOffset = -((Math.floor(scrollX) % tileSpan) + tileSpan) % tileSpan;
        for (let tx = tileOffset - tileSpan; tx < VIRTUAL_W + tileSpan; tx += tileSpan) {
          this._px(ctx, tx + 3, GROUND_Y + 1, 10, 2, 'rgba(255, 255, 255, 0.06)');
          this._px(ctx, tx + 15, GROUND_Y + 4, 7, 2, 'rgba(0, 0, 0, 0.18)');
        }
      }

      // Draw left & right zone boundary markers so player clearly sees the limited exploration zone
      const bounds = zone.bounds || { minX: 56, maxX: (zone.zoneWidth || 540) - 56 };
      this._drawBoundaryPost(ctx, bounds.minX - 18 - scrollX, GROUND_Y, theme);
      this._drawBoundaryPost(ctx, bounds.maxX + 18 - scrollX, GROUND_Y, theme);

      // Draw independent world objects
      const objects = Array.isArray(zone.objects) ? zone.objects : [];
      objects.forEach((obj) => {
        const sx = Math.round(obj.x - scrollX);
        if (sx < -32 || sx > VIRTUAL_W + 32) return;
        const st = objectStates ? objectStates[obj.id] : null;
        const available = this._isObjectAvailable(obj, st, currentTotalDays);
        this._drawObject(ctx, obj, sx, GROUND_Y, available, time);

        if (nearbyObjectId === obj.id) {
          this._drawInteractPrompt(ctx, sx, GROUND_Y - 30, available, time);
        }
      });

      // Reuse existing CultivatorSprite centered at player's world position
      if (cultivator) {
        const playerScreenX = Math.round(cultivator.worldX - scrollX);
        cultivator.setPosition(playerScreenX, GROUND_Y + 1);
        cultivator.render(ctx, visualProfile);
      }
    }

    renderFrontDecoLayer(ctx, theme, scrollX) {
      const span = 64;
      const offset = -((Math.floor(scrollX) % span) + span) % span;
      for (let x = offset - span; x < VIRTUAL_W + span; x += span) {
        this._px(ctx, x + 10, GROUND_Y + 13, 6, 3, 'rgba(11, 18, 27, 0.85)');
        this._px(ctx, x + 12, GROUND_Y + 11, 2, 3, theme.accentColor || '#52b788');
        this._px(ctx, x + 42, GROUND_Y + 15, 8, 2, 'rgba(11, 18, 27, 0.75)');
      }
    }

    _drawTiledImage(ctx, img, scrollX, y) {
      const w = img.width || VIRTUAL_W;
      const offset = -((Math.floor(scrollX) % w) + w) % w;
      for (let x = offset - w; x < VIRTUAL_W + w; x += w) {
        ctx.drawImage(img, x, y);
      }
    }

    _drawBoundaryPost(ctx, sx, groundY, theme) {
      if (sx < -24 || sx > VIRTUAL_W + 24) return;
      this._px(ctx, sx - 2, groundY - 22, 4, 24, '#3c3028');
      this._px(ctx, sx - 5, groundY - 20, 10, 3, '#524135');
      this._px(ctx, sx - 1, groundY - 24, 2, 2, theme.accentColor || '#d4a853');
    }

    _isObjectAvailable(obj, st, currentTotalDays) {
      if (obj.oneTime && st && st.depleted) return false;
      if (!obj.oneTime && obj.cooldownDays > 0 && st && typeof st.lastInteractedDay === 'number') {
        if (currentTotalDays - st.lastInteractedDay < obj.cooldownDays) return false;
      }
      return true;
    }

    _drawObject(ctx, obj, sx, groundY, available, time) {
      const px = (x, y, w, h, c) => this._px(ctx, x, y, w, h, c);
      const bob = Math.sin(time * 3.0 + obj.x * 0.05) > 0.35 ? -1 : 0;

      if (obj.type === 'herb') {
        if (!available) {
          // Cut stem during cooldown
          px(sx - 3, groundY - 2, 6, 3, '#224036');
          px(sx - 1, groundY - 4, 2, 2, '#345e50');
          return;
        }
        // Luminous Xianxia spirit herb
        ctx.save();
        ctx.globalAlpha = 0.25 + 0.15 * Math.sin(time * 3.5);
        ctx.fillStyle = '#7ae5d5';
        ctx.fillRect(sx - 8, groundY - 14, 16, 14);
        ctx.restore();
        px(sx - 1, groundY - 8, 2, 9, '#399e75');
        px(sx - 5, groundY - 7, 4, 3, '#52d69f');
        px(sx + 1, groundY - 7, 4, 3, '#52d69f');
        px(sx - 3, groundY - 12 + bob, 6, 4, '#a6ffe5');
        px(sx - 1, groundY - 13 + bob, 2, 2, '#ffffff');
      } else if (obj.type === 'chest') {
        px(sx - 8, groundY - 9, 16, 10, available ? '#6e4a2b' : '#433224');
        px(sx - 9, groundY - 11, 18, 4, available ? '#8c6038' : '#35271d');
        px(sx - 8, groundY - 6, 16, 1, '#d4a853');
        px(sx - 2, groundY - 8, 4, 4, available ? '#ffd166' : '#6c7a89');
        if (available && Math.sin(time * 4.5) > 0.4) {
          px(sx + 5, groundY - 14, 2, 2, '#fff5c0');
        }
      } else if (obj.type === 'ruin') {
        px(sx - 9, groundY - 3, 18, 4, '#364657');
        px(sx - 6, groundY - 23, 12, 20, '#4a5d70');
        px(sx - 5, groundY - 25, 10, 3, '#5e748a');
        px(sx - 3, groundY - 19, 6, 12, '#2d3b48');
        if (available) {
          const glow = 0.45 + 0.45 * Math.sin(time * 2.8);
          ctx.fillStyle = `rgba(122, 229, 213, ${glow.toFixed(2)})`;
          ctx.fillRect(sx - 2, groundY - 17, 4, 2);
          ctx.fillRect(sx - 1, groundY - 13, 2, 4);
        }
      } else if (obj.type === 'monster') {
        if (!available) {
          // Beast retreated (faint track marks)
          px(sx - 5, groundY, 3, 1, 'rgba(0,0,0,0.35)');
          px(sx + 2, groundY + 1, 3, 1, 'rgba(0,0,0,0.35)');
          return;
        }
        // Prowling pixel spirit beast silhouette
        const breathe = Math.sin(time * 4.2) > 0.2 ? -1 : 0;
        ctx.save();
        ctx.globalAlpha = 0.2;
        ctx.fillStyle = '#e05a47';
        ctx.fillRect(sx - 13, groundY - 18, 26, 19);
        ctx.restore();
        px(sx - 10, groundY - 10 + breathe, 18, 8, '#3d3347');
        px(sx - 12, groundY - 14 + breathe, 8, 7, '#4c4059'); // head
        px(sx - 12, groundY - 17 + breathe, 2, 3, '#5e4f6e'); // ears
        px(sx - 7, groundY - 17 + breathe, 2, 3, '#5e4f6e');
        px(sx - 11, groundY - 12 + breathe, 2, 2, '#ff6b57'); // glowing eyes
        px(sx - 9, groundY - 2, 3, 3, '#2a2233');
        px(sx + 4, groundY - 2, 3, 3, '#2a2233');
        px(sx + 8, groundY - 12 + bob, 4, 3, '#5e4f6e'); // tail
      }
    }

    _drawInteractPrompt(ctx, sx, y, available, time) {
      const floatY = Math.round(Math.sin(time * 4.5) * 1.5);
      const py = y + floatY;
      this._px(ctx, sx - 8, py - 5, 16, 10, 'rgba(11, 16, 23, 0.9)');
      this._px(ctx, sx - 8, py - 5, 16, 1, available ? '#ffd166' : '#768494');
      this._px(ctx, sx - 8, py + 4, 16, 1, available ? '#ffd166' : '#768494');
      this._px(ctx, sx - 8, py - 5, 1, 10, available ? '#ffd166' : '#768494');
      this._px(ctx, sx + 7, py - 5, 1, 10, available ? '#ffd166' : '#768494');
      // Crisp pixel 'E' (or '-' when unavailable)
      if (available) {
        this._px(ctx, sx - 2, py - 3, 1, 6, '#ffe58f');
        this._px(ctx, sx - 1, py - 3, 4, 1, '#ffe58f');
        this._px(ctx, sx - 1, py, 3, 1, '#ffe58f');
        this._px(ctx, sx - 1, py + 2, 4, 1, '#ffe58f');
      } else {
        this._px(ctx, sx - 3, py, 6, 1, '#9aa5b1');
      }
    }
  }

  IC.ExplorationRenderer = ExplorationRenderer;
})(window);
