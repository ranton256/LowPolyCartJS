# How I Made This

> **Note:** The initial specification document ("Cart Minimal Reference Engine.md") was created interactively using Google Gemini. This spec was then provided to Claude Code, which implemented the full game engine based on those requirements.

In just under **90 minutes**, **LowPolyCartJS** progressed from an initial concept to a fully functional 3D driving prototype. This project demonstrates a streamlined workflow starting at **6:30 AM** and concluding at **7:53 AM**, using Three.js for rendering, Meshy.ai for generative assets, and Claude Code for rapid implementation.

### Technical Timeline: 6:30 AM – 7:53 AM

The development process was structured into six technical milestones to maintain architectural clarity:

* **Asset Normalization:** Using Meshy.ai, I generated a kart and environmental props (trees, rocks, cones). Because generative models vary in scale and orientation, I built a custom `AssetLoader` that uses bounding box calculations to force all models to a consistent `targetHeight` and center them at origin.
* **Physics Implementation:** I implemented a velocity-based "Tank Drive" system with boolean key state tracking for reliable input handling. The physics loop applies friction and acceleration to ensure the kart has momentum rather than binary on/off movement.
* **Procedural Environment:** A `WorldManager` class was created to scatter props across a grid. I implemented AABB (Axis-Aligned Bounding Box) collision detection between the kart and world objects to handle physical intersections.
* **UI and State Machine:** I added a game state machine to manage the transition from a "3-2-1-GO" countdown to active racing. A CSS-based speedometer was mapped to the kart's velocity, and a lap timer was set to trigger at checkpoints.
* **Serialization:** To preserve specific track layouts, I added a JSON export/import feature. This allows the state of the procedural world to be saved to a local file and reloaded.
* **Audio and Feedback:** I integrated Three.js `PositionalAudio`. The engine sound's playback rate is dynamically adjusted based on velocity, and collision sounds are triggered at the point of impact.

### Core Architecture

The final codebase is organized into modular ES6 files:

* `loader.js`: Handles GLTF loading and geometry normalization.
* `world.js`: Manages prop distribution and JSON serialization.
* `main.js`: Contains the Three.js scene setup, the state machine, and the physics loop.

```
Three.js Scene
├── Main Camera (layer 0 only)
├── Minimap Camera (layers 0 + 1)
├── Kart Model
│   ├── Minimap Marker (layer 1)
│   └── Direction Arrow (layer 1)
├── Ground Plane
├── Lighting (ambient + directional)
└── Procedurally Spawned Props
```

### Bug Fixes and Iterative Debugging

The initial implementation required several rounds of debugging to resolve issues:

| Issue | Root Cause | Fix |
|-------|------------|-----|
| Minimap markers visible in main view | No layer separation | Used Three.js layers system |
| Kart positioned sideways | Wrong rotation angle | Changed `Math.PI` to `Math.PI / 2` |
| Objects half-buried in ground | Bounding box calculated before scale | Recalculate bbox after scaling |
| Camera looking at side of kart | Offset in wrong axis | Adjusted camera offset for rotated model |
| Movement keys rotated wrong | Physics didn't account for model rotation | Added `Math.PI / 2` offset to moveAngle |
| D key causing shimmy/hang | Collision bounce causing re-entry loops | Push kart away from obstacles, zero velocity |
| Left/right steering reversed | Wrong sign on rotation | Swapped += and -= operators |

### Key Technical Solutions

- **Input handling**: Switched from `Set` to boolean `keyState` object for reliable key tracking, with window blur handler to clear stuck keys
- **Collision response**: Push away from obstacle center instead of position revert + bounce, which prevented collision loops
- **Model normalization**: Calculate bounding box after scaling, use `min.y` to ground objects properly
- **Debug instrumentation**: Added visual key state display, collision counter, and velocity monitor for diagnosing issues

### Project Outcomes

By providing Claude Code with a detailed "Master Specification" derived from the initial milestones, the implementation of the core logic was completed in a single session. The iterative debugging process demonstrated the value of adding instrumentation (debug panels, collision counters, key state displays) to quickly identify root causes of gameplay issues.

The project successfully serves its dual purpose: a playable mini-game and a testing environment for verifying the quality and scale of generative 3D assets.

**Repository:** [github.com/ranton256/LowPolyCartJS](https://github.com/ranton256/LowPolyCartJS)
