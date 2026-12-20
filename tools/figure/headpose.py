"""How the head moves on the neck. Shared by the renderer and the packer, and repeated in wall/pose.ts.

The head turns as one piece and the shoulders stay still. In between, the neck takes a share of the
angle that grows with height. Units are the figure's own: 1 is 35 cm, z is up and the face looks along -y."""
import numpy as np

PIVOT = np.array([0.0, 0.10, 0.70])      # top of the spine
NECK = (0.50, 0.76)                      # share of the turn goes from 0 to 1 between these heights
TILT = 0.45                              # the line from throat to nape slopes by this much
YAWS = (-28, -14, 0, 14, 28)             # degrees, positive looks to the viewer's right
PITCHES = (-14, 0, 14)                   # degrees, positive looks down


def share(points):
    """0 for the shoulders, 1 for the head."""
    height = points[..., 2] - TILT * (points[..., 1] - 0.05)
    t = np.clip((height - NECK[0]) / (NECK[1] - NECK[0]), 0, 1)
    return t * t * (3 - 2 * t)


def turn(points, amount, yaw, pitch):
    """Moves points from the resting pose to a pose given in degrees."""
    a, b = np.radians(yaw) * amount, np.radians(pitch) * amount
    x, y, z = np.moveaxis(points - PIVOT, -1, 0)
    y, z = y * np.cos(b) - z * np.sin(b), y * np.sin(b) + z * np.cos(b)
    x, y = x * np.cos(a) - y * np.sin(a), x * np.sin(a) + y * np.cos(a)
    return np.stack([x, y, z], -1) + PIVOT


def unturn(points, yaw, pitch, rounds=14):
    """The resting place and share of points seen in a pose."""
    rest = points
    for _ in range(rounds):
        amount = share(rest)
        a, b = np.radians(yaw) * amount, np.radians(pitch) * amount
        x, y, z = np.moveaxis(points - PIVOT, -1, 0)
        x, y = x * np.cos(a) + y * np.sin(a), -x * np.sin(a) + y * np.cos(a)
        y, z = y * np.cos(b) + z * np.sin(b), -y * np.sin(b) + z * np.cos(b)
        rest = np.stack([x, y, z], -1) + PIVOT
    return rest, share(rest)
