import * as THREE from 'three'
import { addNightScenery, AUTHORS, COFFEES } from './nightScenery'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const MAP_LIMIT = 23
export const BAG_POINTS = [[0, 5], [7, 8], [14, 2], [17, -8], [7, -8], [-1, -11], [-9, -7], [-17, -2], [-13, 8], [-6, 13]]
export const START = [0, 12]

const LAMP_POINTS = [[-8, -9], [8, -9], [-5, 10], [5, 10], [-19, 5], [20, 5], [-12, -5], [12, -5]]

const filenames = {
  institute: 'isitcom-night',
  bench: 'campus-bench',
  lamp: 'campus-lamp',
  planter: 'campus-planter',
  tree: 'campus-tree',
  bag: 'student-backpack',
  student: 'campus-student',
}

function batchModel(model) {
  model.updateMatrixWorld(true)
  const byMaterial = new Map()
  model.traverse((part) => {
    if (!part.isMesh) return
    const geometry = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone()
    geometry.applyMatrix4(part.matrixWorld)
    for (const name of Object.keys(geometry.attributes)) {
      if (name !== 'position' && name !== 'normal') geometry.deleteAttribute(name)
    }
    if (!byMaterial.has(part.material)) byMaterial.set(part.material, [])
    byMaterial.get(part.material).push(geometry)
  })
  const group = new THREE.Group()
  for (const [material, geometries] of byMaterial) {
    group.add(new THREE.Mesh(mergeGeometries(geometries), material))
    geometries.forEach((geometry) => geometry.dispose())
  }
  return group
}

let assetPromise
export function loadCampusAssets() {
  if (!assetPromise) {
    const loader = new GLTFLoader()
    assetPromise = Promise.all(Object.entries(filenames).map(async ([key, file]) => {
      const { scene } = await loader.loadAsync(import.meta.env.BASE_URL + 'models/' + file + '.glb')
      if (key === 'student' || key === 'institute') return [key, scene]
      const batched = batchModel(scene)
      scene.traverse((part) => {
        if (part.isMesh) part.geometry.dispose()
      })
      return [key, batched]
    })).then(Object.fromEntries).catch((error) => {
      assetPromise = undefined
      throw error
    })
  }
  return assetPromise
}

export function createCampusWorld(assets) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#071225')
  scene.fog = new THREE.Fog('#071225', 31, 86)
  const ground = new THREE.Group()
  scene.add(ground)
  const solids = []
  const owned = new Set()

  const material = (color, options = {}) => {
    const result = new THREE.MeshStandardMaterial({ color, roughness: .82, ...options })
    owned.add(result)
    return result
  }

  function mesh(parent, geometry, mat, x, y, z, cast = true) {
    owned.add(geometry)
    const object = new THREE.Mesh(geometry, mat)
    object.position.set(x, y, z)
    object.castShadow = cast
    object.receiveShadow = true
    parent.add(object)
    return object
  }

  function box(parent, mat, x, y, z, w, h, d, cast) {
    return mesh(parent, new THREE.BoxGeometry(w, h, d), mat, x, y, z, cast)
  }

  function cylinder(parent, mat, x, y, z, top, bottom, height, sides = 32) {
    return mesh(parent, new THREE.CylinderGeometry(top, bottom, height, sides), mat, x, y, z)
  }

  function model(key, x, z, angle = 0, scale = 1, parent = scene) {
    const object = assets[key].clone(true)
    object.position.set(x, 0, z)
    object.rotation.y = angle
    object.scale.setScalar(scale)
    object.traverse((part) => {
      if (part.isMesh) {
        part.castShadow = true
        part.receiveShadow = true
      }
    })
    parent.add(object)
    return object
  }

  function sign(parent, title, subtitle, x, y, z, scale, fill = '#142b47') {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 160
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.roundRect(0, 0, 512, 160, 24)
    ctx.fill()
    ctx.strokeStyle = '#fff2cf'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.roundRect(10, 10, 492, 140, 17)
    ctx.stroke()
    ctx.textAlign = 'center'
    ctx.fillStyle = '#fff2cf'
    ctx.font = '900 49px system-ui'
    ctx.fillText(title, 256, 72, 458)
    ctx.font = '700 23px system-ui'
    ctx.fillText(subtitle, 256, 116, 450)
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    const mat = new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide })
    owned.add(texture)
    owned.add(mat)
    return mesh(parent, new THREE.PlaneGeometry(scale, scale * .3125), mat, x, y, z, false)
  }

  const grass = material('#122624')
  const paleGrass = material('#243b2c')
  const pavement = material('#526078', { roughness: .35, metalness: .23 })
  const grout = material('#293951')
  const cream = material('#8895ad')
  const navy = material('#142b47')
  const ochre = material('#ffb65c')
  const coral = material('#9d5068')
  const sky = material('#42aef1', { emissive: '#1d70bc', emissiveIntensity: .65 })
  const white = material('#e8edf5')
  const blue = material('#384b70')
  const dark = material('#101a2a')
  const glow = material('#ffb65c', { emissive: '#ff9d43', emissiveIntensity: 1.1 })
  const cyan = material('#00d9ff', { emissive: '#00b7ff', emissiveIntensity: 1.3 })
  const water = material('#1385aa', { roughness: .19, metalness: .25, emissive: '#0b4055', emissiveIntensity: .6 })
  const circle = (x, z, radius) => solids.push({ x, z, radius })
  const rect = (x, z, w, d) => solids.push({ x, z, w, d })

  box(ground, grass, 0, -.3, 0, 140, .4, 140, false)
  box(ground, paleGrass, 0, -.155, 0, 49, .15, 47, false)
  box(ground, grout, 0, -.106, 0, 12, .075, 44, false)
  box(ground, pavement, 0, -.079, 0, 11.65, .048, 44, false)
  box(ground, grout, 0, -.075, 1, 45, .066, 7.5, false)
  box(ground, pavement, 0, -.051, 1, 45, .039, 7.15, false)
  box(ground, pavement, 0, -.017, -2, 24, .033, 19, false)
  box(ground, pavement, -12.5, -.073, -10, 7, .045, 22, false)
  box(ground, pavement, 13, -.073, -11, 7, .045, 20, false)
  for (let line = -20; line <= 20; line += 2) {
    if (Math.abs(line) >= 12) box(ground, grout, line, -.03, 1, .027, .008, 7.1, false)
    if (Math.abs(line) > 11) box(ground, grout, 0, -.054, line, 11.6, .008, .024, false)
  }
  for (let line = -10; line <= 10; line += 2) {
    box(ground, grout, line, .009, -2, .023, .008, 19, false)
    if (line <= 6) box(ground, grout, 0, .009, line, 23.96, .008, .023, false)
  }

  model('institute', 0, -17.4)
  rect(0, -17.4, 17.1, 6.55)
  for (const x of [-7.25, 7.25]) {
    rect(x, -12.1, 2.9, 2.16)
    rect(x, -10.94, 2.2, .57)
  }
  rect(3.17, -13.1, 2.55, .19)
  circle(-4, -12.62, .23)
  const wings = [
    { x: -15, z: -13, brick: blue, name: 'BUVETTE', text: 'EXPRESSO SUSPECT' },
    { x: 14, z: -15, brick: blue, name: 'AMPHI B', text: 'RÉVISIONS DE NUIT' },
  ]
  for (const { x, z, brick, name, text } of wings) {
    box(scene, cream, x, .13, z, 9.4, .26, 6.9)
    box(scene, brick, x, 2.57, z, 9, 4.97, 6.35)
    box(scene, cream, x, 5.1, z, 9.3, .32, 6.65)
    box(scene, navy, x, 5.32, z, 8.98, .16, 6.32)
    box(scene, cyan, x, 4.91, z + 3.34, 8.94, .038, .05)
    box(scene, cream, x, 2.48, z + 3.23, 9.3, .27, .27)
    box(scene, navy, x, 1.05, z + 3.22, 1.5, 2.1, .13)
    box(scene, sky, x, 1.45, z + 3.3, 1.2, 1.2, .035)
    for (const offset of [-3.05, -1.8, 1.8, 3.05]) {
      box(scene, cream, x + offset, 1.9, z + 3.19, 1.02, 1.36, .13)
      box(scene, navy, x + offset, 1.9, z + 3.27, .81, 1.11, .08)
      box(scene, glow, x + offset, 1.95, z + 3.32, .71, .92, .03)
      box(scene, navy, x + offset, 1.95, z + 3.354, .034, 1.02, .03)
      box(scene, navy, x + offset, 1.93, z + 3.355, .76, .04, .03)
    }
    for (const offset of [-3.6, -2.4, -1.2, 0, 1.2, 2.4, 3.6]) {
      box(scene, navy, x + offset, 3.82, z + 3.24, 1.10, 1.67, .16)
      box(scene, offset % 2.4 === 0 ? sky : glow, x + offset, 3.82, z + 3.324, 1.01, 1.55, .04)
      box(scene, navy, x + offset, 3.68, z + 3.358, 1.02, .041, .035)
      box(scene, navy, x + offset, 3.82, z + 3.358, .045, 1.59, .035)
    }
    sign(scene, name, text, x, 2.85, z + 3.31, 3.35)
    rect(x, z, 9.4, 6.9)
  }

  cylinder(scene, cream, 0, .14, 0, 2.55, 2.61, .28)
  cylinder(scene, white, 0, .31, 0, 2.41, 2.55, .19)
  cylinder(scene, water, 0, .424, 0, 2.24, 2.24, .036)
  const edge = mesh(scene, new THREE.TorusGeometry(2.34, .13, 8, 48), cream, 0, .43, 0)
  edge.rotation.x = Math.PI / 2
  cylinder(scene, cream, 0, .72, 0, .3, .48, .65, 14)
  cylinder(scene, cream, 0, 1.11, 0, .72, .4, .22, 18)
  cylinder(scene, water, 0, 1.23, 0, .58, .58, .026, 18)
  circle(0, 0, 2.56)
  const sprays = Array.from({ length: 18 }, () => mesh(scene, new THREE.IcosahedronGeometry(.047, 0), sky, 0, 0, 0, false))

  for (const [x, z, angle] of [[-5, -3, .65], [5, -3, -.65], [-5, 4, 2.3], [5, 4, -2.3], [-13, 4, 0], [14, 5, Math.PI]]) {
    model('bench', x, z, angle)
    circle(x, z, .89)
  }
  for (const [x, z] of LAMP_POINTS) {
    model('lamp', x, z)
    box(scene, glow, x, 2.78, z, .30, .11, .30, false)
    circle(x, z, .24)
  }
  for (const [x, z] of [[-6, -10], [6, -10], [-4, -5], [4, -5], [-19, -8], [19, -10], [-4, 10], [4, 10]]) {
    model('planter', x, z, x)
    circle(x, z, .47)
  }

  const trees = [[-20, -18], [-10, -19], [9, -19], [20, -19], [-20, -5], [-8, -4], [9, -4], [20, -3],
    [-20, 8], [-15, 10], [-10, 9], [10, 9], [16, 11], [20, 12], [-17, 17], [-8, 19], [8, 19], [17, 19],
    [-28, -17], [28, -18], [-28, -5], [28, 0], [-28, 12], [28, 13], [-16, -26], [4, -27], [17, -26]]
  trees.forEach(([x, z], index) => {
    const size = 1.05 + (index % 4) * .13
    model('tree', x, z, index * .84, size)
    circle(x, z, .27 * size)
  })

  for (const x of [-4.7, 4.7]) {
    box(scene, navy, x, 1.82, 16.6, .28, 3.64, .28)
    box(scene, cream, x, .16, 16.6, .53, .32, .53)
    circle(x, 16.6, .3)
  }
  box(scene, navy, 0, 3.56, 16.6, 9.65, .26, .28)
  sign(scene, 'CAMPUS CHAOS', 'ISITCOM NIGHT EDITION', 0, 3.58, 16.78, 4.4)
  for (const x of [-9, 9]) {
    for (let i = 0; i < 5; i++) {
      const z = 12 + i * 1.45
      box(scene, cream, x, .024, z, .7, .05, .45, false).rotation.y = (i % 2 - .5) * .3
    }
  }

  // Bake the stationary architecture and props into a few material batches.
  scene.updateMatrixWorld(true)
  const staticBatches = new Map()
  const staticMeshes = []
  const animatedSprays = new Set(sprays)
  scene.traverse((object) => {
    if (!object.isMesh || animatedSprays.has(object)) return
    const key = object.material.id + ':' + object.castShadow
    if (!staticBatches.has(key)) staticBatches.set(key, { object, geometries: [] })
    const geometry = object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone()
    geometry.applyMatrix4(object.matrixWorld)
    for (const attribute of Object.keys(geometry.attributes)) {
      if (attribute !== 'position' && attribute !== 'normal' && !(attribute === 'uv' && object.material.map)) {
        geometry.deleteAttribute(attribute)
      }
    }
    staticBatches.get(key).geometries.push(geometry)
    staticMeshes.push(object)
  })
  staticMeshes.forEach((object) => object.removeFromParent())
  for (const { object, geometries } of staticBatches.values()) {
    mesh(scene, mergeGeometries(geometries), object.material, 0, 0, 0, object.castShadow)
    geometries.forEach((geometry) => geometry.dispose())
  }
  const updateMotes = addNightScenery(scene, owned, LAMP_POINTS)

  const coffee = COFFEES.map(([x, z]) => {
    const object = new THREE.Group()
    object.position.set(x, 0, z)
    scene.add(object)
    cylinder(object, cream, 0, .37, 0, .16, .107, .31, 12)
    cylinder(object, glow, 0, .38, 0, .147, .123, .13, 12)
    cylinder(object, dark, 0, .54, 0, .168, .168, .04, 12)
    const ring = mesh(object, new THREE.RingGeometry(.33, .37, 28), cyan, 0, .035, 0, false)
    ring.rotation.x = -Math.PI / 2
    return { x, z, object }
  })
  const cards = [[-5.2, -21.8], [21.3, -20.1]].map(([x, z], index) => {
    const object = new THREE.Group()
    object.position.set(x, 0, z)
    scene.add(object)
    const card = sign(object, AUTHORS[index], 'CARTE ÉTUDIANTE FICTIVE', 0, .58, .02, 1.09)
    card.rotation.x = -.24
    const ring = mesh(object, new THREE.RingGeometry(.33, .37, 28), cyan, 0, .035, 0, false)
    ring.rotation.x = -Math.PI / 2
    return { x, z, object, name: AUTHORS[index] }
  })

  const seed = { value: 31337 }
  function random() {
    seed.value = (Math.imul(1664525, seed.value) + 1013904223) >>> 0
    return seed.value / 4294967296
  }
  const dummy = new THREE.Object3D()
  const flowerGeometry = new THREE.IcosahedronGeometry(.11, 0)
  owned.add(flowerGeometry)
  for (const flower of [cream, ochre, coral]) {
    const patches = [[-17, 7], [17, 7], [-17, -6], [18, -5], [-9, 15], [9, 15], [-20, 13], [20, 15]]
    const instances = new THREE.InstancedMesh(flowerGeometry, flower, patches.length * 12)
    let index = 0
    for (const [x, z] of patches) {
      for (let i = 0; i < 12; i++) {
        dummy.position.set(x + (random() - .5) * 3.6, .085, z + (random() - .5) * 2.4)
        dummy.scale.setScalar(.5 + random() * .65)
        dummy.updateMatrix()
        instances.setMatrixAt(index++, dummy.matrix)
      }
    }
    scene.add(instances)
    owned.add(instances)
  }

  const bags = BAG_POINTS.map(([x, z]) => {
    const stand = new THREE.Group()
    stand.position.set(x, 0, z)
    scene.add(stand)
    const ring = mesh(stand, new THREE.TorusGeometry(.61, .046, 6, 28), glow, 0, .06, 0, false)
    ring.rotation.x = Math.PI / 2
    const bag = model('bag', 0, 0, 0, 1.55, stand)
    const marker = mesh(stand, new THREE.OctahedronGeometry(.21), glow, 0, 1.42, 0, false)
    return { stand, bag, marker, x, z, active: true }
  })

  function student(x, z, tint) {
    const actor = new THREE.Group()
    scene.add(actor)
    actor.position.set(x, 0, z)
    const body = model('student', 0, 0, 0, 1, actor)
    const limbs = [
      { bone: new THREE.Group(), base: new THREE.Vector3(-.115, .78, 0), label: /trouser|sneaker/, side: -1, factor: 1 },
      { bone: new THREE.Group(), base: new THREE.Vector3(.115, .78, 0), label: /trouser|sneaker/, side: 1, factor: 1 },
      { bone: new THREE.Group(), base: new THREE.Vector3(-.25, 1.25, 0), label: /sleeve|hand/, side: -1, factor: -.76 },
      { bone: new THREE.Group(), base: new THREE.Vector3(.25, 1.25, 0), label: /sleeve|hand/, side: 1, factor: -.76 },
    ]
    const parts = []
    body.traverse((part) => {
      if (!part.isMesh) return
      parts.push(part)
      if (tint && part.material.name === 'Jacket teal') {
        part.material = part.material.clone()
        part.material.color.set(tint)
        owned.add(part.material)
      }
    })
    body.updateMatrixWorld(true)
    for (const limb of limbs) {
      limb.bone.position.copy(limb.base)
      body.add(limb.bone)
      for (const part of parts) {
        if (limb.label.test(part.name.toLowerCase()) && Math.sign(part.position.x) === limb.side) limb.bone.attach(part)
      }
    }
    let stride = 0
    return {
      actor,
      animate(dt, moving, speed = 1) {
        stride += dt * (moving ? 8 + speed * .95 : 3)
        const swing = moving ? Math.sin(stride) * .55 : 0
        body.position.y = moving ? Math.abs(Math.sin(stride)) * .065 : Math.sin(stride) * .014
        for (const { bone, factor, side } of limbs) {
          bone.rotation.x = THREE.MathUtils.damp(bone.rotation.x, swing * side * factor, 13, dt)
        }
      },
    }
  }

  const player = student(...START, '#2b87b0')
  const playerRing = mesh(player.actor, new THREE.RingGeometry(.4, .49, 32), cyan, 0, .032, 0, false)
  playerRing.rotation.x = -Math.PI / 2
  const npcPaths = [
    { color: '#d47b77', points: [[-17, 2], [-8, 2], [-7, -8], [-16, -7]], speed: 1.58 },
    { color: '#d4944f', points: [[16, 3], [7, 2], [7, -9], [13, -9], [18, -5]], speed: 1.37 },
    { color: '#8480ae', points: [[-4, 14], [-4, 6], [4, 6], [5, 14]], speed: 1.44 },
    { color: '#678b9e', points: [[-8, -10], [-3, -10], [3, -10], [6, -8], [0, -6]], speed: 1.15 },
  ]
  const npcs = npcPaths.map(({ color, points, speed }) => ({
    ...student(...points[0], color), points, speed, next: 1,
  }))
  const sleepers = [[-5.52, -3, -.22], [5.15, 4.14, .24]].map(([x, z, lean]) => {
    const sleeper = student(x, z, '#55679a')
    sleeper.actor.rotation.z = lean
    sign(sleeper.actor, 'Z z z', '5 MINUTES BARKA…', 0, 1.97, .11, .83)
    return sleeper
  })
  const professor = student(19, 8, '#8c4d69')
  professor.actor.scale.setScalar(1.16)
  sign(professor.actor, 'PROF', 'RETARD INTERDIT', 0, 2.05, .11, .85)
  const authors = [[-4.95, -11.7, '#329cb0', cyan], [4.95, -11.5, '#a46f3b', glow]]
    .map(([x, z, tint, accent], index) => {
      const figure = student(x, z, tint)
      const visor = box(figure.actor, dark, 0, 1.58, .04, .48, .44, .44)
      visor.rotation.z = .06
      box(figure.actor, accent, 0, 1.57, .267, .34, .065, .025, false)
      sign(figure.actor, AUTHORS[index], 'PERSONNAGE FICTIF', 0, 2.1, .15, 1.28)
      return figure
    })

  function duck(parent) {
    const object = new THREE.Group()
    parent.add(object)
    const head = new THREE.Group()
    head.position.set(0, .58, .22)
    object.add(head)
    const body = mesh(object, new THREE.IcosahedronGeometry(.43, 2), ochre, 0, .37, -.03)
    body.scale.set(.85, .72, 1.24)
    mesh(head, new THREE.IcosahedronGeometry(.23, 2), ochre, 0, .08, .08)
    const bill = mesh(head, new THREE.SphereGeometry(.16, 10, 7), coral, 0, .02, .29)
    bill.scale.set(.9, .39, 1.13)
    for (const side of [-1, 1]) {
      mesh(head, new THREE.SphereGeometry(.032, 8, 6), dark, side * .169, .123, .192)
      const foot = box(object, coral, side * .14, .06, .11, .15, .09, .25)
      foot.rotation.y = side * .23
    }
    return { object, head }
  }

  const fountainDuck = duck(scene)
  fountainDuck.object.position.set(0, 1.2, 0)
  fountainDuck.object.scale.setScalar(.64)
  const duckHazard = new THREE.Group()
  scene.add(duckHazard)
  const flock = [duck(duckHazard), duck(duckHazard), duck(duckHazard)]
  flock.forEach(({ object }, index) => {
    object.position.set((index - 1) * .76, 0, index % 2 === 0 ? -.33 : .27)
    object.rotation.y = .08 * (index - 1)
  })

  const cart = new THREE.Group()
  scene.add(cart)
  box(cart, coral, 0, .5, 0, 1.55, .67, 1.03)
  box(cart, cream, 0, .86, 0, 1.67, .13, 1.12)
  for (const x of [-.65, .65]) {
    for (const z of [-.43, .43]) {
      box(cart, navy, x, 1.2, z, .05, .7, .05)
      const wheel = cylinder(cart, dark, x, .22, z * 1.21, .21, .21, .16, 12)
      wheel.rotation.x = Math.PI / 2
    }
  }
  for (let i = 0; i < 7; i++) {
    box(cart, i % 2 ? cream : coral, (i - 3) * .265, 1.58, 0, .268, .11, 1.28)
  }
  sign(cart, 'CAFÉ TURBO', 'FREINS EN OPTION', 0, .53, .526, 1.27)
  for (const x of [-.35, .05, .42]) {
    cylinder(cart, white, x, 1, -.02, .088, .065, .17, 10)
    cylinder(cart, dark, x, 1.09, -.02, .092, .092, .025, 10)
  }

  const warning = material('#ec633f', { emissive: '#741b04', emissiveIntensity: .25 })
  for (const [object, radius] of [[duckHazard, 1.14], [cart, 1.02]]) {
    const halo = mesh(object, new THREE.RingGeometry(radius - .058, radius, 28), warning, 0, .023, 0, false)
    halo.rotation.x = -Math.PI / 2
  }

  for (const [x, z, rotation] of [[-7, 6.1, -.35], [8, 5.6, .3], [14, -6.5, -.5]]) {
    const board = new THREE.Group()
    board.position.set(x, 0, z)
    board.rotation.y = rotation
    scene.add(board)
    box(board, navy, 0, .6, 0, .085, 1.2, .085)
    sign(board, 'ATTENTION', 'CANARDS PRIORITAIRES', 0, 1.23, .06, 1.65)
    circle(x, z, .17)
  }

  scene.add(new THREE.HemisphereLight('#a8c4ff', '#644935', 1.55))
  const sun = new THREE.DirectionalLight('#a1c6ff', 1.1)
  sun.position.set(-24, 36, 19)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -29, right: 29, top: 29, bottom: -29, near: 1, far: 86 })
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.radius = 3
  sun.shadow.normalBias = .045
  sun.shadow.bias = -.00018
  scene.add(sun)

  const foyer = new THREE.PointLight('#ffb65c', 46, 11, 2)
  foyer.position.set(0, 3.8, -11.7)
  scene.add(foyer)
  const gate = new THREE.PointLight('#00a8ff', 22, 10, 2)
  gate.position.set(0, 3.4, 14.7)
  scene.add(gate)

  function update(dt, time, chasing, blocked) {
    updateMotes(time)
    for (const cup of coffee) cup.object.rotation.y = time * 1.4
    for (const card of cards) card.object.rotation.y = time * .95
    for (const npc of authors) npc.animate(dt, false)
    for (const npc of sleepers) npc.animate(dt, false)
    if (chasing) {
      const p = professor.actor.position
      const dx = player.actor.position.x - p.x
      const dz = player.actor.position.z - p.z
      const distance = Math.hypot(dx, dz)
      if (distance > .25 && distance < 10) {
        const x = p.x + dx / distance * dt * 3.25
        const z = p.z + dz / distance * dt * 3.25
        if (!blocked(x, p.z)) p.x = x
        if (!blocked(p.x, z)) p.z = z
        turn(professor.actor, Math.atan2(dx, dz), dt)
        professor.animate(dt, true, 3.25)
      } else professor.animate(dt, false)
    }
    bags.forEach(({ active, bag, marker }, i) => {
      if (!active) return
      bag.position.y = .2 + Math.sin(time * 3 + i) * .14
      bag.rotation.y = time * 1.45 + i
      marker.position.y = 1.47 + Math.sin(time * 3 + i) * .22
      marker.rotation.y = -time * 2
    })
    sprays.forEach((drop, i) => {
      const t = (time * .83 + i / sprays.length) % 1
      const angle = i * 2.39996
      drop.position.set(Math.cos(angle) * t * 1.75, 1.24 + Math.sin(t * Math.PI) * .9 - t * .81, Math.sin(angle) * t * 1.75)
    })
    fountainDuck.object.rotation.y = time * .7
    fountainDuck.head.rotation.x = Math.sin(time * 5) * .13
    flock.forEach(({ head, object }, i) => {
      object.position.y = Math.abs(Math.sin(time * 10 + i)) * .105
      object.rotation.z = Math.sin(time * 10 + i) * .12
      head.rotation.x = Math.sin(time * 9 + i) * .22
    })
    const duckPhase = time * .53
    duckHazard.position.set(11.6 * Math.sin(duckPhase), 0, 3.06 + Math.cos(duckPhase) * .4)
    duckHazard.rotation.y = Math.atan2(11.6 * Math.cos(duckPhase), -.4 * Math.sin(duckPhase))
    const cartPhase = time * .39 + 1.7
    cart.position.set(10.5 * Math.sin(cartPhase), 0, -9.05 + Math.cos(cartPhase) * 1.3)
    cart.rotation.y = Math.atan2(10.5 * Math.cos(cartPhase), -1.3 * Math.sin(cartPhase)) + Math.PI / 2

    for (const npc of npcs) {
      const position = npc.actor.position
      const [x, z] = npc.points[npc.next]
      const dx = x - position.x
      const dz = z - position.z
      const length = Math.hypot(dx, dz)
      if (length < .12) {
        npc.next = (npc.next + 1) % npc.points.length
      } else {
        const distance = Math.min(dt * npc.speed, length)
        position.x += dx / length * distance
        position.z += dz / length * distance
        turn(npc.actor, Math.atan2(dx, dz), dt)
      }
      npc.animate(dt, true, npc.speed)
    }
  }

  return {
    scene, player, bags, coffee, cards, solids, update,
    resetPedestrians() {
      professor.actor.position.set(19, 0, 8)
      for (const npc of npcs) {
        const [x, z] = npc.points[0]
        npc.actor.position.set(x, 0, z)
        npc.next = 1
      }
    },
    hazards: [
      { object: duckHazard, radius: 1.07, message: 'Coin ! El batta 3andha priorité.' },
      { object: cart, radius: .97, message: 'Ya latif ! Expresso sans freins.' },
      { object: professor.actor, radius: .64, message: 'Win machi ? Le prof t’a rattrapé !' },
    ],
    dispose() {
      owned.forEach((resource) => resource.dispose())
      sun.shadow.dispose()
    },
  }
}

export function turn(object, angle, dt) {
  const difference = angle - object.rotation.y
  object.rotation.y += Math.atan2(Math.sin(difference), Math.cos(difference)) * (1 - Math.exp(-15 * dt))
}
