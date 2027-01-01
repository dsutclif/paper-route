// Every feel number lives here (SPEC: Controls). Units: world units (25 cm), seconds.
export const T = {
  STEP: 1 / 120,
  GRAVITY: 26,
  TERMINAL_VY: -13,
  FLAP_V: 8.6,            // vy set on flap
  TURN_FLAP_V: 9.4,       // vy set on a wingover turn
  TURN_VX: 2.2,           // vx right after a turn (toward new side)
  FLAP_PUSH: 0.9,         // vx kick forward on flap
  CRUISE: 5.2,            // horizontal glide speed
  MAX_VX: 8.5,
  VX_ACCEL: 6,            // how fast vx eases toward target
  DIVE_GAIN: 0.35,        // extra target speed per unit of fall speed beyond DIVE_START
  DIVE_START: 4,
  GLIDE_GRAVITY: 0.35,    // gravity multiplier while holding
  GLIDE_SINK: -3.2,       // slowest sink while holding
  HOLD_DELAY: 0.12,       // a press becomes a hold after this long
  INPUT_BUFFER: 0.1,      // a flap pressed this early still counts
  LIFT_ACCEL: 44,         // updraft acceleration
  LIFT_MAX_VY: 7,
  DOWN_ACCEL: 30,
  BRUSH_DRAG: 2.5,
  HIT_R: 0.1,             // hitbox circle radius
  HIT_NOSE: 0.36, HIT_TAIL: 0.3, // circle offsets along the fuselage
  GRAZE_VN: 2.4,          // normal speed under which a static contact is a scrape, not a crash
  SCRAPE_FRICTION: 2.5,
} as const;
