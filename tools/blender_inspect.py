import bpy
print("OBJECTS:", len(bpy.data.objects))
print("MESH:", sum(1 for o in bpy.data.objects if o.type == 'MESH'))
print("CAMERAS:", [o.name for o in bpy.data.objects if o.type == 'CAMERA'])
print("LIGHTS:", [(o.name, o.data.type) for o in bpy.data.objects if o.type == 'LIGHT'])
print("MATERIALS:", len(bpy.data.materials))
noisy = 0
for m in bpy.data.materials:
    if m.use_nodes and any(n.type in {'TEX_NOISE', 'TEX_BRICK', 'TEX_WAVE'} for n in m.node_tree.nodes):
        noisy += 1
print("PROCEDURAL_MATS:", noisy)
print("SCENE_CAMERA:", bpy.context.scene.camera.name if bpy.context.scene.camera else None)
print("ENGINE:", bpy.context.scene.render.engine, bpy.context.scene.render.resolution_x, bpy.context.scene.render.resolution_y)
print("VIEW_TRANSFORM:", bpy.context.scene.view_settings.view_transform)
missing = [i.filepath for i in bpy.data.images if i.filepath and not i.has_data]
print("MISSING_IMAGES:", missing)
