import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';

// Where the site lives: '/' on a custom domain, '/portfolio/' on
// amanibenaoun.github.io/portfolio/. Vite sets it from the `base` option at
// build time, so every file path below works in both places.
const BASE = import.meta.env.BASE_URL;

/**  -------------------------- Scene setup -------------------------- */
const canvas = document.querySelector('#experience-canvas');
const sizes = {
  width: window.innerWidth,
  height: window.innerHeight,
};

const scene = new THREE.Scene();
// Soft background color
scene.background = new THREE.Color('#D9CAD1');

// Narrow field of view (35) keeps walls from looking stretched/lopsided.
const camera = new THREE.PerspectiveCamera(
  35,
  sizes.width / sizes.height,
  0.1,
  1000
);

const renderer = new THREE.WebGLRenderer({
  canvas: canvas,
  antialias: true,
});

renderer.setSize(sizes.width, sizes.height);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const controls = new OrbitControls(camera, renderer.domElement);
// Zoom limits.
controls.minDistance = 20;
controls.maxDistance = 50;
// Don't let the camera go below the floor or swing behind the walls.
controls.minPolarAngle = 0;
controls.maxPolarAngle = Math.PI / 2;
controls.minAzimuthAngle = 0;
controls.maxAzimuthAngle = Math.PI / 2;

controls.enableDamping = true;
controls.dampingFactor = 0.05;

controls.target.set(-0.8, 2.5, 0);

// Starting view, set with three easy knobs:
// - rotation: degrees around the room (0–90, the allowed range).
// - height: degrees above the room (bigger = looking down more).
// - distance: how far away the camera starts (phones start further back).
const startView = {
  rotation: 52,
  height: 12,
  distance: window.innerWidth < 768 ? 45 : 26,
};
camera.position.setFromSphericalCoords(
  startView.distance,
  THREE.MathUtils.degToRad(90 - startView.height),
  THREE.MathUtils.degToRad(startView.rotation)
).add(controls.target);
controls.update();

window.addEventListener('resize', () => {
  sizes.width = window.innerWidth;
  sizes.height = window.innerHeight;

  // Update Camera
  camera.aspect = sizes.width / sizes.height;
  camera.updateProjectionMatrix();

  // Update renderer
  renderer.setSize(sizes.width, sizes.height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
});

/**  -------------------------- Loaders & textures -------------------------- */
// Tracks when the model and texture have finished loading, so the
// welcome screen's Enter! button only becomes clickable once the room is ready.
const loadingManager = new THREE.LoadingManager();

const textureLoader = new THREE.TextureLoader(loadingManager);

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath(BASE + 'draco/');

const loader = new GLTFLoader(loadingManager);
loader.setDRACOLoader(dracoLoader);

const roomTexture = textureLoader.load(BASE + 'textures/ImageTextureSet.webp');
roomTexture.flipY = false;
roomTexture.colorSpace = THREE.SRGBColorSpace;
roomTexture.minFilter = THREE.LinearFilter;
roomTexture.magFilter = THREE.LinearFilter;

const roomMaterial = new THREE.MeshBasicMaterial({ map: roomTexture });

// Glass: objects listed here (or with "Glass" in their Blender name) get
// this see-through, slightly reflective material instead of the bake.
const glassObjectNames = ['Plane018']; // the PC glass
const pmremGenerator = new THREE.PMREMGenerator(renderer);
const glassEnvironment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;

const glassMaterial = new THREE.MeshPhysicalMaterial({
  color: 0xf3e4f1, // tint of the glass 
  transmission: 1, // 1 = fully see-through like real glass
  roughness: 0.1, // 0 = clear glass, higher = frosted
  thickness: 0.1, // how much it bends what's behind it
  ior: 1.5, // index of refraction of real glass
  envMap: glassEnvironment,
  envMapIntensity: 1, // strength of the reflections
  transparent: true,
  depthWrite: false, // so objects behind the glass still show
});

/**  -------------------------- Hover setup -------------------------- */
// Objects (by Blender name) that react when the mouse hovers over them,
// and which effect each one plays:
// - 'tilt': turns a bit and gets bigger while hovered, goes back on leave.
// - 'grow': slowly gets a bit bigger while hovered, shrinks back on leave.
const hoverEffects = {
  About_Me: 'tilt',
  Skills: 'tilt',
  Cactus: 'grow',
  Calendar: 'grow',
  Flower_1: 'grow',
  Flower_2: 'grow',
  Github: 'tilt',
  House_Plant: 'grow',
  Linkedin: 'tilt',
  Medium: 'tilt',
  Mug: 'grow',
  Photo_1: 'grow',
  Photo_2: 'grow',
  Photo_3: 'grow',
  Plant_1: 'grow',
  Plant_2: 'grow',
  Plant_3: 'grow',
  Plant_4: 'grow',
  Plant_5: 'grow',
  Plant_6: 'grow',
  Plant_7: 'grow',
  Plant_8: 'grow',
  Plant_9: 'grow',
  Rock_2: 'grow',
  Rock_3: 'grow',
  Rock_4: 'grow',
  Rock_5: 'grow',
  Rock_6: 'grow',
  Speaker_1: 'grow',
  Speaker_2: 'grow',
};
// 'tilt' settings: how far the object turns (degrees) and around which axis.
const HOVER_ANGLE = 12;
const HOVER_AXIS = new THREE.Vector3(1, 0, 0);

// Objects that tilt around a different axis than HOVER_AXIS.
const tiltAxisOverrides = {
  Github: new THREE.Vector3(0, 0, -1),
  Medium: new THREE.Vector3(0, 0, -1),
  Linkedin: new THREE.Vector3(0, 0, -1),
};
// How much bigger the object gets on hover.
const HOVER_SCALE = 1.25;
const GROW_SCALE = 1.4;
const GROW_DURATION = 0.3;

// Objects that should grow a different amount than GROW_SCALE.
const growScaleOverrides = {
  Rock_: 1.2,
};

const hitboxes = []; // invisible boxes the mouse is tested against

// An invisible box around the object. The mouse is tested against this
// instead of the object itself, so the object moving during the animation
// can't make the hover flicker on and off.
const createHitbox = (object) => {
  object.geometry.computeBoundingBox();
  const box = object.geometry.boundingBox;
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());

  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(size.x, size.y, size.z),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitbox.position.copy(center);
  hitbox.applyMatrix4(object.matrixWorld); // match the object's placement
  hitbox.userData.object = object;
  scene.add(hitbox);
  hitboxes.push(hitbox);
};

// Apply the current hover values (turn + size) to the object.
const applyHover = (object) => {
  const hover = object.userData.hover;
  object.quaternion
    .copy(object.userData.initialQuaternion)
    .premultiply(new THREE.Quaternion().setFromAxisAngle(object.userData.tiltAxis, hover.angle));
  object.scale.copy(object.userData.initialScale).multiplyScalar(hover.scale);
};

const playHoverAnimation = (object, isHovering) => {
  const hover = object.userData.hover;

  if (object.userData.hoverEffect === 'grow') {
    // Grow from its original size while hovered, shrink back on leave.
    gsap.killTweensOf(hover);
    gsap.to(hover, {
      scale: isHovering ? object.userData.growScale : 1,
      duration: GROW_DURATION,
      ease: 'power2.out',
      onUpdate: () => applyHover(object),
    });
    return;
  }

  gsap.killTweensOf(hover);
  // Rotate and scale together in one tween so they stay in sync.
  gsap.to(hover, {
    angle: isHovering ? THREE.MathUtils.degToRad(HOVER_ANGLE) : 0,
    scale: isHovering ? HOVER_SCALE : 1,
    duration: isHovering ? 0.5 : 0.3,
    ease: 'back.out(2)',
    onUpdate: () => applyHover(object),
  });
};

/**  -------------------------- Pictures in the photo frames -------------------------- */
//a picture plane is laid on the front of each Photo_ frame.
const framePictures = {
  Photo_1: BASE + 'images/frame_1.jpg',
  Photo_2: BASE + 'images/frame_2.jpg',
  Photo_3: BASE + 'images/frame_3.jpg',
};
// How much of the frame's front the picture covers.
const FRAME_PICTURE_SIZE = 0.8;

// Find the frame's front.
const findFrontFace = (mesh) => {
  const pos = mesh.geometry.attributes.position;
  const index = mesh.geometry.index;
  const count = index ? index.count : pos.count;
  const vertex = (i) => new THREE.Vector3().fromBufferAttribute(pos, index ? index.getX(i) : i);

  const sides = {};
  for (let i = 0; i < count; i += 3) {
    const triangle = new THREE.Triangle(vertex(i), vertex(i + 1), vertex(i + 2));
    const area = triangle.getArea();
    if (!area) continue;
    const normal = triangle.getNormal(new THREE.Vector3());
    const distance = normal.dot(triangle.a);
    const key = `${normal.toArray().map((n) => n.toFixed(2))}|${distance.toFixed(3)}`;
    sides[key] ||= { normal, distance, area: 0, points: [] };
    sides[key].area += area;
    sides[key].points.push(triangle.a, triangle.b, triangle.c);
  }

  const toCamera = mesh.worldToLocal(camera.position.clone())
    .sub(mesh.worldToLocal(mesh.getWorldPosition(new THREE.Vector3())))
    .normalize();
  const list = Object.values(sides);
  const biggest = Math.max(...list.map((side) => side.area));
  const front = list
    .filter((side) => side.area > biggest * 0.5 && side.normal.dot(toCamera) > 0.2)
    .sort((a, b) => b.distance - a.distance)[0];
  if (!front) return null;

  const worldUp = mesh.worldToLocal(mesh.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 1, 0)))
    .sub(mesh.worldToLocal(mesh.getWorldPosition(new THREE.Vector3())));
  const right = new THREE.Vector3().crossVectors(worldUp, front.normal).normalize();
  const up = new THREE.Vector3().crossVectors(front.normal, right).normalize();

  const r = front.points.map((p) => p.dot(right));
  const u = front.points.map((p) => p.dot(up));
  const [minR, maxR, minU, maxU] = [Math.min(...r), Math.max(...r), Math.min(...u), Math.max(...u)];
  const center = right.clone().multiplyScalar((minR + maxR) / 2)
    .add(up.clone().multiplyScalar((minU + maxU) / 2))
    .add(front.normal.clone().multiplyScalar(front.distance));

  return { normal: front.normal, right, up, center, width: maxR - minR, height: maxU - minU };
};

const addFramePicture = (frame, imagePath) => {
  const face = findFrontFace(frame);
  if (!face) return;
  const width = face.width * FRAME_PICTURE_SIZE;
  const height = face.height * FRAME_PICTURE_SIZE;

  const texture = textureLoader.load(imagePath);
  texture.colorSpace = THREE.SRGBColorSpace;
  fitTexture(texture, width / height);

  const picture = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: texture })
  );
  // Turn the picture to lie flat on the front, just in front of it
  picture.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(face.right, face.up, face.normal));
  picture.position.copy(face.center).add(face.normal.clone().multiplyScalar(0.002));
  frame.add(picture);
};

/**  -------------------------- Swiveling chair -------------------------- */
// The Chair swivels back and forth around the vertical axis.
let chair = null;
const CHAIR_SWING_ANGLE = 20;
const CHAIR_SWING_SPEED = 0.5;

/**  -------------------------- Monitor wallpaper slideshow -------------------------- */
// Picture planes placed on the front of the monitor.
// The images take turns, fading from one to the next.
const MONITOR_NAME = 'Plane004';

const wallpaperImages = [
  BASE + 'images/wallpaper_1.jpg',
  BASE + 'images/wallpaper_2.jpg',
  BASE + 'images/wallpaper_3.jpg',
];
const WALLPAPER_INTERVAL = 30;
const WALLPAPER_FADE = 1;

const wallpaperSettings = {
  width: 0.92,
  height: 0.88,
  offsetUp: 0,
  offsetSide: 0,
};

const wallpaperTextures = wallpaperImages.map((path) => {
  const texture = textureLoader.load(path);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
});

const fitTexture = (texture, screenAspect) => {
  const apply = () => {
    const imageAspect = texture.image.width / texture.image.height;
    if (imageAspect > screenAspect) {
      texture.repeat.set(screenAspect / imageAspect, 1);
    } else {
      texture.repeat.set(1, imageAspect / screenAspect);
    }
    texture.offset.set((1 - texture.repeat.x) / 2, (1 - texture.repeat.y) / 2);
  };
  if (texture.image) apply();
  else texture.onUpdate = apply;
};

const addWallpaper = (monitor) => {
  monitor.geometry.computeBoundingBox();
  const box = monitor.geometry.boundingBox;
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());

  const width = size.z * wallpaperSettings.width;
  const height = size.y * wallpaperSettings.height;
  wallpaperTextures.forEach((texture) => fitTexture(texture, width / height));

  const makeScreen = (distance) => {
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({ map: wallpaperTextures[0], transparent: true })
    );
    screen.rotation.y = Math.PI / 2;
    screen.position.set(
      box.max.x + distance, // just in front of the screen, to avoid flickering
      center.y + wallpaperSettings.offsetUp,
      center.z - wallpaperSettings.offsetSide
    );
    monitor.add(screen); // moves along with the monitor
    return screen;
  };
  const currentScreen = makeScreen(0.002);
  const nextScreen = makeScreen(0.003);
  nextScreen.material.opacity = 0;

  if (wallpaperTextures.length < 2) return

  let index = 0;
  setInterval(() => {
    index = (index + 1) % wallpaperTextures.length;
    nextScreen.material.map = wallpaperTextures[index];
    gsap.fromTo(
      nextScreen.material,
      { opacity: 0 },
      {
        opacity: 1,
        duration: WALLPAPER_FADE,
        onComplete: () => {
          currentScreen.material.map = wallpaperTextures[index];
          nextScreen.material.opacity = 0;
        },
      }
    );
  }, WALLPAPER_INTERVAL * 1000);
};

loader.load(BASE + 'models/portfolio.glb', (glb) => {
  glb.scene.updateMatrixWorld(true);

  glb.scene.traverse((child) => {
    if (child.isMesh) {
      const isGlass = glassObjectNames.includes(child.name) || child.name.includes('Glass');
      child.material = isGlass ? glassMaterial : roomMaterial;

      if (child.name === 'Chair') {
        chair = child;
        chair.userData.initialRotationY = chair.rotation.y;
      }

      const hoverName = Object.keys(hoverEffects).find((name) => child.name.includes(name));
      if (hoverName) {
        child.userData.hoverEffect = hoverEffects[hoverName];
        const overrideName = Object.keys(growScaleOverrides).find((name) => child.name.includes(name));
        child.userData.growScale = overrideName ? growScaleOverrides[overrideName] : GROW_SCALE;
        const axisName = Object.keys(tiltAxisOverrides).find((name) => child.name.includes(name));
        child.userData.tiltAxis = axisName ? tiltAxisOverrides[axisName] : HOVER_AXIS;
        child.userData.initialQuaternion = child.quaternion.clone();
        child.userData.initialScale = child.scale.clone();
        child.userData.hover = { angle: 0, scale: 1 };
        createHitbox(child);
      }
    }
  });

  scene.add(glb.scene);

  const monitor = glb.scene.getObjectByName(MONITOR_NAME);
  if (monitor) addWallpaper(monitor);

  Object.entries(framePictures).forEach(([frameName, imagePath]) => {
    const frame = glb.scene.getObjectByName(frameName);
    if (frame) addFramePicture(frame, imagePath);
  });
});

/**  -------------------------- Raycaster -------------------------- */
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2(10, 10); // start off-screen
let hoveredObject = null;

window.addEventListener('pointermove', (event) => {
  // Hover only follows a real mouse. A finger has no "leave" event, so a
  // tapped object would stay enlarged (taps are handled in the click code).
  if (event.pointerType !== 'mouse') return;
  pointer.x = (event.clientX / sizes.width) * 2 - 1;
  pointer.y = -(event.clientY / sizes.height) * 2 + 1;
});

const updateHover = () => {
  // no hovering the room while the welcome screen, intro or a modal is open
  if (isWelcomeOpen || isIntroPlaying || isModalOpen) return;
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(hitboxes)[0];
  const object = hit ? hit.object.userData.object : null;

  if (object !== hoveredObject) {
    if (hoveredObject) playHoverAnimation(hoveredObject, false);
    if (object) playHoverAnimation(object, true);
    hoveredObject = object;
    document.body.style.cursor = object ? 'pointer' : 'default';
  }
};

/**  -------------------------- Modals -------------------------- */
// Which modal opens when an object (by Blender name) is clicked.
const clickModals = {
  About_Me: document.querySelector('.modal.about'),
  Skills: document.querySelector('.modal.skills'),
  Mug: document.querySelector('.modal.mug'),
};

// Which website opens (in a new tab) when an object is clicked.
const clickLinks = {
  Github: 'https://github.com/AmaniBenaoun',
  Linkedin: 'https://www.linkedin.com/in/amanibenaoun/',
  Medium: 'https://medium.com/@amanibenaoun',
};

const overlay = document.querySelector('.overlay');
let isModalOpen = false;

gsap.set('.modal', { xPercent: -50, yPercent: -50 });

const showModal = (modal) => {
  isModalOpen = true;

  // If a modal is still playing its close animation, stop it now. Otherwise
  // its "hide when done" step would fire later and hide this new modal.
  gsap.killTweensOf([overlay, ...document.querySelectorAll('.modal')]);
  document.querySelectorAll('.modal').forEach((other) => {
    if (other !== modal) other.style.display = 'none';
  });
  controls.enabled = false; // stop the room from rotating behind the modal

  // Undo any hover effect that was playing
  if (hoveredObject) {
    playHoverAnimation(hoveredObject, false);
    hoveredObject = null;
  }
  document.body.style.cursor = 'default';

  modal.style.display = 'block';
  overlay.style.display = 'block';

  // Always start at the top of the text. Otherwise the browser keeps the old
  // scroll position (from the last time it was open, or from before a refresh).
  modal.querySelectorAll('.modal-content').forEach((content) => {
    content.scrollTop = 0;
  });

  gsap.fromTo(overlay, { opacity: 0 }, { opacity: 1, duration: 0.5 });
  gsap.fromTo(
    modal,
    { opacity: 0, scale: 0 },
    { opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(2)' }
  );
};

const hideModal = (modal) => {
  isModalOpen = false;
  controls.enabled = true;

  gsap.to(overlay, { opacity: 0, duration: 0.5 });
  gsap.to(modal, {
    opacity: 0,
    scale: 0,
    duration: 0.5,
    ease: 'back.in(2)',
    onComplete: () => {
      modal.style.display = 'none';
      overlay.style.display = 'none';
    },
  });
};

// Close with the X button, by clicking the dark background, or with Escape
document.querySelectorAll('.modal-exit-button').forEach((button) => {
  button.addEventListener('click', () => hideModal(button.closest('.modal')));
});
overlay.addEventListener('click', () => {
  const openModal = document.querySelector('.modal[style*="display: block"]');
  if (openModal) hideModal(openModal);
});
window.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  const openModal = document.querySelector('.modal[style*="display: block"]');
  if (openModal) hideModal(openModal);
});

// Open a modal when its object is clicked.
// This listens for 'click' rather than 'pointerup' on purpose: after a tap,
// phones send an extra click. With 'pointerup' the overlay would already be
// open under the finger, catch that click and close the modal right away.
const pointerDownAt = new THREE.Vector2();
let pointerDownType = 'mouse'; // 'mouse', 'touch' or 'pen'
canvas.addEventListener('pointerdown', (event) => {
  pointerDownAt.set(event.clientX, event.clientY);
  pointerDownType = event.pointerType;
});
canvas.addEventListener('click', (event) => {
  if (isWelcomeOpen || isIntroPlaying || isModalOpen) return;
  const moved = pointerDownAt.distanceTo(new THREE.Vector2(event.clientX, event.clientY));
  if (moved > 5) return;

  // Use a separate point for the click, so a tap doesn't move the hover pointer
  const clickPoint = new THREE.Vector2(
    (event.clientX / sizes.width) * 2 - 1,
    -(event.clientY / sizes.height) * 2 + 1
  );
  raycaster.setFromCamera(clickPoint, camera);
  const hit = raycaster.intersectObjects(hitboxes)[0];
  if (!hit) return;

  const object = hit.object.userData.object;

  // On touch screens there's no hover, so a tap plays the effect once instead.
  if (pointerDownType !== 'mouse') {
    playHoverAnimation(object, true);
    gsap.delayedCall(0.4, () => playHoverAnimation(object, false));
  }

  const linkName = Object.keys(clickLinks).find((name) => object.name.includes(name));
  if (linkName) {
    // 'noopener' stops the new tab from being able to control this page
    window.open(clickLinks[linkName], '_blank', 'noopener');
    return;
  }

  const modalName = Object.keys(clickModals).find((name) => object.name.includes(name));
  if (modalName) showModal(clickModals[modalName]);
});

/**  -------------------------- Pettable cat (About Me) -------------------------- */
// Clicking the cat makes it bounce, smile and float a heart up.
const catButton = document.querySelector('.pet-cat-button');
const catImage = document.querySelector('.pet-cat-image');
const catCaption = document.querySelector('.pet-cat-caption');
const catBox = document.querySelector('.pet-cat');
const catReplies = ['purrr…', 'more please!', 'mrrrp ♡', '*happy cat noises*', 'best human ever'];
// Emoji pictures (Microsoft Fluent Emoji 3D) in public/images/emoji/
const CAT_NORMAL = BASE + 'images/emoji/cat.png';
const CAT_HAPPY = BASE + 'images/emoji/cat_happy.png';
const heartImages = [
  BASE + 'images/emoji/heart_red.png',
  BASE + 'images/emoji/heart_purple.png',
  BASE + 'images/emoji/heart_two.png',
  BASE + 'images/emoji/heart_sparkling.png',
];
// Load the happy face and hearts early so they show instantly on the first pet
[CAT_HAPPY, ...heartImages].forEach((src) => (new Image().src = src));
let petCount = 0;
let catResetTimer = null;

catButton.addEventListener('click', () => {
  petCount++;

  // Happy face + a little bounce
  catImage.src = CAT_HAPPY;
  gsap.fromTo(catButton, { scale: 0.85 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' });
  const reply = catReplies[(petCount - 1) % catReplies.length];
  catCaption.textContent = `${reply} (petted ${petCount} ${petCount === 1 ? 'time' : 'times'})`;

  // A heart floats up and fades away
  const heart = document.createElement('img');
  heart.className = 'pet-heart';
  heart.src = heartImages[petCount % heartImages.length];
  heart.alt = '';
  catBox.appendChild(heart);
  gsap.fromTo(
    heart,
    { y: 0, x: gsap.utils.random(-50, 50), opacity: 1, scale: 0.6 },
    { y: -70, opacity: 0, scale: 1.2, duration: 1.2, ease: 'power1.out', onComplete: () => heart.remove() }
  );

  // Back to the normal face after a moment
  clearTimeout(catResetTimer);
  catResetTimer = setTimeout(() => (catImage.src = CAT_NORMAL), 1200);
});

/**  -------------------------- Rain sound -------------------------- */
// Audio file: public/audio/rain.mp3 (2-min).
// The sound is ON by default.
const RAIN_VOLUME = 0.4;
const RAIN_FADE_TIME = 1;

const rainSound = new Audio(BASE + 'audio/rain.mp3');
rainSound.loop = true;
rainSound.volume = 0;

// gsap animates this plain value, and we copy it onto the audio each step
const rainVolume = { value: 0 };
const updateRainVolume = () => {
  rainSound.volume = rainVolume.value;
};

const soundToggle = document.querySelector('.sound-toggle');
let isSoundOn = true;

const fadeRainIn = () => {
  gsap.killTweensOf(rainVolume);
  gsap.to(rainVolume, { value: RAIN_VOLUME, duration: RAIN_FADE_TIME, onUpdate: updateRainVolume });
};

const fadeRainOut = () => {
  gsap.killTweensOf(rainVolume);
  gsap.to(rainVolume, {
    value: 0,
    duration: RAIN_FADE_TIME,
    onUpdate: updateRainVolume,
    onComplete: () => rainSound.pause(),
  });
};

const startRain = () => rainSound.play().then(fadeRainIn);

const updateSoundButton = () => {
  soundToggle.classList.toggle('is-on', isSoundOn);
  soundToggle.setAttribute('aria-pressed', String(isSoundOn));
  soundToggle.setAttribute('aria-label', isSoundOn ? 'Turn sound off' : 'Turn sound on');
};

soundToggle.addEventListener('click', () => {
  isSoundOn = !isSoundOn;
  updateSoundButton();
  if (isSoundOn) {
    startRain().catch(() => {}); // ignore if the file is missing
  } else {
    fadeRainOut();
  }
});

// Sound on by default. Try right away (some browsers allow it). Browsers
// that block it only allow sound after an interaction, so on every click,
// tap or key press: if the sound is on but the rain isn't actually playing,
// start it. (Clicks on the sound button itself are handled above.)
const startIfNeeded = (event) => {
  if (soundToggle.contains(event.target)) return;
  if (isSoundOn && rainSound.paused) {
    startRain().catch(() => {}); // still blocked, try again next time
  }
};
['pointerdown', 'pointerup', 'click', 'touchend', 'keydown'].forEach((type) =>
  window.addEventListener(type, startIfNeeded)
);

updateSoundButton();
startRain().catch(() => {});

/**  -------------------------- Welcome screen -------------------------- */
// Shown on top of the room when the page opens. Clicking Enter! counts as
// an interaction, so the browser allows the rain to start right away.
const welcomeScreen = document.querySelector('.welcome-screen');
const welcomeButton = document.querySelector('.welcome-button');
let isWelcomeOpen = true;

// Enable the button once everything has loaded
const enableWelcomeButton = () => {
  clearTimeout(loadingTimeout);
  welcomeButton.disabled = false;
  welcomeButton.textContent = 'Enter!';
};
loadingManager.onLoad = enableWelcomeButton;
// Safety net: if a download hangs (very slow or stalled connection), let
// visitors in anyway after a while instead of leaving them on "Loading…".
const LOADING_TIMEOUT = 20; // seconds
const loadingTimeout = setTimeout(enableWelcomeButton, LOADING_TIMEOUT * 1000);

// Intro: after Enter! is clicked, the objects below play their hover
// animation (grow or tilt) once, then settle back.
const introGroups = [
  { delay: 0, names: ['House_Plant', 'Plant_1', 'Plant_2', 'Plant_3', 'Plant_4', 'Plant_5', 'Plant_6', 'Plant_7', 'Plant_8', 'Plant_9'] },
  { delay: 0.1, names: ['About_Me', 'Skills', 'Mug', 'Cactus'] },
  { delay: 0.2, names: ['Github', 'Linkedin', 'Medium'] },
  { delay: 0.3, names: ['Photo_1', 'Photo_2', 'Photo_3'] },
  { delay: 0.4, names: ['Rock_1', 'Rock_2', 'Rock_3', 'Rock_4', 'Rock_5', 'Rock_6'] },
  { delay: 0.5, names: ['Speaker_1', 'Speaker_2'] },
];
const INTRO_START = 0.5; // wait for the welcome screen to fade (seconds)
const INTRO_STAGGER = 0.15; // gap between objects in the same group
const INTRO_HOLD = 0.3; // how long each object stays grown/tilted
let isIntroPlaying = true; // no hovering until the intro has finished

const playIntroAnimation = () => {
  let lastEnd = 0;
  introGroups.forEach((group) => {
    group.names.forEach((name, index) => {
      const object = scene.getObjectByName(name);
      if (!object || !object.userData.hover) return; // only objects with a hover effect
      const start = INTRO_START + group.delay + index * INTRO_STAGGER;
      gsap.delayedCall(start, () => playHoverAnimation(object, true));
      gsap.delayedCall(start + INTRO_HOLD, () => playHoverAnimation(object, false));
      lastEnd = Math.max(lastEnd, start + INTRO_HOLD + 0.3);
    });
  });
  gsap.delayedCall(lastEnd, () => (isIntroPlaying = false));
};

welcomeButton.addEventListener('click', () => {
  isWelcomeOpen = false;
  if (isSoundOn) startRain().catch(() => {});
  playIntroAnimation();

  // Fade the welcome screen out, then remove it
  gsap.to(welcomeScreen.querySelector('.welcome-card'), {
    scale: 0.9,
    opacity: 0,
    duration: 0.4,
    ease: 'back.in(2)',
  });
  gsap.to(welcomeScreen, {
    opacity: 0,
    duration: 0.6,
    delay: 0.2,
    onComplete: () => welcomeScreen.remove(),
  });
});

/**  -------------------------- Render loop -------------------------- */
const render = () => {
  const elapsed = performance.now() / 1000; // seconds since the page loaded

  if (chair) {
    // Smooth back-and-forth: sin() goes -1 → 1 → -1 forever.
    chair.rotation.y =
      chair.userData.initialRotationY +
      Math.sin(elapsed * CHAIR_SWING_SPEED) * THREE.MathUtils.degToRad(CHAIR_SWING_ANGLE);
  }

  controls.update();
  updateHover();
  renderer.render(scene, camera);
  window.requestAnimationFrame(render);
};

render();
