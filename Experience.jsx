import { useEffect, useMemo, useRef, useState } from 'react'
import { SECTIONS, SLIDE_COUNT, merge } from './content'
import Snow from './Snow'

const LAST = SLIDE_COUNT - 1
const TONES = ['mid', 'green', 'mid', 'burg', 'cream', 'mid', 'green', 'mid', 'green', 'night']
const PLAY = '\u25B6'
const PAUSE = '\u275A\u275A'

function Lights() {
  return (
    <div className="lights" aria-hidden="true">
      {Array.from({ length: 22 }, (_, i) => (
        <i key={i} style={{ animationDelay: (i % 5) * 0.4 + 's' }} className={i % 3 === 1 ? 'b' : ''} />
      ))}
    </div>
  )
}

function Trees() {
  return (
    <svg className="trees" viewBox="0 0 400 80" preserveAspectRatio="none" aria-hidden="true">
      {[20, 90, 170, 250, 330, 380].map((x, i) => (
        <path
          key={i}
          fill="#08100d"
          d={`M${x} ${80 - (i % 3) * 8 - 52} l16 28 h-8 l14 22 h-44 l14 -22 h-8 z`}
        />
      ))}
    </svg>
  )
}

function Polaroid({ p, i = 0, onClick }) {
  if (!p) return null
  return (
    <figure className="pol" style={{ '--r': ((i % 5) - 2) * 2.2 + 'deg' }} onClick={onClick}>
      <img src={p.url} alt={p.caption || 'Photo'} loading="lazy" />
      <figcaption>
        <b>{p.caption}</b>
        <small>{p.date}</small>
      </figcaption>
    </figure>
  )
}

function Stat({ label, value, big, small }) {
  return (
    <div className={'stat' + (big ? ' big' : '')}>
      <b className={small ? 'sm' : undefined}>{value}</b>
      <span>{label}</span>
    </div>
  )
}

const byDate = (list) => [...list].sort((a, b) => (a.date || '9').localeCompare(b.date || '9'))

function Slideshow({ photos, start, onClose }) {
  const n = photos.length
  const [i, setI] = useState(start)

  useEffect(() => {
    const t = setInterval(() => setI((v) => (v + 1) % n), 4500)
    return () => clearInterval(t)
  }, [n])

  const p = photos[i]
  const step = (d) => (e) => {
    e.stopPropagation()
    setI((v) => (v + d + n) % n)
  }

  return (
    <div className="show" onClick={onClose}>
      <img key={p.id} src={p.url} alt={p.caption || ''} />
      <div className="cap">
        <b>{p.caption}</b>
        <small>{p.date}</small>
      </div>
      <button className="x" aria-label="Close">&#10005;</button>
      <button className="pv" aria-label="Previous photo" onClick={step(-1)}>&lsaquo;</button>
      <button className="nx" aria-label="Next photo" onClick={step(1)}>&rsaquo;</button>
    </div>
  )
}

// content: the published (or draft, in preview) content object. onExit: shown only in preview.
export default function Experience({ content, onExit }) {
  const c = useMemo(() => merge(content), [content])
  const { photos, songs, assign } = c

  const [opened, setOpened] = useState(false)
  const [idx, setIdx] = useState(0)
  const [step, setStep] = useState(0) // letter progress on the final slide
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [current, setCurrent] = useState(null) // id of the song loaded in the player
  const [show, setShow] = useState(null) // index of the photo open in the slideshow
  const [love, setLove] = useState([50, 50])

  const audio = useRef(null)
  if (!audio.current) {
    audio.current = new Audio()
    audio.current.loop = true
  }
  const pausedByUser = useRef(false)
  const touchX = useRef(null)

  const play = (id) => {
    const s = songs.find((x) => x.id === id)
    if (!s) return
    const a = audio.current
    if (a.dataset.id !== id) {
      a.src = s.url
      a.dataset.id = id
      setCurrent(id)
    }
    pausedByUser.current = false
    a.play().catch(() => {})
  }

  useEffect(() => {
    const a = audio.current
    a.onplay = () => setPlaying(true)
    a.onpause = () => setPlaying(false)
    return () => {
      a.pause()
      a.removeAttribute('src')
    }
  }, [])

  useEffect(() => {
    audio.current.muted = muted
  }, [muted])

  // Switch to the song assigned to the slide, unless the visitor paused on purpose.
  useEffect(() => {
    if (!opened) return
    const id = assign[idx]
    if (id && audio.current.dataset.id !== id && !pausedByUser.current) play(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, opened])

  const toggle = () => {
    const a = audio.current
    if (!a.paused) {
      pausedByUser.current = true
      a.pause()
      return
    }
    if (a.dataset.id) {
      pausedByUser.current = false
      a.play().catch(() => {})
    } else {
      play(assign[idx] || (songs[0] && songs[0].id))
    }
  }

  const open = () => {
    setOpened(true)
    play(assign[0] || (songs[0] && songs[0].id))
  }

  const go = (n) => {
    if (n < 0 || n > LAST) return
    setIdx(n)
    setStep(0)
  }

  const raw = (i) => photos.filter((p) => (p.slides || []).includes(i))
  const days = c.startDate ? Math.max(0, Math.floor((Date.now() - new Date(c.startDate)) / 864e5)) : null
  const song = songs.find((s) => s.id === current)
  const lastPhoto = raw(LAST)[0] || photos[photos.length - 1]
  const lastSong = songs.find((s) => s.id === assign.last)
  const openPhoto = (p) => () => setShow(photos.indexOf(p))

  function renderSlide() {
    switch (idx) {
      case 0:
        return (
          <>
            <Polaroid p={raw(0)[0]} onClick={openPhoto(raw(0)[0])} />
            <p className="eye">An entire year of us, wrapped in Christmas.</p>
            <h1 className="huge">Our Christmas <em>Wrapped</em></h1>
            <p className="lead">Nathan &amp; Eunice &middot; 2026</p>
            <button className="btn" onClick={() => go(1)}>Begin our story</button>
          </>
        )
      case 1:
        return (
          <>
            <h2>Meet the two of you.</h2>
            <div className="two">
              {[
                ['Nathan', 'Loves deeply and feels everything. Learning to pause before reacting, and to be the safe place she deserves.'],
                ['Eunice', 'Kind, humble and sincere. Gives her best in everything, and is a gentle reminder to rest.'],
              ].map(([name, text], i) => (
                <div className="card" key={name}>
                  <Polaroid p={raw(1)[i]} i={i} />
                  <h3>{name}</h3>
                  <p>{text}</p>
                </div>
              ))}
            </div>
          </>
        )
      case 2:
        return (
          <>
            <h2>Our year, by the numbers.</h2>
            <div className="stats">
              {days !== null && <Stat big value={days.toLocaleString()} label="days together" />}
              <Stat value={c.stats.memories} label="memories collected" />
              <Stat value={c.stats.dates} label="special dates" />
              <Stat value={c.stats.photos} label="photos together" />
              <Stat value={c.stats.word} label="favorite word" />
              <Stat big small value={c.stats.phrase} label="most repeated phrase" />
            </div>
          </>
        )
      case 3: {
        const dated = byDate(raw(3))
        return (
          <>
            <h2>The memories we keep.</h2>
            {dated.length ? (
              <div className="tl">
                {dated.map((p, i) => (
                  <div className="tli" key={p.id}>
                    <small>{p.date}</small>
                    <Polaroid p={p} i={i} onClick={openPhoto(p)} />
                  </div>
                ))}
              </div>
            ) : (
              <div className="tl">
                {c.moments.map(([kind, title, text], i) => (
                  <div className="tli" key={i}>
                    <small>{kind}</small>
                    <b>{title}</b>
                    <p>{text}</p>
                  </div>
                ))}
              </div>
            )}
          </>
        )
      }
      case 4:
        return (
          <>
            <h2>How we say &ldquo;I love you.&rdquo;</h2>
            {['Nathan', 'Eunice'].map((name, i) => (
              <label className="ll" key={name}>
                {name}
                <input
                  type="range"
                  aria-label={name}
                  value={love[i]}
                  onChange={(e) => setLove((l) => l.map((v, j) => (j === i ? +e.target.value : v)))}
                />
              </label>
            ))}
            <p className="lead">Learning each other&rsquo;s language is the whole point.</p>
          </>
        )
      case 5:
        return (
          <>
            <h2>Our soundtrack.</h2>
            {songs.length ? (
              songs.map((s) => {
                const on = current === s.id && playing
                return (
                  <button
                    key={s.id}
                    className={'trk' + (on ? ' on' : '')}
                    onClick={() => (on ? toggle() : play(s.id))}
                  >
                    <span>{on ? PAUSE : PLAY}</span>
                    <div>
                      <b>{s.title}</b>
                      <small>{s.artist}</small>
                    </div>
                  </button>
                )
              })
            ) : (
              <p className="mut">No songs added yet.</p>
            )}
          </>
        )
      case 6:
        return (
          <>
            <h2>Not every chapter was easy.</h2>
            {[
              ['Misunderstandings', 'We are learning to ask before we assume.'],
              ['Different perspectives', 'We listen to understand, not to win.'],
              ['Hard conversations', 'Uncomfortable, and worth it. Each one made us more honest.'],
            ].map(([title, text]) => (
              <div className="card" key={title}>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
            <p className="quote">We did not have a perfect year, but we kept learning how to love each other better.</p>
          </>
        )
      case 7:
        return (
          <>
            <h2>A quiet center.</h2>
            {['Growing closer to God', 'Respecting each other\u2019s traditions', 'Praying for each other'].map((t) => (
              <div className="card" key={t}>
                <p>{t}</p>
              </div>
            ))}
            <p className="quote">We want to grow closer to God, together.</p>
          </>
        )
      case 8:
        return (
          <>
            <h2>Our little Christmas archive</h2>
            {photos.length ? (
              <>
                <div className="pols">
                  {photos.map((p, i) => (
                    <Polaroid key={p.id} p={p} i={i} onClick={() => setShow(i)} />
                  ))}
                </div>
                <button className="btn" onClick={() => setShow(0)}>Play slideshow</button>
              </>
            ) : (
              <p className="mut">Photos will appear here.</p>
            )}
          </>
        )
      default:
        return (
          <>
            {step === 0 && (
              <>
                <p className="quote big">
                  Out of all the gifts Christmas could bring, I&rsquo;m grateful that I get to share this chapter with you.
                </p>
                <button className="btn" onClick={() => setStep(1)}>Read my letter</button>
              </>
            )}
            {step >= 1 && (
              <div className="letter">
                {c.letter.map((paragraph, i) => (
                  <p key={i} style={{ animationDelay: i * 0.45 + 's' }}>
                    {paragraph.split('\n').map((line, j) => (
                      <span key={j}>{line}<br /></span>
                    ))}
                  </p>
                ))}
              </div>
            )}
            {step === 1 && (
              <button
                className="btn"
                onClick={() => {
                  setStep(2)
                  if (lastSong) play(lastSong.id)
                }}
              >
                Open one last memory
              </button>
            )}
            {step === 2 && (
              <div className="last">
                {lastPhoto && <Polaroid p={lastPhoto} />}
                {lastSong && (
                  <p className="mut">&#9834; {lastSong.title}{lastSong.artist ? ' \u00B7 ' + lastSong.artist : ''}</p>
                )}
                <p className="quote">{c.lastMessage}</p>
              </div>
            )}
            {step >= 1 && <button className="ghost" onClick={() => go(0)}>&#8634; Replay</button>}
          </>
        )
    }
  }

  if (!opened) {
    return (
      <div className="stage gate">
        <Snow />
        <Lights />
        <div className="env">
          <div className="flap" />
          <div className="rib" />
          <div className="seal">&#10022;</div>
        </div>
        <p className="serif to">To my favorite person this Christmas&hellip;</p>
        <button className="btn" onClick={open}>Open your Christmas gift</button>
        {onExit && <button className="ghost" onClick={onExit}>Close preview</button>}
      </div>
    )
  }

  return (
    <div
      className="stage"
      onTouchStart={(e) => {
        touchX.current = e.target.closest('input,.dock,.show') ? null : e.touches[0].clientX
      }}
      onTouchEnd={(e) => {
        if (touchX.current == null) return
        const d = e.changedTouches[0].clientX - touchX.current
        if (Math.abs(d) > 70) go(idx + (d < 0 ? 1 : -1))
      }}
    >
      <Snow />
      <Lights />
      <div className="prog">
        {TONES.map((_, i) => (
          <button key={i} aria-label={SECTIONS[i]} className={i <= idx ? 'on' : ''} onClick={() => go(i)} />
        ))}
      </div>
      {onExit && <button className="exit" onClick={onExit}>Close preview</button>}
      <section key={idx} className={'slide t-' + TONES[idx]}>
        <div className="in">{renderSlide()}</div>
        {idx === LAST && <Trees />}
      </section>
      <div className="dock">
        <div className="nav">
          <button className="ghost" disabled={idx === 0} onClick={() => go(idx - 1)}>&lsaquo; Back</button>
          <span>{idx + 1} / {SLIDE_COUNT}</span>
          <button className="btn sm" disabled={idx === LAST} onClick={() => go(idx + 1)}>Next &rsaquo;</button>
        </div>
        <div className="player">
          <span className="mt">{song ? song.title : songs.length ? 'Press play' : 'No music'}</span>
          <button onClick={toggle} aria-label="Play or pause">{playing ? PAUSE : PLAY}</button>
          <button onClick={() => setMuted(!muted)} aria-label="Mute">{muted ? '\u{1F507}' : '\u{1F50A}'}</button>
        </div>
      </div>
      {show !== null && photos[show] && (
        <Slideshow photos={photos} start={show} onClose={() => setShow(null)} />
      )}
    </div>
  )
}
