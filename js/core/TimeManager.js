/**
 * TimeManager: manages in-game calendar (30 days/month, 12 months/year = 360 days/year).
 * Supports both automatic time progression (with pause & speed control) and manual period jumps.
 */
(function (global) {
  'use strict';

  const IC = (global.IC = global.IC || {});

  const DAYS_PER_MONTH = 30;
  const MONTHS_PER_YEAR = 12;
  const DAYS_PER_YEAR = DAYS_PER_MONTH * MONTHS_PER_YEAR;
  const SPEEDS = [1, 3, 10]; // days per 1-second tick

  class TimeManager {
    constructor(events) {
      this.events = events;
      this.totalDays = 0; // Day 0 = 선력 1년 1월 1일
      this.isAutoRunning = false;
      this.speedIndex = 0;
      this._timerId = null;
      this._tickMs = 1000;
    }

    reset() {
      this.stopAuto();
      this.totalDays = 0;
      this.speedIndex = 0;
    }

    getSpeed() {
      return SPEEDS[this.speedIndex] || 1;
    }

    cycleSpeed() {
      this.speedIndex = (this.speedIndex + 1) % SPEEDS.length;
      if (this.events) {
        this.events.emit('time:autoChanged', {
          isAutoRunning: this.isAutoRunning,
          speed: this.getSpeed()
        });
      }
      return this.getSpeed();
    }

    startAuto() {
      if (this.isAutoRunning) return;
      this.isAutoRunning = true;
      this._timerId = global.setInterval(() => {
        const days = this.getSpeed();
        this.advanceDays(days, { source: 'auto' });
      }, this._tickMs);
      if (this.events) {
        this.events.emit('time:autoChanged', {
          isAutoRunning: true,
          speed: this.getSpeed()
        });
      }
    }

    stopAuto() {
      if (this._timerId !== null) {
        global.clearInterval(this._timerId);
        this._timerId = null;
      }
      const wasRunning = this.isAutoRunning;
      this.isAutoRunning = false;
      if (wasRunning && this.events) {
        this.events.emit('time:autoChanged', {
          isAutoRunning: false,
          speed: this.getSpeed()
        });
      }
    }

    toggleAuto() {
      if (this.isAutoRunning) {
        this.stopAuto();
      } else {
        this.startAuto();
      }
      return this.isAutoRunning;
    }

    getDate() {
      const year = Math.floor(this.totalDays / DAYS_PER_YEAR) + 1;
      const remAfterYear = this.totalDays % DAYS_PER_YEAR;
      const month = Math.floor(remAfterYear / DAYS_PER_MONTH) + 1;
      const day = (remAfterYear % DAYS_PER_MONTH) + 1;
      return {
        year,
        month,
        day,
        totalDays: this.totalDays,
        formatted: `선력 ${year}년 ${month}월 ${day}일`
      };
    }

    advanceDays(days, meta = { source: 'manual' }) {
      const delta = Math.max(0, Math.floor(days));
      if (delta <= 0) return this.getDate();
      this.totalDays += delta;
      const date = this.getDate();
      if (this.events) {
        this.events.emit('time:advanced', { days: delta, date, source: meta.source || 'manual' });
      }
      return date;
    }

    serialize() {
      return {
        totalDays: this.totalDays,
        speedIndex: this.speedIndex
      };
    }

    deserialize(data) {
      this.stopAuto();
      if (!data || typeof data.totalDays !== 'number') {
        this.reset();
        return;
      }
      this.totalDays = Math.max(0, Math.floor(data.totalDays));
      this.speedIndex =
        typeof data.speedIndex === 'number' && data.speedIndex >= 0 && data.speedIndex < SPEEDS.length
          ? data.speedIndex
          : 0;
    }
  }

  TimeManager.DAYS_PER_MONTH = DAYS_PER_MONTH;
  TimeManager.MONTHS_PER_YEAR = MONTHS_PER_YEAR;
  TimeManager.DAYS_PER_YEAR = DAYS_PER_YEAR;
  TimeManager.SPEEDS = SPEEDS;

  IC.TimeManager = TimeManager;
})(window);
