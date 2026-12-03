/**
 * Game: top-level application facade wiring GameManager, PixelRenderer, and UIManager together.
 */
(function (global) {
  'use strict';

  const IC = (global.IC = global.IC || {});

  class Game {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.manager = new IC.GameManager();
      this.renderer = new IC.PixelRenderer(this.canvas);
      this.ui = new IC.UIManager(this.manager, this.renderer);
    }

    async start() {
      this.renderer.start();
      try {
        await this.manager.init();
      } catch (err) {
        console.error('[Game] Initialization error:', err);
        this.ui.showToast('게임 초기화 중 오류가 발생했습니다.');
      }
    }
  }

  IC.Game = Game;
})(window);
