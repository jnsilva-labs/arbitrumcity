// WeatherSystem.js — ETH-price-driven weather for Arbitrum City
// ETH price movement is the PRIMARY weather driver (mood of the city)
// Gas price is SECONDARY — can worsen weather but never improve it

const WEATHER_STATES = {
  CLEAR: 'clear',
  CLOUDS: 'clouds',
  RAIN: 'rain',
  STORM: 'storm',
};

// State severity ranking (higher = worse weather)
const STATE_SEVERITY = {
  [WEATHER_STATES.CLEAR]: 0,
  [WEATHER_STATES.CLOUDS]: 1,
  [WEATHER_STATES.RAIN]: 2,
  [WEATHER_STATES.STORM]: 3,
};

// Gas thresholds (gwei) — LOWERED for Arbitrum's ultra-low gas environment
// Arbitrum typical: 0.01-0.1 gwei. These thresholds make weather actually trigger.
const GAS_THRESHOLDS = {
  CLOUDS: 0.015, // Even slight gas activity = clouds forming
  RAIN: 0.04,    // Moderate gas = rain
  STORM: 0.15,   // High gas for Arbitrum = storm
};

class WeatherSystem {
  constructor() {
    this.state = WEATHER_STATES.CLEAR;
    this.intensity = 0;       // 0-1 blending factor
    this.targetIntensity = 0;
    this.raindrops = [];
    this.lightning = { active: false, alpha: 0, timer: 0 };
    this.clouds = [];
    this.windSpeed = 0;
    this.targetWindSpeed = 0;

    // ETH-price-driven base state (primary driver)
    this._ethBaseState = WEATHER_STATES.CLEAR;
    this._ethBaseIntensity = 0;
    this._ethBaseWindSpeed = 0;
    // Track whether ETH crash is forcing storm
    this._ethCrashStorm = false;

    // Initialize cloud layer
    for (let i = 0; i < 12; i++) {
      this.clouds.push({
        x: Math.random() * 2000 - 200,
        y: Math.random() * 200 + 20,
        w: 80 + Math.random() * 160,
        h: 20 + Math.random() * 30,
        speed: 0.2 + Math.random() * 0.5,
        alpha: 0.1 + Math.random() * 0.15,
      });
    }
  }

  // PRIMARY weather driver — ETH price movement
  // priceChange is fractional: 0.03 = up 3%, -0.05 = down 5%
  updateEthPrice(priceChange) {
    if (priceChange > 0.02) {
      // Bull — clear skies, sunshine
      this._ethBaseState = WEATHER_STATES.CLEAR;
      this._ethBaseIntensity = 0;
      this._ethBaseWindSpeed = 0.1;
      this._ethCrashStorm = false;
    } else if (priceChange > 0.005) {
      // Mild bull — clear
      this._ethBaseState = WEATHER_STATES.CLEAR;
      this._ethBaseIntensity = 0;
      this._ethBaseWindSpeed = 0.1;
      this._ethCrashStorm = false;
    } else if (priceChange > -0.005) {
      // Neutral — light clouds (small neutral band)
      this._ethBaseState = WEATHER_STATES.CLOUDS;
      this._ethBaseIntensity = 0.15;
      this._ethBaseWindSpeed = 0.3;
      this._ethCrashStorm = false;
    } else if (priceChange > -0.02) {
      // Mild bear — cloudy with light rain
      this._ethBaseState = WEATHER_STATES.RAIN;
      this._ethBaseIntensity = 0.35;
      this._ethBaseWindSpeed = 0.8;
      this._ethCrashStorm = false;
    } else {
      // Bear/crash — storm
      this._ethBaseState = WEATHER_STATES.STORM;
      this._ethBaseIntensity = 0.7 + Math.min(0.3, Math.abs(priceChange) * 6);
      this._ethBaseWindSpeed = 2 + Math.min(3, Math.abs(priceChange) * 60);
      this._ethCrashStorm = true;
    }

    // Apply ETH base state
    this.state = this._ethBaseState;
    this.targetIntensity = this._ethBaseIntensity;
    this.targetWindSpeed = this._ethBaseWindSpeed;
  }

  // SECONDARY weather modifier — gas price can worsen weather but not improve it
  updateGas(gasPrice) {
    if (!gasPrice || gasPrice <= 0) return;

    // Determine what gas alone would set
    let gasState, gasIntensity, gasWindSpeed;
    if (gasPrice >= GAS_THRESHOLDS.STORM) {
      gasState = WEATHER_STATES.STORM;
      gasIntensity = Math.min(1, gasPrice / 1.0);
      gasWindSpeed = 3 + Math.random() * 2;
    } else if (gasPrice >= GAS_THRESHOLDS.RAIN) {
      gasState = WEATHER_STATES.RAIN;
      gasIntensity = 0.4 + (gasPrice - GAS_THRESHOLDS.RAIN) / (GAS_THRESHOLDS.STORM - GAS_THRESHOLDS.RAIN) * 0.4;
      gasWindSpeed = 1 + Math.random();
    } else if (gasPrice >= GAS_THRESHOLDS.CLOUDS) {
      gasState = WEATHER_STATES.CLOUDS;
      gasIntensity = 0.15 + (gasPrice - GAS_THRESHOLDS.CLOUDS) / (GAS_THRESHOLDS.RAIN - GAS_THRESHOLDS.CLOUDS) * 0.25;
      gasWindSpeed = 0.3;
    } else {
      gasState = WEATHER_STATES.CLEAR;
      gasIntensity = 0;
      gasWindSpeed = 0.1;
    }

    // Gas can only WORSEN weather (push severity up), never improve it
    const ethSeverity = STATE_SEVERITY[this._ethBaseState] || 0;
    const gasSeverity = STATE_SEVERITY[gasState] || 0;

    if (gasSeverity > ethSeverity) {
      // Gas is worse than ETH — use gas state
      this.state = gasState;
      this.targetIntensity = gasIntensity;
      this.targetWindSpeed = gasWindSpeed;
    } else if (gasSeverity === ethSeverity) {
      // Same severity — use the higher intensity
      this.targetIntensity = Math.max(this._ethBaseIntensity, gasIntensity);
      this.targetWindSpeed = Math.max(this._ethBaseWindSpeed, gasWindSpeed);
    }
    // else: gas is milder — keep ETH base state (already set by updateEthPrice)
  }

  // TERTIARY weather modifier — block timing deviation
  // deviation: (actual - expected) / expected
  // negative = fast blocks, positive = slow blocks
  updateBlockTiming(deviation) {
    if (deviation < -0.1) {
      // Blocks coming faster than expected: improve weather slightly
      this.targetIntensity = Math.max(0, this.targetIntensity - 0.1);
    } else if (deviation > 0.1 && deviation <= 0.3) {
      // Slightly slow: add haze
      this.targetIntensity = Math.min(1, this.targetIntensity + 0.1);
    } else if (deviation > 0.3) {
      // Very slow or large gap: add lightning to whatever weather exists
      this.targetIntensity = Math.min(1, this.targetIntensity + 0.2);
      if (this.state === WEATHER_STATES.CLEAR) this.state = WEATHER_STATES.CLOUDS;
    }
  }

  // Force storm state (called externally for crash effects)
  forceStorm() {
    this.state = WEATHER_STATES.STORM;
    this.targetIntensity = 0.8;
    this.targetWindSpeed = 3;
    this._ethCrashStorm = true;
  }

  // Tick — call every frame
  update(canvasWidth, canvasHeight) {
    // Smooth transitions
    // Slower transitions — weather persists for 10-15 seconds minimum
    const fadeSpeed = this.targetIntensity < this.intensity ? 0.004 : 0.015; // fade out slower than fade in
    this.intensity += (this.targetIntensity - this.intensity) * fadeSpeed;
    this.windSpeed += (this.targetWindSpeed - this.windSpeed) * fadeSpeed;

    // Update clouds
    for (const cloud of this.clouds) {
      cloud.x += cloud.speed + this.windSpeed * 0.3;
      if (cloud.x > canvasWidth + 200) {
        cloud.x = -cloud.w - 50;
        cloud.y = Math.random() * 200 + 20;
      }
    }

    // Spawn rain — AMPLIFIED for dramatic visual impact
    if (this.state === WEATHER_STATES.RAIN || this.state === WEATHER_STATES.STORM) {
      const spawnCount = this.state === WEATHER_STATES.STORM ? 30 : 14;
      const maxDrops = this.state === WEATHER_STATES.STORM ? 1200 : 700;
      for (let i = 0; i < spawnCount; i++) {
        if (this.raindrops.length < maxDrops) {
          this.raindrops.push({
            x: Math.random() * (canvasWidth + 200) - 100,
            y: -10 - Math.random() * 50,
            speed: 8 + Math.random() * 6,
            length: 10 + Math.random() * 16,
            wind: this.windSpeed,
          });
        }
      }
    }

    // Update raindrops (swap-remove to avoid O(n^2) splice)
    let i = this.raindrops.length;
    while (i--) {
      const drop = this.raindrops[i];
      drop.y += drop.speed;
      drop.x += drop.wind;
      if (drop.y > canvasHeight + 20) {
        this.raindrops[i] = this.raindrops[this.raindrops.length - 1];
        this.raindrops.pop();
      }
    }

    // Lightning — FREQUENT and DRAMATIC
    if (this.state === WEATHER_STATES.STORM) {
      this.lightning.timer--;
      if (this.lightning.timer <= 0 && Math.random() < 0.04) {
        this.lightning.active = true;
        this.lightning.alpha = 0.8 + Math.random() * 0.2;
        this.lightning.timer = 15 + Math.random() * 50; // rapid strikes
        this.lightning.x = Math.random() * canvasWidth;
        this.lightning.y = 0;
        this.lightning.segments = this._generateBolt(canvasHeight);
        // Fork lightning — 30% chance of a second bolt
        if (Math.random() < 0.3) {
          this.lightning.fork = {
            x: this.lightning.x + (Math.random() - 0.5) * 200,
            segments: this._generateBolt(canvasHeight * 0.7),
          };
        } else {
          this.lightning.fork = null;
        }
      }
      if (this.lightning.active) {
        this.lightning.alpha *= 0.82;
        if (this.lightning.alpha < 0.02) {
          this.lightning.active = false;
        }
      }
    } else if (this.state === WEATHER_STATES.RAIN) {
      // Lightning in rain too — more often than before
      this.lightning.timer--;
      if (this.lightning.timer <= 0 && Math.random() < 0.008) {
        this.lightning.active = true;
        this.lightning.alpha = 0.5 + Math.random() * 0.3;
        this.lightning.timer = 60 + Math.random() * 180;
        this.lightning.x = Math.random() * canvasWidth;
        this.lightning.y = 0;
        this.lightning.segments = this._generateBolt(canvasHeight);
        this.lightning.fork = null;
      }
      if (this.lightning.active) {
        this.lightning.alpha *= 0.88;
        if (this.lightning.alpha < 0.02) {
          this.lightning.active = false;
        }
      }
    } else {
      this.lightning.active = false;
      this.lightning.alpha = 0;
    }
  }

  // Generate a jagged lightning bolt path
  _generateBolt(height) {
    const segments = [];
    let x = 0;
    let y = 0;
    const steps = 6 + Math.floor(Math.random() * 4);
    for (let i = 0; i < steps; i++) {
      const nx = x + (Math.random() - 0.5) * 80;
      const ny = y + height / steps + Math.random() * 20;
      segments.push({ x1: x, y1: y, x2: nx, y2: ny });
      x = nx;
      y = ny;
    }
    return segments;
  }

  // Render weather effects — called from CityCanvas
  render(p, camX, camY, canvasWidth, canvasHeight) {
    if (this.intensity < 0.002 && !this.lightning.active) return;

    p.push();
    // Reset transform so weather is screen-space
    p.resetMatrix();

    // Cloud layer
    if (this.intensity > 0.05) {
      p.noStroke();
      const cloudAlpha = Math.min(this.intensity * 0.6, 0.3);
      for (const cloud of this.clouds) {
        p.fill(40, 50, 70, cloudAlpha * 255);
        p.ellipse(cloud.x, cloud.y, cloud.w, cloud.h);
        p.ellipse(cloud.x + cloud.w * 0.3, cloud.y - cloud.h * 0.3, cloud.w * 0.7, cloud.h * 0.8);
        p.ellipse(cloud.x - cloud.w * 0.2, cloud.y + cloud.h * 0.1, cloud.w * 0.5, cloud.h * 0.6);
      }
    }

    // Rain
    if (this.raindrops.length > 0) {
      const rainAlpha = Math.min(this.intensity * 200, 120);
      p.stroke(180, 200, 230, rainAlpha);
      p.strokeWeight(1);
      for (const drop of this.raindrops) {
        p.line(drop.x, drop.y, drop.x + drop.wind * 0.5, drop.y + drop.length);
      }
    }

    // Lightning flash (AMPLIFIED screen overlay)
    if (this.lightning.active) {
      // BIG screen flash — dramatic white flash
      p.noStroke();
      p.fill(220, 230, 255, this.lightning.alpha * 120);
      p.rect(0, 0, canvasWidth, canvasHeight);

      // Main lightning bolt — thicker
      p.stroke(220, 235, 255, this.lightning.alpha * 255);
      p.strokeWeight(3);
      for (const seg of this.lightning.segments) {
        p.line(
          this.lightning.x + seg.x1,
          seg.y1,
          this.lightning.x + seg.x2,
          seg.y2
        );
      }
      // Bright core
      p.stroke(255, 255, 255, this.lightning.alpha * 200);
      p.strokeWeight(1.5);
      for (const seg of this.lightning.segments) {
        p.line(
          this.lightning.x + seg.x1,
          seg.y1,
          this.lightning.x + seg.x2,
          seg.y2
        );
      }
      // Wide glow layer
      p.stroke(100, 140, 255, this.lightning.alpha * 60);
      p.strokeWeight(8);
      for (const seg of this.lightning.segments) {
        p.line(
          this.lightning.x + seg.x1,
          seg.y1,
          this.lightning.x + seg.x2,
          seg.y2
        );
      }
      // Fork lightning (if present)
      if (this.lightning.fork) {
        p.stroke(200, 220, 255, this.lightning.alpha * 200);
        p.strokeWeight(2);
        for (const seg of this.lightning.fork.segments) {
          p.line(
            this.lightning.fork.x + seg.x1,
            seg.y1,
            this.lightning.fork.x + seg.x2,
            seg.y2
          );
        }
        p.stroke(100, 140, 255, this.lightning.alpha * 50);
        p.strokeWeight(6);
        for (const seg of this.lightning.fork.segments) {
          p.line(
            this.lightning.fork.x + seg.x1,
            seg.y1,
            this.lightning.fork.x + seg.x2,
            seg.y2
          );
        }
      }
    }

    // Dim overlay for storms
    if (this.state === WEATHER_STATES.STORM) {
      p.noStroke();
      p.fill(10, 15, 30, this.intensity * 60);
      p.rect(0, 0, canvasWidth, canvasHeight);
    }

    p.pop();
  }

  getState() {
    return this.state;
  }

  isEthCrash() {
    return this._ethCrashStorm;
  }

  getLabel() {
    switch (this.state) {
      case WEATHER_STATES.STORM: return 'STORM';
      case WEATHER_STATES.RAIN: return 'RAIN';
      case WEATHER_STATES.CLOUDS: return 'CLOUDY';
      default: return 'CLEAR';
    }
  }

  getIcon() {
    switch (this.state) {
      case WEATHER_STATES.STORM: return '\u26A1';
      case WEATHER_STATES.RAIN: return '\uD83C\uDF27';
      case WEATHER_STATES.CLOUDS: return '\u2601';
      default: return '\u2600';
    }
  }
}

export { WeatherSystem, WEATHER_STATES };
