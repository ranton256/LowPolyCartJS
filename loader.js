import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three';

/**
 * AssetLoader
 * A utility class to handle loading, scaling, and centering
 * models generated from Meshy.ai.
 */
export class AssetLoader {
    constructor() {
        this.loader = new GLTFLoader();
        this.cache = new Map();
    }

    /**
     * Loads a GLB file and prepares it for the engine.
     * @param {string} url - Path to your .glb file
     * @param {number} targetHeight - Desired height in world units (default 1)
     * @returns {Promise<THREE.Group>}
     */
    async loadModel(url, targetHeight = 1) {
        return new Promise((resolve, reject) => {
            this.loader.load(
                url,
                (gltf) => {
                    const model = gltf.scene;

                    // 1. Shadow Setup
                    model.traverse((node) => {
                        if (node.isMesh) {
                            node.castShadow = true;
                            node.receiveShadow = true;
                            // Ensure textures aren't washed out
                            if (node.material.map) {
                                node.material.map.anisotropy = 16;
                            }
                        }
                    });

                    // 2. Normalization (Scale & Position)
                    // This is vital because AI models often come in at random scales.
                    const box = new THREE.Box3().setFromObject(model);
                    const size = box.getSize(new THREE.Vector3());
                    const center = box.getCenter(new THREE.Vector3());

                    // Scale the model to the target height
                    const scaleFactor = targetHeight / size.y;
                    model.scale.set(scaleFactor, scaleFactor, scaleFactor);

                    // Re-calculate box after scaling to find the bottom
                    const scaledBox = new THREE.Box3().setFromObject(model);
                    const bottom = scaledBox.min.y;

                    // Offset the model so the "feet" or "wheels" are at Y = 0
                    model.position.y -= bottom;
                    // Center on X and Z
                    model.position.x -= center.x * scaleFactor;
                    model.position.z -= center.z * scaleFactor;

                    // Store the URL for serialization
                    model.userData.url = url;
                    model.userData.targetHeight = targetHeight;

                    resolve(model);
                },
                (xhr) => {
                    const percent = (xhr.loaded / xhr.total * 100).toFixed(0);
                    console.log(`Loading ${url}: ${percent}%`);
                },
                (error) => {
                    console.error(`Error loading ${url}:`, error);
                    reject(error);
                }
            );
        });
    }

    /**
     * Load a model and cache it for cloning
     * @param {string} url - Path to the .glb file
     * @param {number} targetHeight - Desired height
     * @returns {Promise<THREE.Group>}
     */
    async loadAndCache(url, targetHeight = 1) {
        const cacheKey = `${url}_${targetHeight}`;

        if (this.cache.has(cacheKey)) {
            return this.cache.get(cacheKey).clone();
        }

        const model = await this.loadModel(url, targetHeight);
        this.cache.set(cacheKey, model);
        return model.clone();
    }

    /**
     * Get a clone of a cached model
     * @param {string} url - Path to the .glb file
     * @param {number} targetHeight - Target height used when caching
     * @returns {THREE.Group|null}
     */
    getClone(url, targetHeight = 1) {
        const cacheKey = `${url}_${targetHeight}`;
        if (this.cache.has(cacheKey)) {
            const clone = this.cache.get(cacheKey).clone();
            clone.userData.url = url;
            clone.userData.targetHeight = targetHeight;
            return clone;
        }
        return null;
    }
}
