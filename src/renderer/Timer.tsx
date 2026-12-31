import { useEffect, useReducer } from 'react'
import { toast } from './ui'
import { Icon } from './icons'

/** A writing timer. Its state lives outside React so it keeps running while the file list is hidden. */
const timer = { minutes: 25, left: 25 * 60_000, endsAt: 0, alarm: undefined as ReturnType<typeof setTimeout> | undefined }

export const timerRunning = () => timer.endsAt > 0
/** Running, or paused partway through. */
export const timerStarted = () => timerRunning() || timer.left < timer.minutes * 60_000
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

function useTick() {
  const [, tick] = useReducer((n: number) => n + 1, 0)
  useEffect(() => {
    const id = setInterval(tick, 250)
    return () => clearInterval(id)
  }, [])
  return tick
}

/** The timer in the thin left bar while the file list is closed; only once it has been started. */
export function MiniTimer({ onOpen }: { onOpen: () => void }) {
  useTick()
  if (!timerStarted()) return null
  return (
    <button className={`ribbon-timer ${timerRunning() ? 'running' : ''}`} onClick={onOpen} aria-label="Timer" title={timerRunning() ? 'Timer running: click to show the file list' : 'Timer paused: click to show the file list'}>
      <Icon name="timer" size={14} />
      <span>{clock(remaining())}</span>
    </button>
  )
}

export function Timer() {
  const tick = useTick()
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
