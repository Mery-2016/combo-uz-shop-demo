"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Camera, Focus, Home, ImagePlus, Scan } from "lucide-react";
import { buildRoom } from "./BlindRoom";
import { viewInRoom } from "./blind-ar";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Locale } from "@/lib/i18n";
import type { SashInput } from "@/lib/calculator";
import { foldCount, hasTiltingSlats, mountingPlane, verticalSlatCount, type BlindVisual } from "@/lib/blind-visual";

function disposeObject(root: THREE.Object3D) {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.geometry.dispose();
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      for (const property of Object.values(material)) if (property instanceof THREE.Texture) property.dispose();
      material.dispose();
    }
  });
}

export function WindowPreview3D({ sashes, color, visual, phase, position, upperDrop, mounting, depthMm, side, locale, modelUrl, textureUrl, onFallback, frame, transparency, children }: {
  upperDrop?: number;
  frame: string; transparency: number; children: React.ReactNode;
  sashes: SashInput[]; color: string; visual: BlindVisual; phase: number; position: number; mounting?: string; depthMm?: number | null;
  side?: "LEFT" | "RIGHT"; locale: Locale; modelUrl?: string; textureUrl?: string | null; onFallback: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const exportDialog = useRef<HTMLDialogElement>(null);
  const [snapshot, setSnapshot] = useState("");
  useEffect(() => {
    if (!snapshot) return;
    exportDialog.current?.showModal();
    return () => URL.revokeObjectURL(snapshot);
  }, [snapshot]);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  useEffect(()=>()=>{
    rendererRef.current?.dispose();
    rendererRef.current?.forceContextLoss();
    rendererRef.current=null;
  },[]);
  const [photo,setPhoto] = useState("");
  const [notice,setNotice] = useState("");
  const [ar,setAr] = useState(false);
  const action = useRef<(name:string)=>void>(()=>{});
  const savedCamera = useRef<{ direction: THREE.Vector3; zoom: number } | null>(null);
  useEffect(()=>{
    if (document.createElement("a").relList.supports("ar")) setAr(true);
    else navigator.xr?.isSessionSupported("immersive-ar").then(setAr).catch(()=>{});
  },[]);
  useEffect(()=>()=>{if(photo) URL.revokeObjectURL(photo);},[photo]);
  const updatePosition = useRef<(value: number, drop: number) => void>(() => {});
  const positionRef = useRef({ position, drop: upperDrop ?? 0 });
  const adjustablePlisse = upperDrop !== undefined;
  const [mode, setMode] = useState<"generated" | "model" | "unavailable">("generated");
  const ru = locale === "ru";
  const { shape, hardware, zebra } = visual;

  useEffect(() => {
    positionRef.current = { position, drop: upperDrop ?? 0 };
    updatePosition.current(position, upperDrop ?? 0);
  }, [position, upperDrop]);

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = rendererRef.current ?? new THREE.WebGLRenderer({ antialias: true, alpha: true });
      rendererRef.current=renderer;
    } catch {
      setMode("unavailable");
      return;
    }
    setMode("generated");
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.domElement.className = "block h-full w-full";
    container.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.01, 60);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = !!photo;
    controls.minAzimuthAngle = -.92;
    controls.maxAzimuthAngle = .92;
    controls.minPolarAngle = .95;
    controls.maxPolarAngle = 1.92;
    controls.touches.ONE = THREE.TOUCH.ROTATE;
    controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
    const content = new THREE.Group();
    scene.add(content, new THREE.HemisphereLight(0xffffff, 0x64748b, 2.3));
    const light = new THREE.DirectionalLight(0xffedd2, 2.6);
    light.position.set(3, 5, 6);
    scene.add(light);

    const dims = sashes.map(({ widthCm, heightCm }) => [widthCm / 100, heightCm / 100] as const);
    const totalWidth = dims.reduce((sum, [width]) => sum + width, 0);
    const height = Math.max(...dims.map(([, h]) => h), .1);
    const hardwareDepth = Math.max(0.018, (depthMm ?? (hardware === "pleated" ? 22 : 48)) / 1000);
    const metal = new THREE.MeshStandardMaterial({ color: frame, metalness: 0.25, roughness: 0.6 });
    const chainMaterial = new THREE.MeshStandardMaterial({ color: "#c3aa80", roughness: 0.7 });
    const cloth = new THREE.MeshStandardMaterial({ color, roughness: 0.94, side: THREE.DoubleSide });
    const sheer = new THREE.MeshStandardMaterial({
      color: shape === "double" ? "#efece3" : color, transparent: true, opacity: 0.53,
      side: THREE.DoubleSide, roughness: 1, depthWrite: false,
    });
    if (shape === "horizontal") {
      cloth.metalness = 0.45;
      cloth.roughness = 0.42;
    }
    const sheet = new THREE.MeshStandardMaterial({ color: "#ffe6ac", emissive: "#ffc778", transparent: true, opacity: 0.45, roughness: 0.3 });
    const panels: THREE.Group[] = [];
    const movingProfiles: { fabric: THREE.Group; upper: THREE.Mesh; lower: THREE.Mesh; top: number; height: number }[] = [];
    const movingSlats: THREE.Mesh[] = [];
    const tiltHorizontal = shape === "horizontal";
    const vertical = shape === "vertical" || shape === "vertical-sheer";
    let active = true;
    let loadedModel: THREE.Object3D | undefined;
    let importedFabric: THREE.Object3D | undefined;
    const draw = () => renderer.render(scene, camera);
    const room = buildRoom(totalWidth,height,draw);
    if (!photo) scene.add(room.room);
    cloth.transparent = transparency > 0 || zebra;
    cloth.opacity = 1 - transparency / 100;
    sheer.opacity = cloth.opacity;
    sheet.opacity = photo ? 0 : .12;
    sheet.depthWrite = false;
    const assetLoader = new THREE.LoadingManager();
    assetLoader.setURLModifier((url) => {
      if (url.startsWith("blob:") || url.startsWith("data:")) return url;
      const parsed = new URL(url, window.location.href);
      if (parsed.origin === window.location.origin && parsed.pathname.startsWith("/api/media/")) return url;
      throw new Error("3D and texture assets must originate in the demo media library");
    });

    if (!zebra && textureUrl?.startsWith("/api/media/")) {
      new THREE.TextureLoader(assetLoader).load(textureUrl, (texture) => {
        if (!active) { texture.dispose(); return; }
        texture.colorSpace = THREE.SRGBColorSpace;
        cloth.color.set(0xffffff);
        cloth.map = texture;
        cloth.needsUpdate = true;
        if (shape === "sheer" || shape === "vertical-sheer") {
          sheer.map = texture;
          sheer.color.set(0xffffff);
          sheer.needsUpdate = true;
        }
        draw();
      }, undefined, () => {});
    } else if (zebra) {
      const canvas = document.createElement("canvas");
      canvas.width = 16;
      canvas.height = 128;
      const context = canvas.getContext("2d");
      if (context) {
        context.fillStyle = color;
        context.globalAlpha = .17;
        context.fillRect(0, 0, 16, 128);
        context.globalAlpha = 1;
        context.fillRect(0, 0, 16, 72);
        context.fillRect(0, phase * .56, 16, 72);
        const texture = new THREE.CanvasTexture(canvas);
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.y = Math.max(4, Math.round(height * 6));
        texture.colorSpace = THREE.SRGBColorSpace;
        cloth.color.set(0xffffff);
        cloth.map = texture;
      }
    }

    let x = -totalWidth / 2;
    function box(parent: THREE.Group, material: THREE.Material, w: number, h: number, d: number, px: number, py: number, z: number) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      mesh.position.set(px, py, z);
      parent.add(mesh);
      return mesh;
    }
    const mountingOffset = { frame: 0.026, opening: 0.055, ceiling: 0.105, wall: 0.145 }[mountingPlane(mounting)];
    function foldedFabric(panel: THREE.Group, width: number, height: number) {
      const folds = foldCount(shape, height * 100);
      const segments = shape === "pleated" ? folds * 2 : folds * 5;
      const surface = new THREE.PlaneGeometry(width, height, 1, segments);
      const coords = surface.attributes.position;
      for (let i = 0; i < coords.count; i++) {
        const progress = (height / 2 - coords.getY(i)) / height * folds;
        const step = progress % 1;
        const offset = shape === "pleated" ? 1 - Math.abs(step * 2 - 1) : Math.sin(step * Math.PI) ** 2;
        coords.setZ(i, offset * (shape === "pleated" ? 0.024 : 0.064));
      }
      surface.computeVertexNormals();
      const mesh = new THREE.Mesh(surface, cloth);
      mesh.position.y = -height / 2;
      panel.add(mesh);
    }
    for (const [width, sashHeight] of dims) {
      const center = x + width / 2;
      const top = height / 2;
      box(content, sheet, width, sashHeight, 0.032, center, top - sashHeight / 2, 0).name="window-glass";
      box(content, metal, width, 0.035, 0.036, center, top - sashHeight, 0);
      box(content, metal, 0.035, sashHeight, 0.036, x, top - sashHeight / 2, 0);
      box(content, metal, 0.035, sashHeight, 0.036, x + width, top - sashHeight / 2, 0);
      const faceZ = mountingOffset + hardwareDepth;
      const panelWidth = Math.max(0.025, width - 0.025);
      const railHeight = hardware === "cassette" ? hardwareDepth : Math.min(hardwareDepth, 0.032);
      if (adjustablePlisse) {
        const travel = Math.max(0.01, sashHeight - railHeight);
        const start = top - railHeight / 2;
        const fabric = new THREE.Group();
        fabric.position.set(center, start, faceZ);
        foldedFabric(fabric, panelWidth, travel);
        content.add(fabric);
        const upper = box(content, metal, panelWidth, railHeight, hardwareDepth, center, start, faceZ);
        const lower = box(content, metal, panelWidth, railHeight, hardwareDepth, center, start - travel, faceZ);
        movingProfiles.push({ fabric, upper, lower, top: start, height: travel });
      } else if (hardware === "exposed") {
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(hardwareDepth / 2, hardwareDepth / 2, panelWidth, 18), metal);
        tube.rotation.z = Math.PI / 2;
        tube.position.set(center, top, mountingOffset + hardwareDepth / 2);
        content.add(tube);
      } else {
        box(content, metal, width, railHeight, hardwareDepth, center, top, mountingOffset + hardwareDepth / 2);
      }
      if (hardware === "cassette") {
        for (const guideX of [x + 0.011, x + width - 0.011]) {
          box(content, metal, 0.018, sashHeight, 0.022, guideX, top - sashHeight / 2, faceZ);
        }
      }
      if (shape === "double") {
        box(content, metal, width, railHeight, hardwareDepth, center, top, faceZ + 0.019);
        box(content, sheer, panelWidth, sashHeight, 0.003, center, top - sashHeight / 2, faceZ - 0.02);
      }
      if (adjustablePlisse) {
        x += width;
        continue;
      }
      if (vertical) {
        const count = verticalSlatCount(width * 100);
        const pitch = panelWidth / count;
        const tulleSurface = shape === "vertical-sheer"
          ? new THREE.PlaneGeometry(pitch * 1.12, sashHeight - 0.01, 12, 1)
          : undefined;
        if (tulleSurface) {
          const vertices = tulleSurface.attributes.position;
          for (let i = 0; i < vertices.count; i++) {
            vertices.setZ(i, Math.sin(vertices.getX(i) / pitch * Math.PI * 2) * pitch * 0.21);
          }
          tulleSurface.computeVertexNormals();
        }
        for (let i = 0; i < count; i++) {
          const slatX = center - panelWidth / 2 + pitch * (i + 0.5);
          const slatY = top - sashHeight / 2;
          if (tulleSurface) {
            const slat = new THREE.Mesh(tulleSurface, sheer);
            slat.position.set(slatX, slatY, faceZ);
            content.add(slat);
            movingSlats.push(slat);
          } else {
            movingSlats.push(box(content, cloth, pitch * 0.94, sashHeight - 0.01, 0.004, slatX, slatY, faceZ));
          }
        }
      } else if (tiltHorizontal) {
        const count = foldCount(shape, sashHeight * 100);
        const pitch = sashHeight / count;
        for (let i = 0; i < count; i++) {
          movingSlats.push(box(content, cloth, panelWidth, pitch * 0.9, 0.005, center, top - pitch * (i + 0.5), faceZ));
        }
      } else {
        const panel = new THREE.Group();
        panel.position.set(center, top - railHeight / 2, faceZ + (shape === "double" ? 0.022 : 0));
        if (shape === "pleated" || shape === "roman") foldedFabric(panel, panelWidth, sashHeight);
        else box(panel, shape === "sheer" ? sheer : cloth, panelWidth, sashHeight, 0.006, 0, -sashHeight / 2, 0);
        box(panel, metal, panelWidth, 0.018, 0.016, 0, -sashHeight, 0);
        content.add(panel);
        panels.push(panel);
      }
      if (side && shape !== "pleated") {
        const chainX = side === "LEFT" ? x + 0.027 : x + width - 0.027;
        box(content, chainMaterial, 0.007, sashHeight * 0.58, 0.008, chainX, top - sashHeight * 0.29, faceZ + 0.025);
      }
      x += width;
    }
    const span = Math.max(totalWidth, height);
    let distance = span * 2.5;
    camera.far = Math.max(60,span*10);
    camera.position.copy(savedCamera.current?.direction ?? new THREE.Vector3(.12,.08,1)).normalize().multiplyScalar(distance);
    let cameraFrame = 0;
    const cancelMove = () => cancelAnimationFrame(cameraFrame);
    controls.addEventListener("start",cancelMove);
    action.current = (name) => {
      setNotice("");
      if (name==="save") {
        draw();
        renderer.domElement.toBlob((blob) => {
          if (blob) setSnapshot(URL.createObjectURL(blob));
          else setNotice(ru ? "Не удалось сохранить снимок" : "Rasmni saqlab bo‘lmadi");
        }, "image/png");
        return;
      }
      if (name==="ar") {
        viewInRoom(content,span).catch(()=>setNotice(ru?"Не удалось запустить AR":"AR ishga tushmadi"));
        return;
      }
      cancelMove();
      const start = performance.now();
      const from=camera.position.clone();
      const target=controls.target.clone();
      const dest=name==="detail" ? new THREE.Vector3(.23,.09,.56) : new THREE.Vector3(.12,.08,1);
      dest.multiplyScalar(distance);
      const duration=window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 460;
      function step(now:number) {
        const t=duration ? Math.min(1,(now-start)/duration) : 1;
        const eased=t*t*(3-2*t);
        controls.target.copy(target).multiplyScalar(1-eased);
        camera.position.lerpVectors(from,dest,eased);
        controls.update();
        if(t<1) cameraFrame=requestAnimationFrame(step);
      }
      cameraFrame=requestAnimationFrame(step);
    };
    controls.addEventListener("change", draw);
    controls.update();
    const resize = new ResizeObserver(() => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      const zoom = savedCamera.current?.zoom ?? camera.position.length()/distance;
      distance = Math.max(height*2.45,totalWidth*2.25/camera.aspect,1.1);
      controls.minDistance=distance*.32;
      controls.maxDistance=distance*1.95;
      camera.position.setLength(distance*zoom);
      savedCamera.current=null;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      draw();
    });
    resize.observe(container);
    updatePosition.current = (value, drop) => {
      const exposed = Math.min(1, (value + drop) / 100);
      const transmission = hasTiltingSlats(shape) ? 1 - Math.cos(value * Math.PI / 200) : exposed;
      const permeability = transparency / 100 + (zebra ? .36 * (1-phase/100) : 0);
      room.illuminate(transmission + (1-transmission)*Math.min(1,permeability));
      light.intensity = 1.7 + transmission * 1.5;
      sheet.emissiveIntensity = 0.18 + transmission * 0.86;
      container.style.setProperty("--sunlight", String(0.08 + transmission * 0.52));
      const scale = Math.max(shape === "pleated" || shape === "roman" ? 0.1 : 0.025, 1 - value / 100);
      panels.forEach((panel) => { panel.scale.y = scale; });
      movingProfiles.forEach(({ fabric, upper, lower, top, height }) => {
        upper.position.y = top - height * drop / 100;
        lower.position.y = top - height * (1 - value / 100);
        fabric.position.y = upper.position.y;
        fabric.visible = exposed < 1;
        fabric.scale.y = Math.max(0.001, 1 - exposed);
      });
      const angle = value / 100 * Math.PI / 2;
      movingSlats.forEach((slat) => {
        if (tiltHorizontal) slat.rotation.x = angle;
        else slat.rotation.y = angle;
      });
      if (importedFabric && !hasTiltingSlats(shape)) importedFabric.scale.y = importedFabric.userData.originalScaleY * scale;
      draw();
    };
    updatePosition.current(positionRef.current.position, positionRef.current.drop);
    if (modelUrl?.startsWith("/api/media/")) {
      new GLTFLoader(assetLoader).load(modelUrl, ({ scene: model }) => {
        if (!active) { disposeObject(model); return; }
        const bounds = new THREE.Box3().setFromObject(model);
        const modelSize = bounds.getSize(new THREE.Vector3());
        const modelMax = Math.max(modelSize.x, modelSize.y, modelSize.z);
        if (modelMax <= 0 || !Number.isFinite(modelMax)) { disposeObject(model); return; }
        const pivot = new THREE.Group();
        pivot.add(model);
        model.position.sub(bounds.getCenter(new THREE.Vector3()));
        pivot.scale.setScalar(span / modelMax);
        loadedModel = pivot;
        importedFabric = model.getObjectByName("Fabric");
        if (importedFabric && !hasTiltingSlats(shape)) {
          importedFabric.userData.originalScaleY = importedFabric.scale.y;
          content.visible = false;
        } else {
          content.children.forEach((child) => { child.visible = panels.some((panel) => panel === child) || movingSlats.some((slat) => slat === child); });
        }
        scene.add(pivot);
        setMode("model");
        updatePosition.current(positionRef.current.position, positionRef.current.drop);
      }, undefined, () => {});
    }

    return () => {
      active = false;
      cancelMove();
      savedCamera.current={direction:camera.position.clone().normalize(),zoom:camera.position.length()/distance};
      room.release();
      disposeObject(room.room);
      resize.disconnect();
      controls.dispose();
      disposeObject(content);
      if (loadedModel) disposeObject(loadedModel);
      renderer.renderLists.dispose();
      renderer.domElement.remove();
      updatePosition.current = () => {};
    };
  }, [sashes, color, zebra, shape, hardware, phase, mounting, depthMm, side, modelUrl, textureUrl, frame, transparency, photo, ru, adjustablePlisse]);

  return (
    <figure className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
      <div className="room-stage">
      <div ref={host} style={photo ? {backgroundImage:"url("+photo+")",backgroundSize:"cover",backgroundPosition:"center"} : undefined}
        className={mode === "unavailable" ? "hidden" : "sun-stage min-w-0 touch-none"}
        role="img" aria-label={ru ? "Интерактивная 3D-модель жалюзи" : "Jalyuzining interaktiv 3D modeli"} data-blind-shape={shape} />
      {mode!=="unavailable" && <>
        <div className="camera-tools">
          <button type="button" onClick={()=>action.current("home")}><Home/>{ru?"Обзор":"Umumiy"}</button>
          <button type="button" onClick={()=>action.current("detail")}><Focus/>{ru?"Детали":"Tafsilot"}</button>
          {!photo && <button type="button" onClick={()=>action.current("save")}><Camera/>PNG</button>}
          {ar && !modelUrl && <button type="button" onClick={()=>action.current("ar")}><Scan/>AR</button>}
        </div>
        {children}
      </>}
      </div>
      {notice && <p role="status">{notice}</p>}
      {snapshot && <dialog ref={exportDialog} className="config-summary" onClose={() => setSnapshot("")}>
        <h2>{ru ? "Снимок конфигурации" : "Konfiguratsiya rasmi"}</h2>
        <img className="mt-4 w-full bg-neutral-900" src={snapshot} alt={ru ? "Снимок 3D-сцены" : "3D sahna rasmi"}/>
        <div className="mt-4 flex items-center gap-4">
          <a className="gold" download="combo-3d.png" href={snapshot}>{ru ? "Скачать PNG" : "PNG yuklab olish"}</a>
          <button type="button" onClick={() => exportDialog.current?.close()}>{ru ? "Закрыть" : "Yopish"}</button>
        </div>
      </dialog>}
      {mode!=="unavailable" && <div className="photo-tools">
        {photo ? <button onClick={()=>setPhoto("")}>{ru?"Убрать фото":"Rasmni olib tashlash"} ×</button> :
          <label><ImagePlus size={18}/>{ru?"Примерить на фото":"Rasmda sinash"}
            <input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" onChange={event=>{
              const file=event.target.files?.[0];
              if(file && ["image/jpeg","image/png","image/webp"].includes(file.type)) setPhoto(URL.createObjectURL(file));
            }}/>
          </label>}
        <span>{photo ? (ru?"Сдвиг — правой кнопкой или двумя пальцами":"Ikki barmoq bilan suring") : (ru?"Фото остаётся на устройстве":"Rasm qurilmada qoladi")}</span>
      </div>}
      <figcaption className="space-y-2 bg-white p-4 text-sm">
        <p>{mode === "unavailable" ? (ru ? "Устройство не поддерживает 3D-просмотр." : "Qurilma 3D ko‘rishni qo‘llamaydi.") :
          mode === "model" ? (ru ? "Загруженная 3D-модель" : "Yuklangan 3D model") :
            (ru ? "Демонстрационная модель. Перетаскивайте для поворота, используйте колесо или два пальца для приближения." : "Demo model. Burish uchun suring, yaqinlashtirish uchun g‘ildirak yoki ikki barmoqdan foydalaning.")}</p>
        <button type="button" className="underline" onClick={onFallback}>{ru ? "Вернуться к виду 2D" : "2D ko‘rinishga qaytish"}</button>
      </figcaption>
    </figure>
  );
}
