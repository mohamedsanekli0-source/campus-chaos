import * as THREE from 'three'
import { createCampusAudio } from './campusAudio'
import { createCampusWorld, MAP_LIMIT, START, turn } from './campusWorld'
import { EXAM } from './nightScenery'

export const DURATION = 75

const keyboard = {
  ArrowUp: 'up', KeyW: 'up', KeyZ: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', KeyQ: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'dash', ShiftRight: 'dash', Space: 'dash',
}

export function createCampusGame(host, assets, onUpdate) {
  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.4))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.16
  renderer.domElement.setAttribute('aria-hidden', 'true')
  host.append(renderer.domElement)
  const camera = new THREE.PerspectiveCamera(39, 1, .1, 125)
  const world = createCampusWorld(assets)
  const audio = createCampusAudio()
  const sources = new Map()
  const velocity = new THREE.Vector2()
  const movement = new THREE.Vector2()
  const joystick = new THREE.Vector2()
  const focus = new THREE.Vector3()
  const campusFocus = new THREE.Vector3(0, 2.65, -15)
  const cameraFocus = campusFocus.clone()
  const cameraOffset = new THREE.Vector3(8, 17.5, 20)
  const cameraTarget = new THREE.Vector3()
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
  const player = world.player.actor
  const safeRadius = .37
  let phase = 'ready'
  let countdown = DURATION
  let score = 0
  let collected = 0
  let hits = 0
  let streak = 0
  let cooldown = 0
  let dashTime = 0
  let stun = 0
  let shield = 0
  let time = 0
  let lastUpdate = -Infinity
  let notice = ''
  let noticeTime = 0
  let dashRequested = false
  let orbit = false
  let orbitAngle = -.38
  let stepClock = 0
  let previous = performance.now()
  let musicAllowed = false
  let disposed = false

  const resize = () => {
    const { width, height } = host.getBoundingClientRect()
    if (!width || !height) return
    camera.aspect = width / height
    camera.fov = width < height ? 51 : 39
    camera.updateProjectionMatrix()
    renderer.setSize(width, height, false)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()
  camera.position.set(-8, 4.6, 8)
  camera.lookAt(campusFocus)

  function emit() {
    lastUpdate = time
    onUpdate({
      phase, seconds: Math.ceil(countdown), score, collected, hits, streak,
      cooldown: Math.min(1, cooldown / 2.65),
      x: player.position.x, z: player.position.z,
      remaining: world.bags.flatMap((bag, index) => bag.active ? [index] : []),
      notice: noticeTime > 0 ? notice : '',
    })
  }

  function message(value, seconds = 2.5) {
    notice = value
    noticeTime = seconds
  }

  function wakeAudio(cue) {
    void audio.enable().then(() => {
      if (disposed) return
      musicAllowed = true
      if (phase === 'running') audio.startMusic()
      if (phase === 'ready') audio.startMusic('menu')
      if (cue) audio.effect(cue)
    }).catch(() => {})
  }

  function start() {
    const firstLaunch = phase === 'ready'
    countdown = DURATION
    score = 0
    collected = 0
    hits = 0
    streak = 0
    cooldown = 0
    dashTime = 0
    stun = 0
    shield = 0
    dashRequested = false
    stepClock = 0
    time = 0
    player.position.set(START[0], 0, START[1])
    player.rotation.y = Math.PI
    player.visible = true
    sources.clear()
    joystick.set(0, 0)
    velocity.set(0, 0)
    for (const bag of world.bags) {
      bag.active = true
      bag.stand.visible = true
    }
    for (const cup of world.coffee) cup.object.visible = true
    for (const card of world.cards) card.object.visible = true
    world.resetPedestrians()
    phase = 'running'
    previous = performance.now()
    audio.setHurry(false)
    audio.stopMusic()
    wakeAudio(firstLaunch ? 'authors' : 'notice')
    if (musicAllowed) audio.startMusic()
    message('Yalla ! Prends les dix sacs, puis rejoins la salle d’examen.', 4)
    emit()
  }

  function menu() {
    phase = 'ready'
    sources.clear()
    audio.stopMusic()
    if (musicAllowed) audio.startMusic('menu')
    emit()
  }

  function pause() {
    if (phase !== 'running') return
    phase = 'paused'
    sources.clear()
    setJoystick(0, 0)
    dashRequested = false
    player.visible = true
    audio.stopMusic()
    emit()
  }

  function resume() {
    if (phase !== 'paused') return
    phase = 'running'
    previous = performance.now()
    wakeAudio()
    if (musicAllowed) audio.startMusic()
    emit()
  }

  function end(won) {
    if (won) score += Math.ceil(countdown) * 5
    phase = won ? 'won' : 'lost'
    player.visible = true
    sources.clear()
    audio.stopMusic()
    audio.effect(won ? 'win' : 'lose')
    emit()
  }

  function blocked(x, z) {
    if (Math.abs(x) > MAP_LIMIT || Math.abs(z) > MAP_LIMIT) return true
    return world.solids.some((solid) => {
      if (solid.radius) return Math.hypot(x - solid.x, z - solid.z) < solid.radius + safeRadius
      const dx = Math.max(Math.abs(x - solid.x) - solid.w / 2, 0)
      const dz = Math.max(Math.abs(z - solid.z) - solid.d / 2, 0)
      return Math.hypot(dx, dz) < safeRadius
    })
  }

  function move(dt) {
    const pressed = new Set(sources.values())
    const horizontal = Number(pressed.has('right')) - Number(pressed.has('left'))
    const vertical = Number(pressed.has('down')) - Number(pressed.has('up'))
    const usingJoystick = !horizontal && !vertical && joystick.lengthSq() > 0
    const xInput = usingJoystick ? joystick.x : horizontal
    const yInput = usingJoystick ? joystick.y : vertical
    movement.set(xInput * .928 + yInput * .371, -xInput * .371 + yInput * .928)
    if (movement.lengthSq() > 1) movement.normalize()

    if (dashRequested && cooldown <= 0 && stun <= 0) {
      if (!movement.lengthSq()) movement.set(Math.sin(player.rotation.y), Math.cos(player.rotation.y))
      if (usingJoystick) movement.normalize()
      velocity.copy(movement).multiplyScalar(10.8)
      dashTime = .34
      cooldown = 2.65
      audio.effect('dash')
    }
    dashRequested = false

    if (dashTime <= 0 && stun <= 0) {
      const factor = 1 - Math.exp(-(movement.lengthSq() ? 13 : 18) * dt)
      velocity.x += (movement.x * 6.05 - velocity.x) * factor
      velocity.y += (movement.y * 6.05 - velocity.y) * factor
    } else if (stun > 0) {
      velocity.multiplyScalar(Math.exp(-6 * dt))
    }

    const { x, z } = player.position
    const nextX = x + velocity.x * dt
    const nextZ = z + velocity.y * dt
    if (!blocked(nextX, z)) player.position.x = nextX
    else velocity.x = 0
    if (!blocked(player.position.x, nextZ)) player.position.z = nextZ
    else velocity.y = 0

    const speed = velocity.length()
    if (speed > .2 && stun <= 0) turn(player, Math.atan2(velocity.x, velocity.y), dt)
    world.player.animate(dt, speed > .25, speed)
    stepClock -= dt
    if (speed > 1.5 && stepClock <= 0) {
      audio.effect('step')
      stepClock = speed > 7 ? .16 : .29
    }
    player.visible = shield <= 0 || Math.floor(shield * 16) % 2 === 0

    for (const hazard of world.hazards) {
      const dx = player.position.x - hazard.object.position.x
      const dz = player.position.z - hazard.object.position.z
      const distance = Math.hypot(dx, dz)
      if (distance >= hazard.radius + safeRadius || shield > 0) continue
      velocity.set(distance > .01 ? dx / distance : 0, distance > .01 ? dz / distance : 1).multiplyScalar(6.9)
      shield = 1.9
      stun = .58
      dashTime = 0
      score = Math.max(0, score - 50)
      hits++
      streak = 0
      message(hazard.message + ' −50 pts')
      audio.effect('hit')
      emit()
    }

    for (const bag of world.bags) {
      if (!bag.active || Math.hypot(player.position.x - bag.x, player.position.z - bag.z) > .94) continue
      bag.active = false
      bag.stand.visible = false
      collected++
      streak++
      const points = 100 + Math.min(streak - 1, 4) * 25
      score += points
      message(streak > 1 ? `Sac récupéré · Série ×${streak} · +${points} pts` : `Sac récupéré · +${points} pts`, 1.7)
      audio.effect('collect')
      if (collected === world.bags.length) {
        message('Sacs au complet ! Direction l’entrée ISITCom, au nord.', 5)
        audio.effect('notice')
      }
      emit()
    }

    for (const cup of world.coffee) {
      if (!cup.object.visible || Math.hypot(player.position.x - cup.x, player.position.z - cup.z) > .72) continue
      cup.object.visible = false
      cooldown = 0
      shield = Math.max(shield, 1.3)
      score += 75
      message('Sahha ! Café caché · Sprint rechargé · +75 pts')
      audio.effect('notice')
      emit()
    }
    for (const card of world.cards) {
      if (!card.object.visible || Math.hypot(player.position.x - card.x, player.position.z - card.z) > .8) continue
      card.object.visible = false
      score += 100
      message('Carte secrète · ' + card.name + ' · +100 pts')
      audio.effect('authors')
      emit()
    }
    if (Math.hypot(player.position.x - EXAM[0], player.position.z - EXAM[1]) < 1.25) {
      if (collected === world.bags.length) end(true)
      else if (noticeTime <= 0) message('Mazelt ! Il manque ' + (world.bags.length - collected) + ' sac(s).')
    }
  }

  function frame(now) {
    const elapsed = Math.max(0, (now - previous) / 1000)
    const dt = Math.min(elapsed, .25)
    previous = now

    if (phase !== 'paused') {
      time += dt
      world.update(dt, time, phase === 'running', blocked)
    }
    if (phase === 'running') {
      countdown = Math.max(0, countdown - elapsed)
      audio.setHurry(countdown <= 15)
      if (countdown <= 15 && countdown + elapsed > 15) audio.effect('notice')
      noticeTime -= dt
      if (countdown <= 0) end(false)
      else {
        const steps = Math.ceil(dt / .025)
        const step = dt / steps
        for (let i = 0; i < steps && phase === 'running'; i++) {
          cooldown = Math.max(0, cooldown - step)
          shield = Math.max(0, shield - step)
          stun = Math.max(0, stun - step)
          dashTime = Math.max(0, dashTime - step)
          move(step)
        }
      }
      if (time - lastUpdate >= .075) emit()
    }

    if (phase === 'ready') {
      if (orbit) orbitAngle += dt * .23
      else orbitAngle = -.38 + (motionPreference.matches ? 0 : Math.sin(time * .24) * .14)
      const distance = (orbit ? 27 : 22) * Math.max(1, .75 / camera.aspect)
      cameraTarget.set(Math.sin(orbitAngle) * distance, orbit ? 7.3 : 4.65, campusFocus.z + Math.cos(orbitAngle) * distance)
      cameraFocus.lerp(campusFocus, 1 - Math.exp(-3 * dt))
    } else {
      focus.set(player.position.x, .65, player.position.z - .8)
      cameraTarget.copy(focus).add(cameraOffset)
      cameraFocus.lerp(focus, 1 - Math.exp(-5 * dt))
    }
    camera.position.lerp(cameraTarget, 1 - Math.exp(-4 * dt))
    camera.lookAt(cameraFocus)
    renderer.render(world.scene, camera)
  }

  function handleKeyDown(event) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    if (event.code === 'Escape' && !event.repeat) {
      if (phase === 'running') pause()
      else if (phase === 'paused') resume()
      return
    }
    if (phase !== 'running' || !keyboard[event.code]) return
    event.preventDefault()
    if (keyboard[event.code] === 'dash' && !event.repeat) dashRequested = true
    sources.set(event.code, keyboard[event.code])
  }
  const handleKeyUp = (event) => sources.delete(event.code)
  function setJoystick(x, y) {
    if (!x && !y && joystick.lengthSq() && dashTime <= 0 && stun <= 0) {
      const keyboardMoving = [...sources.values()].some((key) => key !== 'dash')
      if (!keyboardMoving) velocity.set(0, 0)
    }
    joystick.set(x, y)
  }
  const onHidden = () => { if (document.hidden) pause() }
  window.addEventListener('keydown', handleKeyDown)
  window.addEventListener('keyup', handleKeyUp)
  window.addEventListener('blur', pause)
  document.addEventListener('visibilitychange', onHidden)
  renderer.setAnimationLoop(frame)
  emit()

  return {
    start, pause, resume, menu, wakeAudio,
    setOrbit(value) { orbit = value },
    setEconomy(value) {
      renderer.shadowMap.enabled = !value
      renderer.setPixelRatio(value ? 1 : Math.min(window.devicePixelRatio || 1, 1.4))
      resize()
    },
    setMuted: (muted) => audio.setMuted(muted),
    setVolume: (volume) => audio.setVolume(volume),
    setJoystick(x, y) {
      if (phase === 'running') setJoystick(x, y)
    },
    requestSprint() {
      if (phase === 'running') dashRequested = true
    },
    dispose() {
      disposed = true
      renderer.setAnimationLoop(null)
      observer.disconnect()
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      window.removeEventListener('blur', pause)
      document.removeEventListener('visibilitychange', onHidden)
      audio.dispose()
      world.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
