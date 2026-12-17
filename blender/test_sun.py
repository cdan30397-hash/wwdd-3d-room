import bpy, sys, math

scene = bpy.context.scene
scene.render.resolution_x = 700
scene.render.resolution_y = 525
scene.cycles.samples = 24

# 只留太阳，其他灯全关
for ob in bpy.data.objects:
    if ob.type == 'LIGHT':
        ob.data.energy = 0.0
    if ob.type == 'LIGHT' and ob.data.type == 'SUN':
        ob.data.energy = 30.0

# 世界光也压掉，方便看太阳
w = scene.world
bg = w.node_tree.nodes["Background"]
bg.inputs["Strength"].default_value = 0.0

scene.render.filepath = r"C:\Users\15333\Documents\deepseek-harness\3d建模\blender\renders\sun_test.png"
bpy.ops.render.render(write_still=True)
print("SUNTEST done")
