import { useEffect, useRef, useState } from 'react'
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Backpack, ChevronRight, Clock3,
  Compass, Flag, GraduationCap, Keyboard, MapPin, Pause, Play, RotateCcw, Settings2, Users, Volume2, VolumeX, X, Zap,
} from 'lucide-react'
import { createCampusGame, DURATION } from './campusGame'
import { BAG_POINTS, loadCampusAssets, MAP_LIMIT, START } from './campusWorld'
import { AUTHORS, EXAM } from './nightScenery'
import './App.css'

const total = BAG_POINTS.length
const initial = {
  phase: 'loading', seconds: DURATION, score: 0, collected: 0, hits: 0, cooldown: 0,
  x: START[0], z: START[1], remaining: BAG_POINTS.map((_, index) => index), notice: '',
}

function getBest() {
  try {
    return Math.max(0, Number(localStorage.getItem('campus-chaos-best')) || 0)
  } catch {
    return 0
  }
}

function formatTime(seconds) {
  return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0')
}

function MiniMap({ state }) {
  const size = MAP_LIMIT * 2
  return (
    <aside className="map-panel" aria-label="Plan du campus">
      <div className="panel-heading"><MapPin size={15} /><span>PLAN DU CAMPUS</span><span className="compass">N ↑</span></div>
      <svg className="minimap" viewBox={`${-MAP_LIMIT} ${-MAP_LIMIT} ${size} ${size}`} role="img" aria-label="Position du joueur et des sacs restants">
        <rect x="-23" y="-23" width="46" height="46" rx="3" fill="#102b3b" />
        <path d="M-4 -22h8v44h-8z M-23 -2h46v6h-46z M-11 -11h22v18h-22z" fill="#233e57" />
        <path d="M-20 -16h10v6h-10z M9 -18h10v6H9z M-8.5 -21h17v7h-17z" fill="#496283" />
        <circle r="2.85" fill="#14788d" />
        {state.collected === total && <circle cx={EXAM[0]} cy={EXAM[1]} r="2.3" fill="none" stroke="#00d9ff" strokeWidth=".45" />}
        <rect x={EXAM[0] - .8} y={EXAM[1] - .8} width="1.6" height="1.6" fill="#00d9ff" />
        {state.remaining.map((index) => {
          const [x, z] = BAG_POINTS[index]
          return <circle key={index} cx={x} cy={z} r="1.08" fill="#fbc65b" />
        })}
        <circle cx={state.x} cy={state.z} r="1.6" fill="#fff6db" stroke="#14291f" strokeWidth=".65" />
      </svg>
      <div className="map-legend"><span><i /> Sac</span><span><i /> Toi</span><span><i /> Examen</span></div>
    </aside>
  )
}

function TouchButton({ icon: Icon, label, direction, game }) {
  return (
    <button
      type="button"
      className={`touch-button touch-${direction}`}
      aria-label={label}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        game.current?.input(direction, true, event.pointerId)
      }}
      onLostPointerCapture={(event) => game.current?.input(direction, false, event.pointerId)}
      onPointerUp={(event) => game.current?.input(direction, false, event.pointerId)}
      onPointerCancel={(event) => game.current?.input(direction, false, event.pointerId)}
    >
      <Icon size={23} />
    </button>
  )
}

function AuthorNames() {
  return <div className="author-names">{AUTHORS.map((name) => <strong key={name}>{name}</strong>)}</div>
}

function StudentCards() {
  return <div className="student-cards">
    {AUTHORS.map((name, index) => (
      <article className="student-card" key={name}>
        <span className="card-symbol" aria-hidden="true">{index === 0 ? '◆' : '✦'}</span>
        <span className="card-type">CARTE ÉTUDIANTE FICTIVE</span>
        <strong>{name}</strong>
        <span>Multimédia · ISITCom Sousse</span>
        <span>2026–2027</span>
      </article>
    ))}
  </div>
}

export default function App() {
  const host = useRef(null)
  const game = useRef(null)
  const [state, setState] = useState(initial)
  const [best, setBest] = useState(getBest)
  const [muted, setMuted] = useState(false)
  const [volume, setVolume] = useState(.8)
  const [economy, setEconomy] = useState(false)
  const [soundAwake, setSoundAwake] = useState(false)
  const [panel, setPanel] = useState(null)
  const [tour, setTour] = useState(false)
  const [introNames, setIntroNames] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [error, setError] = useState(false)
  const action = useRef(null)
  const dialog = useRef(null)
  const introTimer = useRef(0)
  const { phase } = state
  const ended = phase === 'won' || phase === 'lost'
  const opening = phase === 'ready' || phase === 'loading' || error

  useEffect(() => {
    let cancelled = false
    let instance
    loadCampusAssets().then((assets) => {
      if (cancelled) return
      instance = createCampusGame(host.current, assets, setState)
      game.current = instance
    }).catch((failure) => {
      if (cancelled) return
      console.error(failure)
      setError(true)
    })
    return () => {
      cancelled = true
      instance?.dispose()
      game.current = null
    }
  }, [attempt])

  useEffect(() => {
    game.current?.setMuted(muted)
  }, [muted, phase])
  useEffect(() => {
    game.current?.setVolume(volume)
    game.current?.setEconomy(economy)
  }, [volume, economy, phase])
  useEffect(() => {
    if (panel && !dialog.current?.open) dialog.current?.showModal()
    if (!panel && dialog.current?.open) dialog.current.close()
  }, [panel])
  useEffect(() => () => window.clearTimeout(introTimer.current), [])

  useEffect(() => {
    if (ended || phase === 'paused') action.current?.focus()
    if (phase === 'running' && document.activeElement instanceof HTMLElement) document.activeElement.blur()
  }, [ended, phase])

  useEffect(() => {
    if (!ended || state.score <= best) return
    try {
      localStorage.setItem('campus-chaos-best', String(state.score))
    } catch {
      // The record remains available for this session.
    }
  }, [best, ended, state.score])

  function start() {
    if (ended) setBest((previous) => Math.max(previous, state.score))
    if (phase === 'ready') {
      setIntroNames(true)
      introTimer.current = window.setTimeout(() => setIntroNames(false), 3250)
    }
    if (game.current) setSoundAwake(true)
    game.current?.start()
  }

  function toggleSound() {
    const nextMuted = soundAwake && !muted
    setMuted(nextMuted)
    if (game.current) {
      setSoundAwake(true)
      game.current.setMuted(nextMuted)
      game.current.wakeAudio()
    }
  }

  function openPanel(next) {
    if (game.current && !muted) {
      setSoundAwake(true)
      game.current.wakeAudio(next === 'creators' ? 'authors' : undefined)
    }
    setPanel(next)
  }

  function toggleTour() {
    const next = !tour
    setTour(next)
    game.current?.setOrbit(next)
    if (game.current && !muted) {
      setSoundAwake(true)
      game.current.wakeAudio()
    }
  }

  function backToMenu() {
    setBest((previous) => Math.max(previous, ended ? state.score : 0))
    game.current?.menu()
  }

  return (
    <div className={opening ? 'app app-menu' : 'app'}>
      <header className="topbar">
        <div className="brand"><span className="brand-icon"><GraduationCap size={20} strokeWidth={2.1} /></span><span>Campus<span className="brand-accent">Chaos</span></span></div>
        <div className="header-right">
          <span className="edition"><span /> SOUSSE, TUNISIE</span>
          {phase === 'running' && <button type="button" className="icon-button" aria-label="Mettre en pause" title="Pause (Échap)" onClick={() => game.current?.pause()}><Pause size={18} /></button>}
          <button type="button" className="icon-button" aria-label={muted || !soundAwake ? 'Activer le son' : 'Couper le son'} aria-pressed={soundAwake && !muted} onClick={toggleSound}>{muted || !soundAwake ? <VolumeX size={19} /> : <Volume2 size={19} />}</button>
        </div>
      </header>

      <main className="stage" aria-label="Campus Chaos 3D">
        <div className="viewport" ref={host} />
        <div aria-hidden="true" className={'reference-shot' + (opening && !tour ? ' is-visible' : '')} />
        {opening ? (
          <div className={tour ? 'intro touring' : 'intro'}>
            <section className="intro-content">
              <div className="edition-kicker"><span /> ISITCOM NIGHT EDITION</div>
              <h1>Campus<br /><em>Chaos</em></h1>
              <p className="lead">L’examen de minuit.</p>
              <p className="brief">Dix sacs à récupérer et une salle d’examen sur le point de fermer. Yalla, t’as 75 secondes.</p>
              {error ? (
                <>
                  <p role="alert" className="error">Le campus n’a pas pu se charger. Vérifie que WebGL est disponible dans ton navigateur.</p>
                  <button type="button" className="primary" onClick={() => { setError(false); setAttempt(attempt + 1) }}>Réessayer <RotateCcw size={19} /></button>
                </>
              ) : (
                <button type="button" className="primary launch-button" onClick={start} disabled={phase === 'loading'}><Play size={19} fill="currentColor" /> {phase === 'loading' ? 'CHARGEMENT…' : 'JOUER'}<ChevronRight className="button-arrow" size={20} /></button>
              )}
              <nav className="menu-actions" aria-label="Menu principal">
                <button type="button" onClick={() => openPanel('controls')}><Keyboard size={16} /> Commandes</button>
                <button type="button" onClick={() => openPanel('settings')}><Settings2 size={16} /> Paramètres</button>
                <button type="button" onClick={() => openPanel('creators')}><Users size={16} /> Créateurs</button>
              </nav>
            </section>
            {phase === 'ready' && !error && (
              <button className="scene-caption" type="button" onClick={toggleTour} aria-pressed={tour}>
                <Compass size={18} /> {tour ? 'RETOUR À L’ILLUSTRATION' : 'VISITER LE CAMPUS EN 3D'}
              </button>
            )}
          </div>
        ) : (
          <>
            <section className="hud" aria-label="Progression">
              <div className="stat timer"><Clock3 size={19} /><div><span>CHRONO</span><strong className={state.seconds <= 15 ? 'urgent' : ''} data-testid="clock">{formatTime(state.seconds)}</strong></div></div>
              <div className="stat"><Backpack size={19} /><div><span>SACS</span><strong data-testid="bags">{state.collected}<small> / {total}</small></strong></div></div>
              <div className="stat"><Flag size={19} /><div><span>SCORE</span><strong data-testid="score">{state.score.toLocaleString('fr-FR')}</strong></div></div>
            </section>
            <MiniMap state={state} />
            {phase === 'running' && (
              <>
                {introNames && <div className="launch-credits" aria-label="Créateurs du jeu"><span>Designed &amp; Developed by</span><AuthorNames /></div>}
                <div className="notice-area"><div className="notice" role="status">{state.notice}</div></div>
                <div className="dash-indicator"><div><Zap size={15} /><span>{state.cooldown > 0 ? 'SPRINT EN RECHARGE' : 'SPRINT PRÊT'}</span></div><progress aria-label="Recharge du sprint" max="1" value={1 - state.cooldown} /></div>
                <div className="touch-controls">
                  <TouchButton icon={ArrowUp} label="Avancer" direction="up" game={game} />
                  <TouchButton icon={ArrowLeft} label="Aller à gauche" direction="left" game={game} />
                  <TouchButton icon={ArrowDown} label="Reculer" direction="down" game={game} />
                  <TouchButton icon={ArrowRight} label="Aller à droite" direction="right" game={game} />
                  <TouchButton icon={Zap} label="Sprinter" direction="dash" game={game} />
                </div>
              </>
            )}
            {(phase === 'paused' || ended) && (
              <div className="overlay">
                <section className="result" aria-labelledby="result-title">
                  <div className="mission-tag">{phase === 'paused' ? <Pause size={15} /> : <Flag size={15} />}{phase === 'paused' ? 'PARTIE EN PAUSE' : 'FIN DE MISSION'}</div>
                  <h2 id="result-title">{phase === 'won' ? 'À l’heure, wallah !' : phase === 'lost' ? 'Porte fermée !' : 'Petite pause.'}</h2>
                  <p>{phase === 'won' ? 'Les dix sacs sont arrivés à la salle. Même el batta applaudit.' : phase === 'lost' ? 'Le prof a fermé la salle. Le canard, lui, avait une dérogation.' : 'Le chrono est arrêté. Le café, lui, refroidit.'}</p>
                  {ended && <dl><div><dt>Sacs</dt><dd>{state.collected}/{total}</dd></div><div><dt>Score</dt><dd>{state.score}</dd></div><div><dt>Record</dt><dd>{Math.max(best, state.score)}</dd></div></dl>}
                  <button type="button" className="primary" ref={action} onClick={phase === 'paused' ? () => game.current?.resume() : start}>{phase === 'paused' ? <Play size={19} /> : <RotateCcw size={19} />}{phase === 'paused' ? 'Reprendre' : 'Rejouer'}<ChevronRight className="button-arrow" size={19} /></button>
                  <div className="result-actions">
                    <button type="button" onClick={backToMenu}>Menu principal</button>
                    {ended && <button type="button" onClick={() => openPanel('credits')}>Crédits de fin</button>}
                  </div>
                </section>
              </div>
            )}
          </>
        )}
      </main>

      <footer className="footer">
        {opening ? <span className="footer-location"><MapPin size={14} /> ISITCOM SOUSSE <i /> PROJET MULTIMÉDIA</span> :
          <div className="controls"><Keyboard size={17} /><span><kbd>ZQSD</kbd> ou <kbd>↑ ↓ ← →</kbd> Se déplacer</span><span><kbd>Maj</kbd> Sprinter</span><span><kbd>Échap</kbd> Pause</span></div>}
        <div className="footer-record"><Flag size={14} /> RECORD <strong>{Math.max(best, ended ? state.score : 0).toLocaleString('fr-FR')} pts</strong></div>
      </footer>
      <dialog ref={dialog} className="menu-dialog" aria-labelledby="panel-title" onClose={() => setPanel(null)}>
        {panel && <div className="dialog-content" key={panel}>
          <button type="button" className="icon-button dialog-close" aria-label="Fermer" onClick={() => setPanel(null)}><X size={21} /></button>
          <h2 id="panel-title">{{ controls: 'Commandes', settings: 'Paramètres', creators: 'Créateurs', credits: 'Crédits de fin' }[panel]}</h2>
          {panel === 'controls' && <>
            <dl className="key-list">
              <div><dt>Se déplacer</dt><dd><kbd>ZQSD</kbd> <kbd>WASD</kbd> <kbd>↑ ↓ ← →</kbd></dd></div>
              <div><dt>Sprinter</dt><dd><kbd>Maj</kbd> <kbd>Espace</kbd></dd></div>
              <div><dt>Mettre en pause</dt><dd><kbd>Échap</kbd></dd></div>
            </dl>
            <p>Récupère les dix sacs puis rejoins la porte marquée en cyan. Les cafés cachés rechargent le sprint. Sur mobile, utilise les flèches tactiles.</p>
          </>}
          {panel === 'settings' && <div className="settings-list">
            <label>Volume général <input type="range" min="0" max="1" step=".05" value={volume} onChange={(event) => setVolume(Number(event.target.value))} /></label>
            <label>Mode économie <input type="checkbox" checked={economy} onChange={(event) => setEconomy(event.target.checked)} /></label>
            <p>Le mode économie réduit la résolution de rendu et désactive les ombres dynamiques.</p>
          </div>}
          {panel === 'creators' && <><StudentCards /><p>Designed &amp; Developed by · Projet multimédia ISITCom Sousse</p></>}
          {panel === 'credits' && <div className="credits-roll"><div>
            <span>CAMPUS CHAOS — NIGHT EDITION</span>
            <p>Designed &amp; Developed by</p>
            <AuthorNames />
            <p>Multimedia Project — ISITCom Sousse</p>
            <span>2026–2027</span>
          </div></div>}
        </div>}
      </dialog>
    </div>
  )
}
