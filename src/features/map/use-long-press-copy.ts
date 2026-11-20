import { useEffect, useRef, useState, type PointerEvent } from 'react'

const holdMs = 500

/** Press and hold to copy text, mainly for phones. Copies on release, since iOS Safari only lets a gesture event write to the clipboard. */
export function useLongPressCopy(text: string) {
  const pressedAt = useRef<number | null>(null)
  const swallowClick = useRef(false)
  const reset = useRef<number | undefined>(undefined)
  const [result, setResult] = useState<'copied' | 'failed' | null>(null)
  useEffect(() => () => window.clearTimeout(reset.current), [])
  function show(next: 'copied' | 'failed') {
    setResult(next)
    window.clearTimeout(reset.current)
    reset.current = window.setTimeout(() => setResult(null), 1500)
  }
  const cancel = () => { pressedAt.current = null }
  return {
    result,
    /** True once for the click that follows a long press, so it does not also select the point. */
    consumeClick: () => { const swallow = swallowClick.current; swallowClick.current = false; return swallow },
    handlers: {
      onPointerDown: (event: PointerEvent) => { if (event.button === 0) pressedAt.current = event.timeStamp },
      onPointerUp: (event: PointerEvent) => {
        const start = pressedAt.current
        pressedAt.current = null
        if (start === null || event.timeStamp - start < holdMs) return
        swallowClick.current = true
        navigator.clipboard.writeText(text).then(() => show('copied'), () => show('failed'))
      },
      onPointerLeave: cancel,
      onPointerCancel: cancel,
      // Stops the phone's own long-press menu from opening over the map.
      onContextMenu: (event: { preventDefault: () => void }) => event.preventDefault(),
    },
  }
}
