import * as THREE from 'three'

export const AUTHORS = ['Sanekli Mohamed', 'Zghida Salma']
export const EXAM = [0, -12.52]
export const COFFEES = [[-18.6, 12], [12.2, -3], [20.8, -10.9]]

export function addNightScenery(scene, owned, lamps) {
  const add = (geometry, material, x, y, z) => {
    owned.add(geometry).add(material)
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    scene.add(mesh)
    return mesh
  }

  function panel(x, y, z, width, height, lines) {
    const canvas = document.createElement('canvas')
    canvas.width = 1536
    canvas.height = Math.round(canvas.width * height / width)
    const context = canvas.getContext('2d')
    context.fillStyle = '#071225'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.strokeStyle = '#ffb65c'
    context.lineWidth = 3
    context.strokeRect(17, 17, canvas.width - 34, canvas.height - 34)
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    for (const { text, at, size, color = '#e8edf5' } of lines) {
      context.font = 'bold ' + size + 'px "Segoe UI", Arial, sans-serif'
      context.fillStyle = color
      context.fillText(text, 768, canvas.height * at, 1440)
    }
    const map = new THREE.CanvasTexture(canvas)
    map.colorSpace = THREE.SRGBColorSpace
    owned.add(map)
    return add(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map, toneMapped: false }), x, y, z)
  }

  const plaque = [
    { text: 'CAMPUS CHAOS — NIGHT EDITION', at: .16, size: 65, color: '#00d9ff' },
    { text: 'Designed & Developed by', at: .31, size: 50 },
    ...AUTHORS.map((text, i) => ({ text, at: .46 + i * .15, size: 95, color: '#ffb65c' })),
    { text: 'Multimedia Project — ISITCom Sousse', at: .77, size: 54 },
    { text: '2026–2027', at: .88, size: 48 },
  ]
  const brass = new THREE.MeshStandardMaterial({ color: '#986037', roughness: .32, metalness: .48 })
  const led = new THREE.MeshBasicMaterial({ color: '#00d9ff', toneMapped: false })
  add(new THREE.BoxGeometry(2.55, 1.59, .15), brass, 3.17, 1.26, -13.10)
  add(new THREE.BoxGeometry(2.6, .032, .188), led, 3.17, 2.064, -13.085)
  for (const x of [2.18, 4.16]) add(new THREE.BoxGeometry(.105, .58, .13), brass, x, .28, -13.1)
  panel(3.17, 1.26, -13.019, 2.47, 1.51, plaque)
  panel(-4, 1.67, -12.58, 1.69, 1.93, [
    { text: 'AFFICHE UNIVERSITAIRE', at: .12, size: 90, color: '#00d9ff' },
    { text: 'NUIT DU MULTIMÉDIA', at: .30, size: 130 },
    ...AUTHORS.map((text, i) => ({ text, at: .51 + i * .12, size: 100, color: '#ffb65c' })),
    { text: 'ISITCom Sousse · 2026–2027', at: .84, size: 87 },
  ])
  add(new THREE.BoxGeometry(.1, .78, .15), brass, -4, .37, -12.62)
  panel(0, 2.48, -13.39, 3.57, .32, [
    { text: 'SALLE D’EXAMEN  •  EXAMEN DE NUIT', at: .50, size: 83, color: '#ffb65c' },
  ])

  const radius = 83
  const stars = new Float32Array(660 * 3)
  for (let i = 0; i < 660; i++) {
    const angle = i * 2.399963
    const elevation = ((i * 53) % 661 + 1) / 662
    const ring = radius * Math.sqrt(1 - elevation * elevation)
    stars.set([Math.cos(angle) * ring, elevation * radius, Math.sin(angle) * ring], i * 3)
  }
  const starGeometry = new THREE.BufferGeometry()
  starGeometry.setAttribute('position', new THREE.BufferAttribute(stars, 3))
  const starMaterial = new THREE.PointsMaterial({ color: '#c9dcfb', size: .14, transparent: true, opacity: .8, fog: false })
  owned.add(starGeometry).add(starMaterial)
  scene.add(new THREE.Points(starGeometry, starMaterial))

  const moonCanvas = document.createElement('canvas')
  moonCanvas.width = moonCanvas.height = 256
  const moon = moonCanvas.getContext('2d')
  const halo = moon.createRadialGradient(128, 128, 33, 128, 128, 128)
  halo.addColorStop(0, '#71b6ff99')
  halo.addColorStop(.4, '#4b9bff29')
  halo.addColorStop(1, '#4b9bff00')
  moon.fillStyle = halo
  moon.fillRect(0, 0, 256, 256)
  moon.beginPath()
  moon.arc(128, 128, 37, 0, 2 * Math.PI)
  moon.clip()
  moon.fillStyle = '#e6f4ff'
  moon.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 32; i++) {
    moon.fillStyle = i % 2 ? '#7ba4be45' : '#54819e33'
    moon.beginPath()
    moon.arc(91 + i * 29 % 74, 91 + i * 41 % 74, 3 + i % 9, 0, Math.PI * 2)
    moon.fill()
  }
  const moonMap = new THREE.CanvasTexture(moonCanvas)
  moonMap.colorSpace = THREE.SRGBColorSpace
  owned.add(moonMap)
  const moonMaterial = new THREE.SpriteMaterial({ map: moonMap, fog: false, depthWrite: false, toneMapped: false })
  owned.add(moonMaterial)
  const moonSprite = new THREE.Sprite(moonMaterial)
  moonSprite.position.set(24, 16, -49)
  moonSprite.scale.set(10, 10, 1)
  scene.add(moonSprite)

  const glowCanvas = document.createElement('canvas')
  glowCanvas.width = glowCanvas.height = 64
  const glowContext = glowCanvas.getContext('2d')
  const gradient = glowContext.createRadialGradient(32, 32, 0, 32, 32, 31)
  gradient.addColorStop(0, '#ffffffff')
  gradient.addColorStop(.36, '#ffffff65')
  gradient.addColorStop(1, '#ffffff00')
  glowContext.fillStyle = gradient
  glowContext.fillRect(0, 0, 64, 64)
  const glowMap = new THREE.CanvasTexture(glowCanvas)
  owned.add(glowMap)
  function glow(color, opacity) {
    return new THREE.MeshBasicMaterial({ map: glowMap, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  }
  const warm = glow('#ff9944', .48)
  const cool = glow('#2b9aff', .38)
  function pool(x, z, width, length, material) {
    const patch = add(new THREE.PlaneGeometry(width, length), material, x, .025, z)
    patch.rotation.x = -Math.PI / 2
  }
  for (const [x, z] of lamps) pool(x, z, 4.2, 4.7, warm)
  for (const x of [-7.25, -4, -1.63, 0, 1.63, 4, 7.25]) {
    pool(x, -11.65, 2.1, 5.7, warm)
    if (Math.abs(x) < 2) {
      add(new THREE.PlaneGeometry(1.75, 2.9), warm, x, 3.6, -13.89)
    }
  }
  for (const x of [-8.3, -5.65, -2.78, 2.78, 5.65, 8.3]) {
    pool(x, -12.8, 1.7, 4.4, cool)
    add(new THREE.PlaneGeometry(1.3, 3.7), cool, x, 1.67, -13.91)
  }

  const dustGeometry = new THREE.BufferGeometry()
  const dust = new Float32Array(78 * 3)
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dust, 3))
  const dustMaterial = new THREE.PointsMaterial({ color: '#ffcf8d', size: .045, map: glowMap, transparent: true, opacity: .52, depthWrite: false })
  owned.add(dustGeometry).add(dustMaterial)
  const motes = new THREE.Points(dustGeometry, dustMaterial)
  motes.frustumCulled = false
  scene.add(motes)
  return function updateMotes(time) {
    for (let i = 0; i < 78; i++) {
      dust[i * 3] = i * 37 % 81 / 2 - 20 + Math.sin(time * .45 + i) * .65
      dust[i * 3 + 1] = .25 + (i * .61 + time * .16) % 5
      dust[i * 3 + 2] = i * 17 % 73 / 2 - 18 + Math.cos(time * .31 + i) * .52
    }
    dustGeometry.attributes.position.needsUpdate = true
  }
}
