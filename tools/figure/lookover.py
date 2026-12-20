"""The look over the glasses: the head is down, the eyes come up to the visitor, and lids and brows go with them.
Works on the figure at rest, before headpose.py turns the head. Angles are in degrees, seen from the middle of an eye."""
import numpy as np

PITCH = 22               # how far the head is down. Keep in step with GLANCE in wall/pose.ts
STEPS = 3                # rendered on the way down, the last one included. Keep in step with GLANCE_STEPS there
EYES_UP = 21             # the camera stands a little lower than the eyes, so this is less than PITCH
LID_LIFT = 9             # how far the upper lid follows
BROW_LIFT = 0.006        # 2 mm
BROW = (0.095, 1.05)     # middle of a brow: distance from the nose, height
BROW_SIZE = (0.075, 0.035)
LID_REACH = 52           # above its edge, the lid moves less and less until here
FOLD = 9                 # when the eye closes the fold of the lid stays where it is, and only the skin below it unrolls
LID_DEEP = (0.043, 0.064)      # from the middle of the eye: skin this near moves fully, skin this far not at all
AZIMUTHS = np.arange(-50, 51, 5.0)
CLEARANCE = 0.0012


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def to_angles(points, centre):
    x, y, z = (points - centre).T
    flat = np.hypot(x, y)
    return np.degrees(np.arctan2(x, -y)), np.degrees(np.arctan2(z, flat)), np.hypot(flat, z)


def from_angles(across, up, far, centre):
    a, b = np.radians(across), np.radians(up)
    return np.stack([far * np.cos(b) * np.sin(a), -far * np.cos(b) * np.cos(a), far * np.sin(b)], -1) + centre


class Eye:
    """One eye with the edges of its lids, measured on the skin, and the bulge of its cornea."""

    def __init__(self, centre, radius, skin, cornea):
        self.centre, self.radius = centre, radius
        across, up, far = to_angles(skin, centre)
        near = (far < radius * 1.25) & (np.abs(across) < 60)
        across, up = across[near], up[near]
        edges = []
        for azimuth in AZIMUTHS:
            heights = np.sort(up[(np.abs(across - azimuth) < 3) & (np.abs(up) < 50)])
            gaps = np.diff(heights) if len(heights) > 3 else np.zeros(1)
            widest = gaps.argmax()
            edges.append((heights[widest], heights[widest + 1]) if gaps[widest] > 6 else (np.nan, np.nan))
        low, high = np.array(edges).T
        found = ~np.isnan(low)
        fit = lambda values: np.polyval(np.polyfit(AZIMUTHS[found], values[found], 4), AZIMUTHS)
        self.span = AZIMUTHS[found][[0, -1]]
        self.low, self.high = fit(low), fit(high)
        a, b, r = to_angles(cornea, centre)
        away = np.degrees(np.arccos(np.clip(np.cos(np.radians(a)) * np.cos(np.radians(b)), -1, 1)))
        self.steps = np.arange(0, 91, 3.0)
        self.bulge = np.array([r[np.abs(away - step) < 2].max() for step in self.steps])

    def move_lid(self, points, lift, shut, are_lashes, eyes_up):
        """`lift` raises the upper lid, `shut` goes from 0 to 1 and brings it down to the lower one."""
        across, up, far = to_angles(points, self.centre)
        inside = np.clip(across, *self.span)
        low, high = np.interp(inside, AZIMUTHS, self.low), np.interp(inside, AZIMUTHS, self.high)
        opening = np.maximum(high - low, 0)
        sideways = 1 - smooth((np.abs(across - inside)) / 18)
        deep = 1 - smooth((far - LID_DEEP[0]) / (LID_DEEP[1] - LID_DEEP[0]))
        upper = smooth((up - (low + 0.35 * opening)) / np.maximum(0.3 * opening, 1))       # leaves the lower lid alone
        reach = LID_REACH + (FOLD - LID_REACH) * shut
        above = 1 - (smooth((up - high) / reach) if shut == 0 else np.clip((up - high) / reach, 0, 1))
        if are_lashes:      # hairs go along whole, or they would stretch
            deep, above = 1, 1
        weight = sideways * deep * upper * above * (points[:, 1] < self.centre[1])
        open_share = np.clip(opening / opening.max() if opening.max() > 0 else 0, 0, 1)
        up = up + weight * (lift * open_share * (1 - shut) - shut * (opening + 1.5))
        # A closed lid is one smooth cap over the ball. Pulled down as it is, its fold would come along as a crease.
        cap = self.radius * 1.15 + (far - self.radius * 1.15) * 0.25
        drawn = weight * shut * (1 - smooth((far - self.radius * 1.3) / (self.radius * 0.35)))
        far = far + (cap - far) * drawn * (far > cap)
        # the raised cornea pushes the lid outwards, as in life
        gaze = np.radians(eyes_up * (1 - shut))
        a, b = np.radians(across), np.radians(up)
        away = np.degrees(np.arccos(np.clip(np.cos(b) * np.cos(a) * np.cos(gaze) + np.sin(b) * np.sin(gaze), -1, 1)))
        push = np.maximum(np.interp(away, self.steps, self.bulge) + CLEARANCE - self.radius * 1.08, 0) * weight
        return from_angles(across, up, far + push, self.centre)


def lift_brows(points, amount=1.0):
    near = np.exp(-(((np.abs(points[:, 0]) - BROW[0]) / BROW_SIZE[0]) ** 2) - ((points[:, 2] - BROW[1]) / BROW_SIZE[1]) ** 2) * (points[:, 1] < 0)
    return points + np.outer(near * BROW_LIFT * amount, (0, 0, 1))


def express(points, eyes, way, shut, are_lashes=False):
    """Skin, lashes and brows for this look. `way` is how far down the head is, 0 to 1."""
    for eye in eyes:
        near = np.linalg.norm(points - eye.centre, axis=1) < LID_DEEP[1]
        if near.any():
            points = points.copy()
            points[near] = eye.move_lid(points[near], LID_LIFT * way, shut, are_lashes, EYES_UP * way)
    return lift_brows(points, way)
