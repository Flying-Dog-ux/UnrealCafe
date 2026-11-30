import fs from 'node:fs';
const buf=fs.readFileSync('public/models/cafe.glb'); const l=buf.readUInt32LE(12); const j=JSON.parse(buf.subarray(20,20+l).toString('utf8'));
const acc=j.accessors;
const nodes=j.nodes;
function meshBounds(name){
  const node=nodes.find(n=>n.name===name); if(!node||node.mesh===undefined) return null;
  const mesh=j.meshes[node.mesh]; let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of mesh.primitives){ const a=acc[p.attributes.POSITION]; for(let i=0;i<3;i++){min[i]=Math.min(min[i],a.min[i]);max[i]=Math.max(max[i],a.max[i]);}}
  return {min,max,translation:node.translation,rotation:node.rotation,scale:node.scale};
}
for (const n of ['Painting_Back_canvas','Painting_Back_fL','Painting_Back_fR','Painting_Back_fT','Painting_Back_fB','BarCup_0_body','BarCup_1_body','BarCup_3_body','Stool_0_seat','Stool_1_seat','Stool_2_seat','BarTop','EspBody','Shelf_0','WinJamb_1','WinSill','WinGlass']){
  console.log(n, JSON.stringify(meshBounds(n)));
}
