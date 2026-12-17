import fs from 'node:fs';

const p = 'blender/build_room.py';
let s = fs.readFileSync(p, 'utf8');
const rep = (a, b) => {
  if (!s.includes(a)) { console.error('MISS: ' + a.slice(0, 70)); return; }
  s = s.split(a).join(b);
};

// ── 机位：按新布局（窗在西）重设 ──
rep(`cam1 = add_cam("cam_photo1", (0.85, 0.80, 1.60), (4.60, 6.20, 1.45), 18)    # 照片1：西南角看隔断+神台
cam2 = add_cam("cam_photo2", (4.95, 7.55, 1.58), (1.40, 4.60, 1.35), 18)    # 照片2：进门看隔断
cam3 = add_cam("cam_photo3", (3.10, 2.30, 1.55), (W, 2.05, 1.30), 17)       # 照片3：对着窗`,
`cam1 = add_cam("cam_photo1", (5.30, 1.15, 1.58), (0.90, 3.80, 1.12), 18)    # 照片1：小椅子侧看向长椅+窗
cam2 = add_cam("cam_photo2", (4.90, 7.40, 1.60), (1.10, 4.55, 1.30), 18)    # 照片2：进门看隔断
cam3 = add_cam("cam_photo3", (4.10, 2.10, 1.55), (0.10, 3.05, 1.28), 17)    # 照片3：正对窗`);

// ── 窗外主光改到西侧 ──
rep(`bpy.ops.object.light_add(type='AREA', location=(W + 0.34, fy, fz), rotation=(0, math.radians(-90), 0))
wl = bpy.context.object
wl.data.energy = 520`,
`bpy.ops.object.light_add(type='AREA', location=(-0.34, fy, fz), rotation=(0, math.radians(90), 0))
wl = bpy.context.object
wl.data.energy = 460`);

rep(`bpy.ops.object.light_add(type='SUN', location=(W + 11.0, fy - 0.5, 4.2))
sun = bpy.context.object
sun.rotation_euler = (Vector((W / 2, fy, 0.3)) - sun.location).to_track_quat('-Z', 'Y').to_euler()
sun.data.energy = 4.5
sun.data.angle = math.radians(1.5)
sun.data.color = (1.0, 0.93, 0.81)`,
`bpy.ops.object.light_add(type='SUN', location=(-12.0, fy - 2.0, 5.4))
sun = bpy.context.object
sun.rotation_euler = (Vector((3.2, fy + 1.2, 0.25)) - sun.location).to_track_quat('-Z', 'Y').to_euler()
sun.data.energy = 4.2
sun.data.angle = math.radians(2.2)
sun.data.color = (1.0, 0.90, 0.75)`);

// ── 灯管挪到客厅中部，避开吊扇 ──
rep(`bpy.ops.object.light_add(type='AREA', location=(3.4, 2.4, H - 0.08), rotation=(0, 0, 0))
tube = bpy.context.object
tube.data.energy = 110
tube.data.size = 1.20
tube.data.size_y = 0.11
tube.data.color = (1.0, 0.96, 0.90)
box("tube_fixture", 1.24, 0.11, 0.05, (3.4, 2.4, H - 0.04), M_WHITE)`,
`bpy.ops.object.light_add(type='AREA', location=(2.05, 1.25, H - 0.08), rotation=(0, 0, 0))
tube = bpy.context.object
tube.data.energy = 120
tube.data.size = 1.20
tube.data.size_y = 0.11
tube.data.color = (1.0, 0.96, 0.90)
box("tube_fixture", 1.24, 0.11, 0.05, (2.05, 1.25, H - 0.04), M_WHITE)`);

// ── 墙面：加凹凸 + 污渍 ──
rep(`    l.new(coord.outputs["Object"], noise.inputs["Vector"])
    l.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    l.new(ramp.outputs["Color"], b.inputs["Base Color"])
    return m`,
`    # 低频水渍
    grit = n.new("ShaderNodeTexNoise")
    grit.inputs["Scale"].default_value = 0.55
    grit.inputs["Detail"].default_value = 6
    grit.inputs["Roughness"].default_value = 0.8
    grit_ramp = n.new("ShaderNodeValToRGB")
    grit_ramp.color_ramp.elements[0].position = 0.46
    grit_ramp.color_ramp.elements[0].color = (0.62, 0.60, 0.54, 1)
    grit_ramp.color_ramp.elements[1].position = 0.72
    grit_ramp.color_ramp.elements[1].color = (0.86, 0.84, 0.79, 1)
    # 极细颗粒凹凸
    fine = n.new("ShaderNodeTexNoise")
    fine.inputs["Scale"].default_value = 210
    fine.inputs["Detail"].default_value = 8
    bump = n.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.22
    bump.inputs["Distance"].default_value = 0.006
    l.new(coord.outputs["Object"], noise.inputs["Vector"])
    l.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    l.new(coord.outputs["Object"], grit.inputs["Vector"])
    l.new(grit.outputs["Fac"], grit_ramp.inputs["Fac"])
    l.new(coord.outputs["Object"], fine.inputs["Vector"])
    l.new(fine.outputs["Fac"], bump.inputs["Height"])
    l.new(bump.outputs["Normal"], b.inputs["Normal"])
    mixc = n.new("ShaderNodeMix")
    mixc.data_type = 'RGBA'
    mixc.blend_type = 'MULTIPLY'
    mixc.inputs[0].default_value = 0.55
    l.new(ramp.outputs["Color"], mixc.inputs[6])
    l.new(grit_ramp.outputs["Color"], mixc.inputs[7])
    l.new(mixc.outputs[2], b.inputs["Base Color"])
    return m`);

// ── 地砖：加砖缝凹凸 ──
rep(`    l.new(ramp.outputs["Color"], mix.inputs[0])
    l.new(mix.outputs[0], b.inputs["Roughness"])
    return m`,
`    l.new(ramp.outputs["Color"], mix.inputs[0])
    l.new(mix.outputs[0], b.inputs["Roughness"])
    grout = n.new("ShaderNodeBump")
    grout.inputs["Strength"].default_value = 0.35
    grout.inputs["Distance"].default_value = 0.004
    l.new(brick.outputs["Fac"], grout.inputs["Height"])
    l.new(grout.outputs["Normal"], b.inputs["Normal"])
    return m`);

// ── 出图规格 ──
rep(`scene.cycles.samples = 96`, `scene.cycles.samples = 160`);
rep(`scene.render.resolution_x = 1400
scene.render.resolution_y = 1000`, `scene.render.resolution_x = 1600
scene.render.resolution_y = 1200`);
rep(`scene.cycles.max_bounces = 8`, `scene.cycles.max_bounces = 10
scene.cycles.caustics_reflective = False
scene.cycles.sample_clamp_indirect = 3.0`);

fs.writeFileSync(p, s);
console.log('lighting patch ok');
