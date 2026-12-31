import { useEffect, useReducer } from 'react'
import { toast } from './ui'

/** A writing timer. Its state lives outside React so it keeps running while the file list is hidden. */
const timer = { minutes: 25, left: 25 * 60_000, endsAt: 0, alarm: undefined as ReturnType<typeof setTimeout> | undefined }

export const timerRunning = () => timer.endsAt > 0
const remaining = () => (timer.endsAt ? Math.max(timer.endsAt - Date.now(), 0) : timer.left)
const clock = (ms: number) => {
  const s = Math.ceil(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function reset() {
  clearTimeout(timer.alarm)
  timer.endsAt = 0
  timer.left = timer.minutes * 60_000
}
function start() {
  timer.endsAt = Date.now() + timer.left
  timer.alarm = setTimeout(ring, timer.left)
}
function pause() {
  timer.left = remaining()
  timer.endsAt = 0
  clearTimeout(timer.alarm)
}
function ring() {
  reset()
  toast("Time's up!", 'ok')
  new Notification('Writing Centre', { body: `Your ${timer.minutes} minute timer is done.` })
}

export function Timer() {
  const [, tick] = useReducer((n: number) => n + 1, 0)
  useEffect(() => {
    const id = setInterval(tick, 250)
    return () => clearInterval(id)
  }, [])
  const act = (f: () => void) => () => {
    f()
    tick()
  }
  const running = timerRunning()
  return (
    <div className={`timer ${running ? 'running' : ''}`}>
      <span className="timer-clock">{clock(remaining())}</span>
      <label className="timer-minutes">
        <input
          type="number"
          min={1}
          max={600}
          defaultValue={timer.minutes}
          disabled={running}
          aria-label="Timer minutes"
          onChange={(e) => {
            const m = Number(e.target.value)
            if (m > 0) act(() => ((timer.minutes = m), reset()))()
          }}
        />
        min
      </label>
      <button onClick={act(running ? pause : start)}>{running ? 'Pause' : 'Start'}</button>
      <button onClick={act(reset)} title="Back to the full time">Reset</button>
    </div>
  )
}
