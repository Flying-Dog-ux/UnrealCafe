"""
Export the café Blender source to a browser-ready glTF binary.

Called by scripts/export-scene.mjs:
    blender 咖啡馆1.blend -b --python scripts/blender/export_scene.py -- <out.glb>

The browser cannot read .blend files directly, so glTF 2.0 is the hand-off format.
Re-run after editing 咖啡馆1.blend; the frontend loads public/models/cafe.glb.

Notes:
- export_apply=True bakes modifiers.
- export_yup=True makes the scene Y-up (Blender is Z-up).
- The four BarCup_<n>_* object names are load-bearing for interaction. Keep them.
- Procedural shader graphs are NOT baked by the exporter. The browser scene
  re-materializes wood/marble/painting surfaces (see src/scene/materials.js) and
  uses the flat PBR factors exported here. If you need full baked procedural maps,
  add a baking pass before export.
"""

import math
import os
import sys

import bpy

args = sys.argv
out_path = None
if "--" in args:
    tail = args[args.index("--") + 1:]
    if tail:
        out_path = os.path.abspath(tail[0])

if not out_path:
    out_path = os.path.abspath(os.path.join("public", "models", "cafe.glb"))

os.makedirs(os.path.dirname(out_path), exist_ok=True)

# Make sure everything is exportable.
for obj in bpy.data.objects:
    obj.hide_set(False)
    obj.hide_viewport = False
    obj.hide_render = False

scene = bpy.context.scene

# Keep the authored 16:9-ish framing stable: use the scene's active camera.
if scene.camera is None:
    for obj in bpy.data.objects:
        if obj.type == "CAMERA":
            scene.camera = obj
            break

print(f"[export] scene={scene.name!r} camera={scene.camera.name if scene.camera else None!r}")
print(f"[export] objects={len(bpy.data.objects)} output={out_path}")

bpy.ops.object.select_all(action="SELECT")

bpy.ops.export_scene.gltf(
    filepath=out_path,
    export_format="GLB",
    use_selection=False,
    export_apply=True,
    export_yup=True,
    export_cameras=True,
    export_lights=True,
    export_materials="EXPORT",
    export_image_format="AUTO",
    export_texcoords=True,
    export_normals=True,
    export_extras=True,
    export_tangents=False,
)

print(f"[export] done: {os.path.getsize(out_path)} bytes")
