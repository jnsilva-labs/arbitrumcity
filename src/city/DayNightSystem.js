// DayNightSystem.js — EST-based day/night cycle for Arbitrum City

const PHASES = {
  NIGHT:   0,
  DAWN:    1,
  DAY:     2,
  DUSK:    3,
  EVENING: 4,
};

// Sky tint colors [r, g, b] for each phase
const SKY_TINTS = {
  [PHASES.NIGHT]:   [5, 8, 16],
  [PHASES.DAWN]:    [220, 160, 100],  // Soft peach (less saturated than old 255,180,80)
  [PHASES.DAY]:     [0, 0, 0],       // no tint
  [PHASES.DUSK]:    [200, 120, 60],
  [PHASES.EVENING]: [30, 20, 60],
};

// Light multiplier range for each phase [min, max]
const LIGHT_RANGES = {
  [PHASES.NIGHT]:   [0.15, 0.20],
  [PHASES.DAWN]:    [0.20, 0.80],
  [PHASES.DAY]:     [1.0, 1.0],
  [PHASES.DUSK]:    [0.30, 1.0],
  [PHASES.EVENING]: [0.20, 0.30],
};

class DayNightSystem {
  constructor() {
    this.phase = PHASES.DAY;
    this.lightMultiplier = 1.0;
    this.skyTint = [0, 0, 0];
    this.skyAlpha = 0;
    this.night = 0;        // 0 = full day, 1 = full night (for glow scaling)
    this.lampOn = 0;       // 0 = off, 1 = full brightness
    this.phaseProgress = 0; // 0-1 within current phase
    this.estHour = 12;     // current EST hour (fractional)
    this._lastUpdate = 0;  // throttle time-expensive EST conversion
    this._estFormatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      hour: 'numeric', minute: 'numeric', second: 'numeric',
      hour12: false,
    });
  }

  update() {
    // Throttle EST conversion to once per second (very slow to change)
    const now = Date.now();
    if (now - this._lastUpdate < 1000) {
      // Still update lampOn smoothing every frame
      const lampTarget = this.lightMultiplier < 0.5 ? 1 : 0;
      this.lampOn += (lampTarget - this.lampOn) * 0.02;
      return;
    }
    this._lastUpdate = now;

    // Get current EST time via Intl API (safer than toLocaleString + re-parse)
    const parts = this._estFormatter.formatToParts(new Date());
    const estH = +parts.find(p => p.type === 'hour').value;
    const estM = +parts.find(p => p.type === 'minute').value;
    const estS = +parts.find(p => p.type === 'second').value;
    this.estHour = estH + estM / 60 + estS / 3600;

    // Determine phase and progress
    const h = this.estHour;
    let phase, progress;

    if (h >= 22 || h < 5) {
      phase = PHASES.NIGHT;
      // Normalize: 22->0, 23->1, 0->2, ..., 4.99->6.99 out of 7 hours
      const nightH = h >= 22 ? h - 22 : h + 2;
      progress = nightH / 7;
    } else if (h >= 5 && h < 7) {
      phase = PHASES.DAWN;
      progress = (h - 5) / 2;
    } else if (h >= 7 && h < 17) {
      phase = PHASES.DAY;
      progress = (h - 7) / 10;
    } else if (h >= 17 && h < 19) {
      phase = PHASES.DUSK;
      progress = (h - 17) / 2;
    } else {
      phase = PHASES.EVENING;
      progress = (h - 19) / 3;
    }

    this.phase = phase;
    this.phaseProgress = Math.max(0, Math.min(1, progress));

    // Smooth light multiplier
    const [minL, maxL] = LIGHT_RANGES[phase];
    if (phase === PHASES.DAWN) {
      // Dawn: light increases with progress
      this.lightMultiplier = minL + (maxL - minL) * this._smoothstep(progress);
    } else if (phase === PHASES.DUSK) {
      // Dusk: light decreases with progress
      this.lightMultiplier = maxL - (maxL - minL) * this._smoothstep(progress);
    } else if (phase === PHASES.EVENING) {
      // Evening: light decreases with progress
      this.lightMultiplier = maxL - (maxL - minL) * this._smoothstep(progress);
    } else {
      this.lightMultiplier = minL;
    }

    // Night intensity (0 = full day, 1 = full night)
    this.night = Math.max(0, Math.min(1, 1 - (this.lightMultiplier - 0.15) / 0.85));

    // Lamp control — lamps on when light < 0.5
    const lampTarget = this.lightMultiplier < 0.5 ? 1 : 0;
    this.lampOn += (lampTarget - this.lampOn) * 0.02; // smooth transition

    // Sky tint
    const tint = SKY_TINTS[phase];
    this.skyTint = tint;
    // Sky overlay alpha — stronger at night, zero at day
    if (phase === PHASES.DAY) {
      this.skyAlpha = 0;
    } else if (phase === PHASES.NIGHT) {
      this.skyAlpha = 0.55;
    } else if (phase === PHASES.DAWN) {
      // Mirror dusk: subtle warm glow that fades OUT as day approaches
      // Bell curve: peaks mid-dawn (~0.25 alpha), gentle at edges
      const bellCurve = Math.sin(progress * Math.PI);
      this.skyAlpha = 0.25 * bellCurve;
    } else if (phase === PHASES.DUSK) {
      this.skyAlpha = 0.35 * this._smoothstep(progress);
    } else {
      this.skyAlpha = 0.35 + 0.20 * this._smoothstep(progress);
    }
  }

  /** Smoothstep interpolation (ease in/out) */
  _smoothstep(t) {
    t = Math.max(0, Math.min(1, t));
    return t * t * (3 - 2 * t);
  }

  /** Get current state for rendering */
  getState() {
    return {
      phase: this.phase,
      lightMultiplier: this.lightMultiplier,
      skyTint: this.skyTint,
      skyAlpha: this.skyAlpha,
      night: this.night,
      lampOn: this.lampOn,
      estHour: this.estHour,
      isNight: this.phase === PHASES.NIGHT || this.phase === PHASES.EVENING,
      isDawn: this.phase === PHASES.DAWN,
      isDusk: this.phase === PHASES.DUSK,
    };
  }

  getPhaseLabel() {
    const labels = { 0: 'NIGHT', 1: 'DAWN', 2: 'DAY', 3: 'DUSK', 4: 'EVENING' };
    return labels[this.phase] || 'DAY';
  }

  getPhaseIcon() {
    const icons = { 0: '\uD83C\uDF19', 1: '\uD83C\uDF05', 2: '\u2600\uFE0F', 3: '\uD83C\uDF07', 4: '\uD83C\uDF06' };
    return icons[this.phase] || '\u2600\uFE0F';
  }
}

export { DayNightSystem, PHASES };
