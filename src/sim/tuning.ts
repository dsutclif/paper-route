// Every feel number lives here (SPEC Flight model, D18). Metres and seconds. `?tune` edits these live.
export const T = {
  STEP: 1 / 120,
  GRAVITY: 5.0,
  TAP_V: 1.7,             // vy set by a tap: a 0.29 m hop lasting 0.68 s
  TERMINAL: 3.2,          // fastest fall
  GLIDE_G: 0.35,          // gravity multiplier while holding
  GLIDE_SINK: 0.7,        // slowest sink while holding
  HOLD_DELAY: 0.14,       // a press becomes a hold after this long
  SIDE_V: 1.35,           // vx added by a side tap
  SIDE_TAU: 0.42,         // lateral damping: one tap drifts ~0.55 m
  SIDE_HOLD: 1.1,         // drift speed while holding a side
  SIDE_MAX: 2.2,
  BOTH_WINDOW: 0.08,      // two thumbs inside this window = straight lift
  RADIUS: 0.06,           // hitbox sphere
  GRAZE_SIN: 0.34,        // contact angle under ~20 deg scrapes instead of crashing
  SCRAPE_MAX: 0.4,        // seconds of scraping before the paper gives up
  NEAR: 0.13,             // pass closer than this (beyond the hitbox) = near miss
  SPEED_EASE: 1.5,
};
export type Tuning = typeof T;
