import express from 'express'
import db from '../db.js'

const router = express.Router()

const FIELDS = [
  'project_name', 'prompt_title', 'prompt_version', 'prompt_text',
  'response_summary', 'category', 'usefulness', 'reviewed', 'improved',
  'screenshot_url', 'notes',
]

router.get('/', (req, res) => {
  const rows = db
    .prepare('SELECT * FROM capsules WHERE user_id = ? ORDER BY created_at DESC')
    .all(req.user.sub)
  res.json(rows)
})

router.post('/', (req, res) => {
  const { project_name, prompt_title, prompt_text } = req.body
  if (!project_name || !prompt_title || !prompt_text) {
    return res.status(400).json({ error: 'project_name, prompt_title and prompt_text are required' })
  }

  const values = FIELDS.map((f) => {
    if (f === 'reviewed' || f === 'improved') return req.body[f] ? 1 : 0
    return req.body[f] ?? null
  })

  const info = db
    .prepare(`INSERT INTO capsules (user_id, ${FIELDS.join(', ')}) VALUES (?, ${FIELDS.map(() => '?').join(', ')})`)
    .run(req.user.sub, ...values)

  res.status(201).json(db.prepare('SELECT * FROM capsules WHERE id = ?').get(info.lastInsertRowid))
})

router.put('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM capsules WHERE id = ? AND user_id = ?').get(req.params.id, req.user.sub)
  if (!existing) return res.status(404).json({ error: 'Not found' })

  const merged = { ...existing, ...req.body }
  const values = FIELDS.map((f) => (f === 'reviewed' || f === 'improved' ? (merged[f] ? 1 : 0) : merged[f] ?? null))

  db.prepare(`UPDATE capsules SET ${FIELDS.map((f) => `${f} = ?`).join(', ')} WHERE id = ? AND user_id = ?`)
    .run(...values, req.params.id, req.user.sub)

  res.json(db.prepare('SELECT * FROM capsules WHERE id = ?').get(req.params.id))
})

router.delete('/:id', (req, res) => {
  const info = db.prepare('DELETE FROM capsules WHERE id = ? AND user_id = ?').run(req.params.id, req.user.sub)
  if (info.changes === 0) return res.status(404).json({ error: 'Not found' })
  res.status(204).end()
})

export default router
