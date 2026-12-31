import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Mic, Search } from 'lucide-react'
import { api } from '../lib/api.js'
import { listingImage, parseService } from '../lib/catalog.js'
import { money, withLoc } from '../lib/format.js'
import { useApp } from '../state/AppProvider.jsx'

export function HomeSearch({ hints = ['Sofa Cleaning'] }) {
  const app = useApp()
  const nav = useNavigate()
  const wrapRef = useRef(null)
  const inputRef = useRef(null)
  const recRef = useRef(null)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [hint, setHint] = useState(0)
  const [results, setResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [listening, setListening] = useState(false)
  const [voiceNote, setVoiceNote] = useState('')

  useEffect(() => {
    if (hints.length < 2) return undefined
    const t = setInterval(() => setHint((n) => (n + 1) % hints.length), 2500)
    return () => clearInterval(t)
  }, [hints.length])

  useEffect(() => {
    function close(event) {
      if (!wrapRef.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  useEffect(() => () => recRef.current?.stop?.(), [])

  useEffect(() => {
    if (!q.trim()) {
      setResults([])
      setSearching(false)
      return undefined
    }
    setSearching(true)
    const t = setTimeout(async () => {
      try {
        const res = await api.get(withLoc(`/catalog/services?search=${encodeURIComponent(q.trim())}`, app.location))
        setResults((res.data?.services || []).map(parseService))
      } catch {
        setResults([])
      } finally {
        setSearching(false)
      }
    }, 220)
    return () => clearTimeout(t)
  }, [q, app.location])

  function startVoice() {
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!Speech) return
    if (listening) {
      recRef.current?.stop?.()
      return
    }
    const rec = new Speech()
    recRef.current = rec
    rec.lang = 'en-IN'
    rec.interimResults = false
    rec.onstart = () => {
      setListening(true)
      setVoiceNote('')
    }
    rec.onend = () => setListening(false)
    rec.onerror = (event) => {
      setListening(false)
      setVoiceNote(event.error === 'not-allowed' ? 'Allow the microphone to search by voice' : 'Voice search could not start')
    }
    rec.onresult = (event) => {
      const said = event.results?.[0]?.[0]?.transcript || ''
      if (!said.trim()) return
      setQ(said.trim())
      setOpen(true)
      inputRef.current?.focus()
    }
    setOpen(true)
    setVoiceNote('')
    setListening(true)
    inputRef.current?.focus()
    try {
      rec.start()
    } catch {
      setListening(false)
      setVoiceNote('Voice search could not start')
    }
  }

  function openService(svc) {
    setOpen(false)
    nav(`/service/${svc.id}`)
  }

  return (
    <div className="home-search" ref={wrapRef}>
      <div className="searchbar" onClick={() => inputRef.current?.focus()}>
        <Search size={18} />
        <input
          ref={inputRef}
          value={q}
          placeholder={`Search for '${hints[hint] || 'a service'}'`}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQ(e.target.value)
            setOpen(true)
          }}
        />
        <button
          type="button"
          className={`search-mic${listening ? ' on' : ''}`}
          onClick={(event) => {
            event.stopPropagation()
            startVoice()
          }}
          aria-label={listening ? 'Stop voice search' : 'Search by voice'}
          aria-pressed={listening}
        >
          <Mic size={18} />
        </button>
      </div>
      {voiceNote ? <div className="home-search-note">{voiceNote}</div> : null}
      {open && q.trim() ? (
        <div className="home-search-panel">
          <div className="search-suggest-label">{searching ? 'Searching…' : `${results.length} service${results.length === 1 ? '' : 's'}`}</div>
          {!searching && !results.length ? <div className="empty">No matching services</div> : null}
          <div className="search-suggest-list">
            {results.map((svc) => {
              const image = listingImage(svc)
              return (
                <button key={svc.id} className="search-suggest" onClick={() => openService(svc)}>
                  {image ? <img src={image} alt="" /> : <span className="search-suggest-ph" />}
                  <span>
                    <strong>{svc.name}</strong>
                    <small>{svc.startingPrice > 0 ? `Starts at ${money(svc.startingPrice)}` : 'View service'}</small>
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      ) : null}
    </div>
  )
}
