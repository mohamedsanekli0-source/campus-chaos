import { useRef } from 'react'
import './VirtualJoystick.css'

const deadZone = .14

export default function VirtualJoystick({ game }) {
  const pointer = useRef(null)
  const thumb = useRef(null)

  function move(event) {
    if (event.pointerId !== pointer.current) return
    const bounds = event.currentTarget.getBoundingClientRect()
    const radius = (bounds.width - thumb.current.offsetWidth) / 2
    if (radius <= 0) return

    const x = event.clientX - (bounds.left + bounds.width / 2)
    const y = event.clientY - (bounds.top + bounds.height / 2)
    const distance = Math.hypot(x, y)
    const visualScale = distance > radius ? radius / distance : 1
    const deflection = Math.min(distance / radius, 1)
    const scale = deflection > deadZone
      ? (deflection - deadZone) / ((1 - deadZone) * distance)
      : 0

    thumb.current.style.transform = `translate3d(${x * visualScale}px, ${y * visualScale}px, 0)`
    game.current?.setJoystick(x * scale, y * scale)
  }

  function start(event) {
    if (pointer.current !== null || event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    pointer.current = event.pointerId
    move(event)
  }

  function stop(event) {
    if (event.pointerId !== pointer.current) return
    pointer.current = null
    game.current?.setJoystick(0, 0)
    thumb.current.style.transform = ''
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  return (
    <div
      className="virtual-joystick"
      role="group"
      aria-label="Joystick de déplacement"
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      onContextMenu={(event) => event.preventDefault()}
    >
      <span className="virtual-joystick-thumb" ref={thumb} aria-hidden="true" />
    </div>
  )
}
