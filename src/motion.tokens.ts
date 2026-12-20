// One set of timings for the whole site. Use these in every section, so all movement feels related.

/** Fast start, long soft landing. For anything entering the page. */
export const EASE_OUT = [0.16, 1, 0.3, 1] as const;

export const enter = (delay = 0) => ({ duration: 0.8, delay, ease: EASE_OUT });

/** Leaving is quicker than arriving, so the page never feels like it is making people wait. */
export const LEAVE = { duration: 0.16, ease: [0.4, 0, 1, 1] } as const;

/** Delay between neighbours in a group, in seconds. */
export const STAGGER = 0.04;

/** Settles without bouncing. For panels that open and close. */
export const SPRING_PANEL = { type: 'spring', stiffness: 260, damping: 32 } as const;

/** A small bounce. For tiny confirmations such as check marks. */
export const SPRING_POP = { type: 'spring', stiffness: 300, damping: 20 } as const;

/** Follows the scroll closely, and irons out the steps of a mouse wheel. */
export const SPRING_SCROLL = { stiffness: 210, damping: 34, mass: 0.5 } as const;

/** A tube switching on: two short dips, then steady. Calmer than the hero, because it happens on every project. */
export const STRIKE = { duration: 1.1, times: [0, 0.1, 0.2, 0.32, 0.46, 0.6, 1], levels: [0, 0.8, 0.2, 0.9, 0.45, 0.9, 1] } as const;

/** Seconds the second bar waits for the first. */
export const SECOND_BAR_DELAY = 0.22;
