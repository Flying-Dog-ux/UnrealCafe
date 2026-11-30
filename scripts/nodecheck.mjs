import fs from "node:fs";
const buf=fs.readFileSync("public/models/cafe.glb"); const l=buf.readUInt32LE(12); const j=JSON.parse(buf.subarray(20,20+l).toString("utf8"));
const matNames=j.materials.map(m=>m.name);
const nodes=j.nodes;
for(const n of nodes){ const mi=n.mesh!==undefined?j.meshes[n.mesh]:null; let mats=[]; if(mi){ mats=mi.primitives.map(p=>matNames[p.material]); }
  if(/Volume|Field|Ceiling|Light|Camera|Sun|Fill|Glow|Exterior|Sconce/.test(n.name||'') || mats.some(m=>/Volume|Exterior/.test(m))) console.log(n.name, n.mesh!==undefined?'mesh':'', JSON.stringify(mats), n.extensions?JSON.stringify(n.extensions):'');
}
console.log('--- all mesh groups names maybe multi prim ---');
for(const m of j.meshes) if(m.primitives.length>1) console.log('MULTI', m.name, m.primitives.length);
