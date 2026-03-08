// ParticleSystem.js — particle effects for city events + district ambient particles

const PARTICLE_COLORS = {
  gold:   [201, 168, 76],
  violet: [123, 47, 190],
  amber:  [232, 135, 26],
  blue:   [74, 144, 217],
  whale:  [255, 215, 0],
  red:    [255, 60, 60],
  green:  [39, 174, 96],
  cyan:   [18, 170, 255],
  white:  [255, 255, 255],
};

const MAX_AMBIENT = 200;

export class ParticleSystem {
  constructor() {
    this.particles = [];
    this.ambientParticles = [];
  }

  // ── Event particles (existing API) ──────────────────────────────────

  spawn(x, y, type = 'gold', count = 25) {
    const col = PARTICLE_COLORS[type] || PARTICLE_COLORS.gold;

    for (let i = 0; i < count; i++) {
      this.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 6,
        vy: -(Math.random() * 5 + 1),
        life: 1.0,
        decay: 0.02 + Math.random() * 0.03,
        size: 2 + Math.random() * 3,
        color: col,
      });
    }
  }

  // EXPLOSION — dramatic radial burst for whale alerts and big events
  explosion(x, y, type = 'whale', count = 60) {
    const col = PARTICLE_COLORS[type] || PARTICLE_COLORS.gold;
    const col2 = PARTICLE_COLORS.white;

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
      const speed = 3 + Math.random() * 8;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.5, // isometric foreshorten
        life: 1.0,
        decay: 0.015 + Math.random() * 0.02,
        size: 2 + Math.random() * 4,
        color: i % 3 === 0 ? col2 : col,
        isExplosion: true,
      });
    }
    // Center flash ring
    for (let i = 0; i < 12; i++) {
      const angle = (Math.PI * 2 * i) / 12;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * 12,
        vy: Math.sin(angle) * 6,
        life: 0.8,
        decay: 0.06,
        size: 5 + Math.random() * 3,
        color: col2,
        isExplosion: true,
      });
    }
  }

  // SHOCKWAVE — expanding ring effect for block pulses
  shockwave(x, y, color = 'cyan') {
    const col = PARTICLE_COLORS[color] || PARTICLE_COLORS.cyan;
    for (let i = 0; i < 24; i++) {
      const angle = (Math.PI * 2 * i) / 24;
      const speed = 4 + Math.random() * 2;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.5,
        life: 0.6,
        decay: 0.012,
        size: 2,
        color: col,
      });
    }
  }

  update() {
    let i = this.particles.length;
    while (i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.15; // gravity
      p.life -= p.decay;

      if (p.life <= 0) {
        // Swap-remove for perf (matches updateAmbient pattern)
        this.particles[i] = this.particles[this.particles.length - 1];
        this.particles.pop();
      }
    }
  }

  draw(ctx) {
    // ctx is the p5 instance
    ctx.noStroke();
    for (const p of this.particles) {
      // Explosion particles get glow
      if (p.isExplosion && p.life > 0.3) {
        ctx.fill(p.color[0], p.color[1], p.color[2], p.life * 40);
        ctx.ellipse(p.x, p.y, p.size * 4, p.size * 4);
      }
      ctx.fill(p.color[0], p.color[1], p.color[2], p.life * 255);
      ctx.rect(p.x, p.y, p.size, p.size);
    }
  }

  get count() {
    return this.particles.length + this.ambientParticles.length;
  }

  // ── Ambient district particles ──────────────────────────────────────

  /**
   * Spawn an ambient particle at screen coordinates.
   * @param {number} screenX
   * @param {number} screenY
   * @param {string} type - one of the AMBIENT enum values
   * @param {number[]} color - [r, g, b]
   */
  spawnAmbient(screenX, screenY, type, color) {
    if (type === 'none' || !type) return;
    if (this.ambientParticles.length >= MAX_AMBIENT) return;

    const r = color[0], g = color[1], b = color[2];

    switch (type) {
      case 'ticker_tape':
        this.ambientParticles.push({
          type, x: screenX, y: screenY,
          vx: (Math.random() - 0.5), vy: -0.3,
          life: 90, maxLife: 90,
          r, g, b, w: 2, h: 4,
        });
        break;

      case 'gold_coins':
        this.ambientParticles.push({
          type, x: screenX, y: screenY,
          vx: 0, vy: -0.2,
          life: 120, maxLife: 120,
          r, g, b, size: 3,
        });
        break;

      case 'price_arrows':
        this.ambientParticles.push({
          type, x: screenX, y: screenY,
          vx: (Math.random() - 0.5) * 0.6, vy: Math.random() < 0.5 ? -0.4 : 0.4,
          life: 60, maxLife: 60,
          r, g, b, size: 3,
        });
        break;

      case 'chart_lines':
        this.ambientParticles.push({
          type, x: screenX, y: screenY,
          vx: 0.5, vy: 0,
          life: 60, maxLife: 60,
          r, g, b, w: 8, h: 1,
        });
        break;

      case 'leaves':
        this.ambientParticles.push({
          type, x: screenX, y: screenY,
          vx: 0.2 + Math.random() * 0.6, vy: -0.15,
          life: 150, maxLife: 150,
          r, g, b, w: 3, h: 2,
        });
        break;

      case 'portal_pulses':
        this.ambientParticles.push({
          type, x: screenX, y: screenY,
          vx: 0, vy: 0,
          life: 60, maxLife: 60,
          r, g, b, radius: 0, maxRadius: 30,
        });
        break;

      case 'sparkles':
        this.ambientParticles.push({
          type, x: screenX, y: screenY,
          vx: (Math.random() - 0.5) * 2, vy: (Math.random() - 0.5) * 2,
          life: 15, maxLife: 15,
          r, g, b, size: 2,
        });
        break;

      case 'blueprint':
        this.ambientParticles.push({
          type, x: screenX, y: screenY,
          vx: 0, vy: 0,
          life: 90, maxLife: 90,
          r, g, b,
          // Faint line endpoints (relative offsets)
          x2: screenX + (Math.random() - 0.5) * 30,
          y2: screenY + (Math.random() - 0.5) * 15,
        });
        break;

      case 'golden_shimmer':
        this.ambientParticles.push({
          type, x: screenX, y: screenY,
          vx: 0, vy: -0.1,
          life: 60, maxLife: 60,
          r, g, b, size: 1,
        });
        break;

      case 'cipher_mist':
        // Fhenix FHE fog — slow-expanding semi-transparent clouds
        this.ambientParticles.push({
          type, x: screenX, y: screenY,
          vx: (Math.random() - 0.5) * 0.3,
          vy: -0.05 - Math.random() * 0.1,
          life: 180, maxLife: 180,
          r, g, b,
          radius: 5 + Math.random() * 10,
          maxRadius: 25 + Math.random() * 20,
        });
        break;

      case 'rising_spark':
        // Market sentiment sparks — rise upward and fade
        this.ambientParticles.push({
          type, x: screenX, y: screenY,
          vx: (Math.random() - 0.5) * 0.5,
          vy: -0.8 - Math.random() * 0.6,
          life: 60, maxLife: 60,
          r, g, b,
          radius: 2 + Math.random() * 3,
          maxRadius: 5,
        });
        break;

      case 'sonar_rings':
        this.ambientParticles.push({
          type, x: screenX, y: screenY,
          vx: 0, vy: 0,
          life: 90, maxLife: 90,
          r, g, b, radius: 0, maxRadius: 40,
        });
        break;

      case 'data_streams':
        this.ambientParticles.push({
          type, x: screenX, y: screenY,
          vx: 0, vy: 0,
          life: 30, maxLife: 30,
          r, g, b,
          x2: screenX + (Math.random() - 0.5) * 60,
          y2: screenY + (Math.random() - 0.5) * 30,
        });
        break;

      default:
        break;
    }
  }

  updateAmbient() {
    let i = this.ambientParticles.length;
    while (i--) {
      const ap = this.ambientParticles[i];
      ap.life--;

      if (ap.life <= 0) {
        // Swap-remove for perf
        this.ambientParticles[i] = this.ambientParticles[this.ambientParticles.length - 1];
        this.ambientParticles.pop();
        continue;
      }

      // Position update
      ap.x += ap.vx;
      ap.y += ap.vy;

      // Expanding rings and mist
      if (ap.type === 'portal_pulses' || ap.type === 'sonar_rings' || ap.type === 'cipher_mist') {
        const progress = 1 - ap.life / ap.maxLife;
        if (ap.type === 'cipher_mist') {
          // Slow expansion for fog
          ap.radius = ap.radius + (ap.maxRadius - ap.radius) * 0.01;
        } else {
          ap.radius = progress * ap.maxRadius;
        }
      }
    }
  }

  /**
   * Draw ambient particles. Called inside the camera transform block.
   * @param {object} p - p5 instance
   * @param {number} vpLeft - viewport left bound (world-space)
   * @param {number} vpRight
   * @param {number} vpTop
   * @param {number} vpBottom
   */
  drawAmbient(p, vpLeft, vpRight, vpTop, vpBottom) {
    const margin = 60;

    for (const ap of this.ambientParticles) {
      // Viewport culling
      if (vpLeft !== undefined) {
        if (ap.x < vpLeft - margin || ap.x > vpRight + margin ||
            ap.y < vpTop - margin || ap.y > vpBottom + margin) continue;
      }

      const frac = ap.life / ap.maxLife; // 1 = just born, 0 = dead
      const alpha = frac * 255;

      switch (ap.type) {
        case 'ticker_tape':
          p.noStroke();
          p.fill(ap.r, ap.g, ap.b, alpha * 0.8);
          p.rect(ap.x, ap.y, ap.w, ap.h);
          break;

        case 'gold_coins':
          p.noStroke();
          p.fill(ap.r, ap.g, ap.b, alpha * 0.9);
          p.ellipse(ap.x, ap.y, ap.size, ap.size);
          break;

        case 'price_arrows': {
          p.noStroke();
          p.fill(ap.r, ap.g, ap.b, alpha * 0.8);
          const dir = ap.vy < 0 ? -1 : 1; // up or down
          const s = ap.size;
          p.triangle(
            ap.x, ap.y - s * dir,
            ap.x - s * 0.6, ap.y + s * 0.5 * dir,
            ap.x + s * 0.6, ap.y + s * 0.5 * dir
          );
          break;
        }

        case 'chart_lines':
          p.noStroke();
          p.fill(ap.r, ap.g, ap.b, alpha * 0.6);
          p.rect(ap.x, ap.y, ap.w, ap.h);
          break;

        case 'leaves':
          p.noStroke();
          p.fill(ap.r, ap.g, ap.b, alpha * 0.7);
          p.ellipse(ap.x, ap.y, ap.w, ap.h);
          break;

        case 'portal_pulses':
          p.noFill();
          p.stroke(ap.r, ap.g, ap.b, alpha * 0.6);
          p.strokeWeight(1.5);
          // Isometric ring (ellipse with 2:1 ratio)
          p.ellipse(ap.x, ap.y, ap.radius * 2, ap.radius);
          p.noStroke();
          break;

        case 'sparkles': {
          // Flash-fade: bright at start, fades fast
          const flashAlpha = frac > 0.5 ? 255 : frac * 2 * 255;
          p.noStroke();
          p.fill(ap.r, ap.g, ap.b, flashAlpha);
          p.ellipse(ap.x, ap.y, ap.size, ap.size);
          break;
        }

        case 'blueprint': {
          // Alpha pulsing
          const pulseAlpha = (0.3 + 0.2 * Math.sin((ap.maxLife - ap.life) * 0.15)) * 255 * frac;
          p.stroke(ap.r, ap.g, ap.b, pulseAlpha);
          p.strokeWeight(0.5);
          p.line(ap.x, ap.y, ap.x2, ap.y2);
          p.noStroke();
          break;
        }

        case 'golden_shimmer':
          p.noStroke();
          p.fill(ap.r, ap.g, ap.b, alpha * 0.7);
          p.ellipse(ap.x, ap.y, ap.size, ap.size);
          break;

        case 'sonar_rings':
          p.noFill();
          p.stroke(ap.r, ap.g, ap.b, alpha * 0.5);
          p.strokeWeight(1);
          p.ellipse(ap.x, ap.y, ap.radius * 2, ap.radius);
          p.noStroke();
          break;

        case 'rising_spark': {
          // Market sentiment sparks — rising glowing dots
          const sparkAlpha = frac * 0.9;
          const sparkSize = ap.radius * (0.5 + frac * 0.5);
          p.noStroke();
          p.fill(ap.r, ap.g, ap.b, sparkAlpha * 255);
          p.ellipse(ap.x, ap.y, sparkSize, sparkSize);
          // Glow halo
          p.fill(ap.r, ap.g, ap.b, sparkAlpha * 0.3 * 255);
          p.ellipse(ap.x, ap.y, sparkSize * 3, sparkSize * 3);
          break;
        }

        case 'cipher_mist': {
          // Fog cloud — expanding, fading semi-transparent ellipse
          const mistProgress = 1 - frac;
          const mistRadius = ap.radius + mistProgress * (ap.maxRadius - ap.radius);
          const mistAlpha = frac * 0.25; // Very transparent (max 25%)
          p.noStroke();
          p.fill(ap.r, ap.g, ap.b, mistAlpha * 255);
          p.ellipse(ap.x, ap.y, mistRadius * 3, mistRadius * 1.5); // Isometric stretch
          // Inner brighter core
          p.fill(ap.r, ap.g, ap.b, mistAlpha * 0.6 * 255);
          p.ellipse(ap.x, ap.y, mistRadius * 1.5, mistRadius * 0.75);
          break;
        }

        case 'data_streams': {
          // Brightness fades with life
          const streamAlpha = frac * 200;
          p.stroke(ap.r, ap.g, ap.b, streamAlpha);
          p.strokeWeight(1);
          p.line(ap.x, ap.y, ap.x2, ap.y2);
          p.noStroke();
          break;
        }

        default:
          break;
      }
    }
  }
}
