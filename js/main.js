/**
 * Entry point for 선도록 (Immortal Cultivation).
 */
(function (global) {
  'use strict';

  document.addEventListener('DOMContentLoaded', () => {
    const game = new global.IC.Game();
    global.__IMMORTAL_CULTIVATION__ = game;
    game.start();
  });
})(window);
