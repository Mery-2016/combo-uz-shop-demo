"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Locale } from "@/lib/i18n";
import type { SashInput } from "@/lib/calculator";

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

export function WindowPreview3D({ sashes, color, isStriped, phase, depthMm, side, locale, modelUrl, textureUrl, onFallback }: {
  sashes: SashInput[]; color: string; isStriped: boolean; phase: number; depthMm?: number | null;
  side?: "LEFT" | "RIGHT"; locale: Locale; modelUrl?: string; textureUrl?: string | null; onFallback: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const updateLift = useRef<(value: number) => void>(() => {});
  const [lift, setLift] = useState(0);
  const liftRef = useRef(0);
  const [mode, setMode] = useState<"generated" | "model" | "unavailable">("generated");
  const ru = locale === "ru";

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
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
    controls.enablePan = false;
    controls.touches.ONE = THREE.TOUCH.ROTATE;
    controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
    const content = new THREE.Group();
    scene.add(content, new THREE.HemisphereLight(0xffffff, 0x64748b, 2.3));
    const light = new THREE.DirectionalLight(0xffffff, 2.6);
    light.position.set(3, 5, 6);
    scene.add(light);

    const dims = sashes.map(({ widthCm, heightCm }) => [Math.max(widthCm, 20) / 100, Math.max(heightCm, 20) / 100] as const);
    const totalWidth = dims.reduce((sum, [width]) => sum + width, 0);
    const height = Math.max(...dims.map(([, h]) => h), 1);
    const hardwareDepth = Math.max(0.02, (depthMm ?? 48) / 1000);
    const metal = new THREE.MeshStandardMaterial({ color: "#40506a", metalness: 0.25, roughness: 0.6 });
    const chainMaterial = new THREE.MeshStandardMaterial({ color: "#c3aa80", roughness: 0.7 });
    const cloth = new THREE.MeshStandardMaterial({ color, roughness: 0.94, side: THREE.DoubleSide });
    const sheet = new THREE.MeshStandardMaterial({ color: "#d8e9f2", transparent: true, opacity: 0.32, roughness: 0.3 });
    const panels: THREE.Group[] = [];
    let active = true;
    let loadedModel: THREE.Object3D | undefined;
    let importedFabric: THREE.Object3D | undefined;
    const draw = () => renderer.render(scene, camera);
    const assetLoader = new THREE.LoadingManager();
    assetLoader.setURLModifier((url) => {
      if (url.startsWith("blob:") || url.startsWith("data:")) return url;
      const parsed = new URL(url, window.location.href);
      if (parsed.origin === window.location.origin && parsed.pathname.startsWith("/api/media/")) return url;
      throw new Error("3D and texture assets must originate in the demo media library");
    });

    if (textureUrl?.startsWith("/api/media/")) {
      new THREE.TextureLoader(assetLoader).load(textureUrl, (texture) => {
        if (!active) { texture.dispose(); return; }
        texture.colorSpace = THREE.SRGBColorSpace;
        cloth.color.set(0xffffff);
        cloth.map = texture;
        cloth.needsUpdate = true;
        draw();
      }, undefined, () => {});
    } else if (isStriped) {
      const canvas = document.createElement("canvas");
      canvas.width = 16;
      canvas.height = 128;
      const context = canvas.getContext("2d");
      if (context) {
        context.fillStyle = color;
        context.fillRect(0, 0, 16, 128);
        context.fillStyle = "#fff5e5";
        context.globalAlpha = 0.35;
        context.fillRect(0, (phase / 100) * 48, 16, 46);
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
    }
    for (const [width, sashHeight] of dims) {
      const center = x + width / 2;
      const top = height / 2;
      box(content, sheet, width, sashHeight, 0.032, center, top - sashHeight / 2, 0);
      box(content, metal, width, 0.035, 0.036, center, top - sashHeight, 0);
      box(content, metal, 0.035, sashHeight, 0.036, x, top - sashHeight / 2, 0);
      box(content, metal, 0.035, sashHeight, 0.036, x + width, top - sashHeight / 2, 0);
      box(content, metal, width + 0.04, hardwareDepth, hardwareDepth, center, top, hardwareDepth / 2);
      const panel = new THREE.Group();
      panel.position.set(center, top - hardwareDepth / 2, hardwareDepth);
      box(panel, cloth, width - 0.04, sashHeight, 0.006, 0, -sashHeight / 2, 0);
      box(panel, metal, width - 0.035, 0.025, 0.016, 0, -sashHeight, 0);
      content.add(panel);
      panels.push(panel);
      if (side) {
        const chainX = side === "LEFT" ? x + 0.027 : x + width - 0.027;
        box(content, chainMaterial, 0.01, sashHeight * 0.58, 0.011, chainX, top - sashHeight * 0.29, hardwareDepth + 0.022);
      }
      x += width;
    }
    const span = Math.max(totalWidth, height);
    camera.position.set(span * 0.67, span * 0.48, span * 2.4);
    controls.minDistance = Math.max(0.3, span * 0.85);
    controls.maxDistance = span * 5;
    controls.addEventListener("change", draw);
    controls.update();
    const resize = new ResizeObserver(() => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      draw();
    });
    resize.observe(container);
    updateLift.current = (value) => {
      const scale = Math.max(0.025, 1 - value / 100);
      panels.forEach((panel) => { panel.scale.y = scale; });
      if (importedFabric) importedFabric.scale.y = importedFabric.userData.originalScaleY * scale;
      draw();
    };
    updateLift.current(liftRef.current);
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
        if (importedFabric) {
          importedFabric.userData.originalScaleY = importedFabric.scale.y;
          content.visible = false;
        } else {
          content.children.forEach((child) => { child.visible = child instanceof THREE.Group; });
        }
        scene.add(pivot);
        setMode("model");
        updateLift.current(liftRef.current);
      }, undefined, () => {});
    }

    return () => {
      active = false;
      resize.disconnect();
      controls.dispose();
      disposeObject(content);
      if (loadedModel) disposeObject(loadedModel);
      renderer.dispose();
      renderer.domElement.remove();
      updateLift.current = () => {};
    };
  }, [sashes, color, isStriped, phase, depthMm, side, modelUrl, textureUrl]);

  return (
    <figure className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
      <div ref={host} className={mode === "unavailable" ? "hidden" : "h-72 min-w-0 touch-none sm:h-80"} aria-label={ru ? "3D-модель окна" : "Derazaning 3D modeli"} />
      <figcaption className="space-y-2 bg-white p-4 text-sm">
        <p>{mode === "unavailable" ? (ru ? "Устройство не поддерживает 3D-просмотр." : "Qurilma 3D ko‘rishni qo‘llamaydi.") :
          mode === "model" ? (ru ? "Загруженная 3D-модель" : "Yuklangan 3D model") :
            (ru ? "Демонстрационная модель. Перетаскивайте для поворота, используйте колесо или два пальца для приближения." : "Demo model. Burish uchun suring, yaqinlashtirish uchun g‘ildirak yoki ikki barmoqdan foydalaning.")}</p>
        {mode !== "unavailable" && (
          <label className="block font-medium">{ru ? "Подъём полотна" : "Matoni ko‘tarish"} · {lift}%
            <input className="block w-full accent-amber-500" type="range" min={0} max={100} value={lift} onChange={(event) => {
              const value = Number(event.target.value);
              liftRef.current = value;
              setLift(value);
              updateLift.current(value);
            }} />
          </label>
        )}
        <button type="button" className="underline" onClick={onFallback}>{ru ? "Вернуться к виду 2D" : "2D ko‘rinishga qaytish"}</button>
      </figcaption>
    </figure>
  );
}
