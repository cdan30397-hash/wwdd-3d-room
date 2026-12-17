import bpy
from mathutils import Vector

deps = bpy.context.evaluated_depsgraph_get()

def cast(origin, direction):
    ok, loc, nor, idx, obj, mat = bpy.context.scene.ray_cast(deps, Vector(origin), Vector(direction))
    return (ok, obj.name if ok else None, [round(v, 2) for v in loc] if ok else None)

print("WINDOW ray:", cast((2.0, 3.3, 1.65), (-1, 0, 0)))
print("WINDOW ray2:", cast((2.0, 3.3, 1.2), (-1, 0, 0)))
print("WALL ray:", cast((2.0, 0.8, 1.65), (-1, 0, 0)))

for name in ("wall_west", "wall_east"):
    ob = bpy.data.objects.get(name)
    if ob:
        me = ob.data
        print(name, "verts", len(me.vertices), "faces", len(me.polygons),
              "mods", [m.type for m in ob.modifiers])
