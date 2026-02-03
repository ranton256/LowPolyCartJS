import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as dat from 'dat.gui';
import { AssetLoader } from './loader.js';
import { WorldManager } from './world.js';

// ============================================================================
// CONFIGURATION
// ============================================================================

const ASSETS = {
    kart: 'assets/kart.glb',
    tree: 'assets/tree.glb',
    rock: 'assets/rock.glb',
    cone: 'assets/cone.glb',
    crate: 'assets/crate.glb',
    tires: 'assets/tires.glb',
    cottage: 'assets/cottage.glb'
};

const WORLD_CONFIG = {
    size: 100,
    gridDivisions: 20,
    avoidanceRadius: 8
};

// ============================================================================
// GAME STATE
// ============================================================================

const GAME_STATE = {
    LOADING: 'LOADING',
    STARTING: 'STARTING',
    RACING: 'RACING',
    FINISHED: 'FINISHED'
};

let currentGameState = GAME_STATE.LOADING;

// ============================================================================
// PHYSICS STATE
// ============================================================================

const kartState = {
    velocity: 0,
    maxSpeed: 0.2,
    acceleration: 0.008,
    friction: 0.96,
    turnSpeed: 0.04,
    bounceFactor: -0.3
};

// ============================================================================
// INPUT HANDLING
// ============================================================================

// Track key states directly as booleans for reliability
const keyState = {
    forward: false,
    backward: false,
    left: false,
    right: false
};

// Debug: track last N key events
const keyEventLog = [];
const MAX_LOG_SIZE = 50;

function logKeyEvent(type, code, state) {
    const entry = {
        time: performance.now().toFixed(0),
        type,
        code,
        state: { ...state }
    };
    keyEventLog.push(entry);
    if (keyEventLog.length > MAX_LOG_SIZE) {
        keyEventLog.shift();
    }
}

function updateKeyState(code, pressed) {
    const prevState = { ...keyState };

    switch (code) {
        case 'KeyW':
        case 'ArrowUp':
            keyState.forward = pressed;
            break;
        case 'KeyS':
        case 'ArrowDown':
            keyState.backward = pressed;
            break;
        case 'KeyA':
        case 'ArrowLeft':
            keyState.left = pressed;
            break;
        case 'KeyD':
        case 'ArrowRight':
            keyState.right = pressed;
            break;
        default:
            return; // Don't log non-game keys
    }

    logKeyEvent(pressed ? 'DOWN' : 'UP', code, keyState);
}

document.addEventListener('keydown', (e) => {
    updateKeyState(e.code, true);
});

document.addEventListener('keyup', (e) => {
    updateKeyState(e.code, false);
});

// Clear all keys when window loses focus
window.addEventListener('blur', () => {
    console.log('[INPUT] Window blur - clearing all keys');
    keyState.forward = false;
    keyState.backward = false;
    keyState.left = false;
    keyState.right = false;
    logKeyEvent('BLUR', 'all', keyState);
});

// Debug function to dump key state - call from console: dumpKeyState()
window.dumpKeyState = function() {
    console.log('=== Current Key State ===');
    console.log(JSON.stringify(keyState, null, 2));
    console.log('=== Recent Key Events ===');
    keyEventLog.forEach(e => {
        console.log(`[${e.time}ms] ${e.type} ${e.code} -> F:${e.state.forward} B:${e.state.backward} L:${e.state.left} R:${e.state.right}`);
    });
};

// Debug function to force clear keys - call from console: clearKeys()
window.clearKeys = function() {
    console.log('[INPUT] Manual key clear');
    keyState.forward = false;
    keyState.backward = false;
    keyState.left = false;
    keyState.right = false;
};

// ============================================================================
// THREE.JS SETUP
// ============================================================================

// Scene
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87CEEB); // Sky blue
scene.fog = new THREE.Fog(0x87CEEB, 50, 150);

// Camera
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 5, -10);
camera.layers.set(0); // Main camera only sees layer 0 (not minimap markers)

// Renderer
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

// Orbit Controls (for inspection mode when stopped)
const orbitControls = new OrbitControls(camera, renderer.domElement);
orbitControls.enableDamping = true;
orbitControls.enabled = false; // Disabled during racing

// ============================================================================
// LIGHTING
// ============================================================================

// Ambient light for base visibility
const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);

// Hemisphere light for natural outdoor feel
const hemiLight = new THREE.HemisphereLight(0x87CEEB, 0x228B22, 0.4);
scene.add(hemiLight);

// Directional light (sun) with shadows
const dirLight = new THREE.DirectionalLight(0xffffff, 1.0);
dirLight.position.set(30, 50, 30);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;
dirLight.shadow.camera.near = 0.5;
dirLight.shadow.camera.far = 200;
dirLight.shadow.camera.left = -60;
dirLight.shadow.camera.right = 60;
dirLight.shadow.camera.top = 60;
dirLight.shadow.camera.bottom = -60;
dirLight.shadow.bias = -0.0001;
scene.add(dirLight);

// ============================================================================
// GROUND & HELPERS
// ============================================================================

// Ground plane
const groundGeometry = new THREE.PlaneGeometry(WORLD_CONFIG.size * 2, WORLD_CONFIG.size * 2);
const groundMaterial = new THREE.MeshStandardMaterial({
    color: 0x3d8c40, // Grass green
    roughness: 0.9,
    metalness: 0.0
});
const ground = new THREE.Mesh(groundGeometry, groundMaterial);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Grid helper for scale reference
const grid = new THREE.GridHelper(WORLD_CONFIG.size, WORLD_CONFIG.gridDivisions, 0x555555, 0x333333);
grid.position.y = 0.01; // Slightly above ground to avoid z-fighting
scene.add(grid);

// Axes helper for orientation
const axes = new THREE.AxesHelper(5);
scene.add(axes);

// Start/Finish line
const finishLineGeo = new THREE.PlaneGeometry(10, 2);
const finishLineMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.8
});
const finishLine = new THREE.Mesh(finishLineGeo, finishLineMat);
finishLine.rotation.x = -Math.PI / 2;
finishLine.position.set(0, 0.02, 5);
scene.add(finishLine);

// ============================================================================
// MINIMAP CAMERA
// ============================================================================

const mapSize = 200;
const mapCameraViewSize = 50;

const minimapCamera = new THREE.OrthographicCamera(
    -mapCameraViewSize, mapCameraViewSize,
    mapCameraViewSize, -mapCameraViewSize,
    1, 1000
);
minimapCamera.position.y = 100;
minimapCamera.lookAt(0, 0, 0);
minimapCamera.up.set(0, 0, -1);
minimapCamera.layers.enable(0); // See regular objects
minimapCamera.layers.enable(1); // Also see minimap markers

// ============================================================================
// ASSET LOADING & WORLD GENERATION
// ============================================================================

const loader = new AssetLoader();
const world = new WorldManager(scene, loader);

let kartModel = null;
let kartMarker = null;

async function init() {
    try {
        console.log('Loading kart model...');
        kartModel = await loader.loadModel(ASSETS.kart, 1.2);
        // Adjust rotation so steering wheel faces forward (+Z direction)
        // The model exports sideways, so rotate 90 degrees (PI/2)
        kartModel.rotation.y = Math.PI / 2;
        // Position is now handled by loader (bottom at Y=0, centered on X/Z)
        scene.add(kartModel);

        // Add kart marker for minimap (red circle) - only visible to minimap camera
        const markerGeo = new THREE.CircleGeometry(2, 16);
        const markerMat = new THREE.MeshBasicMaterial({ color: 0xff0000 });
        kartMarker = new THREE.Mesh(markerGeo, markerMat);
        kartMarker.rotation.x = -Math.PI / 2;
        kartMarker.position.y = 50; // High above so it's visible on minimap
        kartMarker.layers.set(1); // Only on layer 1 (minimap only)
        kartModel.add(kartMarker);

        // Direction indicator on marker - only visible to minimap camera
        const arrowGeo = new THREE.ConeGeometry(1, 2, 8);
        const arrowMat = new THREE.MeshBasicMaterial({ color: 0xffff00 });
        const arrow = new THREE.Mesh(arrowGeo, arrowMat);
        arrow.rotation.x = -Math.PI / 2;
        arrow.position.set(0, 50, 2); // High above, slightly forward
        arrow.layers.set(1); // Only on layer 1 (minimap only)
        kartModel.add(arrow);

        console.log('Generating world...');
        // Spawn scenery with the available assets
        await world.spawnScenery(ASSETS.tree, 15, WORLD_CONFIG.size, 4.0, WORLD_CONFIG.avoidanceRadius);
        await world.spawnScenery(ASSETS.rock, 10, WORLD_CONFIG.size, 1.5, WORLD_CONFIG.avoidanceRadius);
        await world.spawnScenery(ASSETS.cone, 12, WORLD_CONFIG.size, 0.8, WORLD_CONFIG.avoidanceRadius);
        await world.spawnScenery(ASSETS.crate, 8, WORLD_CONFIG.size, 1.0, WORLD_CONFIG.avoidanceRadius);
        await world.spawnScenery(ASSETS.tires, 6, WORLD_CONFIG.size, 1.2, WORLD_CONFIG.avoidanceRadius);
        await world.spawnScenery(ASSETS.cottage, 3, WORLD_CONFIG.size, 3.0, 20); // Cottages further from center

        // Hide loading indicator
        document.getElementById('loading').style.display = 'none';

        console.log('World generation complete!');
        startCountdown();

    } catch (err) {
        console.error('Initialization error:', err);
        document.getElementById('loading').innerText = 'Error loading assets. Check console.';
    }
}

// ============================================================================
// COUNTDOWN & GAME STATE
// ============================================================================

let startTime = 0;
let bestTime = Infinity;
let hasCompletedLap = false;

const countdownEl = document.getElementById('countdown-overlay');

function startCountdown() {
    currentGameState = GAME_STATE.STARTING;
    countdownEl.style.display = 'block';

    const sequence = ['3', '2', '1', 'GO!'];
    let index = 0;

    countdownEl.innerText = 'READY';

    setTimeout(() => {
        const interval = setInterval(() => {
            if (index < sequence.length) {
                countdownEl.innerText = sequence[index];
                // Color change for GO!
                if (sequence[index] === 'GO!') {
                    countdownEl.style.color = '#0f0';
                }
                index++;
            } else {
                clearInterval(interval);
                countdownEl.style.display = 'none';
                countdownEl.style.color = '#fff';
                currentGameState = GAME_STATE.RACING;
                startTime = Date.now();
                hasCompletedLap = false;
            }
        }, 1000);
    }, 1000);
}

// ============================================================================
// PHYSICS & COLLISION
// ============================================================================

let previousPosition = new THREE.Vector3();

function updatePhysics(model) {
    if (!model || currentGameState !== GAME_STATE.RACING) return;

    // Store previous position for collision response
    previousPosition.copy(model.position);

    // Acceleration
    if (keyState.forward) {
        kartState.velocity += kartState.acceleration;
    }
    if (keyState.backward) {
        kartState.velocity -= kartState.acceleration;
    }

    // Clamp velocity to max speed
    kartState.velocity = Math.max(-kartState.maxSpeed * 0.5, Math.min(kartState.maxSpeed, kartState.velocity));

    // Steering (only allow turning if moving)
    const isMoving = Math.abs(kartState.velocity) > 0.01;
    if (isMoving) {
        // Reverse steering direction if driving backward
        const direction = kartState.velocity > 0 ? 1 : -1;
        if (keyState.left) {
            model.rotation.y += kartState.turnSpeed * direction;
        }
        if (keyState.right) {
            model.rotation.y -= kartState.turnSpeed * direction;
        }
    }

    // Apply Friction
    kartState.velocity *= kartState.friction;

    // Apply Velocity to Position
    // Offset by PI/2 to account for the model's base rotation
    const moveAngle = model.rotation.y - Math.PI / 2;
    model.position.x += Math.sin(moveAngle) * kartState.velocity;
    model.position.z += Math.cos(moveAngle) * kartState.velocity;

    // Boundary check (keep within world)
    const boundary = WORLD_CONFIG.size * 0.9;
    if (Math.abs(model.position.x) > boundary) {
        model.position.x = Math.sign(model.position.x) * boundary;
        kartState.velocity *= kartState.bounceFactor;
    }
    if (Math.abs(model.position.z) > boundary) {
        model.position.z = Math.sign(model.position.z) * boundary;
        kartState.velocity *= kartState.bounceFactor;
    }

    // Collision detection
    const collision = checkCollisions(model);
    if (collision) {
        // Debug: log collision
        collisionCount++;
        if (collisionCount <= 5 || collisionCount % 60 === 0) {
            console.log(`[COLLISION #${collisionCount}] Hit object. Velocity was: ${kartState.velocity.toFixed(4)}`);
        }

        // Calculate push direction: from obstacle center to kart
        const obstacleBox = new THREE.Box3().setFromObject(collision);
        const obstacleCenter = obstacleBox.getCenter(new THREE.Vector3());

        const pushDir = new THREE.Vector3();
        pushDir.subVectors(model.position, obstacleCenter);
        pushDir.y = 0; // Only push horizontally
        pushDir.normalize();

        // Push kart away from obstacle
        const pushDistance = 0.3;
        model.position.add(pushDir.multiplyScalar(pushDistance));

        // Stop velocity completely to prevent re-entry
        kartState.velocity = 0;

        // Camera shake
        camera.position.x += (Math.random() - 0.5) * 0.3;
        camera.position.y += (Math.random() - 0.5) * 0.2;
    }
}

// Debug: collision counter
let collisionCount = 0;

function checkCollisions(kart) {
    const kartBox = new THREE.Box3().setFromObject(kart);
    // Shrink the kart's hitbox slightly for better feel
    kartBox.expandByScalar(-0.2);

    for (const prop of world.props) {
        const propBox = new THREE.Box3().setFromObject(prop);
        if (kartBox.intersectsBox(propBox)) {
            return prop; // Return the prop we hit for debugging
        }
    }
    return null;
}

// ============================================================================
// CAMERA SYSTEM
// ============================================================================

// Camera offset: positioned behind and above the kart
// Note: kart is rotated PI/2, so "behind" is +X direction in local space
const cameraOffset = new THREE.Vector3(8, 4, 0);
const cameraLookOffset = new THREE.Vector3(-4, 1, 0);

function updateCamera(model) {
    if (!model) return;

    // Calculate target position behind and above the kart
    const offset = cameraOffset.clone();
    offset.applyQuaternion(model.quaternion);
    const targetPosition = model.position.clone().add(offset);

    // Smoothly move camera toward target
    camera.position.lerp(targetPosition, 0.08);

    // Look at a point in front of the kart
    const lookTarget = model.position.clone();
    const lookOffset = cameraLookOffset.clone();
    lookOffset.applyQuaternion(model.quaternion);
    lookTarget.add(lookOffset);
    camera.lookAt(lookTarget);
}

// ============================================================================
// UI UPDATES
// ============================================================================

const needle = document.getElementById('needle');
const speedText = document.getElementById('speed-text');
const currentTimeEl = document.getElementById('current-time');
const bestTimeEl = document.getElementById('best-time');

// Debug elements
const debugForward = document.getElementById('debug-forward');
const debugBackward = document.getElementById('debug-backward');
const debugLeft = document.getElementById('debug-left');
const debugRight = document.getElementById('debug-right');
const debugVelocity = document.getElementById('debug-velocity');
const debugCollisions = document.getElementById('debug-collisions');
const debugState = document.getElementById('debug-state');

function updateUI() {
    // Debug: Update key state display
    debugForward.style.color = keyState.forward ? '#0f0' : '#666';
    debugBackward.style.color = keyState.backward ? '#0f0' : '#666';
    debugLeft.style.color = keyState.left ? '#0f0' : '#666';
    debugRight.style.color = keyState.right ? '#0f0' : '#666';
    debugVelocity.innerText = kartState.velocity.toFixed(4);
    debugCollisions.innerText = collisionCount;
    debugState.innerText = currentGameState;

    // Speedometer
    const speedRatio = Math.min(Math.abs(kartState.velocity) / kartState.maxSpeed, 1);
    const angle = (speedRatio * 180) - 90;
    needle.style.transform = `translateX(-50%) rotate(${angle}deg)`;
    speedText.innerText = Math.floor(speedRatio * 120); // Max "120 km/h"

    // Dynamic FOV based on speed
    const baseFOV = 75;
    const maxFOV = 90;
    camera.fov = baseFOV + (speedRatio * (maxFOV - baseFOV));
    camera.updateProjectionMatrix();

    // Timer
    if (currentGameState === GAME_STATE.RACING) {
        const elapsed = (Date.now() - startTime) / 1000;
        currentTimeEl.innerText = elapsed.toFixed(2);

        // Lap detection (crossing Z = 5 line, moving in positive Z direction)
        if (kartModel) {
            const crossingFinish = kartModel.position.z > 4 && kartModel.position.z < 6 && Math.abs(kartModel.position.x) < 5;
            const movingForward = kartState.velocity > 0.01;

            if (crossingFinish && movingForward && elapsed > 5 && !hasCompletedLap) {
                hasCompletedLap = true;

                if (elapsed < bestTime) {
                    bestTime = elapsed;
                    bestTimeEl.innerText = bestTime.toFixed(2);
                    bestTimeEl.style.color = '#0f0';
                    setTimeout(() => { bestTimeEl.style.color = '#ff0'; }, 1000);
                }

                // Reset for next lap
                setTimeout(() => {
                    startTime = Date.now();
                    hasCompletedLap = false;
                }, 500);
            }
        }
    }
}

// ============================================================================
// DEBUG GUI
// ============================================================================

const gui = new dat.GUI({ name: 'Kart Physics' });

const physicsFolder = gui.addFolder('Handling');
physicsFolder.add(kartState, 'acceleration', 0.001, 0.02).name('Power');
physicsFolder.add(kartState, 'friction', 0.90, 0.99).name('Grip');
physicsFolder.add(kartState, 'turnSpeed', 0.01, 0.1).name('Steering');
physicsFolder.add(kartState, 'maxSpeed', 0.1, 0.5).name('Top Speed');
physicsFolder.open();

const cameraFolder = gui.addFolder('Camera');
cameraFolder.add(cameraOffset, 'y', 2, 10).name('Height');
cameraFolder.add(cameraOffset, 'x', 3, 15).name('Distance');

const controls = {
    resetPosition: () => {
        if (kartModel) {
            // Preserve Y position (set by loader for ground alignment)
            kartModel.position.x = 0;
            kartModel.position.z = 0;
            kartModel.rotation.set(0, Math.PI / 2, 0);
            kartState.velocity = 0;
        }
    },
    saveTrack: () => {
        world.exportToJson();
    },
    regenerateWorld: async () => {
        world.clearProps();
        await world.spawnScenery(ASSETS.tree, 15, WORLD_CONFIG.size, 4.0, WORLD_CONFIG.avoidanceRadius);
        await world.spawnScenery(ASSETS.rock, 10, WORLD_CONFIG.size, 1.5, WORLD_CONFIG.avoidanceRadius);
        await world.spawnScenery(ASSETS.cone, 12, WORLD_CONFIG.size, 0.8, WORLD_CONFIG.avoidanceRadius);
        await world.spawnScenery(ASSETS.crate, 8, WORLD_CONFIG.size, 1.0, WORLD_CONFIG.avoidanceRadius);
        await world.spawnScenery(ASSETS.tires, 6, WORLD_CONFIG.size, 1.2, WORLD_CONFIG.avoidanceRadius);
        await world.spawnScenery(ASSETS.cottage, 3, WORLD_CONFIG.size, 3.0, 20);
    }
};

gui.add(controls, 'resetPosition').name('Reset Kart (R)');
gui.add(controls, 'saveTrack').name('Save Track (P)');
gui.add(controls, 'regenerateWorld').name('New World');

// ============================================================================
// KEYBOARD SHORTCUTS
// ============================================================================

window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyP') controls.saveTrack();
    if (e.code === 'KeyR') controls.resetPosition();
});

// ============================================================================
// WINDOW RESIZE
// ============================================================================

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// ============================================================================
// ANIMATION LOOP
// ============================================================================

function animate() {
    requestAnimationFrame(animate);

    // Update physics
    updatePhysics(kartModel);

    // Update camera
    if (currentGameState === GAME_STATE.RACING && kartModel) {
        updateCamera(kartModel);

        // Minimap camera follows kart
        minimapCamera.position.x = kartModel.position.x;
        minimapCamera.position.z = kartModel.position.z;
    } else {
        orbitControls.update();
    }

    // Update UI
    updateUI();

    // Render main view
    renderer.setViewport(0, 0, window.innerWidth, window.innerHeight);
    renderer.setScissorTest(false);
    renderer.render(scene, camera);

    // Render minimap
    renderer.setScissorTest(true);
    renderer.setScissor(10, 10, mapSize, mapSize);
    renderer.setViewport(10, 10, mapSize, mapSize);
    renderer.clearDepth();
    renderer.render(scene, minimapCamera);
}

// ============================================================================
// START
// ============================================================================

init();
animate();
