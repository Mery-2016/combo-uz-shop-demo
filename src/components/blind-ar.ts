import * as THREE from "three";

export async function viewInRoom(source: THREE.Group, span: number) {
  const model = source.clone();
  model.children.filter(child => child.name === "window-glass").forEach(child => model.remove(child));
  const link = document.createElement("a");
  if (link.relList.supports("ar")) {
    const { USDZExporter } = await import("three/addons/exporters/USDZExporter.js");
    const data = await new USDZExporter().parseAsync(model, {
      ar: { anchoring: {type:"plane"}, planeAnchoring:{alignment:"vertical"} },
    });
    link.rel="ar";
    link.href=URL.createObjectURL(new Blob([data],{type:"model/vnd.usdz+zip"}));
    link.appendChild(new Image());
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),120000);
    return;
  }
  if (!navigator.xr) throw new Error("unsupported");
  const session = await navigator.xr.requestSession("immersive-ar", {requiredFeatures:["local"]});
  const renderer = new THREE.WebGLRenderer({alpha:true,antialias:true});
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType("local");
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  scene.add(model,new THREE.HemisphereLight(0xffffff,0xbdbdbd,2.5));
  session.addEventListener("end",()=>{
    renderer.setAnimationLoop(null);
    renderer.dispose();
  });
  try {
    await renderer.xr.setSession(session);
    let place = true;
    session.addEventListener("select",()=>{place=true;});
    renderer.setAnimationLoop(()=>{
      if (place) {
        const viewer=renderer.xr.getCamera();
        const forward=viewer.getWorldDirection(new THREE.Vector3());
        forward.y=0;
        model.position.copy(viewer.position).addScaledVector(forward.normalize(),Math.max(1.2,span*1.3));
        model.rotation.y=Math.atan2(-forward.x,-forward.z);
        place=false;
      }
      renderer.render(scene,camera);
    });
  } catch(error) {
    await session.end();
    throw error;
  }
}
