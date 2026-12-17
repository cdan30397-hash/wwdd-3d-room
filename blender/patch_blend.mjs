import fs from 'node:fs';
const p = 'blender/build_room.py';
let s = fs.readFileSync(p, 'utf8');

// 1) 平色替换只在导出 GLB 时做，别污染 .blend 里的程序化材质
const flatStart = 'for _m in bpy.data.materials:\n    if _m.name in FLAT:';
if (!s.includes(flatStart)) { console.error('MISS flat loop'); process.exit(1); }
const blockStart = s.indexOf(flatStart);
// 找到该循环结束（后面紧跟的顶层空行 + 注释/代码）
const after = s.indexOf('\n\n', s.indexOf('_b.inputs["Base Color"].default_value = (r, g, b, 1)'));
if (after < 0) { console.error('MISS flat end'); process.exit(1); }
const block = s.slice(blockStart, after);
const indented = block.split('\n').map((l) => (l ? '    ' + l : l)).join('\n');
s = s.slice(0, blockStart) + 'if EXPORT:\n' + indented + s.slice(after);

// 2) 打开文件时的默认状态：相机视图 + 材质预览
const saveAnchor = 'bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "blender", "room.blend"))';
const pre = `
# ───────────── 打开 .blend 时的默认视角 ─────────────
try:
    scene.camera = cam1
    scene.frame_set(1)
    for _scr in bpy.data.screens:
        for _area in _scr.areas:
            if _area.type == 'VIEW_3D':
                _sp = _area.spaces[0]
                _sp.shading.type = 'MATERIAL'
                _sp.shading.use_scene_lights = True
                _sp.shading.use_scene_world = True
                _sp.region_3d.view_perspective = 'CAMERA'
    scene.render.filepath = os.path.join(OUT, "room_v4_cam1.png")
except Exception as _e:
    print("viewport preset skipped:", _e)

`;
s = s.replace(saveAnchor, pre + saveAnchor);
fs.writeFileSync(p, s);
console.log('blend-friendly patch applied');
