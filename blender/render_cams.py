import bpy

scene = bpy.context.scene
for name in ("cam_photo1", "cam_photo2", "cam_photo3"):
    ob = bpy.data.objects.get(name)
    if ob:
        scene.camera = ob
        scene.render.filepath = r"C:\Users\15333\Documents\deepseek-harness\3d建模\blender\renders\{}.png".format(name)
        bpy.ops.render.render(write_still=True)
        print("SAVED", name)
