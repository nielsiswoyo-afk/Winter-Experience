import { useEffect, useRef, useState } from 'react'
import { supabase, BUCKET } from './supabase'
import { SECTIONS, merge, uid } from './content'
import Experience from './Experience'

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

// Downscale to max 1800px and re-encode as JPEG so uploads stay small and fast.
async function shrinkImage(file) {
  const bmp = await createImageBitmap(file)
  const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * k)
  canvas.height = Math.round(bmp.height * k)
  canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height)
  if (bmp.close) bmp.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not process that image'))), 'image/jpeg', 0.86)
  )
}

async function upload(path, blob, type) {
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: type })
  if (error) throw error
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

function removeFile(path) {
  return path ? supabase.storage.from(BUCKET).remove([path]) : Promise.resolve()
}

function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setMessage('')
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) setMessage(error.message)
    setBusy(false)
  }

  return (
    <form className="adm login" onSubmit={submit}>
      <h1>Editor sign in</h1>
      <input
        type="email"
        placeholder="Email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        autoComplete="username"
        required
      />
      <input
        type="password"
        placeholder="Password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        autoComplete="current-password"
        required
      />
      <button className="btn" disabled={busy}>{busy ? 'Signing in\u2026' : 'Sign in'}</button>
      <p>{message}</p>
    </form>
  )
}

function Editor() {
  const [c, setC] = useState(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState(false)
  const loaded = useRef(false)
  const drag = useRef(null)
  const toastTimer = useRef(null)

  const say = (m) => {
    setMsg(m)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setMsg(''), 3500)
  }

  // Load the private draft once.
  useEffect(() => {
    supabase
      .from('site_content')
      .select('content')
      .eq('id', 'draft')
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) say('Could not load draft: ' + error.message)
        setC(merge(data && data.content))
      })
    return () => clearTimeout(toastTimer.current)
  }, [])

  // Autosave the draft 1.2s after the last change (not on the initial load).
  useEffect(() => {
    if (!c) return
    if (!loaded.current) {
      loaded.current = true
      return
    }
    const t = setTimeout(async () => {
      const { error } = await supabase
        .from('site_content')
        .upsert({ id: 'draft', content: c, updated_at: new Date().toISOString() })
      say(error ? 'Save failed: ' + error.message : 'Draft saved')
    }, 1200)
    return () => clearTimeout(t)
  }, [c])

  if (!c) return <p className="adm">Loading&hellip;</p>

  const set = (patch) => setC((x) => ({ ...x, ...patch }))
  const update = (key, id, patch) =>
    setC((x) => ({ ...x, [key]: x[key].map((a) => (a.id === id ? { ...a, ...patch } : a)) }))
  const move = (key, i, j) =>
    setC((x) => {
      if (j < 0 || j >= x[key].length) return x
      const a = [...x[key]]
      ;[a[i], a[j]] = [a[j], a[i]]
      return { ...x, [key]: a }
    })
  const run = async (fn) => {
    setBusy(true)
    try {
      await fn()
    } catch (e) {
      say((e && e.message) || 'Upload failed')
    }
    setBusy(false)
  }

  const addPhotos = (files) =>
    run(async () => {
      for (const f of files) {
        if (!IMAGE_TYPES.includes(f.type)) {
          say(f.name + ': use JPG, PNG or WebP')
          continue
        }
        const id = uid()
        const path = `photos/${id}.jpg`
        const url = await upload(path, await shrinkImage(f), 'image/jpeg')
        setC((x) => ({ ...x, photos: [...x.photos, { id, url, path, caption: '', date: '', slides: [] }] }))
      }
    })

  const swapPhoto = (p, f) =>
    run(async () => {
      if (!f) return
      if (!IMAGE_TYPES.includes(f.type)) return say('Use JPG, PNG or WebP')
      const path = `photos/${uid()}.jpg`
      const url = await upload(path, await shrinkImage(f), 'image/jpeg')
      await removeFile(p.path)
      update('photos', p.id, { url, path })
    })

  const extOf = (f) => (f.name.split('.').pop() || 'mp3').toLowerCase()

  const addSongs = (files) =>
    run(async () => {
      for (const f of files) {
        const id = uid()
        const path = `music/${id}.${extOf(f)}`
        const url = await upload(path, f, f.type || 'audio/mpeg')
        setC((x) => ({
          ...x,
          songs: [...x.songs, { id, url, path, title: f.name.replace(/\.[^.]+$/, ''), artist: '' }],
        }))
      }
    })

  const swapSong = (s, f) =>
    run(async () => {
      if (!f) return
      const path = `music/${uid()}.${extOf(f)}`
      const url = await upload(path, f, f.type || 'audio/mpeg')
      await removeFile(s.path)
      update('songs', s.id, { url, path })
    })

  const del = (key, item) => {
    if (!confirm('Delete this permanently?')) return
    removeFile(item.path)
    setC((x) => {
      const next = { ...x, [key]: x[key].filter((b) => b.id !== item.id) }
      if (key === 'songs') {
        // drop soundtrack assignments that pointed at the deleted song
        next.assign = Object.fromEntries(Object.entries(x.assign).filter(([, v]) => v !== item.id))
      }
      return next
    })
  }

  const toggleSlide = (p, n) =>
    update('photos', p.id, {
      slides: (p.slides || []).includes(n) ? p.slides.filter((s) => s !== n) : [...(p.slides || []), n],
    })

  const publish = async () => {
    const { error } = await supabase
      .from('site_content')
      .upsert({ id: 'live', content: c, updated_at: new Date().toISOString() })
    say(error ? error.message : 'Published. Eunice now sees this version.')
  }

  const exportBackup = () => {
    const blob = new Blob(
      [JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), content: c }, null, 2)],
      { type: 'application/json' }
    )
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'christmas-wrapped-backup.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  const importBackup = async (f) => {
    if (!f) return
    try {
      const j = JSON.parse(await f.text())
      setC(merge(j.content))
      say('Backup restored to draft')
    } catch {
      say('That file is not a valid backup')
    }
  }

  // Desktop drag-and-drop reordering for list items.
  const dnd = (key, i) => ({
    draggable: true,
    onDragStart: () => {
      drag.current = i
    },
    onDragOver: (e) => e.preventDefault(),
    onDrop: () => {
      const from = drag.current
      drag.current = null
      if (from == null || from === i) return
      setC((x) => {
        const a = [...x[key]]
        const [m] = a.splice(from, 1)
        a.splice(i, 0, m)
        return { ...x, [key]: a }
      })
    },
  })

  if (preview) return <Experience content={c} onExit={() => setPreview(false)} />

  const assignRows = [...SECTIONS.map((s, i) => [i, `${i + 1}. ${s}`]), ['last', 'Last memory']]

  return (
    <div className="adm">
      <header>
        <h1>Our Christmas Wrapped &middot; Editor</h1>
        <div className="row">
          <button className="ghost" onClick={() => setPreview(true)}>Preview</button>
          <button className="btn sm" onClick={publish}>Publish</button>
          <button className="ghost" onClick={() => supabase.auth.signOut()}>Sign out</button>
        </div>
      </header>
      {(msg || busy) && <div className="toast">{busy ? 'Uploading\u2026' : msg}</div>}

      <h2>Photos &mdash; Our Little Christmas Archive</h2>
      <label className="btn up">
        Add photos (JPG, PNG, WebP)
        <input
          type="file"
          hidden
          multiple
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            addPhotos([...e.target.files])
            e.target.value = ''
          }}
        />
      </label>
      <p className="note">
        Order here is the order in the archive and slideshow. Drag on desktop, use &#9664; &#9654; on phones.
      </p>
      {c.photos.map((p, i) => (
        <div className="item" key={p.id} {...dnd('photos', i)}>
          <img src={p.url} alt="" />
          <div className="f">
            <input placeholder="Caption" value={p.caption} onChange={(e) => update('photos', p.id, { caption: e.target.value })} />
            <input type="date" value={p.date} onChange={(e) => update('photos', p.id, { date: e.target.value })} />
            <div className="chips">
              {SECTIONS.map((s, n) => (
                <button key={n} title={s} className={(p.slides || []).includes(n) ? 'on' : ''} onClick={() => toggleSlide(p, n)}>
                  {n + 1}
                </button>
              ))}
            </div>
            <div className="row">
              <button className="ghost" onClick={() => move('photos', i, i - 1)}>&#9664;</button>
              <button className="ghost" onClick={() => move('photos', i, i + 1)}>&#9654;</button>
              <label className="ghost">
                Replace
                <input
                  type="file"
                  hidden
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    swapPhoto(p, e.target.files[0])
                    e.target.value = ''
                  }}
                />
              </label>
              <button className="ghost" onClick={() => del('photos', p)}>Delete</button>
            </div>
          </div>
        </div>
      ))}
      <p className="note">
        Slide numbers: {SECTIONS.map((s, i) => `${i + 1} ${s}`).join(' \u00B7 ')}. Slide 1 shows the first photo as the
        opening picture, slide 2 the first two (Nathan, Eunice), slide 4 a dated timeline, slide 10 the last-memory photo.
      </p>

      <h2>Songs</h2>
      <label className="btn up">
        Add songs (MP3, M4A, WAV)
        <input
          type="file"
          hidden
          multiple
          accept="audio/*"
          onChange={(e) => {
            addSongs([...e.target.files])
            e.target.value = ''
          }}
        />
      </label>
      {c.songs.map((s, i) => (
        <div className="item song" key={s.id}>
          <div className="f">
            <input placeholder="Title" value={s.title} onChange={(e) => update('songs', s.id, { title: e.target.value })} />
            <input placeholder="Artist" value={s.artist} onChange={(e) => update('songs', s.id, { artist: e.target.value })} />
            <audio controls src={s.url} preload="none" />
            <div className="row">
              <button className="ghost" onClick={() => move('songs', i, i - 1)}>&#9650;</button>
              <button className="ghost" onClick={() => move('songs', i, i + 1)}>&#9660;</button>
              <label className="ghost">
                Replace
                <input
                  type="file"
                  hidden
                  accept="audio/*"
                  onChange={(e) => {
                    swapSong(s, e.target.files[0])
                    e.target.value = ''
                  }}
                />
              </label>
              <button className="ghost" onClick={() => del('songs', s)}>Delete</button>
            </div>
          </div>
        </div>
      ))}

      <h2>Soundtrack for each slide</h2>
      <div className="as">
        {assignRows.map(([k, label]) => (
          <label key={k}>
            {label}
            <select
              value={c.assign[k] || ''}
              onChange={(e) => set({ assign: { ...c.assign, [k]: e.target.value || undefined } })}
            >
              <option value="">No change</option>
              {c.songs.map((s) => (
                <option key={s.id} value={s.id}>{s.title}</option>
              ))}
            </select>
          </label>
        ))}
      </div>

      <h2>Words</h2>
      <label className="f">
        Together since
        <input type="date" value={c.startDate} onChange={(e) => set({ startDate: e.target.value })} />
      </label>
      {[
        ['memories', 'Memories collected'],
        ['dates', 'Special dates'],
        ['photos', 'Photos together'],
        ['word', 'Favorite word'],
        ['phrase', 'Most repeated phrase'],
      ].map(([k, label]) => (
        <label className="f" key={k}>
          {label}
          <input value={c.stats[k]} onChange={(e) => set({ stats: { ...c.stats, [k]: e.target.value } })} />
        </label>
      ))}
      <label className="f">
        Letter (blank line between paragraphs)
        <textarea rows="14" value={c.letter.join('\n\n')} onChange={(e) => set({ letter: e.target.value.split(/\n\s*\n/) })} />
      </label>
      <label className="f">
        Final message under the last photo
        <textarea rows="3" value={c.lastMessage} onChange={(e) => set({ lastMessage: e.target.value })} />
      </label>

      <h2>Backup</h2>
      <div className="row">
        <button className="ghost" onClick={exportBackup}>Download backup</button>
        <label className="ghost">
          Restore backup
          <input
            type="file"
            hidden
            accept="application/json"
            onChange={(e) => {
              importBackup(e.target.files[0])
              e.target.value = ''
            }}
          />
        </label>
      </div>
      <p className="note">
        The backup file stores all text, order, captions and the links to your photos and songs, which are kept in
        Supabase Storage.
      </p>
    </div>
  )
}

export default function Admin() {
  const [session, setSession] = useState(undefined) // undefined = still checking

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  if (!supabase) {
    return <p className="adm">Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY first (see README).</p>
  }
  if (session === undefined) return null
  return session ? <Editor /> : <Login />
}
