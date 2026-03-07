// ParticleSystem.js — particle effects for city events

const PARTICLE_COLORS = {
  gold:   [201, 168, 76],
  violet: [123, 47, 190],
  amber:  [232, 135, 26],
  blue:   [74, 144, 217],
  whale:  [255, 215, 0],
};

export class ParticleSystem {
  constructor() {
    this.particles = [];
  }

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

  update() {
    this.particles = this.particles.filter(p => p.life > 0);

    for (const p of this.particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.15; // gravity
      p.life -= p.decay;
    }
  }

  draw(ctx) {
    // ctx is the p5 instance
    for (const p of this.particles) {
      ctx.noStroke();
      ctx.fill(p.color[0], p.color[1], p.color[2], p.life * 255);
      ctx.rect(p.x, p.y, p.size, p.size);
    }
  }

  get count() {
    return this.particles.length;
  }
}
