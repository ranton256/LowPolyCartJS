# How I Made This

In just under **90 minutes**, **LowPolyCartJS** progressed from an initial concept to a fully functional 3D driving prototype. This project demonstrates a streamlined workflow starting at **6:30 AM** and concluding at **7:53 AM**, using Three.js for rendering, Meshy.ai for generative assets, and Claude Code for rapid implementation.

### Technical Timeline: 6:30 AM – 7:53 AM

The development process was structured into six technical milestones to maintain architectural clarity:

* **Asset Normalization:** Using Meshy.ai, I generated a kart and environmental props (trees, rocks, cones). Because generative models vary in scale and orientation, I built a custom `AssetLoader` that uses bounding box calculations to force all models to a consistent `targetHeight` and center them at .
* **Physics Implementation:** I implemented a velocity-based "Tank Drive" system. It uses a `Set` for input tracking to allow simultaneous acceleration and turning. The physics loop applies friction and acceleration to ensure the kart has momentum rather than binary on/off movement.
* **Procedural Environment:** A `WorldManager` class was created to scatter props across a grid. I implemented AABB (Axis-Aligned Bounding Box) collision detection between the kart and world objects to handle physical intersections.
* **UI and State Machine:** I added a game state machine to manage the transition from a "3-2-1-GO" countdown to active racing. A CSS-based speedometer was mapped to the kart's velocity, and a lap timer was set to trigger at .
* **Serialization:** To preserve specific track layouts, I added a JSON export/import feature. This allows the state of the procedural world to be saved to a local file and reloaded.
* **Audio and Feedback:** I integrated Three.js `PositionalAudio`. The engine sound’s playback rate is dynamically adjusted based on velocity, and collision sounds are triggered at the point of impact.

### Core Architecture

The final codebase is organized into modular ES6 files:

* `loader.js`: Handles GLTF loading and geometry normalization.
* `world.js`: Manages prop distribution and JSON serialization.
* `main.js`: Contains the Three.js scene setup, the state machine, and the physics loop.

### Project Outcomes

By providing Claude Code with a detailed "Master Specification" derived from the initial milestones, the implementation of the core logic was completed in a single session. The project successfully serves its dual purpose: a playable mini-game and a testing environment for verifying the quality and scale of generative 3D assets.

**Repository:** [github.com/ranton256/LowPolyCartJS](https://github.com/ranton256/LowPolyCartJS)