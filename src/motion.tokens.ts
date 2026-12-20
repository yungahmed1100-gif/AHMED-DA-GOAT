// One set of timings for the whole site. Use these in every section, so all movement feels related.

/** Fast start, long soft landing. For anything entering the page. */
export const EASE_OUT = [0.16, 1, 0.3, 1] as const;

export const enter = (delay = 0) => ({ duration: 0.8, delay, ease: EASE_OUT });

/** Delay between neighbours in a group, in seconds. */
export const STAGGER = 0.04;

/** Settles without bouncing. For panels that open and close. */
export const SPRING_PANEL = { type: 'spring', stiffness: 260, damping: 32 } as const;

/** Follows the scroll closely, and irons out the steps of a mouse wheel. */
export const SPRING_SCROLL = { stiffness: 210, damping: 34, mass: 0.5 } as const;
