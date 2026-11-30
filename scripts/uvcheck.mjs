import fs from "node:fs";
const buf=fs.readFileSync("public/models/cafe.glb");
const jsonLen=buf.readUInt32LE(12);
const j=JSON.parse(buf.subarray(20,20+jsonLen).toString("utf8"));
const nameToNode=new Map(j.nodes.map((n,i)=>[n.name,i]));
function primInfo(meshIdx){ const m=j.meshes[meshIdx]; return {name:m.name, prims:m.primitives.map(p=>({attrs:Object.keys(p.attributes), mat:p.material, indices:p.indices}))}; }
for(const name of ["Painting_Back_canvas","Painting_Left_canvas","Floor_Planks","Floor_Slab","BarTop","BarCup_0_body","Ceiling","WinGlass"]){
  const idx=nameToNode.get(name); if(idx===undefined){console.log(name,"NOT FOUND");continue;}
  const n=j.nodes[idx]; console.log(name, "nodeIdx",idx, "mesh", n.mesh, "rotation", n.rotation, "translation", n.translation, "scale", n.scale, n.mesh!==undefined?JSON.stringify(primInfo(n.mesh)):"");
}
const mats=j.materials.map((m,i)=>[i,m.name]);
console.log("Mat indices", mats.filter(([i,n])=>/Painting|Wood|Marble|Floor|Wall/.test(n)));
