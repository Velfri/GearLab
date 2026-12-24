import * as THREE from 'three';

// Clip against a plane fixed to the assembly, independent of camera rotation.
// Count back/front crossings in the stencil separately for each solid. This
// leaves bores empty and keeps the colours of neighbouring cut faces distinct.
export function sectionView(scene,renderer){
 const plane=new THREE.Plane(),planes=[plane],layer=new THREE.Group();
 const quad=new THREE.PlaneGeometry(1,1),z=new THREE.Vector3(0,0,1);
 const pairs=[];
 scene.add(layer);
 renderer.localClippingEnabled=true;
 const reset=()=>{
  for(const child of layer.children)child.material.dispose();
  layer.clear();pairs.length=0
 };
 function register(source){
  const base=1+3*pairs.length;
  const passes=[THREE.BackSide,THREE.FrontSide].map((side,i)=>{
   const op=i?THREE.DecrementWrapStencilOp:THREE.IncrementWrapStencilOp;
   const mat=new THREE.MeshBasicMaterial({side,depthWrite:false,depthTest:false,colorWrite:false,
    stencilWrite:true,stencilFunc:THREE.AlwaysStencilFunc,stencilZPass:op,clippingPlanes:planes});
   const mesh=new THREE.Mesh(source.geometry,mat);
   mesh.matrixAutoUpdate=false;mesh.renderOrder=base+i;layer.add(mesh);return mesh
  });
  const face=new THREE.Mesh(quad,new THREE.MeshBasicMaterial({
   side:THREE.DoubleSide,stencilWrite:true,stencilRef:0,stencilFunc:THREE.NotEqualStencilFunc
  }));
  face.renderOrder=base+2;
  face.onAfterRender=()=>renderer.clearStencil();
  layer.add(face);pairs.push({source,passes,face})
 }
 function update(cam,assembly,model){
  const active=cam.cut;
  layer.visible=active&&!cam.edges;
  assembly.traverse(o=>{
   const m=o.material;
   if(m&&Boolean(m.clippingPlanes?.length)!==active){
    m.clippingPlanes=active?planes:null;
    m.needsUpdate=true
   }
  });
  if(!active)return;
  if(!pairs.length){
   for(const mesh of assembly.children.slice(0,model.parts.length))register(mesh);
   }
  const axis=cam.cutAxis;
  let range=model.span[axis]||0;
  if(axis===2||model.spatial){
   range=0;
   for(let g of model.parts){
    const along=g.cross?0:2,half=axis===along?g.h/2+(g.bevel?.overhang||0):g.r;
    const center=g.mount?g.mount[axis]:g.cz*(cam.explode?2.4:1);
    range=Math.max(range,2*(Math.abs(center)+half))
   }
  }
  const offset=range*cam.cutPos/200;
  const sign=(axis===1?1:-1)*(cam.cutFlip?-1:1);
  assembly.updateMatrixWorld(true);
  plane.normal.set(0,0,0).setComponent(axis,sign);
  plane.constant=-offset*sign;
  plane.applyMatrix4(assembly.matrixWorld);
  if(layer.visible)for(const {source,passes,face} of pairs){
   for(const pass of passes){
    pass.matrix.copy(source.matrixWorld);pass.matrixWorldNeedsUpdate=true
   }
   plane.coplanarPoint(face.position);
   face.quaternion.setFromUnitVectors(z,plane.normal);
   face.scale.setScalar(6*Math.max(...model.span,range,model.parts[0].h));
   face.material.color.copy(source.material.color).lerp(new THREE.Color(0xffffff),.14)
  }
  return offset
 }
 return {reset,update,distance:ray=>ray.distanceToPlane(plane),removed:p=>plane.distanceToPoint(p)<-1e-6}
}
