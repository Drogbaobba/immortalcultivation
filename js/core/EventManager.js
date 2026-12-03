/**
 * Lightweight Pub/Sub EventManager to decouple game logic from UI & Canvas rendering.
 */
(function (global) {
  'use strict';

  const IC = (global.IC = global.IC || {});

  class EventManager {
    constructor() {
      this._listeners = new Map();
    }

    on(eventName, handler) {
      if (!this._listeners.has(eventName)) {
        this._listeners.set(eventName, new Set());
      }
      this._listeners.get(eventName).add(handler);
      return () => this.off(eventName, handler);
    }

    once(eventName, handler) {
      const wrapper = (payload) => {
        this.off(eventName, wrapper);
        handler(payload);
      };
      return this.on(eventName, wrapper);
    }

    off(eventName, handler) {
      const set = this._listeners.get(eventName);
      if (set) {
        set.delete(handler);
      }
    }

    emit(eventName, payload) {
      const set = this._listeners.get(eventName);
      if (!set) return;
      set.forEach((handler) => {
        try {
          handler(payload);
        } catch (err) {
          console.error(`[EventManager] Error in listener for "${eventName}":`, err);
        }
      });
    }
  }

  IC.EventManager = EventManager;
})(window);
