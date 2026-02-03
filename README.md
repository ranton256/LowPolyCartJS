# LowPolyCartJS

A modular 3D go-kart driving engine built with **Three.js**. This project serves as both a reference implementation for validating low-poly models generated via **Meshy.ai** and a prototype for arcade-style driving mechanics.

![Three.js](https://img.shields.io/badge/Three.js-0.160.0-blue)
![License](https://img.shields.io/badge/License-MIT-green)

![LowPolyCartJS Gameplay](screenshots/screenshot-gameplay.png)

## Features

- **Asset Pipeline** - Robust GLB loader with auto-scaling and normalization for AI-generated models
- **Tank-Drive Physics** - Velocity-based WASD controls with friction, acceleration, and collision detection
- **Procedural World Generation** - Automatic scattering of scenery with configurable density and spacing
- **Dual Camera System** - Chase cam with smooth lerp following + orthographic minimap
- **Game State Machine** - 3-2-1-GO countdown, lap timing, and best time tracking
- **Debug Tools** - Real-time physics tuning via dat.gui, key state display, collision counter
- **Track Persistence** - Export/import world layouts as JSON files

## Quick Start

### Prerequisites

- A local development server (browsers block GLB loading from `file://` protocol)
  - [VS Code Live Server](https://marketplace.visualstudio.com/items?itemName=ritwickdey.LiveServer)
  - Or run `npx serve` / `python -m http.server` in the project directory
- Modern browser with WebGL 2.0 support (Chrome, Firefox, Edge)

### Running the Game

1. Clone or download this repository
2. Start a local development server in the project directory
3. Open `index.html` in your browser
4. Wait for assets to load, then drive!

## Controls

| Key | Action |
|-----|--------|
| `W` / `↑` | Accelerate forward |
| `S` / `↓` | Reverse |
| `A` / `←` | Turn left |
| `D` / `→` | Turn right |
| `R` | Reset kart position |
| `P` | Save track layout to JSON |

Use the **dat.gui** panel (top-right) to tune physics parameters in real-time.

## Project Structure

```
/nkart
├── index.html      # Entry point, UI overlays, import map
├── main.js         # Game loop, physics, state management, camera
├── loader.js       # AssetLoader class for GLB normalization
├── world.js        # WorldManager for procedural generation
└── /assets         # 3D models (GLB format)
    ├── kart.glb
    ├── tree.glb
    ├── rock.glb
    ├── cone.glb
    ├── crate.glb
    ├── tires.glb
    └── cottage.glb
```

## Architecture

### Module Overview

| Module | File | Responsibility |
|--------|------|----------------|
| **Asset Loader** | `loader.js` | Loads GLB files, auto-scales to target height, centers models at Y=0 |
| **World Manager** | `world.js` | Procedural scattering, collision prop tracking, JSON serialization |
| **Physics Engine** | `main.js` | Velocity-based movement, AABB collision detection, boundary enforcement |
| **Game State** | `main.js` | LOADING → STARTING → RACING states, countdown, lap timing |
| **UI System** | `main.js` | Speedometer, timer, debug overlay, minimap rendering |

### Asset Normalization

The `AssetLoader` class handles the unpredictable scales of AI-generated models:

1. Loads GLB via `GLTFLoader`
2. Calculates bounding box and scales model to `targetHeight`
3. Centers model on X/Z axes
4. Positions bottom of model at Y=0 (wheels touch ground)
5. Enables shadow casting/receiving on all meshes

### Physics Model

The kart uses a simplified "tank drive" system:

- **Velocity**: Accumulated via acceleration, decayed by friction each frame
- **Steering**: Only active when velocity > 0.01 (no turning while stopped)
- **Collision**: AABB intersection detection against all world props
- **Response**: Push kart away from obstacle, zero velocity on impact

## Meshy.ai Art Bible

For consistent visuals, generate assets with these parameters:

| Property | Kart | Props |
|----------|------|-------|
| **Polycount** | 2,000 - 3,000 | 500 - 1,200 |
| **Style** | Stylized / Low Poly | Stylized / Low Poly |
| **Texture** | 1024×1024 Flat Shaded | 1024×1024 Flat Shaded |

**Recommended Prompt Suffix:**
> ...stylized low-poly game asset, chunky geometric shapes, vibrant solid colors, clean topology, mobile game aesthetic

**Negative Prompt:**
> photorealistic, hyper-detailed, metallic reflections, glass, blurry textures, messy geometry

## Configuration

Key constants in `main.js`:

```javascript
// Physics tuning
const kartState = {
    velocity: 0,
    maxSpeed: 0.2,
    acceleration: 0.008,
    friction: 0.96,
    turnSpeed: 0.04,
    bounceFactor: -0.3
};

// World generation
const WORLD_CONFIG = {
    size: 100,
    gridDivisions: 20,
    avoidanceRadius: 8  // Clear zone around start
};
```

## Track Persistence

### Saving a Track

Press `P` or click "Save Track" in the GUI to download `track_layout.json`.

### Loading a Track

```javascript
// In main.js or browser console
await world.loadFromJson('path/to/track_layout.json');
```

## Debug Tools

### Console Commands

```javascript
dumpKeyState()  // Log current key state and recent events
clearKeys()     // Force-clear all key states
```

### On-Screen Debug Panel

The bottom-left overlay shows:
- Active keys (W/S/A/D highlighted green when pressed)
- Current velocity
- Collision count
- Game state

## Dependencies

All dependencies are loaded via CDN (import maps):

- [Three.js](https://threejs.org/) v0.160.0 - 3D rendering
- [dat.GUI](https://github.com/dataarts/dat.gui) - Debug interface
- OrbitControls, GLTFLoader from Three.js examples

No build step or `npm install` required.

## Browser Compatibility

Tested on:
- Chrome 120+
- Firefox 120+
- Safari 17+
- Edge 120+

Requires WebGL 2.0 support.

## Future Enhancements

- [ ] Particle systems (exhaust smoke, tire dust)
- [ ] Boost/nitrous mechanic with FOV stretching
- [ ] Positional audio (engine sounds, collision SFX)
- [ ] Ghost car replay for time trials
- [ ] Checkpoint system for lap validation
- [ ] Day/night lighting cycle

## How It Was Made

This project went from concept to functional prototype in **under 90 minutes** using a combination of:

- **Meshy.ai** for generating low-poly 3D assets
- **Claude Code** for rapid implementation from a structured specification
- **Three.js** for rendering and game logic

The development followed six technical milestones: asset normalization, physics implementation, procedural world generation, UI/state machine, track serialization, and audio feedback.

For the full technical breakdown, see **[howmade.md](howmade.md)**.

## License

MIT License - Created for 3D game engine prototyping and Meshy.ai model validation.

## Acknowledgments

- 3D models generated with [Meshy.ai](https://meshy.ai)
- Built with [Three.js](https://threejs.org)
- Debug UI powered by [dat.GUI](https://github.com/dataarts/dat.gui)
