/**
 * Desktop-pet physics for Clawd, in the spirit of Shimeji's Dragged / Thrown / Fall actions:
 * held by the scruff he swings like a pendulum against the pointer's acceleration; let go,
 * he flies with the pointer's last velocity, falls under gravity, bounces off the walls and
 * slides to a stop on the floor. Units: px, seconds, radians.
 */
export type Body = { x: number; y: number; vx: number; vy: number; angle: number; spin: number }
/** Where the body's top-left corner may go: x in [0, width], y in [0, floor]. */
export type Box = { width: number; floor: number }
export type Sample = { x: number; y: number; t: number }

export const GRAVITY = 2400
const ARM = 28
const SWING_DAMPING = 4
const MAX_ANGLE = 1.3
const WALL_BOUNCE = 0.55
const FLOOR_BOUNCE = 0.4
const MIN_BOUNCE_SPEED = 300
const GROUND_FRICTION = 6
const REST_SPEED = 15
const MAX_THROW = 3000
const THROW_WINDOW = 0.1

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi)

/**
 * One step of the pendulum hanging from the pointer. `angle` is the body's swing to the right of
 * straight down; when the pointer speeds up to the right the body lags behind to the left.
 */
export function swing(angle: number, spin: number, pivotAccelX: number, dt: number): [number, number] {
  const accel = -(GRAVITY * Math.sin(angle) + pivotAccelX * Math.cos(angle)) / ARM - SWING_DAMPING * spin
  const nextSpin = spin + accel * dt
  return [clamp(angle + nextSpin * dt, -MAX_ANGLE, MAX_ANGLE), nextSpin]
}

/** The pointer's velocity over its last few moves; zero if it had stopped before letting go. */
export function throwVelocity(samples: Sample[], now: number): { x: number; y: number } {
  const recent = samples.filter((s) => now - s.t <= THROW_WINDOW)
  const first = recent[0]
  const last = recent[recent.length - 1]
  const dt = last && first ? last.t - first.t : 0
  if (dt < 0.01) return { x: 0, y: 0 }
  const x = (last.x - first.x) / dt
  const y = (last.y - first.y) / dt
  const scale = Math.min(1, MAX_THROW / Math.hypot(x, y))
  return { x: x * scale, y: y * scale }
}

/** One step of free flight. `landed` once he sits on the floor and has stopped sliding. */
export function fly(b: Body, box: Box, dt: number): { body: Body; landed: boolean } {
  let vx = b.vx
  let vy = b.vy + GRAVITY * dt
  let x = b.x + vx * dt
  let y = b.y + vy * dt
  if (x < 0 || x > box.width) {
    x = clamp(x, 0, box.width)
    vx = -vx * WALL_BOUNCE
  }
  if (y < 0) {
    y = 0
    vy = -vy * WALL_BOUNCE
  }
  const onFloor = y >= box.floor
  if (onFloor) {
    y = box.floor
    vy = vy > MIN_BOUNCE_SPEED ? -vy * FLOOR_BOUNCE : 0
    vx *= Math.exp(-GROUND_FRICTION * dt)
  }
  const body = { x, y, vx, vy, angle: b.angle * Math.exp(-5 * dt), spin: 0 }
  return { body, landed: onFloor && vy === 0 && Math.abs(vx) < REST_SPEED }
}
