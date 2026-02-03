import * as THREE from 'three';

/**
 * WorldManager
 * Handles procedural scenery generation, collision tracking, and serialization
 */
export class WorldManager {
    constructor(scene, loader) {
        this.scene = scene;
        this.loader = loader;
        this.props = [];
    }

    /**
     * Scatters objects across a plane
     * @param {string} url - Path to the Meshy.ai GLB
     * @param {number} count - How many to spawn
     * @param {number} range - Area size (e.g., 50 for a 50x50 area)
     * @param {number} targetHeight - Height to normalize models to
     * @param {number} avoidanceRadius - Don't spawn within this distance from center
     */
    async spawnScenery(url, count, range, targetHeight = 1, avoidanceRadius = 5) {
        // Load and cache the base model
        const baseModel = await this.loader.loadModel(url, targetHeight);
        const cacheKey = `${url}_${targetHeight}`;
        this.loader.cache.set(cacheKey, baseModel);

        let spawned = 0;
        let attempts = 0;
        const maxAttempts = count * 3;

        while (spawned < count && attempts < maxAttempts) {
            attempts++;

            // Random Position
            const x = (Math.random() - 0.5) * range;
            const z = (Math.random() - 0.5) * range;

            // Avoidance: Don't spawn within avoidanceRadius of the center (starting line)
            if (Math.sqrt(x * x + z * z) < avoidanceRadius) continue;

            // Check minimum distance from existing props
            const tooClose = this.props.some(prop => {
                const dx = prop.position.x - x;
                const dz = prop.position.z - z;
                return Math.sqrt(dx * dx + dz * dz) < 3; // 3 unit minimum spacing
            });
            if (tooClose) continue;

            const instance = baseModel.clone();

            // Reset all transforms - clone inherits loader's normalization offsets
            instance.position.set(0, 0, 0);
            instance.scale.set(1, 1, 1);

            // Random Rotation (Makes repeated models look unique)
            instance.rotation.y = Math.random() * Math.PI * 2;

            // Apply target height scaling (same as loader does)
            const box = new THREE.Box3().setFromObject(instance);
            const size = box.getSize(new THREE.Vector3());
            const scaleFactor = targetHeight / size.y;

            // Slight Scale Variation on top of target height (Natural look)
            const randomScale = 0.8 + Math.random() * 0.4;
            const finalScale = scaleFactor * randomScale;
            instance.scale.set(finalScale, finalScale, finalScale);

            // Recalculate bounding box after scaling to position bottom at Y=0
            const scaledBox = new THREE.Box3().setFromObject(instance);
            const bottomY = scaledBox.min.y;

            // Set position with X/Z random, Y adjusted so bottom touches ground
            instance.position.set(x, -bottomY, z);

            // Store metadata for serialization
            instance.userData.url = url;
            instance.userData.targetHeight = targetHeight;

            this.scene.add(instance);
            this.props.push(instance);
            spawned++;
        }

        console.log(`Spawned ${spawned}/${count} instances of ${url}`);
    }

    /**
     * Export the current world layout to JSON and trigger download
     */
    exportToJson() {
        const data = this.props.map(prop => ({
            model: prop.userData.url,
            targetHeight: prop.userData.targetHeight,
            pos: {
                x: prop.position.x,
                y: prop.position.y,
                z: prop.position.z
            },
            rot: { y: prop.rotation.y },
            scale: {
                x: prop.scale.x,
                y: prop.scale.y,
                z: prop.scale.z
            }
        }));

        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        const link = document.createElement('a');
        link.href = url;
        link.download = 'track_layout.json';
        link.click();

        URL.revokeObjectURL(url);
        console.log('Track layout exported!');
    }

    /**
     * Load world from a JSON file
     * @param {string} jsonUrl - URL to the JSON file
     */
    async loadFromJson(jsonUrl) {
        const response = await fetch(jsonUrl);
        const layout = await response.json();

        // Clear existing props
        this.clearProps();

        for (const item of layout) {
            const model = await this.loader.loadModel(item.model, item.targetHeight || 1);
            model.position.set(item.pos.x, item.pos.y, item.pos.z);
            model.rotation.y = item.rot.y;
            model.scale.set(item.scale.x, item.scale.y, item.scale.z);

            this.scene.add(model);
            this.props.push(model);
        }

        console.log(`Loaded ${layout.length} props from ${jsonUrl}`);
    }

    /**
     * Clear all props from the world
     */
    clearProps() {
        for (const prop of this.props) {
            this.scene.remove(prop);
            // Dispose of geometries and materials
            prop.traverse((node) => {
                if (node.isMesh) {
                    node.geometry?.dispose();
                    if (node.material) {
                        if (Array.isArray(node.material)) {
                            node.material.forEach(m => m.dispose());
                        } else {
                            node.material.dispose();
                        }
                    }
                }
            });
        }
        this.props = [];
    }

    /**
     * Get bounding boxes for all props (for collision detection)
     * @returns {THREE.Box3[]}
     */
    getPropBoundingBoxes() {
        return this.props.map(prop => new THREE.Box3().setFromObject(prop));
    }
}
