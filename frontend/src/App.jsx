import { useState, useEffect, useRef } from 'react'
import './App.css'

const API_URL = 'http://127.0.0.1:8000'
const ALLOWED_TYPES = ['image/jpeg', 'image/png']
const MAX_FILE_SIZE = 5 * 1024 * 1024 // 5 MB in bytes

const EMPTY_FORM = {
  name: '',
  building_type: '',
  location: '',
  condition: '',
  size_sqm: '',
  year_built: '',
  notes: '',
}

function App() {
  const [message, setMessage] = useState('Loading...')
  const [projects, setProjects] = useState([])
  const [form, setForm] = useState(EMPTY_FORM)
  const [photoFile, setPhotoFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const fileInputRef = useRef(null)

  async function fetchProjects() {
    const response = await fetch(`${API_URL}/projects`)
    if (!response.ok) {
      throw new Error('Could not load saved projects')
    }
    const data = await response.json()
    setProjects(data)
  }

  useEffect(() => {
    let ignore = false

    async function loadInitialData() {
      try {
        const welcomeRes = await fetch(`${API_URL}/`)
        const welcomeData = await welcomeRes.json()
        if (!ignore) {
          setMessage(welcomeData.message)
        }
      } catch {
        if (!ignore) {
          setMessage('Could not reach the backend')
        }
      }

      try {
        const projectsRes = await fetch(`${API_URL}/projects`)
        if (!projectsRes.ok) {
          throw new Error('Could not load saved projects')
        }
        const projectsData = await projectsRes.json()
        if (!ignore) {
          setProjects(projectsData)
        }
      } catch {
        if (!ignore) {
          setError('Could not load saved projects. Is the backend running?')
        }
      }
    }

    loadInitialData()
    return () => {
      ignore = true
    }
  }, [])

  // Release temporary browser object URLs when preview changes or unmounts
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  function handleChange(event) {
    const { name, value } = event.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  function clearPhoto() {
    setPhotoFile(null)
    setPreviewUrl('')
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  function handlePhotoChange(event) {
    const file = event.target.files?.[0]
    setError('')
    setStatus('')

    if (!file) {
      clearPhoto()
      return
    }

    // Quick client-side check before uploading (the backend validates again)
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Please choose a JPG or PNG image.')
      clearPhoto()
      return
    }

    if (file.size > MAX_FILE_SIZE) {
      setError('Image must be 5 MB or smaller.')
      clearPhoto()
      return
    }

    setPhotoFile(file)
    setPreviewUrl(URL.createObjectURL(file))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setStatus('')
    setSaving(true)

    try {
      const payload = {
        name: form.name.trim(),
        building_type: form.building_type.trim(),
        location: form.location.trim(),
        condition: form.condition.trim(),
        // Convert empty optional inputs to null so the backend treats them as omitted
        size_sqm: form.size_sqm === '' ? null : Number(form.size_sqm),
        year_built: form.year_built === '' ? null : Number(form.year_built),
        notes: form.notes.trim() === '' ? null : form.notes.trim(),
      }

      const createRes = await fetch(`${API_URL}/projects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (!createRes.ok) {
        const errData = await createRes.json().catch(() => null)
        const detail = errData?.detail
        const errorText = Array.isArray(detail) ? detail[0]?.msg : detail
        throw new Error(errorText || 'Could not save project.')
      }

      const created = await createRes.json()

      if (photoFile) {
        const formData = new FormData()
        formData.append('file', photoFile)

        const photoRes = await fetch(`${API_URL}/projects/${created.id}/photo`, {
          method: 'POST',
          body: formData,
        })

        if (!photoRes.ok) {
          const errData = await photoRes.json().catch(() => null)
          // Refresh the list because the project itself was already created
          await fetchProjects()
          setForm(EMPTY_FORM)
          clearPhoto()
          throw new Error(
            `Project saved, but photo upload failed: ${errData?.detail || 'Unknown error.'}`,
          )
        }
      }

      setForm(EMPTY_FORM)
      clearPhoto()
      await fetchProjects()
      setStatus('Project saved!')
    } catch (err) {
      setError(err.message || 'Something went wrong while saving.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="rebuild-page">
      <header className="rebuild-header">
        <h1>ReBuild</h1>
        <p className="tagline">Don&apos;t Demolish. Reimagine.</p>
        <p className="backend-status">Backend says: {message}</p>
      </header>

      <section className="rebuild-section">
        <h2>Add a Building Project</h2>
        <form className="project-form" onSubmit={handleSubmit}>
          <label>
            Project Name
            <input
              type="text"
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="e.g. Old Textile Mill"
              required
            />
          </label>

          <label>
            Building Type
            <input
              type="text"
              name="building_type"
              value={form.building_type}
              onChange={handleChange}
              placeholder="e.g. Warehouse, School, Office"
              required
            />
          </label>

          <label>
            Location
            <input
              type="text"
              name="location"
              value={form.location}
              onChange={handleChange}
              placeholder="e.g. Pune, India"
              required
            />
          </label>

          <label>
            Condition
            <input
              type="text"
              name="condition"
              value={form.condition}
              onChange={handleChange}
              placeholder="e.g. Abandoned, Needs structural repair"
              required
            />
          </label>

          <div className="form-row">
            <label>
              Size (m²) <span className="optional">(optional)</span>
              <input
                type="number"
                name="size_sqm"
                value={form.size_sqm}
                onChange={handleChange}
                min="0.1"
                step="any"
                placeholder="e.g. 1200"
              />
            </label>

            <label>
              Year Built <span className="optional">(optional)</span>
              <input
                type="number"
                name="year_built"
                value={form.year_built}
                onChange={handleChange}
                min="1000"
                max={new Date().getFullYear()}
                step="1"
                placeholder="e.g. 1968"
              />
            </label>
          </div>

          <label>
            Notes <span className="optional">(optional)</span>
            <textarea
              name="notes"
              value={form.notes}
              onChange={handleChange}
              rows="3"
              placeholder="Any observations about structure, sunlight, or reuse ideas"
            />
          </label>

          <label>
            Building Photo <span className="optional">(optional, JPG/PNG, max 5 MB)</span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,image/jpeg,image/png"
              onChange={handlePhotoChange}
            />
          </label>

          {previewUrl && (
            <div className="photo-preview">
              <img src={previewUrl} alt="Selected building preview" />
              <button type="button" className="secondary-btn" onClick={clearPhoto}>
                Remove photo
              </button>
            </div>
          )}

          {error && <p className="form-message error">{error}</p>}
          {status && <p className="form-message success">{status}</p>}

          <button type="submit" className="primary-btn" disabled={saving}>
            {saving ? 'Saving...' : 'Save Project'}
          </button>
        </form>
      </section>

      <section className="rebuild-section">
        <h2>Saved Projects</h2>
        {projects.length === 0 ? (
          <p className="empty-state">No projects saved yet. Add your first building above.</p>
        ) : (
          <div className="project-list">
            {projects.map((project) => (
              <article key={project._id} className="project-card">
                {project.photo_filename && (
                  <img
                    src={`${API_URL}/uploads/${encodeURIComponent(project.photo_filename)}`}
                    alt={project.name}
                    className="project-photo"
                  />
                )}
                <div className="project-details">
                  <h3>{project.name}</h3>
                  <p>
                    <strong>Type:</strong> {project.building_type}
                  </p>
                  <p>
                    <strong>Location:</strong> {project.location}
                  </p>
                  <p>
                    <strong>Condition:</strong> {project.condition}
                  </p>
                  {project.size_sqm != null && (
                    <p>
                      <strong>Size:</strong> {project.size_sqm} m²
                    </p>
                  )}
                  {project.year_built != null && (
                    <p>
                      <strong>Year Built:</strong> {project.year_built}
                    </p>
                  )}
                  {project.notes && (
                    <p className="project-notes">
                      <strong>Notes:</strong> {project.notes}
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

export default App 