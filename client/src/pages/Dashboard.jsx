import { useEffect, useState } from 'react'
import {
  createCapsule,
  deleteCapsule,
  getCapsules,
  getMe,
  logout,
  updateCapsule,
} from '../api/capsulesApi.js'

const emptyForm = {
  project_name: '',
  prompt_title: '',
  prompt_version: '',
  prompt_text: '',
  response_summary: '',
  category: '',
  usefulness: '',
  reviewed: false,
  improved: false,
  screenshot_url: '',
  notes: '',
}

export default function Dashboard() {
  const [me, setMe] = useState(null)
  const [capsules, setCapsules] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function runAction(action, successMessage) {
    try {
      setLoading(true)
      setError('')
      setStatus('')
      await action()
      if (successMessage) setStatus(successMessage)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function loadCapsules() {
    setCapsules(await getCapsules())
  }

  useEffect(() => {
    runAction(async () => {
      setMe(await getMe())
      await loadCapsules()
    }, 'Capsules loaded from GET /api/capsules.')
  }, [])

  function handleChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (editingId) {
      await runAction(async () => {
        await updateCapsule(editingId, form)
        setEditingId(null)
        setForm(emptyForm)
        await loadCapsules()
      }, `Capsule ${editingId} updated through PUT /api/capsules/${editingId}.`)
    } else {
      await runAction(async () => {
        await createCapsule(form)
        setForm(emptyForm)
        await loadCapsules()
      }, 'Capsule created through POST /api/capsules.')
    }
  }

  function handleEdit(capsule) {
    setEditingId(capsule.id)
    setForm({
      project_name: capsule.project_name || '',
      prompt_title: capsule.prompt_title || '',
      prompt_version: capsule.prompt_version || '',
      prompt_text: capsule.prompt_text || '',
      response_summary: capsule.response_summary || '',
      category: capsule.category || '',
      usefulness: capsule.usefulness || '',
      reviewed: Boolean(capsule.reviewed),
      improved: Boolean(capsule.improved),
      screenshot_url: capsule.screenshot_url || '',
      notes: capsule.notes || '',
    })
    setStatus(`Editing capsule ${capsule.id}. Change fields and click Update.`)
  }

  function handleCancelEdit() {
    setEditingId(null)
    setForm(emptyForm)
    setStatus('Edit cancelled.')
  }

  async function handleDelete(id) {
    await runAction(async () => {
      await deleteCapsule(id)
      if (editingId === id) handleCancelEdit()
      await loadCapsules()
    }, `Capsule ${id} deleted through DELETE /api/capsules/${id}.`)
  }

  async function handleLogout() {
    await logout()
    window.location.href = '/'
  }

  return (
    <main className="dashboard">
      <header className="dashboard-header">
        <div>
          <h1>AI Capsule</h1>
          {me && <p>Signed in as {me.name} (@{me.login})</p>}
        </div>
        <button type="button" onClick={handleLogout}>Log out</button>
      </header>

      {loading && <p className="status">Working...</p>}
      {status && <p className="status status-ok">{status}</p>}
      {error && <p className="status status-error">{error}</p>}

      <form className="capsule-form" onSubmit={handleSubmit}>
        <h2>{editingId ? `Edit capsule #${editingId}` : 'New capsule'}</h2>
        <div className="form-grid">
          <label>
            Project name
            <input value={form.project_name} onChange={(e) => handleChange('project_name', e.target.value)} required />
          </label>
          <label>
            Prompt title
            <input value={form.prompt_title} onChange={(e) => handleChange('prompt_title', e.target.value)} required />
          </label>
          <label>
            Version
            <input value={form.prompt_version} onChange={(e) => handleChange('prompt_version', e.target.value)} placeholder="v1" />
          </label>
          <label>
            Category
            <input value={form.category} onChange={(e) => handleChange('category', e.target.value)} placeholder="Coding / Writing / Research" />
          </label>
          <label>
            Usefulness
            <input value={form.usefulness} onChange={(e) => handleChange('usefulness', e.target.value)} placeholder="Good / Needs Improvement" />
          </label>
          <label>
            Screenshot URL
            <input value={form.screenshot_url} onChange={(e) => handleChange('screenshot_url', e.target.value)} placeholder="https://..." />
          </label>
        </div>

        <label className="full-width">
          Prompt text
          <textarea value={form.prompt_text} onChange={(e) => handleChange('prompt_text', e.target.value)} required />
        </label>
        <label className="full-width">
          Response summary
          <textarea value={form.response_summary} onChange={(e) => handleChange('response_summary', e.target.value)} />
        </label>
        <label className="full-width">
          Notes
          <textarea value={form.notes} onChange={(e) => handleChange('notes', e.target.value)} />
        </label>

        <div className="checkbox-row">
          <label>
            <input type="checkbox" checked={form.reviewed} onChange={(e) => handleChange('reviewed', e.target.checked)} />
            Reviewed
          </label>
          <label>
            <input type="checkbox" checked={form.improved} onChange={(e) => handleChange('improved', e.target.checked)} />
            Improved
          </label>
        </div>

        <div className="form-actions">
          <button type="submit">{editingId ? 'Update' : 'Create'}</button>
          {editingId && <button type="button" onClick={handleCancelEdit}>Cancel</button>}
        </div>
      </form>

      <section className="capsule-list">
        <h2>Your capsules ({capsules.length})</h2>
        {capsules.length === 0 && <p>No capsules yet. Create your first one above.</p>}
        {capsules.map((capsule) => (
          <article key={capsule.id} className="capsule-card">
            <div className="capsule-card-header">
              <h3>{capsule.prompt_title} <span className="muted">{capsule.prompt_version}</span></h3>
              <div>
                <button type="button" onClick={() => handleEdit(capsule)}>Edit</button>
                <button type="button" onClick={() => handleDelete(capsule.id)}>Delete</button>
              </div>
            </div>
            <p className="muted">{capsule.project_name} · {capsule.category} · {capsule.usefulness}</p>
            <p>{capsule.prompt_text}</p>
            {capsule.response_summary && <p className="muted">Response: {capsule.response_summary}</p>}
            <p className="muted">
              Reviewed: {capsule.reviewed ? 'Yes' : 'No'} · Improved: {capsule.improved ? 'Yes' : 'No'}
            </p>
          </article>
        ))}
      </section>
    </main>
  )
}
