#!/usr/bin/env python3
"""
Pixel Lab Sprite Generator for Arbitrum City
Generates all building sprites, ground tiles, environment objects via Pixel Lab API.
Uses JSON-RPC 2.0 over HTTP (MCP protocol) directly.

Rate limit aware: Max 10 concurrent jobs. Submits in batches of 8, waits for
completion before submitting the next batch.
"""

import json
import time
import os
import re
import subprocess
import sys
from pathlib import Path

# Configuration
API_URL = "https://api.pixellab.ai/mcp"
API_TOKEN = "851af267-39b5-4f5a-9d82-2e2b666f148b"
PROJECT_ROOT = Path(__file__).parent.parent
BUILDINGS_DIR = PROJECT_ROOT / "public" / "assets" / "buildings"
TILES_DIR = PROJECT_ROOT / "public" / "assets" / "tiles"
CHARACTERS_DIR = PROJECT_ROOT / "public" / "assets" / "characters"
ENVIRONMENT_DIR = PROJECT_ROOT / "public" / "assets" / "environment"

MAX_CONCURRENT = 8  # Stay under API limit of 10
POLL_INTERVAL = 5   # Seconds between status checks

# Ensure directories exist
for d in [BUILDINGS_DIR, TILES_DIR, CHARACTERS_DIR, ENVIRONMENT_DIR]:
    d.mkdir(parents=True, exist_ok=True)

# Request counter for JSON-RPC IDs
request_id = 0

def next_id():
    global request_id
    request_id += 1
    return request_id

def call_pixellab(tool_name, arguments, retries=3):
    """Call Pixel Lab MCP API via curl and return parsed response."""
    payload = {
        "jsonrpc": "2.0",
        "id": next_id(),
        "method": "tools/call",
        "params": {
            "name": tool_name,
            "arguments": arguments
        }
    }

    for attempt in range(retries):
        try:
            result = subprocess.run(
                ["curl", "-s", "-X", "POST", API_URL,
                 "-H", f"Authorization: Bearer {API_TOKEN}",
                 "-H", "Content-Type: application/json",
                 "-d", json.dumps(payload)],
                capture_output=True, text=True, timeout=60
            )

            # Parse SSE response
            for line in result.stdout.split('\n'):
                if line.startswith('data: '):
                    try:
                        data = json.loads(line[6:])
                        if 'result' in data:
                            text = extract_text(data['result'])
                            if 'Rate limit' in text:
                                print(f"    ⏳ Rate limited, waiting 15s... (attempt {attempt+1})")
                                time.sleep(15)
                                continue
                            return data['result']
                    except json.JSONDecodeError:
                        continue
        except subprocess.TimeoutExpired:
            print(f"    ⏳ Timeout, retrying... (attempt {attempt+1})")
            continue

    print(f"  WARNING: No valid response for {tool_name} after {retries} retries")
    return None

def extract_text(result):
    """Extract text content from MCP result."""
    if not result:
        return ""
    if isinstance(result, str):
        return result
    for content in result.get('content', []):
        if content.get('type') == 'text':
            return content['text']
    return ""

def extract_id(text):
    """Extract UUID from response text."""
    patterns = [
        r'\*\*(?:Tile |Object |Character )?ID:\*\*\s*`([a-f0-9-]+)`',
        r'`([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})`',
    ]
    for pattern in patterns:
        match = re.search(pattern, text)
        if match:
            return match.group(1)
    return None

def download_file(url, filepath):
    """Download file using curl with auth header."""
    result = subprocess.run(
        ["curl", "--fail", "-s", "-L",
         "-H", f"Authorization: Bearer {API_TOKEN}",
         "-o", str(filepath), url],
        capture_output=True, timeout=30
    )
    if result.returncode == 0 and filepath.exists() and filepath.stat().st_size > 100:
        return True
    # Try without auth header (backblaze URLs don't need it)
    result = subprocess.run(
        ["curl", "--fail", "-s", "-L", "-o", str(filepath), url],
        capture_output=True, timeout=30
    )
    return result.returncode == 0 and filepath.exists() and filepath.stat().st_size > 100


# =============================================================================
# NEIGHBORHOOD DEFINITIONS - Cyberpunk architectural styles
# =============================================================================

NEIGHBORHOODS = {
    "defi": {
        "name": "DeFi District",
        "tiny": "small cyberpunk DeFi shop with neon blue signs and digital displays, dark steel facade",
        "medium": "mid-rise DeFi office tower with blue glass windows and holographic trading screens",
        "large": "large DeFi corporate tower with neon blue facade and data streams on walls, chrome trim",
        "skyscraper": "massive DeFi skyscraper with glowing blue spire and holographic ticker wrapping the building",
    },
    "lending": {
        "name": "Lending Quarter",
        "tiny": "small lending kiosk with gold trim and marble columns, vault door",
        "medium": "mid-rise bank building with vault door entrance and classical marble pillars",
        "large": "large lending institution with marble facade and gold dome accents, grand entrance",
        "skyscraper": "massive neo-classical bank tower with golden spire and marble colonnade base",
    },
    "derivatives": {
        "name": "Derivatives Row",
        "tiny": "small derivatives data terminal with antenna and red blinking LED lights",
        "medium": "mid-rise derivatives trading building with antenna array and red LED data readouts",
        "large": "large derivatives tower with multiple antennas and real-time red data displays",
        "skyscraper": "massive derivatives skyscraper with radio antenna spire and red pulsing data walls",
    },
    "options": {
        "name": "Options Alley",
        "tiny": "small options trading booth with amber ticker display and pointed roof",
        "medium": "mid-rise options office with sharp angular design and amber glow windows",
        "large": "large options exchange with pointed spire roof and live amber ticker facade",
        "skyscraper": "tall options tower with amber crystal spire and cascading ticker displays",
    },
    "yield": {
        "name": "Yield Gardens",
        "tiny": "small yield farming greenhouse with solar panels and glowing green plants",
        "medium": "mid-rise yield garden tower with green terraced balconies and vine walls",
        "large": "large yield farming facility with massive rooftop garden and solar array",
        "skyscraper": "tall yield tower with cascading vertical gardens and bioluminescent green vines",
    },
    "bridge": {
        "name": "Bridge District",
        "tiny": "small bridge relay station with antenna and cyan energy conduit",
        "medium": "mid-rise bridge gateway building with steel arch and data transmission tower",
        "large": "large bridge hub with portal arch gateway and glowing cyan energy beams",
        "skyscraper": "massive bridge district tower with interconnected steel arches and cyan beam portal",
    },
    "gaming": {
        "name": "Gaming Zone",
        "tiny": "small neon arcade cabinet shop with colorful pixel displays and RGB lights",
        "medium": "mid-rise gaming center with giant pixel art screen and multicolor neon signs",
        "large": "large gaming arena with massive LED display facade and rainbow neon outline",
        "skyscraper": "massive gaming tower with full-facade pixel art display and neon crown",
    },
    "infra": {
        "name": "Infrastructure Hub",
        "tiny": "small server rack station with cooling fans and green status lights",
        "medium": "mid-rise data center with cooling tower and exposed utility pipes",
        "large": "large infrastructure facility with multiple cooling towers and server halls",
        "skyscraper": "massive infrastructure tower with industrial cooling stacks and green data lights",
    },
    "rwa": {
        "name": "RWA Boulevard",
        "tiny": "small RWA boutique shop with warm brick facade and gold-framed windows",
        "medium": "mid-rise RWA real estate office with brownstone exterior and modern glass lobby",
        "large": "large RWA investment building with elegant brick and glass fusion design",
        "skyscraper": "tall RWA tower with warm brownstone base transitioning to modern glass upper floors",
    },
    "governance": {
        "name": "Governance Plaza",
        "tiny": "small governance voting booth with marble columns and civic emblem",
        "medium": "mid-rise governance hall with domed roof and classical column entrance",
        "large": "large governance capitol building with grand dome and clock tower",
        "skyscraper": "massive governance tower with marble dome crown and ornate clock face",
    },
    "staking": {
        "name": "Staking Heights",
        "tiny": "small staking vault kiosk with blue-silver security panels and pointed roof",
        "medium": "mid-rise staking tower with vault-like facade and blue security glow",
        "large": "large staking fortress with silver spire and blue energy shield accents",
        "skyscraper": "massive staking skyscraper with pointed crystal spire and blue shield dome top",
    },
    "aggregator": {
        "name": "Aggregator Strip",
        "tiny": "small aggregator data node with purple neon glow and flow display",
        "medium": "mid-rise aggregator hub with neon purple accent lines and data flow screens",
        "large": "large aggregator center with interconnected node design and purple energy conduits",
        "skyscraper": "massive aggregator tower with purple neon web pattern and data stream crown",
    },
}

# Size tier configurations for create_tiles_pro
SIZE_TIERS = {
    "tiny":       {"tile_size": 32, "tile_height": 48,  "n_tiles": 8},
    "medium":     {"tile_size": 48, "tile_height": 80,  "n_tiles": 6},
    "large":      {"tile_size": 64, "tile_height": 128, "n_tiles": 4},
    "skyscraper": {"tile_size": 80, "tile_height": 160, "n_tiles": 4},
}

# Ground tile descriptions
GROUND_TILES = [
    "dark asphalt road with white lane markings, cyberpunk city",
    "concrete sidewalk with subtle cracks, urban",
    "neon-lit crosswalk with glowing stripes, cyberpunk",
    "cyberpunk road intersection with embedded LED strips",
    "dark brick plaza with geometric pattern, futuristic",
    "grass park tile with small flowers, urban garden",
    "dark water canal tile with gentle ripples, city river",
    "steel bridge deck with rivets and grating",
    "construction zone with orange barriers, urban",
    "parking lot with white lines on dark asphalt",
    "cobblestone market square, warm lighting",
    "futuristic metro grate with blue underglow",
    "garden path with hedges, cyberpunk park",
    "rooftop helipad with circle marking",
    "industrial concrete with utility covers",
    "zen garden with raked gravel pattern, peaceful",
]

# Environment object descriptions
ENVIRONMENT_OBJECTS = [
    ("street_light", "cyberpunk street lamp with neon blue light, dark metal pole", 32, 64),
    ("tree_cyber", "futuristic bioluminescent tree with glowing cyan leaves", 48, 64),
    ("bench", "dark metal park bench with neon accent strip", 48, 32),
    ("fountain", "cyberpunk water fountain with blue LED ring and holographic spray", 64, 64),
    ("trash_can", "futuristic trash receptacle with recycling hologram", 32, 40),
    ("vending_machine", "neon vending machine with pixel art display and glowing buttons", 32, 48),
    ("phone_booth", "retro-futuristic phone booth with holographic screen", 32, 48),
    ("fire_hydrant", "chrome fire hydrant with blue LED indicator", 32, 32),
    ("mailbox", "cyberpunk mailbox with digital address display", 32, 36),
    ("flower_pot", "large planter with glowing cyberpunk flowers", 32, 40),
    ("bus_stop", "futuristic bus shelter with holographic schedule display", 64, 48),
    ("news_stand", "cyberpunk news kiosk with scrolling holographic headlines", 48, 48),
    ("park_tree", "large cherry blossom tree with pink glowing petals", 64, 80),
    ("bridge_pillar", "steel bridge support pillar with cyan energy conduits", 32, 64),
    ("atm", "holographic ATM terminal with blue glow", 32, 48),
    ("satellite_dish", "rooftop satellite dish with blinking red light", 32, 40),
]

# Character descriptions for pedestrians
PEDESTRIAN_TYPES = [
    ("business_person", "cyberpunk business person in dark suit with glowing blue tie and augmented reality glasses"),
    ("casual_walker", "casual cyberpunk pedestrian in hoodie with neon accents and headphones"),
    ("tourist", "cyberpunk tourist with holographic camera and colorful jacket"),
    ("delivery_bot", "small delivery robot with blue LED eyes and cargo compartment"),
    ("street_vendor", "street food vendor with glowing cart and neon menu sign"),
    ("security_guard", "cyberpunk security guard in dark armor with blue visor"),
]


def poll_tiles_job(tile_id, max_wait=120):
    """Poll a single tiles_pro job until complete. Returns list of download URLs."""
    start = time.time()
    while (time.time() - start) < max_wait:
        result = call_pixellab("get_tiles_pro", {"tile_id": tile_id})
        text = extract_text(result)

        if "Completed" in text or "✅" in text:
            urls = re.findall(r'(https://backblaze\.pixellab\.ai/[^\s\n\)]+\.png)', text)
            if urls:
                return urls
            # Fallback: try any PNG URL
            urls = re.findall(r'(https://[^\s\n\)]+\.png)', text)
            return urls

        if "failed" in text.lower() or "error" in text.lower():
            print(f"    ❌ Job {tile_id[:8]} failed: {text[:80]}")
            return []

        time.sleep(POLL_INTERVAL)

    print(f"    ⏰ Job {tile_id[:8]} timed out after {max_wait}s")
    return []


def poll_object_job(obj_id, max_wait=120):
    """Poll a single map_object job until complete. Returns download URL."""
    start = time.time()
    while (time.time() - start) < max_wait:
        result = call_pixellab("get_map_object", {"object_id": obj_id})
        text = extract_text(result)

        if "ready" in text.lower() or "completed" in text.lower() or "✅" in text:
            dl_url = f"https://api.pixellab.ai/mcp/map-objects/{obj_id}/download"
            return dl_url

        if "failed" in text.lower() or "error" in text.lower():
            print(f"    ❌ Object {obj_id[:8]} failed: {text[:80]}")
            return None

        time.sleep(POLL_INTERVAL)

    print(f"    ⏰ Object {obj_id[:8]} timed out after {max_wait}s")
    return None


def poll_character_job(char_id, max_wait=360):
    """Poll a character job until complete. Returns download info."""
    start = time.time()
    while (time.time() - start) < max_wait:
        result = call_pixellab("get_character", {"character_id": char_id, "include_preview": False})
        text = extract_text(result)

        if "completed" in text.lower() or "Download" in text:
            zip_match = re.search(r'(https://[^\s\n\)]+\.zip)', text)
            if zip_match:
                return {"type": "zip", "url": zip_match.group(1)}
            img_urls = re.findall(r'(https://[^\s\n\)]+\.png)', text)
            if img_urls:
                return {"type": "images", "urls": img_urls}

        if "failed" in text.lower() or "error" in text.lower():
            print(f"    ❌ Character {char_id[:8]} failed: {text[:80]}")
            return None

        time.sleep(10)  # Characters take longer

    print(f"    ⏰ Character {char_id[:8]} timed out after {max_wait}s")
    return None


def process_building_batch(batch):
    """Submit a batch of building jobs and wait for all to complete, then download."""
    jobs = []

    # Submit all jobs in this batch
    for nid, tier in batch:
        config = SIZE_TIERS[tier]
        n = config["n_tiles"]
        base_desc = NEIGHBORHOODS[nid][tier]

        # Build numbered description with variations
        variations = ["", ", with antenna on roof", ", with glowing sign",
                      ", with balcony", ", with satellite dish", ", with pipes",
                      ", with awning", ", with fire escape"]
        desc_parts = [f"{i+1}). {base_desc}{variations[i % len(variations)]}" for i in range(n)]
        description = " ".join(desc_parts)

        print(f"  📤 {nid}/{tier} ({n} tiles, {config['tile_size']}x{config['tile_height']}px)")

        result = call_pixellab("create_tiles_pro", {
            "description": description,
            "tile_type": "isometric",
            "tile_size": config["tile_size"],
            "tile_height": config["tile_height"],
            "n_tiles": n,
            "tile_view": "side",
        })

        text = extract_text(result)
        tile_id = extract_id(text)

        if tile_id:
            jobs.append((tile_id, nid, tier))
            print(f"       → Job {tile_id[:8]}...")
        else:
            print(f"       → FAILED to submit: {text[:80]}")

        time.sleep(0.5)

    if not jobs:
        return 0

    # Wait for initial processing
    print(f"\n  ⏳ Waiting 20s for {len(jobs)} jobs to process...")
    time.sleep(20)

    # Poll and download all jobs in this batch
    downloaded = 0
    for tile_id, nid, tier in jobs:
        urls = poll_tiles_job(tile_id, max_wait=120)
        for i, url in enumerate(urls):
            filename = f"iso_{nid}_{tier}_{i}.png"
            filepath = BUILDINGS_DIR / filename
            if download_file(url, filepath):
                sz = filepath.stat().st_size
                print(f"    ✅ {filename} ({sz} bytes)")
                downloaded += 1
            else:
                print(f"    ❌ Failed: {filename}")

    return downloaded


def generate_buildings():
    """Generate all building sprites in batches respecting rate limits."""
    print("\n" + "=" * 60)
    print("PHASE 1: BUILDING SPRITES")
    print("=" * 60)

    # Build list of all (neighborhood, tier) pairs
    all_pairs = []
    for nid in NEIGHBORHOODS:
        for tier in SIZE_TIERS:
            # Check if already exists
            config = SIZE_TIERS[tier]
            first_file = BUILDINGS_DIR / f"iso_{nid}_{tier}_0.png"
            if first_file.exists() and first_file.stat().st_size > 1000:
                print(f"  ⏭️  Skipping {nid}/{tier} (Pixel Lab sprite exists, {first_file.stat().st_size}B)")
                continue
            all_pairs.append((nid, tier))

    print(f"  📋 {len(all_pairs)} building batches to generate")

    total_downloaded = 0

    # Process in batches of MAX_CONCURRENT
    for i in range(0, len(all_pairs), MAX_CONCURRENT):
        batch = all_pairs[i:i + MAX_CONCURRENT]
        batch_num = i // MAX_CONCURRENT + 1
        total_batches = (len(all_pairs) + MAX_CONCURRENT - 1) // MAX_CONCURRENT
        print(f"\n  --- Batch {batch_num}/{total_batches} ({len(batch)} jobs) ---")
        downloaded = process_building_batch(batch)
        total_downloaded += downloaded
        print(f"  ✅ Batch {batch_num} complete: {downloaded} tiles downloaded")

        # Brief pause between batches
        if i + MAX_CONCURRENT < len(all_pairs):
            print("  ⏳ Waiting 5s between batches...")
            time.sleep(5)

    print(f"\n  🏗️  Total building sprites: {total_downloaded}")
    return total_downloaded


def generate_ground_tiles():
    """Generate ground/map isometric tiles."""
    print("\n" + "=" * 60)
    print("PHASE 2: GROUND TILES")
    print("=" * 60)

    # Check if already generated
    existing = list(TILES_DIR.glob("ground_tile_*.png"))
    if len(existing) >= 14:
        print(f"  ⏭️  Skipping ground tiles ({len(existing)} already exist)")
        return len(existing)

    downloaded = 0

    # Batch 1: First 8 ground tiles
    desc1 = " ".join([f"{i+1}). {GROUND_TILES[i]}" for i in range(8)])
    print(f"  📤 Ground batch 1 (8 tiles, 64px isometric)...")
    result = call_pixellab("create_tiles_pro", {
        "description": desc1,
        "tile_type": "isometric",
        "tile_size": 64,
        "n_tiles": 8,
        "tile_view": "high top-down",
    })
    text = extract_text(result)
    tile_id_1 = extract_id(text)
    if tile_id_1:
        print(f"       → Job {tile_id_1[:8]}...")
    else:
        print(f"       → FAILED: {text[:80]}")

    time.sleep(1)

    # Batch 2: Next 8 ground tiles
    desc2 = " ".join([f"{i+1}). {GROUND_TILES[i+8]}" for i in range(8)])
    print(f"  📤 Ground batch 2 (8 tiles, 64px isometric)...")
    result = call_pixellab("create_tiles_pro", {
        "description": desc2,
        "tile_type": "isometric",
        "tile_size": 64,
        "n_tiles": 8,
        "tile_view": "high top-down",
    })
    text = extract_text(result)
    tile_id_2 = extract_id(text)
    if tile_id_2:
        print(f"       → Job {tile_id_2[:8]}...")
    else:
        print(f"       → FAILED: {text[:80]}")

    # Wait and download
    print(f"\n  ⏳ Waiting 20s for ground tile processing...")
    time.sleep(20)

    for tile_id, offset in [(tile_id_1, 0), (tile_id_2, 8)]:
        if not tile_id:
            continue
        urls = poll_tiles_job(tile_id)
        for i, url in enumerate(urls):
            filename = f"ground_tile_{offset + i}.png"
            filepath = TILES_DIR / filename
            if download_file(url, filepath):
                print(f"    ✅ {filename}")
                downloaded += 1
            else:
                print(f"    ❌ Failed: {filename}")

    print(f"\n  🌍 Ground tiles downloaded: {downloaded}")
    return downloaded


def generate_environment():
    """Generate environment objects in batches."""
    print("\n" + "=" * 60)
    print("PHASE 3: ENVIRONMENT OBJECTS")
    print("=" * 60)

    total_downloaded = 0

    # Process in batches of MAX_CONCURRENT
    for i in range(0, len(ENVIRONMENT_OBJECTS), MAX_CONCURRENT):
        batch = ENVIRONMENT_OBJECTS[i:i + MAX_CONCURRENT]
        batch_num = i // MAX_CONCURRENT + 1
        total_batches = (len(ENVIRONMENT_OBJECTS) + MAX_CONCURRENT - 1) // MAX_CONCURRENT
        print(f"\n  --- Object Batch {batch_num}/{total_batches} ---")

        jobs = []
        for name, desc, w, h in batch:
            filepath = ENVIRONMENT_DIR / f"{name}.png"
            if filepath.exists() and filepath.stat().st_size > 3000:
                print(f"  ⏭️  Skipping {name} (already exists, {filepath.stat().st_size}B)")
                continue

            print(f"  📤 {name} ({w}x{h}px)...")
            result = call_pixellab("create_map_object", {
                "description": desc,
                "width": w,
                "height": h,
                "view": "low top-down",
                "outline": "single color outline",
                "shading": "detailed shading",
                "detail": "high detail",
            })
            text = extract_text(result)
            obj_id = extract_id(text)
            if obj_id:
                jobs.append((obj_id, name))
                print(f"       → Job {obj_id[:8]}...")
            else:
                print(f"       → FAILED: {text[:80]}")
            time.sleep(0.5)

        if not jobs:
            continue

        # Wait and poll
        print(f"\n  ⏳ Waiting 15s for {len(jobs)} objects to process...")
        time.sleep(15)

        for obj_id, name in jobs:
            dl_url = poll_object_job(obj_id, max_wait=120)
            if dl_url:
                filepath = ENVIRONMENT_DIR / f"{name}.png"
                if download_file(dl_url, filepath):
                    sz = filepath.stat().st_size
                    print(f"    ✅ {name}.png ({sz} bytes)")
                    total_downloaded += 1
                else:
                    print(f"    ❌ Failed to download {name}.png")

        # Pause between batches
        if i + MAX_CONCURRENT < len(ENVIRONMENT_OBJECTS):
            time.sleep(5)

    print(f"\n  🌳 Environment objects downloaded: {total_downloaded}")
    return total_downloaded


def generate_characters():
    """Generate pedestrian character sprites."""
    print("\n" + "=" * 60)
    print("PHASE 4: CHARACTER SPRITES")
    print("=" * 60)

    jobs = []

    for name, desc in PEDESTRIAN_TYPES:
        filepath_check = CHARACTERS_DIR / f"{name}.zip"
        dir_check = list(CHARACTERS_DIR.glob(f"{name}_dir*.png"))
        if filepath_check.exists() or len(dir_check) >= 4:
            print(f"  ⏭️  Skipping {name} (already exists)")
            continue

        print(f"  📤 Creating character: {name}...")
        result = call_pixellab("create_character", {
            "description": desc,
            "name": name,
            "body_type": "humanoid",
            "n_directions": 4,
            "size": 32,
            "proportions": '{"type": "preset", "name": "chibi"}',
            "outline": "single color outline",
            "shading": "basic shading",
            "detail": "medium detail",
            "view": "low top-down",
        })
        text = extract_text(result)
        char_id = extract_id(text)
        if char_id:
            jobs.append((char_id, name))
            print(f"       → Job {char_id[:8]}...")
        else:
            print(f"       → FAILED: {text[:80]}")
        time.sleep(1)

    if not jobs:
        print("  No character jobs to process.")
        return 0

    print(f"\n  ⏳ Characters take 2-5 minutes. Polling {len(jobs)} jobs...")

    total_downloaded = 0
    for char_id, name in jobs:
        dl_info = poll_character_job(char_id, max_wait=360)
        if not dl_info:
            continue

        if dl_info["type"] == "zip":
            filepath = CHARACTERS_DIR / f"{name}.zip"
            if download_file(dl_info["url"], filepath):
                print(f"    ✅ {name}.zip")
                total_downloaded += 1
            else:
                print(f"    ❌ Failed: {name}.zip")
        elif dl_info["type"] == "images":
            for i, url in enumerate(dl_info["urls"]):
                filepath = CHARACTERS_DIR / f"{name}_dir{i}.png"
                if download_file(url, filepath):
                    total_downloaded += 1
            print(f"    ✅ {name} ({len(dl_info['urls'])} directions)")

    print(f"\n  🚶 Characters downloaded: {total_downloaded}")
    return total_downloaded


def main():
    print("╔══════════════════════════════════════════════════════════╗")
    print("║  Arbitrum City - Pixel Lab Sprite Generator              ║")
    print("║  Rate-limit aware: max 8 concurrent jobs                 ║")
    print("║  Generating buildings, ground, environment, characters   ║")
    print("╚══════════════════════════════════════════════════════════╝")

    phases = sys.argv[1:] if len(sys.argv) > 1 else ["buildings", "ground", "environment", "characters"]

    totals = {}

    if "buildings" in phases:
        totals["buildings"] = generate_buildings()

    if "ground" in phases:
        totals["ground"] = generate_ground_tiles()

    if "environment" in phases:
        totals["environment"] = generate_environment()

    if "characters" in phases:
        totals["characters"] = generate_characters()

    print("\n" + "=" * 60)
    print("GENERATION COMPLETE!")
    print("=" * 60)
    for phase, count in totals.items():
        print(f"  {phase}: {count} assets")
    print(f"  Total: {sum(totals.values())} assets")
    print(f"\n  Directories:")
    print(f"    Buildings:   {BUILDINGS_DIR}")
    print(f"    Tiles:       {TILES_DIR}")
    print(f"    Environment: {ENVIRONMENT_DIR}")
    print(f"    Characters:  {CHARACTERS_DIR}")
    print("=" * 60)


if __name__ == "__main__":
    main()
