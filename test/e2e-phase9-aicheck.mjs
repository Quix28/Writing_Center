// Headless e2e for the AI check: Claude's score, per-paragraph scores and tells (mock API).
import { _electron as electron } from 'playwright'
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { startMock, textEvents } from './mock-claude.mjs'

const target = process.env.WC_APP ? { executablePath: process.env.WC_APP, args: [] } : { args: ['.'] }
const vault = join(import.meta.dirname, '.tmp-vault/')
const userData = join(import.meta.dirname, '.tmp-userdata/')
for (const d of [vault, userData]) rmSync(d, { recursive: true, force: true })
cpSync(join(import.meta.dirname, '../test-vault/'), vault, { recursive: true })
const HUMAN = 'I burned the toast again this morning, which my cat took personally. She sat on the windowsill and refused to look at me.'
const AI = "In today's fast-paced world, it is important to note that writing is a multifaceted journey that unlocks endless possibilities and fosters growth."
writeFileSync(vault + 'Essay.md', `# Essay\n\n${HUMAN}\n\n${AI}\n`)
const check = async (name, fn) => { await fn(); console.log('✔', name) }

const claude = await startMock((body) => {
  if (!body.output_config?.format?.schema?.properties?.tells) return { events: textEvents(['{}'], body.model) }
  return { events: textEvents([JSON.stringify({
    overall_score: 52, summary: 'One paragraph is concrete and personal; the other is generic.',
    paragraphs: [{ opening: 'I burned the toast again this', score: 8 }, { opening: "In today's fast-paced world, it is", score: 91 }],
    tells: [{ quote: 'multifaceted journey', pattern: 'Stock vocabulary', explanation: 'A cliché that says nothing specific.', replacement: 'slow, daily practice' }]
  })], body.model) }
})
const env = { ...process.env, WC_VAULT: vault, WC_HEADLESS: '1', WC_USER_DATA: userData, ANTHROPIC_BASE_URL: claude.url, ANTHROPIC_API_KEY: 'test-key' }
const app = await electron.launch({ ...target, env })
const page = await app.firstWindow()
page.on('pageerror', (e) => console.error('pageerror', e))

await check('AI check shows Claude\'s score', async () => {
  await page.locator('.tree-row', { hasText: 'Essay' }).click()
  await page.locator('.cm-content').focus()
  await page.keyboard.press('Meta+p')
  await page.keyboard.type('ai check')
  await page.keyboard.press('Enter')
  const card = page.locator('.score-card')
  await card.locator('.score-value').waitFor()
  assert.match(await card.innerText(), /52/)
  assert.equal(await card.count(), 1)
})

await check('each paragraph gets its score and the higher one is highlighted', async () => {
  const rows = page.locator('.para-scores li')
  assert.equal(await rows.count(), 2)
  assert.match(await rows.nth(1).innerText(), /91/)
  await page.locator('.cm-ai-high', { hasText: 'fast-paced' }).waitFor({ state: 'attached' })
})

await check('a Claude tell becomes a suggest-mode rewrite', async () => {
  await page.locator('.aicheck .finding button', { hasText: 'Propose rewrite' }).click()
  await page.locator('.review-bar').waitFor()
  await page.locator('.review-bar button', { hasText: 'Reject remaining' }).click()
})

await app.close()
claude.close()
for (const d of [vault, userData]) rmSync(d, { recursive: true, force: true })
console.log('AI check e2e: all checks passed')
