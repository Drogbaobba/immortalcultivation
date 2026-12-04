/**
 * PixelRenderer: 2D pixel-art Oriental Xianxia scene renderer (320x180 crisp virtual resolution).
 * Connects CultivatorSprite's 5-state pose machine (idle, meditate, body_train, martial_train, comprehend)
 * to cultivation events while staying 100% independent of game time and growth math.
 */
(function (global) {
  'use strict';

  const IC = (global.IC = global.IC || {});

  const VIRTUAL_W = 320;
  const VIRTUAL_H = 180;
  const VALID_STATES = [
    'idle',
    'meditate',
    'body_train',
    'martial_train',
    'comprehend',
    'explore_idle',
    'walk',
    'interact'
  ];

  /**
   * Independent cultivator sprite actor with modular pose handlers (replaceable by sprite sheets later).
   * Preserves existing v0.1/v0.2 sanctuary poses and adds facing + explore_idle/walk/interact poses for v0.3 exploration.
   */
  class CultivatorSprite {
    constructor(x, y) {
      this.x = x;
      this.y = y;
      this.worldX = x;
      this.facing = 1; // 1 = right, -1 = left
      this.state = 'idle';
      this.animTime = 0;

      // Modular pose renderer table for easy future sprite-sheet replacement
      this._poseRenderers = {
        idle: this._renderIdlePose.bind(this),
        meditate: this._renderMeditatePose.bind(this),
        body_train: this._renderBodyTrainPose.bind(this),
        martial_train: this._renderMartialTrainPose.bind(this),
        comprehend: this._renderComprehendPose.bind(this),
        explore_idle: this._renderExploreIdlePose.bind(this),
        walk: this._renderWalkPose.bind(this),
        interact: this._renderInteractPose.bind(this)
      };
    }

    setPosition(x, y) {
      this.x = x;
      this.y = y;
    }

    setFacing(dir) {
      this.facing = dir === -1 ? -1 : 1;
    }

    setState(nextState) {
      const normalized = VALID_STATES.includes(nextState) ? nextState : 'idle';
      if (this.state !== normalized) {
        this.state = normalized;
        this.animTime = 0;
      }
    }

    getState() {
      return this.state;
    }

    update(dt, isAutoActive) {
      const rate = this.state === 'meditate' && isAutoActive ? 1.45 : 1.0;
      this.animTime += dt * rate;
    }

    render(ctx, profile) {
      const renderer = this._poseRenderers[this.state] || this._poseRenderers.idle;
      renderer(ctx, profile);
    }

    _px(ctx, x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
    }

    // ---------- Shared Seated Base (used by idle, meditate, comprehend) ----------

    _drawSeatedBase(ctx, cx, baseY, auraColor, auraSecondary, sway, breath, options = {}) {
      const px = (x, y, w, h, c) => this._px(ctx, x, y, w, h, c);
      const handLift = options.handLift || 0;

      // Crossed lotus legs & lower Taoist robe
      px(cx - 14, baseY - 4, 28, 5, '#1d3142');
      px(cx - 12, baseY - 6, 24, 5, '#253e54');
      px(cx - 10, baseY - 7, 20, 3, '#2f4d66');
      px(cx - 12, baseY - 4, 8, 2, '#355670');
      px(cx + 4, baseY - 4, 8, 2, '#355670');
      px(cx - 5, baseY - 2, 10, 2, '#182836');
      px(cx - 8, baseY, 16, 1, '#cfc5ad');

      // Flowing sash ribbons
      px(cx - 16 + sway, baseY - 1, 4, 2, auraColor);
      px(cx - 17 + sway, baseY + 1, 3, 2, auraSecondary);
      px(cx + 12 - sway, baseY - 1, 4, 2, auraColor);
      px(cx + 14 - sway, baseY + 1, 3, 2, auraSecondary);

      // Torso, sleeves, overlapping ivory collar, waist sash
      const ty = baseY - 21 + breath;
      px(cx - 11, ty + 4, 4, 10, '#213649');
      px(cx + 7, ty + 4, 4, 10, '#213649');
      px(cx - 12, ty + 8, 3, 6, '#2a455c');
      px(cx + 9, ty + 8, 3, 6, '#2a455c');
      px(cx - 12, ty + 13, 4, 1, '#cfc5ad');
      px(cx + 8, ty + 13, 4, 1, '#cfc5ad');

      px(cx - 8, ty + 1, 16, 14, '#2a465e');
      px(cx - 9, ty + 3, 18, 11, '#233b50');
      px(cx - 7, ty + 1, 14, 2, '#365874');
      px(cx - 3, ty + 1, 6, 8, '#e5dcc6');
      px(cx - 2, ty + 4, 4, 6, '#cdc2a8');
      px(cx - 1, ty + 2, 2, 2, '#d8b45c');

      px(cx - 8, ty + 11, 16, 3, '#b88e3f');
      px(cx - 7, ty + 11, 14, 1, '#e3be6d');
      px(cx - 2, ty + 11, 4, 3, auraColor);
      px(cx - 1, ty + 12, 2, 1, auraSecondary);

      // Folded hands
      const handY = ty + 10 + handLift;
      px(cx - 5, handY, 10, 3, '#ecc8a6');
      px(cx - 4, handY + 2, 8, 1, '#d3ab87');

      // Head, hair, topknot & hairpin
      const hy = ty - 10;
      this._drawHead(ctx, cx, hy, sway, auraSecondary, Boolean(options.eyesOpen));

      return { ty, hy, handY };
    }

    _drawHead(ctx, cx, hy, sway, auraSecondary, eyesOpen) {
      const px = (x, y, w, h, c) => this._px(ctx, x, y, w, h, c);
      px(cx - 6, hy + 2, 12, 9, '#12161f');
      px(cx - 7 + sway, hy + 8, 2, 7, '#141924');
      px(cx + 5 - sway, hy + 8, 2, 7, '#141924');

      px(cx - 4, hy + 1, 8, 9, '#efd0b1');
      px(cx - 5, hy + 2, 10, 7, '#efd0b1');
      px(cx - 4, hy + 8, 8, 1, '#dcb795');

      if (eyesOpen) {
        px(cx - 3, hy + 4, 2, 2, '#1f1816');
        px(cx + 1, hy + 4, 2, 2, '#1f1816');
        px(cx - 3, hy + 4, 1, 1, '#f7f3ea');
        px(cx + 1, hy + 4, 1, 1, '#f7f3ea');
      } else {
        px(cx - 3, hy + 5, 2, 1, '#2b201d');
        px(cx + 1, hy + 5, 2, 1, '#2b201d');
      }
      px(cx - 1, hy + 7, 2, 1, '#c9997b');

      px(cx - 5, hy - 1, 10, 4, '#141821');
      px(cx - 5, hy + 2, 1, 5, '#141821');
      px(cx + 4, hy + 2, 1, 5, '#141821');
      px(cx - 3, hy - 5, 6, 4, '#141821');
      px(cx - 2, hy - 4, 4, 2, '#283042');
      px(cx - 3, hy - 2, 6, 1, '#d8b45c');
      px(cx - 6, hy - 4, 12, 1, '#e6c56e');
      px(cx - 6, hy - 4, 2, 1, auraSecondary);
      px(cx + 4, hy - 4, 2, 1, auraSecondary);
    }

    _drawAura(ctx, cx, baseY, auraColor, auraSecondary, auraTier, pulse, intensity = 1.0) {
      const tierBoost = Math.min(0.24, auraTier * 0.03);
      ctx.save();
      ctx.globalAlpha = (0.12 + pulse * 0.09 + tierBoost) * intensity;
      ctx.fillStyle = auraColor;
      ctx.fillRect(cx - 26, baseY - 2, 52, 6);
      ctx.globalAlpha = (0.18 + pulse * 0.1 + tierBoost) * intensity;
      ctx.fillStyle = auraSecondary;
      ctx.fillRect(cx - 18, baseY - 1, 36, 4);

      ctx.globalAlpha = (0.07 + pulse * 0.05 + tierBoost) * intensity;
      ctx.fillStyle = auraColor;
      ctx.fillRect(cx - 18, baseY - 36, 36, 38);
      ctx.globalAlpha = (0.09 + pulse * 0.06) * intensity;
      ctx.fillStyle = auraSecondary;
      ctx.fillRect(cx - 12, baseY - 32, 24, 30);
      ctx.restore();
    }

    // ---------- Pose 1: IDLE ----------

    _renderIdlePose(ctx, profile) {
      const cx = Math.floor(this.x);
      const baseY = Math.floor(this.y);
      const breath = Math.sin(this.animTime * 1.2) > 0.5 ? -1 : 0;
      const swayRaw = Math.sin(this.animTime * 1.1);
      const sway = swayRaw > 0.55 ? 1 : swayRaw < -0.55 ? -1 : 0;
      const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 1.2);
      const blink = Math.sin(this.animTime * 0.7) > 0.92;

      this._drawAura(ctx, cx, baseY, profile.auraColor, profile.auraSecondary, profile.auraTier, pulse, 0.6);
      this._drawSeatedBase(ctx, cx, baseY, profile.auraColor, profile.auraSecondary, sway, breath, {
        eyesOpen: !blink
      });
    }

    // ---------- Pose 2: MEDITATE (v0.1 signature meditation animation preserved) ----------

    _renderMeditatePose(ctx, profile) {
      const cx = Math.floor(this.x);
      const baseY = Math.floor(this.y);
      const breathWave = Math.sin(this.animTime * 1.9);
      const breath = breathWave > 0.35 ? -1 : 0;
      const handLift = breathWave > 0.55 ? -1 : 0;
      const qiPulse = 0.5 + 0.5 * Math.sin(this.animTime * 1.9 - 0.5);
      const swayRaw = Math.sin(this.animTime * 1.6);
      const sway = swayRaw > 0.45 ? 1 : swayRaw < -0.45 ? -1 : 0;

      this._drawAura(
        ctx,
        cx,
        baseY,
        profile.auraColor,
        profile.auraSecondary,
        profile.auraTier,
        qiPulse,
        profile.isAutoActive ? 1.2 : 1.0
      );

      // Rhythmic expanding meditation Qi ripple
      const ripplePhase = (this.animTime * 0.42) % 1;
      const rippleRadius = Math.round(14 + ripplePhase * 18);
      const rippleAlpha = (1 - ripplePhase) * (profile.isAutoActive ? 0.48 : 0.32);
      ctx.save();
      ctx.globalAlpha = Number(rippleAlpha.toFixed(2));
      ctx.fillStyle = profile.auraSecondary;
      ctx.fillRect(cx - rippleRadius, baseY + 1, rippleRadius * 2, 1);
      ctx.restore();

      const { handY } = this._drawSeatedBase(
        ctx,
        cx,
        baseY,
        profile.auraColor,
        profile.auraSecondary,
        sway,
        breath,
        { handLift, eyesOpen: false }
      );

      // Danjeon Qi core glow between folded hands
      ctx.save();
      ctx.globalAlpha = Number((0.28 + qiPulse * 0.45).toFixed(2));
      ctx.fillStyle = profile.auraColor;
      ctx.fillRect(cx - 4, handY - 2, 8, 4);
      ctx.globalAlpha = Number((0.45 + qiPulse * 0.5).toFixed(2));
      ctx.fillStyle = profile.auraSecondary;
      ctx.fillRect(cx - 2, handY - 1, 4, 2);
      ctx.restore();
    }

    // ---------- Pose 3: BODY_TRAIN (temporary placeholder animation, replaceable) ----------

    _renderBodyTrainPose(ctx, profile) {
      const cx = Math.floor(this.x);
      const baseY = Math.floor(this.y);
      const px = (x, y, w, h, c) => this._px(ctx, x, y, w, h, c);
      const cycle = Math.sin(this.animTime * 6.5);
      const squat = cycle > 0.15 ? 1 : -1;
      const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 6.5);
      const sway = cycle > 0 ? 1 : -1;

      // Golden body-tempering aura
      this._drawAura(ctx, cx, baseY, '#e5a344', '#ffe099', profile.auraTier + 1, pulse, 1.05);

      // Horse-stance / standing physical tempering base
      px(cx - 11, baseY - 6, 6, 7, '#1d3142');
      px(cx + 5, baseY - 6, 6, 7, '#1d3142');
      px(cx - 12, baseY, 7, 2, '#141c24');
      px(cx + 5, baseY, 7, 2, '#141c24');
      px(cx - 8, baseY - 10 + squat, 16, 6, '#243c52');

      // Energized torso & flexed punching/tempering arms
      const ty = baseY - 23 + squat;
      px(cx - 8, ty, 16, 14, '#2a465e');
      px(cx - 3, ty, 6, 8, '#e5dcc6');
      px(cx - 8, ty + 11, 16, 3, '#c99b42');

      // Alternating arm thrust
      const leftOut = cycle > 0 ? 4 : 0;
      const rightOut = cycle <= 0 ? 4 : 0;
      px(cx - 13 - leftOut, ty + 4, 6 + leftOut, 4, '#243c52');
      px(cx - 15 - leftOut, ty + 4, 3, 4, '#efd0b1');
      px(cx + 7, ty + 4, 6 + rightOut, 4, '#243c52');
      px(cx + 12 + rightOut, ty + 4, 3, 4, '#efd0b1');

      // Head with focused open eyes
      this._drawHead(ctx, cx, ty - 10, sway, '#ffe099', true);

      // Kinetic body-tempering sparks
      ctx.save();
      ctx.globalAlpha = Number((0.45 + pulse * 0.45).toFixed(2));
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(cx - 18 - leftOut, ty + 2, 2, 2);
      ctx.fillRect(cx + 16 + rightOut, ty + 2, 2, 2);
      ctx.fillRect(cx - 12, ty - 6, 2, 2);
      ctx.fillRect(cx + 11, ty - 6, 2, 2);
      ctx.restore();
    }

    // ---------- Pose 4: MARTIAL_TRAIN (temporary sword/form practice, replaceable) ----------

    _renderMartialTrainPose(ctx, profile) {
      const cx = Math.floor(this.x);
      const baseY = Math.floor(this.y);
      const px = (x, y, w, h, c) => this._px(ctx, x, y, w, h, c);
      const phase = (this.animTime * 2.4) % 1;
      const swing = Math.sin(phase * Math.PI * 2);
      const shiftX = Math.round(swing * 3);
      const liftY = phase > 0.35 && phase < 0.7 ? -1 : 0;

      this._drawAura(ctx, cx + shiftX, baseY, '#7dd3fc', '#e0f2fe', profile.auraTier + 1, Math.abs(swing), 0.95);

      // Dynamic martial stance legs
      px(cx - 10 + shiftX, baseY - 7, 6, 8, '#1d3142');
      px(cx + 5 + shiftX, baseY - 7, 6, 8, '#1d3142');
      px(cx - 11 + shiftX, baseY, 6, 2, '#141c24');
      px(cx + 6 + shiftX, baseY, 6, 2, '#141c24');

      // Torso & flowing martial sleeves
      const ty = baseY - 23 + liftY;
      px(cx - 8 + shiftX, ty, 16, 14, '#2a465e');
      px(cx - 3 + shiftX, ty, 6, 8, '#e5dcc6');
      px(cx - 8 + shiftX, ty + 11, 16, 3, '#b88e3f');
      px(cx - 13 + shiftX, ty + 4, 5, 6, '#213649');
      px(cx + 8 + shiftX, ty + 3, 6, 5, '#213649');

      // Sword-hand & glowing practice blade arc
      const bladeX = cx + 13 + shiftX;
      const bladeY = ty + 3 + Math.round(swing * 4);
      px(bladeX, bladeY, 3, 3, '#efd0b1');
      // Blade
      px(bladeX + 2, bladeY - 8, 2, 11, '#dbeafe');
      px(bladeX + 2, bladeY - 10, 1, 3, '#ffffff');
      px(bladeX + 1, bladeY + 2, 4, 1, '#d8b45c');

      // Silver-cyan sword-qi slash trail
      ctx.save();
      ctx.globalAlpha = Number((0.25 + Math.abs(swing) * 0.55).toFixed(2));
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(bladeX + 4, bladeY - 11, 6, 2);
      ctx.fillRect(bladeX + 7, bladeY - 8, 4, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bladeX + 5, bladeY - 10, 3, 1);
      ctx.restore();

      this._drawHead(ctx, cx + shiftX, ty - 10, swing > 0 ? 1 : -1, profile.auraSecondary, true);
    }

    // ---------- Pose 5: COMPREHEND (temporary enlightenment posture, replaceable) ----------

    _renderComprehendPose(ctx, profile) {
      const cx = Math.floor(this.x);
      const baseY = Math.floor(this.y);
      const slowWave = Math.sin(this.animTime * 1.4);
      const breath = slowWave > 0.4 ? -1 : 0;
      const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 2.2);
      const sway = slowWave > 0.6 ? 1 : slowWave < -0.6 ? -1 : 0;

      // Serene jade-celestial enlightenment halo behind crown
      this._drawAura(ctx, cx, baseY, '#5fd3bc', '#c8fff3', profile.auraTier + 1, pulse, 1.1);

      const { hy } = this._drawSeatedBase(ctx, cx, baseY, '#5fd3bc', '#c8fff3', sway, breath, {
        handLift: breath,
        eyesOpen: false
      });

      // Enlightenment halo ring above head & subtle third-eye brow glint
      ctx.save();
      ctx.globalAlpha = Number((0.35 + pulse * 0.45).toFixed(2));
      ctx.fillStyle = '#8ef5e0';
      ctx.fillRect(cx - 9, hy - 10, 18, 1);
      ctx.fillRect(cx - 11, hy - 9, 2, 3);
      ctx.fillRect(cx + 9, hy - 9, 2, 3);
      ctx.fillRect(cx - 9, hy - 6, 18, 1);

      // Brow comprehension spark
      ctx.globalAlpha = Number((0.55 + pulse * 0.4).toFixed(2));
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 1, hy + 3, 2, 1);
      ctx.restore();
    }

    // ---------- Exploration Poses (v0.3: Standing / Walk / Interact with Left-Right Facing) ----------

    _drawStandingCultivator(ctx, cx, baseY, profile, legOffset, bodyBob, armSwing, leanX = 0) {
      const px = (x, y, w, h, c) => this._px(ctx, x, y, w, h, c);
      const dir = this.facing === -1 ? -1 : 1;

      // Subtle elemental foot aura
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = profile.auraColor || '#5fd3bc';
      ctx.fillRect(cx - 10, baseY - 2, 20, 4);
      ctx.restore();

      // Boots & walking legs
      px(cx - 5 - legOffset, baseY - 6, 4, 6, '#1a2b3a');
      px(cx + 1 + legOffset, baseY - 6, 4, 6, '#1a2b3a');
      px(cx - 6 - legOffset, baseY - 1, 5, 2, '#111820');
      px(cx + 1 + legOffset, baseY - 1, 5, 2, '#111820');

      // Lower Taoist robe hem
      const ty = baseY - 22 + bodyBob;
      px(cx - 7 + leanX, ty + 11, 14, 7, '#22384c');
      px(cx - 5 + leanX, ty + 12, 10, 5, '#2b4760');
      px(cx - 6 + leanX, ty + 17, 12, 1, '#cfc5ad');

      // Torso & inner ivory collar
      px(cx - 6 + leanX, ty + 1, 12, 12, '#2a465e');
      px(cx - 2 + leanX + dir, ty + 1, 4, 7, '#e5dcc6');
      px(cx - 6 + leanX, ty + 10, 12, 2, '#c99b42');
      px(cx - 1 + leanX + dir, ty + 10, 3, 2, profile.auraColor || '#5fd3bc');

      // Sleeves swinging gently while walking
      px(cx - 9 + leanX - armSwing, ty + 3, 3, 8, '#213649');
      px(cx + 6 + leanX + armSwing, ty + 3, 3, 8, '#213649');
      px(cx - 9 + leanX - armSwing, ty + 10, 3, 2, '#efd0b1');
      px(cx + 6 + leanX + armSwing, ty + 10, 3, 2, '#efd0b1');

      // Head oriented slightly toward facing direction
      const hy = ty - 9;
      px(cx - 5 + leanX, hy + 1, 10, 8, '#efd0b1');
      px(cx - 5 + leanX, hy - 1, 10, 4, '#141821');
      // Back hair trailing opposite to facing direction
      px(cx - dir * 5 + leanX - 1, hy + 2, 3, 10, '#141821');
      // Topknot & jade hairpin
      px(cx - 2 + leanX, hy - 5, 5, 4, '#141821');
      px(cx - 4 + leanX, hy - 3, 9, 1, '#e6c56e');
      // Eyes shifted slightly toward facing
      px(cx - 2 + leanX + dir * 2, hy + 4, 1, 2, '#1f1816');
      px(cx + 1 + leanX + dir * 2, hy + 4, 1, 2, '#1f1816');
    }

    _renderExploreIdlePose(ctx, profile) {
      const cx = Math.floor(this.x);
      const baseY = Math.floor(this.y);
      const breath = Math.sin(this.animTime * 1.8) > 0.45 ? -1 : 0;
      this._drawStandingCultivator(ctx, cx, baseY, profile, 0, breath, 0, 0);
    }

    _renderWalkPose(ctx, profile) {
      const cx = Math.floor(this.x);
      const baseY = Math.floor(this.y);
      const stepPhase = Math.floor(this.animTime * 9) % 4; // 4-frame crisp walk cycle
      const legPattern = [2, 0, -2, 0];
      const bobPattern = [-1, 0, -1, 0];
      const armPattern = [1, 0, -1, 0];
      this._drawStandingCultivator(
        ctx,
        cx,
        baseY,
        profile,
        legPattern[stepPhase],
        bobPattern[stepPhase],
        armPattern[stepPhase],
        0
      );
    }

    _renderInteractPose(ctx, profile) {
      const cx = Math.floor(this.x);
      const baseY = Math.floor(this.y);
      const dir = this.facing === -1 ? -1 : 1;
      const lean = dir * 2;
      this._drawStandingCultivator(ctx, cx, baseY, profile, 0, 1, dir * 2, lean);
      // Small gathering/inspection sparkle
      ctx.save();
      ctx.globalAlpha = 0.65;
      ctx.fillStyle = profile.auraSecondary || '#a4f3e2';
      ctx.fillRect(cx + dir * 12, baseY - 14, 3, 3);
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

      this.auraColor = '#5fd3bc';
      this.auraSecondary = '#a4f3e2';
      this.auraTier = 0;
      this.showCultivator = true;
      this.isAutoActive = false;

      this.daisCenterX = 160;
      this.daisTopY = 128;
      this.cultivator = new CultivatorSprite(this.daisCenterX, this.daisTopY - 2);

      // Scene mode: 'sanctuary' (existing cultivation scene preserved 100%) | 'exploration'
      this.sceneMode = 'sanctuary';
      this.explorationRenderer = IC.ExplorationRenderer ? new IC.ExplorationRenderer() : null;
      this.explorationProvider = null; // () => ({ zone, player, objectStates, currentTotalDays, nearbyObjectId, parallaxConfig })
      this.frameHook = null; // (dt) => void for decoupled exploration movement

      // Independent visual animation timer (never affects game logic)
      this._animHoldTimer = 0;
      this._animReturnState = 'idle';

      // Transient visual effect
      this.activeEffect = null;
      this.effectTimer = 0;
      this.effectDuration = 0;

      this.stars = this._createStars(38);
      this.clouds = this._createClouds(6);
      this.qiParticles = this._createQiParticles(26);
      this.fireflies = this._createFireflies(8);
    }

    setSceneMode(mode) {
      const next = mode === 'exploration' ? 'exploration' : 'sanctuary';
      this.sceneMode = next;
      if (next === 'sanctuary') {
        this.cultivator.setPosition(this.daisCenterX, this.daisTopY - 2);
        this.cultivator.setFacing(1);
        const cur = this.cultivator.getState();
        if (cur === 'explore_idle' || cur === 'walk' || cur === 'interact') {
          this.cultivator.setState(this.isAutoActive ? 'meditate' : 'idle');
        }
      } else {
        this._animHoldTimer = 0;
        this.cultivator.setState('explore_idle');
      }
    }

    setExplorationProvider(providerFn) {
      this.explorationProvider = providerFn;
    }

    setFrameHook(hookFn) {
      this.frameHook = hookFn;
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

    /**
     * Connect cultivation system animation signals to CultivatorSprite.
     * Visual-only: never alters game time, period, or growth calculation.
     */
    setActivityAnimation({ state = 'idle', mode = 'oneshot', durationMs = 1800, returnTo = 'idle' } = {}) {
      if (mode === 'reset') {
        this._animHoldTimer = 0;
        this._animReturnState = 'idle';
        this.cultivator.setState('idle');
        return;
      }

      if (mode === 'sustain') {
        this._animHoldTimer = 0;
        this._animReturnState = state;
        this.cultivator.setState(state);
        return;
      }

      // 'oneshot': play chosen cultivation pose, then automatically return to idle (or sustained state)
      this.cultivator.setState(state);
      this._animHoldTimer = Math.max(0.4, durationMs / 1000);
      this._animReturnState = returnTo || 'idle';
    }

    getCultivatorState() {
      return this.cultivator.getState();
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

      if (typeof this.frameHook === 'function') {
        this.frameHook(dt);
      }

      if (this._animHoldTimer > 0) {
        this._animHoldTimer = Math.max(0, this._animHoldTimer - dt);
        if (this._animHoldTimer === 0) {
          this.cultivator.setState(this._animReturnState || (this.sceneMode === 'exploration' ? 'explore_idle' : 'idle'));
        }
      }

      if (this.sceneMode === 'exploration' && typeof this.explorationProvider === 'function') {
        const expData = this.explorationProvider();
        if (expData && expData.player) {
          this.cultivator.worldX = expData.player.worldX;
          this.cultivator.setFacing(expData.player.facing);
          if (this._animHoldTimer === 0) {
            this.cultivator.setState(expData.isMoving ? 'walk' : 'explore_idle');
          }
        }
      }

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
        this.activeEffect === 'meditation' ||
        this.activeEffect === 'major_breakthrough' ||
        this.cultivator.getState() === 'meditate'
          ? 1.7
          : 1.0;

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

      // Delegate to ExplorationRenderer when in exploration field mode; preserve sanctuary path 100%
      if (this.sceneMode === 'exploration' && this.explorationRenderer && typeof this.explorationProvider === 'function') {
        const expData = this.explorationProvider();
        if (expData && expData.zone) {
          this.explorationRenderer.render(ctx, {
            ...expData,
            cultivator: this.cultivator,
            visualProfile: {
              auraColor: this.auraColor,
              auraSecondary: this.auraSecondary,
              auraTier: this.auraTier,
              isAutoActive: false
            },
            time: this.time
          });
          return;
        }
      }

      const skyBands = [
        { y: 0, h: 22, color: '#08101c' },
        { y: 22, h: 22, color: '#0d192b' },
        { y: 44, h: 22, color: '#13243b' },
        { y: 66, h: 22, color: '#1a314c' },
        { y: 88, h: 24, color: '#213d59' },
        { y: 112, h: 68, color: '#182b3f' }
      ];
      skyBands.forEach((b) => this._px(0, b.y, VIRTUAL_W, b.h, b.color));

      this.stars.forEach((s) => {
        const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(this.time * s.speed + s.phase));
        ctx.fillStyle = `rgba(235, 240, 255, ${twinkle.toFixed(2)})`;
        ctx.fillRect(s.x, s.y, s.size, s.size);
      });

      this._drawMoon(192, 26);

      this._drawMountainLayer(
        [
          [0, 98], [24, 74], [44, 84], [72, 60], [102, 80], [132, 56],
          [164, 78], [198, 54], [228, 78], [262, 62], [292, 76], [320, 68]
        ],
        '#112032',
        132
      );

      this._drawDistantPavilion(128, 50);

      this.clouds.forEach((c) => {
        ctx.fillStyle = `rgba(182, 212, 232, ${c.alpha.toFixed(2)})`;
        ctx.fillRect(Math.floor(c.x), Math.floor(c.y), c.w, c.h);
        ctx.fillRect(Math.floor(c.x + 6), Math.floor(c.y - 2), Math.max(8, c.w - 14), 2);
      });

      this._drawMountainLayer(
        [
          [0, 110], [32, 86], [68, 100], [108, 78], [148, 104],
          [184, 90], [226, 106], [272, 80], [320, 96]
        ],
        '#16293d',
        142
      );

      ctx.fillStyle = 'rgba(130, 185, 200, 0.12)';
      ctx.fillRect(0, 102, VIRTUAL_W, 18);
      ctx.fillStyle = 'rgba(130, 185, 200, 0.08)';
      ctx.fillRect(0, 95, VIRTUAL_W, 7);

      this._drawTerrace();
      this._drawHermitHut(44, 90);
      this._drawPineTree(206, 72);
      this._drawStoneLantern(108, 114);
      this._drawMeditationMat(this.daisCenterX, this.daisTopY);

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
      } else if (this.activeEffect === 'martial_train') {
        ctx.globalAlpha = 0.65 * (1 - progress);
        ctx.fillStyle = '#7dd3fc';
        const arc = Math.round(12 + progress * 24);
        ctx.fillRect(cx - arc, cy - 14, arc * 2, 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx + Math.round(arc * 0.4), cy - 20, 2, 14);
      } else if (this.activeEffect === 'comprehend') {
        const ringR = Math.round(10 + progress * 34);
        ctx.globalAlpha = 0.5 * (1 - progress);
        ctx.fillStyle = '#8ef5e0';
        ctx.fillRect(cx - ringR, cy - 24, ringR * 2, 1);
        ctx.globalAlpha = 0.22 * fade;
        ctx.fillRect(cx - 16, cy - 30, 32, 42);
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
      this._px(0, 120, VIRTUAL_W, 60, '#101b27');
      this._px(8, 117, 304, 5, '#192938');
      this._px(20, 115, 280, 4, '#223648');

      this._px(54, 122, 212, 22, '#1b2c3b');
      this._px(66, 124, 188, 18, '#23384a');

      for (let tx = 70; tx < 250; tx += 18) {
        this._px(tx, 124, 1, 18, '#182735');
      }
      this._px(66, 133, 188, 1, '#182735');

      const grassCoords = [18, 34, 48, 66, 250, 268, 286, 298];
      grassCoords.forEach((gx) => {
        this._px(gx, 116, 5, 2, '#244a42');
        this._px(gx + 1, 114, 2, 2, '#2e6357');
      });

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
      this._px(cx - 28, y + 5, 56, 4, '#14222d');
      this._px(cx - 25, y + 2, 50, 4, '#1f3342');
      this._px(cx - 22, y, 44, 3, '#2d495c');
      this._px(cx - 17, y - 2, 34, 4, '#36586b');
      this._px(cx - 15, y - 2, 30, 1, '#49738a');
      this._px(cx - 21, y + 2, 42, 1, '#9d7d42');
    }

    _drawQiParticles(cx, baseY) {
      const ctx = this.ctx;
      const activeScale = this.cultivator.getState() === 'idle' ? 0.55 : 0.88;
      this.qiParticles.forEach((p) => {
        const progress = p.yOffset / p.maxY;
        const alpha = progress < 0.2 ? progress / 0.2 : Math.max(0, 1 - (progress - 0.2) / 0.8);
        const radius = p.radius * (1 - progress * 0.4);
        const px = cx + Math.cos(p.angle) * radius;
        const py = baseY - p.yOffset;

        ctx.save();
        ctx.globalAlpha = Number((alpha * activeScale).toFixed(2));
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
