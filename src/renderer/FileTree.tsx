import { useState, type DragEvent } from 'react'
import type { TreeNode } from './api'
import { Icon, type IconName } from './icons'
import { fileKind } from './FileViewer'
import { Timer, timerStarted } from './Timer'

type Props = {
  nodes: TreeNode[]
  active: string | null
  onOpen: (path: string) => void
  onNew: (folder: string, dir: boolean) => void
  onRename: (path: string) => void
  /** Moves a file or folder into `folder` ('' is the vault root). */
  onMove: (path: string, folder: string) => void
  onDelete: (path: string) => void
  onGraph?: () => void
  onNewCanvas?: () => void
}

export const DRAG_TYPE = 'application/x-vault-path'

/** A tree row or the empty tree area accepting a dragged file or folder; moves it into `folder`. */
function dropInto(folder: string, onMove: Props['onMove'], over: (on: boolean) => void) {
  const dragged = (e: DragEvent) => e.dataTransfer.types.includes(DRAG_TYPE)
  return {
    onDragOver: (e: DragEvent) => dragged(e) && (e.preventDefault(), e.stopPropagation(), over(true)),
    onDragLeave: () => over(false),
    onDrop: (e: DragEvent) => {
      over(false)
      const from = e.dataTransfer.getData(DRAG_TYPE)
      if (!dragged(e) || !from) return
      e.preventDefault()
      e.stopPropagation()
      const inPlace = from.split('/').slice(0, -1).join('/') === folder
      if (!inPlace && folder !== from && !folder.startsWith(from + '/')) onMove(from, folder)
    }
  }
}

const label = (n: TreeNode) => (n.dir ? n.name : n.name.replace(/\.md$/, ''))

export function iconFor(node: { name: string; dir?: boolean }, open = false): IconName {
  if (node.dir) return open ? 'folderOpen' : 'folder'
  if (/\.(md|txt)$/i.test(node.name)) return 'note'
  if (node.name.endsWith('.canvas')) return 'canvas'
  return ({ image: 'image', pdf: 'pdf', docx: 'note', pptx: 'slides', other: 'file' } as const)[fileKind(node.name)]
}

type Fold = { closed: Set<string>; toggle: (path: string) => void }

const dirPaths = (nodes: TreeNode[]): string[] =>
  nodes.flatMap((n) => (n.dir ? [n.path, ...dirPaths(n.children ?? [])] : []))

function Row({ node, depth, fold, ...p }: Props & { node: TreeNode; depth: number; fold: Fold }) {
  const open = !fold.closed.has(node.path)
  const [over, setOver] = useState(false)
  const icon = iconFor(node, open)
  return (
    <>
      <div
        className={`tree-row ${p.active === node.path ? 'active' : ''} ${node.dir ? 'dir' : ''} ${over ? 'drop-target' : ''}`}
        style={{ paddingLeft: 10 + depth * 14 }}
        draggable
        onDragStart={(e) => e.dataTransfer.setData(DRAG_TYPE, node.path)}
        onClick={() => (node.dir ? fold.toggle(node.path) : p.onOpen(node.path))}
        title={node.path}
        {...(node.dir ? dropInto(node.path, p.onMove, setOver) : {})}
      >
        <Icon name={icon} size={15} />
        <span className="tree-name">{label(node)}</span>
        <span className="tree-actions" onClick={(e) => e.stopPropagation()}>
          {node.dir && (
            <>
              <button title="New note in this folder" aria-label="New note in this folder" onClick={() => p.onNew(node.path, false)}><Icon name="plus" size={13} /></button>
              <button title="New folder inside" aria-label="New folder inside" onClick={() => p.onNew(node.path, true)}><Icon name="newFolder" size={13} /></button>
            </>
          )}
          <button title="Rename or move" aria-label="Rename or move" onClick={() => p.onRename(node.path)}><Icon name="pencil" size={13} /></button>
          <button title="Move to Trash" aria-label="Move to Trash" onClick={() => p.onDelete(node.path)}><Icon name="trash" size={13} /></button>
        </span>
      </div>
      {node.dir && open && node.children?.map((c) => <Row key={c.path} {...p} fold={fold} node={c} depth={depth + 1} />)}
    </>
  )
}

export function FileTree(p: Props & { vaultName: string; onPickVault: () => void }) {
  const [over, setOver] = useState(false)
  const [closed, setClosed] = useState<Set<string>>(new Set())
  const [timerOn, setTimerOn] = useState(timerStarted)
  const fold: Fold = {
    closed,
    toggle: (path) =>
      setClosed((prev) => {
        const next = new Set(prev)
        if (!next.delete(path)) next.add(path)
        return next
      })
  }
  return (
    <nav className="tree" aria-label="Vault files">
      <div className="vault-head">
        <button className="vault-name" onClick={p.onPickVault} title={`${p.vaultName}: open a different vault folder`}>
          <Icon name="vault" />
          <span>{p.vaultName}</span>
        </button>
      </div>
      <div className="tree-toolbar">
        <button onClick={() => p.onNew('', false)} title="New note"><Icon name="plus" size={14} /> Note</button>
        <button onClick={() => p.onNew('', true)} title="New folder"><Icon name="newFolder" size={14} /> Folder</button>
        <button onClick={p.onNewCanvas} title="New canvas (mind map)"><Icon name="canvas" size={14} /> Canvas</button>
        <button onClick={p.onGraph} title="Graph of wikilinks"><Icon name="graph" size={14} /> Graph</button>
        <button onClick={() => setClosed(new Set())} title="Expand all folders"><Icon name="folderOpen" size={14} /> Expand all</button>
        <button onClick={() => setClosed(new Set(dirPaths(p.nodes)))} title="Collapse all folders"><Icon name="folder" size={14} /> Collapse all</button>
        <button className="wide" onClick={() => setTimerOn(!timerOn)} aria-pressed={timerOn} title="Show or hide the writing timer"><Icon name="timer" size={14} /> Timer</button>
      </div>
      <div className={`tree-list ${over ? 'drop-target' : ''}`} {...dropInto('', p.onMove, setOver)}>
        {p.nodes.length ? p.nodes.map((n) => <Row key={n.path} {...p} fold={fold} node={n} depth={0} />) : <p className="muted empty-hint">This vault is empty. Create your first note above.</p>}
      </div>
      {timerOn && <Timer />}
    </nav>
  )
}
