import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export function buildRoom(width: number, height: number, redraw: () => void) {
  const room = new THREE.Group();
  const floorY = -height / 2 - 0.23;
  const edge = width / 2;
  const wall = new THREE.MeshStandardMaterial({color: "#a89983"});
  const oak = new THREE.MeshStandardMaterial({color: "#694632"});
  const linen = new THREE.MeshStandardMaterial({color: "#b8a38a"});
  const dark = new THREE.MeshStandardMaterial({color: "#342e29"});
  const brass = new THREE.MeshStandardMaterial({color: "#bb894f",metalness: .45,roughness:.4});
  function part(material: THREE.Material, w:number, h:number, d:number, x:number, y:number, z:number, radius=0) {
    const geo = radius ? new RoundedBoxGeometry(w,h,d,3,radius) : new THREE.BoxGeometry(w,h,d);
    const mesh = new THREE.Mesh(geo,material);
    mesh.position.set(x,y,z);
    room.add(mesh);
    return mesh;
  }
  const reach = Math.max(6,width*2,height*3);
  for (const side of [-1,1]) {
    part(wall,reach,reach*2,.16,side*(edge+reach/2),0,-.09);
    part(oak,reach,.06,.035,side*(edge+reach/2),floorY+.03,.008);
    part(dark,.035,height,.055,side*edge,0,-.035);
  }
  part(wall,width,reach,.16,0,height/2+reach/2,-.09);
  part(wall,width,.23,.16,0,floorY+.115,-.09);
  part(oak,width+.1,.04,.32,0,-height/2-.021,.02);
  for (let i=0;i<22;i++) {
    part(oak,reach*3,.04,reach/22-.003,0,floorY-.02,(i+.5)*reach/22);
  }
  const sky = new THREE.MeshBasicMaterial({color:0xffecd6});
  part(sky,width+2,height+2,.01,0,0,-.55);
  let disposed = false;
  new THREE.TextureLoader().load("/studio/sky.webp", texture => {
    if (disposed) {texture.dispose();return;}
    texture.colorSpace=THREE.SRGBColorSpace;
    const aspect=(width+2)/(height+2);
    const source=texture.image.width/texture.image.height;
    texture.repeat.set(Math.min(1,aspect/source),Math.min(1,source/aspect));
    texture.offset.set((1-texture.repeat.x)/2,(1-texture.repeat.y)/2);
    sky.map=texture;
    sky.needsUpdate=true;
    redraw();
  });

  // A fluted wall and floating console give the window a sense of scale.
  for (let i=0;i<28;i++) part(oak,.034,reach*2,.048,-edge-.24-i*.05,0,.012);
  const cy=floorY+.68;
  part(oak,1.1,.16,.38,-edge-.65,cy,.21,.012);
  for (const x of [-.23,-1.07]) part(dark,.038,.6,.34,-edge+x,floorY+.3,.21);
  const vase = new THREE.Mesh(new THREE.LatheGeometry([
    new THREE.Vector2(.06,0),new THREE.Vector2(.105,.1),new THREE.Vector2(.09,.21),
    new THREE.Vector2(.035,.26),new THREE.Vector2(.035,.31)
  ],32),dark);
  vase.position.set(-edge-.39,cy+.08,.19);
  room.add(vase);
  for(let i=0;i<7;i++){
    const stem=part(brass,.004,.49,.004,-edge-.39+(i-3)*.04,cy+.58,.19);
    stem.rotation.z=(3-i)*.16;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(1,10,8),oak);
    leaf.position.set(-edge-.39+(i-3)*.08,cy+.78-Math.abs(i-3)*.025,.19);
    leaf.scale.set(.027,.12,.012);
    leaf.rotation.z=stem.rotation.z;
    room.add(leaf);
  }
  const seat=edge+.47;
  part(dark,1.05,.19,.85,seat,floorY+.13,.63,.05);
  part(linen,1.13,.23,.92,seat,floorY+.31,.63,.09);
  part(linen,1.13,.68,.24,seat,floorY+.53,.25,.1);
  for (const side of [-1,1]) part(linen,.18,.44,.84,seat+side*.5,floorY+.43,.62,.08);
  part(oak,.4,.39,.17,seat-.15,floorY+.6,.49,.07).rotation.z=.23;
  const rug = new THREE.Mesh(new THREE.CylinderGeometry(.8,.8,.014,64),linen);
  rug.position.set(0,floorY+.007,1.22);
  rug.scale.x=1.45;
  room.add(rug);
  const glow = new THREE.MeshBasicMaterial({color:0xffd594,transparent:true,depthWrite:false});
  const beam=part(glow,width,.002,1,0,floorY+.017,.5);
  return {
    room,
    illuminate(value:number) {
      beam.scale.z=.1+value*1.55;
      beam.position.z=beam.scale.z/2;
      beam.position.x=-value*.18;
      glow.opacity=.04+.28*value;
      sky.color.setScalar(.55+value*.45);
    },
    release(){disposed=true;}
  };
}
