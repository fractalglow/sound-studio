"""What Is Under the Surface, the Blender ocean (the plate under the notes).
The scene is the first test frame Colin chose (test_still.png): Cycles on the GPU, a volume of water that scatters
and absorbs, a moving surface seen from below, sunlight broken into shafts and a net of light on the floor.
The notes are not in it: they are drawn over it afterwards from the score (overlay.py), as in ocean.py, so their
timing stays exact. What the plate takes from the music, by ocean.py's own rules:
  the camera's depth  = ocean.py's cam(t), at 40 px per metre (a level camera puts ocean.py's 2D picture on a
                        vertical slice 19.5 m ahead, so the notes drawn over it sit at the depths ocean.py gives them)
  the surface's waves = the recording's loudness (ocean.py's amp), and a kick when the foot stomps
  the sun's strength  = stronger when the organ sounds (ocean.py's shafts)
Rendered at 10 frames a second (the water moves slowly; the 30 fps video blends between them, the notes are drawn at 30).
usage (in Blender's Python):  plate.py DATA OUTDIR K0 K1 [WIDTH SAMPLES]   renders plate frames K0..K1-1 (frame k is t = k/10 s),
                              skipping any already there, so a stopped render picks up where it stopped
"""
import bpy, math, time, os, sys, json, random

DATA, OUT, K0, K1 = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
WIDTH = int(sys.argv[5]) if len(sys.argv) > 5 else 1280
SAMPLES = int(sys.argv[6]) if len(sys.argv) > 6 else 64
D = json.load(open(DATA)); FPS_P = 10
def smooth(u): u = min(max(u, 0), 1); return u * u * (3 - 2 * u)
def cam_px(t):          # ocean.py's cam(t)
    C = D['cam']
    for (a, ya), (b, yb) in zip(C, C[1:]):
        if t <= b: return ya + (yb - ya) * smooth((t - a) / max(1e-6, b - a))
    return C[-1][1]
def loud(t):            # ocean.py's normalised loudness, 4 a second
    L = D['loud']; x = t / D['loud_dt']; i = int(x); f = x - i
    return L[min(i, len(L) - 1)] * (1 - f) + L[min(i + 1, len(L) - 1)] * f
def org(t):             # ocean.py's organ term for its shafts
    return min(3, sum(math.exp(-max(0, t - s - l) / 1.5) for s, l in D['organ'] if s <= t <= s + l + 6))
def kick(t):            # a foot on the floor
    return sum(math.exp(-(t - s) / 0.15) * v for s, v in D['stomp'] if 0 <= t - s < 0.6)
NFR = int(math.ceil(D['length'] * FPS_P))
ROWS = None
os.makedirs(OUT, exist_ok=True)
W, H = WIDTH, WIDTH * 9 // 16
PX_PER_M = 40.0 * W / 1280.0          # ocean.py's pixels, at this width
LENS, SENSOR = 22.0, 36.0
random.seed(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = W, H, 100
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'OPTIX'; prefs.get_devices()
for d in prefs.devices: d.use = (d.type == 'OPTIX')
c = sc.cycles; c.device = 'GPU'; c.samples = SAMPLES; c.use_denoising = True; c.denoiser = 'OPTIX'
c.volume_step_rate = 4.0; c.max_bounces = 6; c.seed = 0; c.use_animated_seed = True
sc.render.use_persistent_data = True
sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 94
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
sc.view_settings.exposure = 0.8        # the deep frames came out too dark to read at the first try

def mat(name, build):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear(); out = nt.nodes.new('ShaderNodeOutputMaterial'); build(nt, out); return m

# ---- the sky above (as in the first test frame)
w = bpy.data.worlds.new('sky'); sc.world = w; w.use_nodes = True
bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (0.32, 0.22, 0.30, 1); bg.inputs['Strength'].default_value = 0.6

# ---- the water (as in the first test frame), made larger: the camera goes deeper and drifts forward
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 150, -40))
water = bpy.context.object; water.scale = (400, 700, 80)
def b_water(nt, out):
    v = nt.nodes.new('ShaderNodeVolumePrincipled')
    v.inputs['Color'].default_value = (0.35, 0.75, 0.85, 1); v.inputs['Density'].default_value = 0.035
    v.inputs['Absorption Color'].default_value = (0.05, 0.35, 0.45, 1); v.inputs['Anisotropy'].default_value = 0.6
    nt.links.new(v.outputs[0], out.inputs['Volume'])
water.data.materials.append(mat('water', b_water))

# ---- the surface, moving
bpy.ops.mesh.primitive_plane_add(size=1, location=(-135, -90, 0))
surf = bpy.context.object
oc = surf.modifiers.new('ocean', 'OCEAN')
oc.geometry_mode = 'GENERATE'; oc.resolution = 12; oc.size = 1.0; oc.spatial_size = 90; oc.repeat_x = 3; oc.repeat_y = 6
oc.wave_scale = 0.6; oc.choppiness = 1.2; oc.wind_velocity = 9; oc.time = 3.0
def b_surf(nt, out):
    g = nt.nodes.new('ShaderNodeBsdfGlass'); g.inputs['IOR'].default_value = 1.0 / 1.33; g.inputs['Roughness'].default_value = 0.05
    g.inputs['Color'].default_value = (0.8, 0.95, 1.0, 1); nt.links.new(g.outputs[0], out.inputs['Surface'])
surf.data.materials.append(mat('surface', b_surf)); surf.visible_shadow = False

# ---- the shafts and the net of light on the floor: a patterned screen high up that only the sun's shadows see
bpy.ops.mesh.primitive_plane_add(size=1600, location=(0, 0, 30))
gobo = bpy.context.object
def b_gobo(nt, out):
    tc = nt.nodes.new('ShaderNodeTexCoord'); vor = nt.nodes.new('ShaderNodeTexVoronoi'); vor.feature = 'DISTANCE_TO_EDGE'
    vor.inputs['Scale'].default_value = 0.09
    ramp = nt.nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].position = 0.02; ramp.color_ramp.elements[1].position = 0.10
    tr = nt.nodes.new('ShaderNodeBsdfTransparent'); dark = nt.nodes.new('ShaderNodeBsdfTransparent'); dark.inputs['Color'].default_value = (0.12, 0.12, 0.12, 1)
    mix = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(tc.outputs['Object'], vor.inputs['Vector']); nt.links.new(vor.outputs['Distance'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], mix.inputs['Fac']); nt.links.new(tr.outputs[0], mix.inputs[1]); nt.links.new(dark.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs['Surface'])
gobo.data.materials.append(mat('gobo', b_gobo))
gobo.visible_camera = gobo.visible_diffuse = gobo.visible_glossy = gobo.visible_transmission = gobo.visible_volume_scatter = False

bpy.ops.object.light_add(type='SUN', rotation=(math.radians(18), math.radians(-12), 0))
sun = bpy.context.object; sun.data.color = (1.0, 0.93, 0.82); sun.data.angle = math.radians(0.5)

# ---- the floor, far down (the camera sinks to 27.5 m at the end)
bpy.ops.mesh.primitive_plane_add(size=1600, location=(0, 0, -52))
floor = bpy.context.object
def b_floor(nt, out):
    p = nt.nodes.new('ShaderNodeBsdfPrincipled'); p.inputs['Base Color'].default_value = (0.35, 0.32, 0.25, 1); p.inputs['Roughness'].default_value = 0.9
    nt.links.new(p.outputs[0], out.inputs['Surface'])
floor.data.materials.append(mat('floor', b_floor))
# a few rocks on the floor, so the deep has shapes in it
def b_rock(nt, out):
    p = nt.nodes.new('ShaderNodeBsdfPrincipled'); p.inputs['Base Color'].default_value = (0.16, 0.15, 0.13, 1); p.inputs['Roughness'].default_value = 0.85
    nt.links.new(p.outputs[0], out.inputs['Surface'])
ROCK = mat('rock', b_rock)
for i in range(70):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1, location=(random.uniform(-60, 60), random.uniform(10, 320), -52))
    r = bpy.context.object; s = random.uniform(1.5, 7); r.scale = (s * random.uniform(0.7, 1.4), s * random.uniform(0.7, 1.4), s * random.uniform(0.4, 0.9))
    r.rotation_euler = (random.uniform(0, 3), random.uniform(0, 3), random.uniform(0, 3)); r.data.materials.append(ROCK)

# ---- the camera: level, so ocean.py's picture lies on a vertical slice ahead of it
bpy.ops.object.camera_add(location=(0, 0, -2.5), rotation=(math.radians(90), 0, 0))
cam = bpy.context.object; cam.data.lens = LENS; cam.data.sensor_width = SENSOR; cam.data.sensor_fit = 'HORIZONTAL'; sc.camera = cam
print('slice ahead of the camera at', round(LENS / SENSOR * W / PX_PER_M, 2), 'm')

def setframe(t):
    cam.location = (0, 0.12 * t, -cam_px(t) / 40.0)              # ocean.py's depth; a slow drift forward
    oc.time = 3.0 + 0.55 * t
    oc.wave_scale = 0.35 + 0.55 * min(loud(t), 1.3) + 0.25 * min(kick(t), 1.5)
    sun.data.energy = 4.0 + 1.6 * org(t) + 1.0 * loud(t)         # ocean.py: shafts 0.10 + 0.08 org + 0.05 loud
    gobo.location = (1.6 * math.sin(t * 0.021), 0.9 * t, 30)    # the net of light drifts

done = 0; t_all = time.time()
for k in range(K0, min(K1, NFR)):
    path = os.path.join(OUT, f'{k:05d}.jpg')
    if os.path.exists(path): continue
    setframe(k / FPS_P); c.seed = k
    sc.render.filepath = path + '.part.jpg'
    t0 = time.time(); bpy.ops.render.render(write_still=True)
    os.replace(path + '.part.jpg', path); done += 1
    print(f'frame {k} t={k / FPS_P:.1f} {time.time() - t0:.1f} s', flush=True)
print(f'done {done} frames in {time.time() - t_all:.0f} s')
