import bpy
print("=== SCREENS ===")
for s in bpy.data.screens:
    print("SCREEN", repr(s.name))
    for a in s.areas:
        try:
            print("  AREA", a.type, "x",a.x,"y",a.y,"w",a.width,"h",a.height, "spaces", [sp.type for sp in a.spaces])
        except Exception as e:
            print("  area err", e)
        for sp in a.spaces:
            if sp.type == 'VIEW_3D':
                try:
                    r3d = sp.region_3d
                    print("    VIEW3D space", getattr(sp,'name',''), "persp", r3d.is_perspective)
                    print("    view_location", tuple(round(v,4) for v in r3d.view_location), "rotation", tuple(round(v,4) for v in r3d.view_rotation), "distance", round(r3d.view_distance,4))
                    print("    view_matrix", [tuple(round(x,4) for x in row) for row in r3d.view_matrix])
                    print("    lens", sp.lens, "lens_unit", sp.lens_unit, "clip", sp.clip_start, sp.clip_end, "shading type", sp.shading.type)
                    print("    camera", sp.camera.name if sp.camera else None)
                except Exception as e:
                    print("    view3d error", repr(e))
print("=== AREAS/VIEW3D count ===")
cnt=0
for s in bpy.data.screens:
    for a in s.areas:
        for sp in a.spaces:
            if sp.type=='VIEW_3D':
                cnt+=1
print("view3d spaces", cnt)
