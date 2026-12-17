import bpy, time, sys, os

t0 = time.time()
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

bpy.ops.mesh.primitive_cube_add(size=2, location=(0, 0, 1))
cube = bpy.context.object
mat = bpy.data.materials.new("m")
mat.use_nodes = True
mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.8, 0.35, 0.2, 1)
cube.data.materials.append(mat)

bpy.ops.object.light_add(type='AREA', location=(3, -3, 4))
bpy.context.object.data.energy = 500

bpy.ops.object.camera_add(location=(5, -5, 3), rotation=(1.1, 0, 0.78))
scene.camera = bpy.context.object

scene.render.engine = 'CYCLES'
scene.cycles.samples = 24
scene.cycles.use_denoising = True
scene.render.resolution_x = 480
scene.render.resolution_y = 360
scene.render.filepath = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "blender_test.png")
bpy.ops.render.render(write_still=True)

print("RENDER_OK %.1fs" % (time.time() - t0))
print("bpy", bpy.app.version_string)
