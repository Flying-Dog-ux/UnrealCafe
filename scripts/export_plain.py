import bpy, os, sys
out = os.path.abspath("public/models/cafe.glb")
# Ensure all objects selectable/visible for export
for o in bpy.data.objects:
    o.hide_viewport = False
    o.hide_render = False
print("EXPORTING to", out)
bpy.ops.export_scene.gltf(
    filepath=out,
    export_format='GLB',
    use_selection=False,
    export_apply=True,
    export_yup=True,
    export_cameras=True,
    export_lights=True,
    export_materials='EXPORT',
    export_image_format='AUTO',
    export_texcoords=True,
    export_normals=True,
    export_extras=True,
)
print("DONE size", os.path.getsize(out))
