import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fly, swing, throwVelocity, type Body } from '../src/shared/clawdPhysics.ts'

const dt = 1 / 60

test('held Clawd lags behind the pointer and settles back to hanging straight', () => {
  let [angle, spin] = swing(0, 0, 4000, dt)
  for (let i = 0; i < 5; i++) [angle, spin] = swing(angle, spin, 4000, dt)
  assert(angle < -0.1, `pointer speeds up to the right, body swings left (got ${angle})`)
  for (let i = 0; i < 300; i++) [angle, spin] = swing(angle, spin, 0, dt)
  assert(Math.abs(angle) < 0.01)
})

test('throw speed comes from the last moves, and is zero if the pointer had stopped', () => {
  const samples = [{ x: 0, y: 0, t: 1 }, { x: 50, y: -20, t: 1.0625 }]
  assert.deepEqual(throwVelocity(samples, 1.07), { x: 800, y: -320 })
  assert.deepEqual(throwVelocity(samples, 1.5), { x: 0, y: 0 })
})

test('a thrown Clawd bounces off the wall and comes to rest on the floor', () => {
  const box = { width: 500, floor: 300 }
  let body: Body = { x: 400, y: 100, vx: 2000, vy: -600, angle: 0.5, spin: 0 }
  let bounced = false
  let landed = false
  for (let i = 0; i < 600 && !landed; i++) {
    ;({ body, landed } = fly(body, box, dt))
    bounced ||= body.vx < 0
    assert(body.x >= 0 && body.x <= box.width && body.y >= 0 && body.y <= box.floor)
  }
  assert(bounced, 'reversed at the right wall')
  assert(landed, 'stopped within 10 seconds')
  assert.equal(body.y, box.floor)
})
