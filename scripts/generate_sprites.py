#!/usr/bin/env python3
"""
Arbitrum City — Procedural Isometric Building Sprite Generator
Generates ~400+ unique building sprites for 12 neighborhoods across 4 size tiers.
Each neighborhood has a distinct architectural style and color palette.
"""

import os
import random
import math
from PIL import Image, ImageDraw

# Output directory
OUT_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "public", "assets", "buildings")
os.makedirs(OUT_DIR, exist_ok=True)

# ── Size tiers (width x height in pixels) ──
TIERS = {
    "tiny":       (32, 48),
    "medium":     (48, 72),
    "large":      (64, 104),
    "skyscraper": (80, 160),
}

# ── Neighborhood definitions ──
# Each has: base colors (wall_dark, wall_light, roof, accent, window_glow),
# roof_style, window_density, and architectural features
NEIGHBORHOODS = {
    "defi": {
        "name": "DeFi District",
        "wall_dark": (15, 30, 65),
        "wall_light": (22, 45, 90),
        "wall_mid": (18, 38, 78),
        "roof": (25, 55, 110),
        "accent": (18, 170, 255),  # Arbitrum blue
        "window_glow": (18, 170, 255),
        "window_dim": (8, 60, 120),
        "roof_style": "pointed",
        "window_density": "high",
        "has_accent_glow": True,
        "features": ["antenna_light", "ledge_glow"],
    },
    "lending": {
        "name": "Lending Quarter",
        "wall_dark": (25, 15, 45),
        "wall_light": (40, 25, 70),
        "wall_mid": (32, 20, 58),
        "roof": (50, 30, 80),
        "accent": (155, 89, 182),
        "window_glow": (180, 100, 220),
        "window_dim": (60, 30, 90),
        "roof_style": "flat",
        "window_density": "high",
        "has_accent_glow": True,
        "features": ["ledge_glow"],
    },
    "derivatives": {
        "name": "Derivatives Row",
        "wall_dark": (30, 25, 12),
        "wall_light": (50, 42, 20),
        "wall_mid": (40, 33, 16),
        "roof": (60, 50, 25),
        "accent": (255, 207, 70),
        "window_glow": (255, 200, 50),
        "window_dim": (100, 80, 20),
        "roof_style": "antenna",
        "window_density": "high",
        "has_accent_glow": True,
        "features": ["antenna_light", "ticker_strip"],
    },
    "options": {
        "name": "Options Alley",
        "wall_dark": (40, 12, 18),
        "wall_light": (60, 20, 30),
        "wall_mid": (50, 16, 24),
        "roof": (70, 25, 35),
        "accent": (231, 76, 60),
        "window_glow": (255, 80, 60),
        "window_dim": (100, 30, 25),
        "roof_style": "pointed",
        "window_density": "medium",
        "has_accent_glow": False,
        "features": [],
    },
    "yield": {
        "name": "Yield Gardens",
        "wall_dark": (12, 30, 20),
        "wall_light": (20, 50, 35),
        "wall_mid": (16, 40, 28),
        "roof": (25, 60, 40),
        "accent": (43, 198, 114),
        "window_glow": (50, 200, 100),
        "window_dim": (20, 80, 40),
        "roof_style": "garden",
        "window_density": "low",
        "has_accent_glow": False,
        "features": ["rooftop_plants"],
    },
    "bridge": {
        "name": "Bridge District",
        "wall_dark": (12, 30, 45),
        "wall_light": (20, 50, 75),
        "wall_mid": (16, 40, 60),
        "roof": (25, 60, 90),
        "accent": (0, 212, 255),
        "window_glow": (0, 200, 255),
        "window_dim": (0, 70, 100),
        "roof_style": "antenna",
        "window_density": "medium",
        "has_accent_glow": True,
        "features": ["antenna_light", "bridge_beam"],
    },
    "gaming": {
        "name": "Gaming Zone",
        "wall_dark": (30, 8, 25),
        "wall_light": (50, 15, 42),
        "wall_mid": (40, 12, 34),
        "roof": (60, 20, 50),
        "accent": (255, 0, 122),
        "window_glow": (255, 0, 150),
        "window_dim": (100, 0, 50),
        "roof_style": "neon",
        "window_density": "high",
        "has_accent_glow": True,
        "features": ["neon_sign", "ledge_glow"],
    },
    "infra": {
        "name": "Infrastructure Hub",
        "wall_dark": (18, 28, 40),
        "wall_light": (30, 46, 65),
        "wall_mid": (24, 37, 52),
        "roof": (38, 55, 75),
        "accent": (157, 204, 237),
        "window_glow": (140, 190, 230),
        "window_dim": (50, 70, 90),
        "roof_style": "flat",
        "window_density": "medium",
        "has_accent_glow": False,
        "features": ["satellite_dish"],
    },
    "rwa": {
        "name": "RWA Boulevard",
        "wall_dark": (30, 25, 12),
        "wall_light": (48, 40, 20),
        "wall_mid": (39, 32, 16),
        "roof": (55, 48, 25),
        "accent": (218, 165, 32),
        "window_glow": (200, 160, 40),
        "window_dim": (80, 65, 15),
        "roof_style": "flat",
        "window_density": "low",
        "has_accent_glow": False,
        "features": [],
    },
    "governance": {
        "name": "Governance Plaza",
        "wall_dark": (16, 22, 35),
        "wall_light": (33, 49, 71),
        "wall_mid": (24, 36, 53),
        "roof": (40, 58, 82),
        "accent": (33, 49, 71),
        "window_glow": (100, 140, 200),
        "window_dim": (35, 50, 75),
        "roof_style": "dome",
        "window_density": "medium",
        "has_accent_glow": False,
        "features": ["dome_light"],
    },
    "staking": {
        "name": "Staking Heights",
        "wall_dark": (10, 22, 50),
        "wall_light": (18, 38, 82),
        "wall_mid": (14, 30, 66),
        "roof": (22, 45, 95),
        "accent": (30, 144, 255),
        "window_glow": (40, 150, 255),
        "window_dim": (15, 55, 100),
        "roof_style": "pointed",
        "window_density": "medium",
        "has_accent_glow": True,
        "features": ["antenna_light"],
    },
    "aggregator": {
        "name": "Aggregator Strip",
        "wall_dark": (35, 18, 10),
        "wall_light": (55, 30, 18),
        "wall_mid": (45, 24, 14),
        "roof": (65, 38, 22),
        "accent": (255, 107, 53),
        "window_glow": (255, 120, 50),
        "window_dim": (100, 45, 20),
        "roof_style": "neon",
        "window_density": "high",
        "has_accent_glow": True,
        "features": ["neon_sign", "ledge_glow"],
    },
}


def clamp(v, lo=0, hi=255):
    return max(lo, min(hi, int(v)))


def vary_color(color, amount=15):
    """Add slight random variation to a color."""
    return tuple(clamp(c + random.randint(-amount, amount)) for c in color)


def blend(c1, c2, t):
    """Blend two colors by factor t (0=c1, 1=c2)."""
    return tuple(clamp(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))


def draw_iso_building(draw, w, h, style, variant, tier_name):
    """Draw a single isometric building sprite."""
    rng = random.Random(variant * 1000 + hash(tier_name))

    # Building dimensions within the sprite
    # Isometric: building sits in the lower portion, roof/spire extends up
    building_base_y = h - 4  # Bottom of building (leave room for shadow)

    # Width and height of the isometric box
    iso_w = int(w * 0.85)  # Building width (isometric diamond width)
    if tier_name == "tiny":
        iso_h = int(h * (0.55 + rng.random() * 0.2))  # Shorter
    elif tier_name == "medium":
        iso_h = int(h * (0.60 + rng.random() * 0.15))
    elif tier_name == "large":
        iso_h = int(h * (0.65 + rng.random() * 0.1))
    else:  # skyscraper
        iso_h = int(h * (0.72 + rng.random() * 0.08))

    # Width variation per variant
    width_mods = [1.0, 0.78, 0.88, 0.68, 0.92, 0.72]
    width_mod = width_mods[variant % len(width_mods)]
    iso_w = int(iso_w * width_mod)

    cx = w // 2  # Center x
    half_w = iso_w // 2
    half_h = iso_w // 4  # Isometric: half_h = half_w / 2

    # Key points for isometric box
    top_y = building_base_y - iso_h

    # Diamond corners (top face)
    top_n = (cx, top_y - half_h)          # North (top)
    top_e = (cx + half_w, top_y)          # East (right)
    top_s = (cx, top_y + half_h)          # South (bottom)
    top_w = (cx - half_w, top_y)          # West (left)

    # Bottom diamond corners
    bot_e = (cx + half_w, building_base_y)
    bot_s = (cx, building_base_y + half_h)
    bot_w = (cx - half_w, building_base_y)

    # ── Shadow on ground ──
    shadow_color = (0, 0, 0, 60)
    shadow_pts = [
        (cx - half_w - 2, building_base_y + 2),
        (cx, building_base_y + half_h + 3),
        (cx + half_w + 2, building_base_y + 2),
        (cx, building_base_y - half_h + 1),
    ]
    draw.polygon(shadow_pts, fill=shadow_color)

    # ── Left face (darker) ──
    wall_left = vary_color(style["wall_dark"], 8)
    left_face = [
        (cx - half_w, top_y),
        (cx, top_y + half_h),
        (cx, building_base_y + half_h),
        (cx - half_w, building_base_y),
    ]
    draw.polygon(left_face, fill=wall_left + (255,))

    # ── Right face (lighter) ──
    wall_right = vary_color(style["wall_light"], 8)
    right_face = [
        (cx, top_y + half_h),
        (cx + half_w, top_y),
        (cx + half_w, building_base_y),
        (cx, building_base_y + half_h),
    ]
    draw.polygon(right_face, fill=wall_right + (255,))

    # ── Top face ──
    roof_color = vary_color(style["roof"], 10)
    top_face = [top_n, top_e, top_s, top_w]
    draw.polygon(top_face, fill=roof_color + (255,))

    # ── Edge highlights ──
    edge_color = style["accent"] + (60,)
    draw.line([top_w, (cx - half_w, building_base_y)], fill=edge_color, width=1)
    draw.line([top_e, (cx + half_w, building_base_y)], fill=edge_color, width=1)
    draw.line([top_s, (cx, building_base_y + half_h)], fill=edge_color, width=1)

    # ── Windows ──
    density = style["window_density"]
    if density == "high":
        win_cols_left, win_cols_right = 3, 3
    elif density == "low":
        win_cols_left, win_cols_right = 1, 1
    else:
        win_cols_left, win_cols_right = 2, 2

    win_h = 2 if tier_name in ("tiny", "medium") else 3
    win_w = 2 if tier_name in ("tiny", "medium") else 3
    win_spacing_y = 8 if tier_name in ("tiny", "medium") else 12

    # Draw windows on left face
    for row in range(max(1, iso_h // win_spacing_y - 1)):
        wy = top_y + half_h + 4 + row * win_spacing_y
        if wy + win_h > building_base_y + half_h - 4:
            break
        for col in range(win_cols_left):
            # Windows sit on the left face, offset from center-left
            wx = cx - half_w + 4 + col * (win_w + 3)
            if wx + win_w > cx - 2:
                break
            # Random lit/dim
            is_lit = rng.random() > 0.3
            wc = style["window_glow"] if is_lit else style["window_dim"]
            wc = vary_color(wc, 20)
            alpha = rng.randint(150, 230) if is_lit else rng.randint(50, 100)
            draw.rectangle([wx, wy, wx + win_w, wy + win_h], fill=wc + (alpha,))
            # Window glow halo for lit windows
            if is_lit and tier_name in ("large", "skyscraper"):
                glow = wc + (30,)
                draw.rectangle([wx - 1, wy - 1, wx + win_w + 1, wy + win_h + 1], fill=glow)
                draw.rectangle([wx, wy, wx + win_w, wy + win_h], fill=wc + (alpha,))

    # Draw windows on right face
    for row in range(max(1, iso_h // win_spacing_y - 1)):
        wy = top_y + 4 + row * win_spacing_y
        if wy + win_h > building_base_y - 4:
            break
        for col in range(win_cols_right):
            wx = cx + 3 + col * (win_w + 3)
            if wx + win_w > cx + half_w - 3:
                break
            is_lit = rng.random() > 0.3
            wc = style["window_glow"] if is_lit else style["window_dim"]
            wc = vary_color(wc, 20)
            alpha = rng.randint(150, 230) if is_lit else rng.randint(50, 100)
            draw.rectangle([wx, wy, wx + win_w, wy + win_h], fill=wc + (alpha,))
            if is_lit and tier_name in ("large", "skyscraper"):
                glow = wc + (30,)
                draw.rectangle([wx - 1, wy - 1, wx + win_w + 1, wy + win_h + 1], fill=glow)
                draw.rectangle([wx, wy, wx + win_w, wy + win_h], fill=wc + (alpha,))

    # ── Roof decorations based on style ──
    roof_style = style["roof_style"]

    if roof_style == "pointed" and iso_h > 20:
        # Pointed spire
        spire_h = rng.randint(6, 14)
        spire_color = blend(style["accent"], (200, 200, 200), 0.3) + (220,)
        spire_pts = [
            (cx, top_y - half_h - spire_h),
            (cx - 3, top_y - half_h + 2),
            (cx + 3, top_y - half_h + 2),
        ]
        draw.polygon(spire_pts, fill=spire_color)
        # Spire light
        if rng.random() > 0.4:
            draw.ellipse([cx - 1, top_y - half_h - spire_h - 1, cx + 1, top_y - half_h - spire_h + 1],
                         fill=style["accent"] + (200,))

    elif roof_style == "antenna" and iso_h > 15:
        # Antenna with blinking light
        antenna_h = rng.randint(8, 16)
        antenna_color = (120, 130, 140, 180)
        draw.line([(cx, top_y - half_h), (cx, top_y - half_h - antenna_h)],
                  fill=antenna_color, width=1)
        # Red blinking light at tip
        draw.ellipse([cx - 1, top_y - half_h - antenna_h - 1,
                       cx + 1, top_y - half_h - antenna_h + 1],
                     fill=(255, 50, 50, 220))

    elif roof_style == "dome" and iso_h > 15:
        # Dome on top
        dome_w = half_w * 2 // 3
        dome_h = rng.randint(4, 8)
        dome_color = blend(style["roof"], style["accent"], 0.3) + (200,)
        dome_center_y = top_y - half_h
        draw.ellipse([cx - dome_w, dome_center_y - dome_h,
                       cx + dome_w, dome_center_y + dome_h // 2],
                     fill=dome_color)
        # Dome highlight
        draw.ellipse([cx - dome_w // 2, dome_center_y - dome_h + 1,
                       cx + dome_w // 2, dome_center_y - dome_h // 2],
                     fill=style["accent"] + (60,))

    elif roof_style == "garden":
        # Green rooftop garden
        garden_color = (30, rng.randint(100, 150), 40, 200)
        garden_pts = [
            (cx, top_y - half_h + 1),
            (cx + half_w - 2, top_y + 1),
            (cx, top_y + half_h - 1),
            (cx - half_w + 2, top_y + 1),
        ]
        draw.polygon(garden_pts, fill=garden_color)
        # Little plant dots
        for _ in range(rng.randint(3, 8)):
            px = cx + rng.randint(-half_w // 2, half_w // 2)
            py = top_y + rng.randint(-half_h // 2, half_h // 2)
            pc = (rng.randint(20, 60), rng.randint(130, 200), rng.randint(30, 70), 200)
            draw.rectangle([px, py, px + 1, py + 1], fill=pc)

    elif roof_style == "neon":
        # Neon edge glow on roof
        neon_color = style["accent"] + (180,)
        draw.line([top_w, top_n], fill=neon_color, width=1)
        draw.line([top_n, top_e], fill=neon_color, width=1)
        # Bottom edge neon
        neon_bottom = style["accent"] + (100,)
        draw.line([(cx - half_w, building_base_y), (cx, building_base_y + half_h)],
                  fill=neon_bottom, width=1)
        draw.line([(cx, building_base_y + half_h), (cx + half_w, building_base_y)],
                  fill=neon_bottom, width=1)

    # ── Accent features ──
    features = style.get("features", [])

    if "ledge_glow" in features and iso_h > 30:
        # Horizontal accent line at mid-height
        mid_y = (top_y + building_base_y) // 2
        ledge_color = style["accent"] + (80,)
        draw.line([(cx - half_w, mid_y), (cx, mid_y + half_h // 2)], fill=ledge_color, width=1)
        draw.line([(cx, mid_y + half_h // 2), (cx + half_w, mid_y)], fill=ledge_color, width=1)

    if "neon_sign" in features and tier_name in ("medium", "large", "skyscraper"):
        # Small neon rectangle on right face
        sign_y = top_y + iso_h // 3
        sign_w = min(10, half_w - 4)
        sign_color = style["accent"] + (160,)
        draw.rectangle([cx + 2, sign_y, cx + 2 + sign_w, sign_y + 4], fill=sign_color)

    if "ticker_strip" in features and tier_name in ("large", "skyscraper"):
        # LED ticker strip on the building
        strip_y = top_y + iso_h // 2
        strip_color = style["accent"] + (120,)
        draw.line([(cx - half_w + 2, strip_y), (cx - 2, strip_y + half_h // 3)],
                  fill=strip_color, width=2)

    if "satellite_dish" in features and tier_name in ("large", "skyscraper"):
        # Small satellite dish on roof
        dish_x = cx + half_w // 3
        dish_y = top_y - half_h // 2
        dish_color = (150, 160, 170, 200)
        draw.arc([dish_x - 3, dish_y - 2, dish_x + 3, dish_y + 3],
                 180, 0, fill=dish_color, width=1)
        draw.line([(dish_x, dish_y + 2), (dish_x, dish_y + 5)], fill=dish_color, width=1)

    # ── Base accent glow (for accent_glow neighborhoods) ──
    if style.get("has_accent_glow") and rng.random() > 0.4:
        glow_color = style["accent"] + (25,)
        glow_r = max(half_w, half_h) + 4
        draw.ellipse([cx - glow_r, building_base_y - iso_h // 2 - glow_r // 2,
                       cx + glow_r, building_base_y - iso_h // 2 + glow_r // 2],
                     fill=glow_color)

    # ── Door/entrance at base ──
    if tier_name != "tiny" and rng.random() > 0.3:
        door_w = 3 if tier_name == "medium" else 4
        door_h = 4 if tier_name == "medium" else 6
        door_color = style["accent"] + (100,)
        draw.rectangle([cx - door_w // 2, building_base_y + half_h - door_h,
                         cx + door_w // 2, building_base_y + half_h],
                       fill=door_color)


def generate_neighborhood_sprites(neighborhood_id, style, variants_per_tier):
    """Generate all sprite variants for a neighborhood."""
    sprites = []
    for tier_name, (w, h) in TIERS.items():
        n_variants = variants_per_tier.get(tier_name, 3)
        for v in range(n_variants):
            img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
            draw = ImageDraw.Draw(img)
            draw_iso_building(draw, w, h, style, v, tier_name)

            filename = f"iso_{neighborhood_id}_{tier_name}_{v}.png"
            filepath = os.path.join(OUT_DIR, filename)
            img.save(filepath)
            sprites.append(filename)

    return sprites


def generate_environment_sprites():
    """Generate environment tiles: parks, plazas, empty lots."""
    env_sprites = []

    # Park tile
    for v in range(4):
        img = Image.new("RGBA", (64, 32), (0, 0, 0, 0))
        draw = ImageDraw.Draw(img)
        rng = random.Random(5000 + v)

        # Isometric diamond base (grass)
        grass = (20 + rng.randint(-5, 5), 80 + rng.randint(-10, 10), 30 + rng.randint(-5, 5), 200)
        pts = [(32, 0), (64, 16), (32, 32), (0, 16)]
        draw.polygon(pts, fill=grass)

        # Trees (small green dots)
        for _ in range(rng.randint(2, 5)):
            tx = 16 + rng.randint(0, 32)
            ty = 8 + rng.randint(0, 16)
            ts = rng.randint(3, 6)
            trunk = (60, 40, 20, 180)
            draw.line([(tx, ty + ts), (tx, ty + ts + 3)], fill=trunk, width=1)
            canopy = (rng.randint(20, 50), rng.randint(120, 180), rng.randint(30, 60), 200)
            draw.ellipse([tx - ts, ty, tx + ts, ty + ts], fill=canopy)

        filename = f"iso_park_{v}.png"
        img.save(os.path.join(OUT_DIR, filename))
        env_sprites.append(filename)

    # Street lamp
    for v in range(2):
        img = Image.new("RGBA", (16, 32), (0, 0, 0, 0))
        draw = ImageDraw.Draw(img)
        pole_color = (80, 90, 100, 220)
        draw.line([(8, 28), (8, 10)], fill=pole_color, width=1)
        draw.line([(8, 10), (12, 10)], fill=pole_color, width=1)
        # Light glow
        draw.ellipse([9, 8, 14, 13], fill=(255, 220, 150, 150))
        draw.ellipse([7, 6, 16, 15], fill=(255, 220, 150, 30))

        filename = f"iso_streetlamp_{v}.png"
        img.save(os.path.join(OUT_DIR, filename))
        env_sprites.append(filename)

    return env_sprites


def main():
    total = 0
    all_sprites = []

    # Variants per tier per neighborhood
    # More tiny variants (they're most numerous), fewer skyscrapers
    variants = {
        "tiny": 8,
        "medium": 6,
        "large": 4,
        "skyscraper": 3,
    }

    print("🏙️  Arbitrum City Sprite Generator")
    print("=" * 50)

    for nid, style in NEIGHBORHOODS.items():
        sprites = generate_neighborhood_sprites(nid, style, variants)
        total += len(sprites)
        all_sprites.extend(sprites)
        print(f"  ✅ {style['name']:24s} — {len(sprites)} sprites")

    # Environment sprites
    env = generate_environment_sprites()
    total += len(env)
    all_sprites.extend(env)
    print(f"  ✅ {'Environment':24s} — {len(env)} sprites")

    print("=" * 50)
    print(f"  🎨 Total: {total} sprites generated in {OUT_DIR}")

    # Print sprite keys for updating CityCanvas.jsx
    print("\n// ── Sprite keys for buildSpriteMap() ──")
    print("// Add these to the knownSprites array in CityCanvas.jsx:")
    for nid in NEIGHBORHOODS:
        keys = []
        for tier_name in TIERS:
            n = variants[tier_name]
            for v in range(n):
                keys.append(f"{nid}_{tier_name}_{v}")
        print(f"// {nid}: {', '.join(keys[:4])}...")

    return all_sprites


if __name__ == "__main__":
    main()
