import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

/*                  Main Variables                  */
const f3dContainer = document.getElementById("f3d-container");
const s3dContainer = document.getElementById("s3d-container");

const timer = new THREE.Timer();
const scene = new THREE.Scene();
const bgScene = new THREE.Scene();
bgScene.background = new THREE.Color(0x1a1a1a);
// scene.background = new THREE.Color(0xff1a1a); // TESTING
const textureLoader = new THREE.TextureLoader();
const bgLoader = new GLTFLoader();
const manLoader = new FBXLoader();
const starsLoader = new FBXLoader();

const star_texture_pathbase = "./textures/goldstar_";
const star_textures = {
  map: textureLoader.load(star_texture_pathbase + "BaseColor.png"),
  metalnessMap: textureLoader.load(star_texture_pathbase + "Metallic.png"),
  normalMap: textureLoader.load(star_texture_pathbase + "Normal.png"),
  roughnessMap: textureLoader.load(star_texture_pathbase + "Roughness.png"),
};
star_textures.map.colorSpace = THREE.SRGBColorSpace;

const star_fbx_model = "./models/goldstar.fbx";

const man_fbx_models = {
  pointing: "./models/man_pointing.fbx",
  dancing: "./models/man_dancing.fbx",
};

let mixer = null;
let manFBX = null;
let stars = [];

let bgMixer = null;
let bgItems = [];

/*                  CAMERA                  */
const camera = new THREE.PerspectiveCamera(40, 9 / 16, 0.1, 1000);
camera.position.set(0, 1.6, 4);
const bgCamera = new THREE.PerspectiveCamera(40, 9 / 16, 0.1, 1000);
bgCamera.position.set(5, 6, 5);
bgCamera.lookAt(0, 0, 0);

/*                  RENDERER                  */
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(4);
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

scene.environment = new THREE.PMREMGenerator(renderer).fromScene(
  new RoomEnvironment(),
  0.04,
).texture;

const bgRenderer = new THREE.WebGLRenderer({ antialias: true });
bgRenderer.setSize(window.innerWidth, window.innerHeight);
bgRenderer.setPixelRatio(2);
bgRenderer.outputEncoding = THREE.sRGBEncoding;
bgRenderer.toneMapping = THREE.ACESFilmicToneMapping;

bgScene.environment = new THREE.PMREMGenerator(bgRenderer).fromScene(
  new RoomEnvironment(),
  0.04,
).texture;

f3dContainer.appendChild(renderer.domElement);
s3dContainer.appendChild(bgRenderer.domElement);

/*                  CONTROLS                  */
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.9, 0);
controls.enableDamping = true;
controls.rotateLeft((Math.PI / 6) * -1);

/*                  BG LOADERS                  */
const bgGroup = new THREE.Group();
bgScene.add(bgGroup);

bgLoader.load("./models/man_on_laptop.glb", (gltf) => {
  const model = gltf.scene;
  model.position.set(0, -5, -2);

  const modelGroup = new THREE.Group().add(model);
  modelGroup.scale.setScalar(0.18);

  bgGroup.add(modelGroup);

  bgMixer = new THREE.AnimationMixer(model);
  bgMixer.clipAction(gltf.animations[0]).play();
});

bgLoader.load("./models/arduino.glb", (gltf) => {
  const model = gltf.scene;
  model.scale.setScalar(0.4);
  bgGroup.add(model);

  bgItems.push({
    object: model,
    angle: 0,
    height: 0.35,
  });
});
bgLoader.load("./models/rpi5.glb", (gltf) => {
  const model = gltf.scene;
  model.scale.setScalar(5);
  bgGroup.add(model);

  bgItems.push({
    object: model,
    angle: Math.PI,
    height: 0.55,
  });
});

function updateBgItems(elapsed, delta) {
  for (const item of bgItems) {
    item.object.position.set(
      Math.cos(item.angle + elapsed * 0.5) * 0.8,
      item.height + Math.sin(elapsed + item.angle) * 0.1,
      Math.sin(item.angle + elapsed * 0.5) * 0.8,
    );
    item.object.rotation.y += delta * 1.5;
  }
}

/*                  STARS LOADERS                  */
function updateStars(elapsed, delta) {
  for (const star of stars) {
    star.object.position.set(
      Math.cos(star.angle + elapsed * 0.3) * 0.5,
      star.height + Math.sin(elapsed + star.angle) * 0.1,
      Math.sin(star.angle + elapsed * 0.3) * 0.5,
    );
    star.object.rotation.y += delta * 2;
  }
}

starsLoader.load(star_fbx_model, (fbx) => {
  fbx.traverse((child) => {
    if (child.isMesh) {
      child.material = new THREE.MeshStandardMaterial({
        map: star_textures.map,
        normalMap: star_textures.normalMap,
        roughnessMap: star_textures.roughnessMap,
        metalnessMap: star_textures.metalnessMap,
        metalness: 1,
        roughness: 0.35,
        envMapIntensity: 2,
      });
    }
  });

  for (let i = 0; i < 3; i++) {
    const star = i === 0 ? fbx : fbx.clone();
    star.scale.setScalar(0.00003 * (0.5 + Math.random() * 0.4));

    stars.push({
      object: star,
      angle: (i / 3) * Math.PI * 2,
      height: 0.7 + Math.random() * 1.1,
    });

    scene.add(star);
  }
});

/*                  MAN LOADERS                  */
function updateMan(fbx, loop) {
  if (manFBX) scene.remove(manFBX);

  fbx.traverse((child) => {
    if (child.isMesh) {
      [child.material].flat().forEach((m) => {
        m.envMapIntensity = 0.15;
        m.shininess = 10;
      });
    }
  });

  scene.add(fbx);
  manFBX = fbx;
  mixer = new THREE.AnimationMixer(fbx);

  const action = mixer.clipAction(fbx.animations[0]);
  action.setLoop(loop);
  if (loop === THREE.LoopOnce) action.clampWhenFinished = true;
  action.play();
  mixer.update(0);

  return action;
}

const manDancingPromise = new Promise((resolve, reject) => {
  manLoader.load(man_fbx_models.dancing, resolve, undefined, reject);
});
manLoader.load(man_fbx_models.pointing, (fbx) => {
  const action = updateMan(fbx, THREE.LoopOnce);

  action.paused = true;
  setTimeout(() => {
    action.paused = false;
  }, 2000);

  mixer.addEventListener("finished", async () => {
    updateMan(await manDancingPromise, THREE.LoopRepeat);
  });
});

/*                  ANIMATOR                  */
function animate(timestamp) {
  requestAnimationFrame(animate);

  const delta = timer.getDelta();
  const elapsed = timer.getElapsed();

  timer.update(timestamp);
  mixer?.update(delta);
  bgMixer?.update(delta);
  controls.update();

  updateStars(elapsed, delta);
  updateBgItems(elapsed, delta);

  bgRenderer.render(bgScene, bgCamera);
  renderer.render(scene, camera);
}

animate();

/*                  MUSIC                  */
// const songButton = document.querySelector("#f3d-container button");
// const audio = new Audio("./song.mp3");

// songButton.addEventListener("click", () => {
//   if (audio.paused) {
//     audio.play();
//     songButton.innerHTML = "Playing...";
//   } else {
//     audio.pause();
//     songButton.innerHTML = "Play Music";
//   }
// });
