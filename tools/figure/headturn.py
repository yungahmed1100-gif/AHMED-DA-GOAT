"""Renders the figure in each head pose, once per light direction, plus where every pixel is in space.
blender --background FIGURE.blend --addons cycles --python tools/figure/headturn.py -- OUT_DIR [SAMPLES] [yaw:pitch,...] [WIDTH]
Besides angles, the list of poses takes `over-1`, `over-2`, `over-3` and `shut`: the way down to the look over the
glasses, and its end with the eyes closed."""
import bpy, math, os, sys, time
import numpy as np
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lookover
from headpose import PITCHES, YAWS, share, turn

OUT, *rest = sys.argv[sys.argv.index('--') + 1:]
SAMPLES = int(rest[0]) if rest else 22
# how far down the head is, and how far the eyes are closed
LOOKS = {**{f'over-{step}': (step / lookover.STEPS, 0) for step in range(1, lookover.STEPS + 1)}, 'shut': (1, 1)}
read_pose = lambda text: (0, lookover.PITCH * LOOKS[text][0], text) if text in LOOKS else (*map(float, text.split(':')), None)
POSES = [read_pose(pose) for pose in rest[1].split(',')] if len(rest) > 1 and rest[1] else sorted(((yaw, pitch, None) for yaw in YAWS for pitch in PITCHES), key=lambda pose: abs(pose[0]) + abs(pose[1]))
WIDTH = int(rest[2]) if len(rest) > 2 else 1280
HEIGHT = round(WIDTH * 1096 / 1280)
BOX = (0.20, 1.47)          # lowest and highest point shown
DISTANCE, EYE = 3.0, 0.95
POWER = 90
EYE_LEAD = 0.35
CENTRE = Vector((0, -0.02, 0.85))

os.makedirs(OUT, exist_ok=True)
scene = bpy.context.scene
for thing in list(bpy.data.objects):
    if thing.type == 'LIGHT' or thing.name.startswith('Plane'):
        bpy.data.objects.remove(thing)
background = next(n for n in scene.world.node_tree.nodes if n.type == 'BACKGROUND')
background.inputs[1].default_value = 0

# the wrinkle relief of the shirt is made for soft studio light, so it is calmer here
for node in bpy.data.materials['White cotton'].node_tree.nodes:
    if node.type == 'BUMP' and node.inputs['Distance'].default_value > 0.01:
        node.inputs['Strength'].default_value = 0.12

tall = BOX[1] - BOX[0]
camera = scene.camera
camera.data.type = 'PERSP'
camera.data.sensor_fit, camera.data.sensor_height = 'VERTICAL', 24
camera.data.lens = 24 * DISTANCE / tall
camera.data.shift_y = (sum(BOX) / 2 - EYE) / tall
camera.data.dof.use_dof = False

def lamp(size, energy):
    data = bpy.data.lights.new('basis', 'AREA')
    data.shape, data.size, data.energy = 'DISK', size, energy
    thing = bpy.data.objects.new('basis', data)
    scene.collection.objects.link(thing)
    return thing

# left, right, top, bottom, front, and a pair behind for the rim
BASIS = {'left': [(-1, 0.42, 0.08)], 'right': [(1, 0.42, 0.08)], 'top': [(0, 0.35, 1)], 'bottom': [(0, 0.35, -1)], 'front': [(0, 1, 0.12)], 'rim': [(-0.75, -0.8, 0.35), (0.75, -0.8, 0.35)]}
lamps = {name: [(lamp(2.2, 0), Vector(place).normalized()) for place in places] for name, places in BASIS.items()}

for thing, _ in lamps['front']:
    thing.visible_glossy = False       # it would show in the dark lenses as a grey disc

# The lamps would also show in the lenses as hard white discs that jump from pose to pose, so only the rim pair lights the glass
no_glass = bpy.data.collections.new('Everything but the lenses')
for thing in scene.objects:
    if thing.name.startswith('Lens glass'):
        no_glass.objects.link(thing)
for entry in no_glass.collection_objects:
    entry.light_linking.link_state = 'EXCLUDE'
for name, group in lamps.items():
    for thing, _ in group:
        if name != 'rim':
            thing.light_linking.receiver_collection = no_glass

scene.render.film_transparent = True
scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = WIDTH, HEIGHT, 100
scene.render.image_settings.file_format = 'OPEN_EXR'
scene.render.image_settings.color_mode, scene.render.image_settings.color_depth = 'RGBA', '16'
scene.render.use_persistent_data = True
scene.cycles.samples, scene.cycles.use_denoising = SAMPLES, True
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'METAL'
prefs.get_devices()
for device in prefs.devices:
    device.use = True
scene.cycles.device = 'GPU'

# One white render for the colour, then three lights at a time: each colour channel carries its own light.
PRIMARIES = ((1, 0, 0), (0, 1, 0), (0, 0, 1))
PASSES = {'all': {name: (1, 1, 1) for name in BASIS}, 'sides': dict(zip(('left', 'right', 'top'), PRIMARIES)), 'rest': dict(zip(('bottom', 'front', 'rim'), PRIMARIES))}

# ---- the parts that move, with their resting shape
STILL = ('T-shirt', 'Collar', 'Jacket')


def spline_points(curve):
    return [point for spline in curve.splines for point in (spline.bezier_points if spline.type == 'BEZIER' else spline.points)]


def world(points, matrix):
    return points @ matrix[:3, :3].T + matrix[:3, 3]


def eye_centre(points):
    """Centre of the ball that fits the points best."""
    middle = points.mean(0)
    shifted = points - middle
    solution = np.linalg.lstsq(np.c_[2 * shifted, np.ones(len(points))], (shifted ** 2).sum(1), rcond=None)[0]
    return middle + solution[:3]


def roll_eye(points, centre, yaw, pitch):
    a, b = math.radians(yaw), math.radians(pitch)
    x, y, z = (points - centre).T
    y, z = y * math.cos(b) - z * math.sin(b), y * math.sin(b) + z * math.cos(b)
    x, y = x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)
    return np.stack([x, y, z], -1) + centre


parts = []
for thing in bpy.data.objects:
    if thing.name.startswith(STILL) or thing.type not in ('MESH', 'CURVE', 'CURVES'):
        continue
    matrix = np.array(thing.matrix_world)
    if thing.type == 'CURVE':
        local = np.array([point.co[:3] for point in spline_points(thing.data)])
    else:
        source = thing.data.vertices if thing.type == 'MESH' else thing.data.attributes['position'].data
        local = np.empty(len(source) * 3, 'f4')
        source.foreach_get('co' if thing.type == 'MESH' else 'vector', local)
        local = local.reshape(-1, 3).astype(float)
    rest_pose = world(local, matrix)
    parts.append((thing, np.linalg.inv(matrix), rest_pose, share(rest_pose), eye_centre(rest_pose) if thing.name.startswith(('Eye', 'Cornea')) else None))

# the pores are drawn in space, so they have to remember where they were at rest
skin = bpy.data.objects['Ahmed']
rest_pose = next(points for thing, _, points, *_ in parts if thing == skin)
skin.data.attributes.new('rest', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', rest_pose.astype('f4').ravel())
tree = bpy.data.materials['Skin'].node_tree
anchor = tree.nodes.new('ShaderNodeAttribute')
anchor.attribute_name = 'rest'
for link in list(tree.links):
    if link.from_node.type == 'TEX_COORD':
        tree.links.new(anchor.outputs['Vector'], link.to_socket)


at_rest = {thing.name: points for thing, _, points, *_ in parts}
eyes = [lookover.Eye(centre, np.linalg.norm(points - centre, axis=1).mean(), rest_pose, at_rest[thing.name.replace('Eye', 'Cornea')]) for thing, _, points, _, centre in parts if thing.name.startswith('Eye')]


def pose_figure(yaw, pitch, look):
    way, shut = LOOKS.get(look, (0, 0))
    for thing, inverse, points, amount, centre in parts:
        if centre is not None:
            # the eyes lead: they go a little further than the head
            middle = next(eye.centre for eye in eyes if eye.centre[0] * centre[0] > 0)
            points = roll_eye(points, middle, 0, -lookover.EYES_UP * way * (1 - shut)) if look else roll_eye(points, centre, yaw * EYE_LEAD, pitch * EYE_LEAD)
        elif look and thing.name in ('Ahmed', 'Lashes', 'Brows', 'Down'):
            points = lookover.express(points, eyes, way, shut, thing.name == 'Lashes')
        local = world(turn(points, amount, yaw, pitch), inverse).astype('f4')
        if thing.type == 'CURVE':
            for point, place in zip(spline_points(thing.data), local):
                point.co = (*place, 1) if len(point.co) == 4 else place
            continue
        target, name = (thing.data.vertices, 'co') if thing.type == 'MESH' else (thing.data.attributes['position'].data, 'vector')
        target.foreach_set(name, local.ravel())
        thing.data.update_tag()


# a second look at the figure in which colour is position, for the depth the site needs
finder = bpy.data.materials.new('Position')
finder.use_nodes = True
finder.node_tree.nodes.clear()
nodes = finder.node_tree.nodes
place, scale, glow, end = (nodes.new(f'ShaderNode{kind}') for kind in ('NewGeometry', 'VectorMath', 'Emission', 'OutputMaterial'))
scale.operation = 'MULTIPLY_ADD'
scale.inputs[1].default_value, scale.inputs[2].default_value = (0.25,) * 3, (0.5,) * 3
for one, other in ((place.outputs['Position'], scale.inputs[0]), (scale.outputs[0], glow.inputs[0]), (glow.outputs[0], end.inputs[0])):
    finder.node_tree.links.new(one, other)


def render():
    scene.render.filepath = f'{OUT}/pass.exr'
    bpy.ops.render.render(write_still=True)
    image = bpy.data.images.load(f'{OUT}/pass.exr', check_existing=False)
    image.colorspace_settings.name = 'Non-Color'
    pixels = np.empty(WIDTH * HEIGHT * 4, 'f4')
    image.pixels.foreach_get(pixels)
    bpy.data.images.remove(image)
    return pixels.reshape(HEIGHT, WIDTH, 4)[::-1].astype('f2')


camera.location = (0, CENTRE.y - DISTANCE, EYE)
camera.rotation_euler = (math.pi / 2, 0, 0)
for group in lamps.values():
    for thing, (x, y, z) in group:
        way = Vector((x, -y, z))
        thing.location = CENTRE + way * 3.4
        thing.rotation_euler = way.to_track_quat('Z', 'Y').to_euler()

for yaw, pitch, look in POSES:
    target = f'{OUT}/{look}.npz' if look else f'{OUT}/{yaw:+.0f}_{pitch:+.0f}.npz'
    if os.path.exists(target):
        continue
    started = time.time()
    pose_figure(yaw, pitch, look)
    passes = {}
    for name, colours in PASSES.items():
        for light, group in lamps.items():
            for thing, _ in group:
                thing.data.energy = POWER / len(group) if light in colours else 0
                thing.data.color = colours.get(light, (1, 1, 1))
        passes[name] = render()
    layer = bpy.context.view_layer
    layer.material_override, scene.cycles.samples, scene.cycles.use_denoising = finder, 8, False
    passes['position'] = render()
    layer.material_override, scene.cycles.samples, scene.cycles.use_denoising = None, SAMPLES, True
    np.savez(target, **passes)
    print('RESULT', yaw, pitch, look or '', f'{time.time() - started:.0f}s', flush=True)
