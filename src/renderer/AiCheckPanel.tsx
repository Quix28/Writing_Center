import { useEffect, useState } from 'react'
import { api, errorText, type AiTells } from './api'
import { toast } from './ui'
import { getView } from './Editor'
import { setSpans } from './cm/spans'
import { propose } from './cm/suggest'
import { splitFrontmatter } from '../shared/frontmatter'
import { BAND_LABEL, band, findPara, paragraphsOf, type Para } from '../shared/aicheck'

type Load<T> = { state: 'idle' } | { state: 'loading' } | { state: 'done'; data: T } | { state: 'error'; error: string }
function scoresFor(paras: Para[], claude?: AiTells) {
  const out = paras.map(() => undefined as number | undefined)
  for (const p of claude?.paragraphs ?? []) {
    const i = findPara(paras, p.opening)
    if (i >= 0) out[i] = p.score
  }
  return out
}

function ScoreCard({ title, source, load, score, note, children }: { title: string; source: string; load: Load<unknown>; score?: number; note?: string; children?: React.ReactNode }) {
  return (
    <div className={`score-card ${score !== undefined ? `band-${band(score)}` : ''}`}>
      <div className="score-title">{title}</div>
      {load.state === 'loading' && <p className="muted small">{note ?? 'Checking…'}</p>}
      {load.state === 'error' && <p className="error-text">{load.error}</p>}
      {load.state === 'idle' && <p className="muted small">Not run yet.</p>}
      {score !== undefined && (
        <>
          <div className="score-value">{score}<span>/100</span></div>
          <div className="score-band">{BAND_LABEL[band(score)]}</div>
        </>
      )}
      {children}
      <div className="score-source muted">{source}</div>
    </div>
  )
}

export function AiCheckPanel({ path, trigger, visible }: { path: string | null; trigger: number; visible: boolean }) {
  const [claude, setClaude] = useState<Load<AiTells>>({ state: 'idle' })
  const [checkedPath, setCheckedPath] = useState<string | null>(null)

  const claudeData = claude.state === 'done' ? claude.data : undefined
  const doc = getView()?.state.doc.toString() ?? ''
  const paras = checkedPath === path ? paragraphsOf(doc) : []
  const scores = scoresFor(paras, claudeData)

  useEffect(() => {
    const view = getView()
    if (!view || checkedPath !== path) return
    const spans = paras.flatMap((p, i) => {
      const s = scores[i]
      return s === undefined ? [] : [{ from: p.from, to: p.to, cls: `cm-ai-${band(s)}`, title: `Claude ${s}` }]
    })
    view.dispatch({ effects: setSpans.of(spans) })
    // Re-applied when the tab is shown again: Review and Clawd use the same highlight layer.
  }, [claudeData, checkedPath, path, visible])

  const run = async () => {
    const view = getView()
    if (!view || !path?.match(/\.(md|txt)$/)) return toast('Open a note to check it.')
    const body = splitFrontmatter(view.state.doc.toString()).body
    if (body.trim().length < 50) return toast('Write at least a few sentences first; the check needs more text.')
    setCheckedPath(path)
    setClaude({ state: 'loading' })
    api.claude.aiTells(body).then((data) => setClaude({ state: 'done', data }), (e) => setClaude({ state: 'error', error: errorText(e) }))
  }

  useEffect(() => {
    if (trigger) run()
  }, [trigger])

  const jump = (from: number, to: number) => {
    const view = getView()
    if (!view) return
    view.dispatch({ selection: { anchor: from, head: to }, scrollIntoView: true })
    view.focus()
  }

  const rewrite = (quote: string, replacement: string) => {
    const view = getView()
    const text = view?.state.doc.toString() ?? ''
    const i = text.indexOf(quote)
    if (!view || i < 0) return toast('That text is no longer in the note.')
    if (!propose(view, text.slice(0, i) + replacement + text.slice(i + quote.length))) toast('Finish the open suggestion first.')
  }

  const busy = claude.state === 'loading'
  const stale = checkedPath !== null && checkedPath !== path
  return (
    <div className="aicheck">
      <button className="primary" onClick={run} disabled={busy}>{busy ? 'Checking…' : 'Check this note'}</button>
      {stale && <p className="muted small">These results are for {checkedPath}. Check again for this note.</p>}
      {checkedPath && !stale && (
        <>
          <div className="score-cards">
            <ScoreCard title="Claude" source="Style reading by Claude" load={claude} score={claudeData?.overall_score} />
          </div>
          {claudeData && <p className="aicheck-summary">{claudeData.summary}</p>}

          {paras.length > 0 && claudeData && (
            <>
              <ol className="para-scores">
                {paras.map((p, i) => (
                  <li key={p.from} onClick={() => jump(p.from, p.to)} title="Show in the note">
                    <span className="para-text">{p.text.slice(0, 90)}</span>
                    <span className={`chip band-${scores[i] === undefined ? 'none' : band(scores[i]!)}`} title="Claude">{scores[i] ?? '–'}</span>
                  </li>
                ))}
              </ol>
            </>
          )}

          {claudeData?.tells.length ? (
            <>
              <h4 className="aicheck-heading">What reads as AI-written</h4>
              {claudeData.tells.map((t, i) => (
                <div key={i} className="finding">
                  <span className="badge">{t.pattern}</span>
                  <blockquote onClick={() => { const at = doc.indexOf(t.quote); if (at >= 0) jump(at, at + t.quote.length) }}>{t.quote}</blockquote>
                  <p>{t.explanation}</p>
                  {doc.includes(t.quote) && <button onClick={() => rewrite(t.quote, t.replacement)}>Propose rewrite</button>}
                </div>
              ))}
            </>
          ) : null}
          <p className="muted small">The score doesn't prove who wrote something. It misfires on short passages, and formal or non-native English often reads as AI.</p>
        </>
      )}
      {!checkedPath && <p className="muted small">Claude reads the open note for AI-writing style and scores each paragraph.</p>}
    </div>
  )
}
