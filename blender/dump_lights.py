import bpy, math
from mathutils import Vector

for ob in bpy.data.objects:
    if ob.type == 'LIGHT':
        d = (ob.matrix_world.to_quaternion() @ Vector((0, 0, -1))).normalized()
        print("LIGHT", ob.name, ob.data.type, "energy", round(ob.data.energy, 2),
              "loc", [round(v, 2) for v in ob.location],
              "dir", [round(v, 3) for v in d])

# 窗口开洞范围
for ob in bpy.data.objects:
    if ob.name.startswith("wall_west") or ob.name.startswith("cut_win") or ob.name.startswith("win_"):
        bb = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
        xs = [v.x for v in bb]; ys = [v.y for v in bb]; zs = [v.z for v in bb]
        print("OBJ", ob.name, "x", round(min(xs), 2), round(max(xs), 2),
              "y", round(min(ys), 2), round(max(ys), 2), "z", round(min(zs), 2), round(max(zs), 2))

print("CAM", bpy.context.scene.camera.name, [round(v, 2) for v in bpy.context.scene.camera.location])
