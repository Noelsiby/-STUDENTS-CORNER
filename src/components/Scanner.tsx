import { useEffect, useRef, useState } from 'react'
import { Problem } from '../ui'

/** Reads a barcode with the camera. Needs https (or this computer) and permission to use the camera. */
export default function Scanner({ onCode }: { onCode: (code: string) => void }) {
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const video = useRef<HTMLVideoElement>(null)
  const found = useRef(onCode)
  found.current = onCode

  useEffect(() => {
    if (!open) return
    let stop: (() => void) | undefined
    let closed = false
    import('@zxing/browser').then(async ({ BrowserMultiFormatReader }) => {
      const controls = await new BrowserMultiFormatReader().decodeFromConstraints(
        { video: { facingMode: 'environment' } }, video.current!, (result, _error, controls) => {
          if (!result || closed) return
          closed = true
          controls.stop()
          setOpen(false)
          found.current(result.getText())
        })
      stop = () => controls.stop()
      if (closed) controls.stop()
    }).catch(() => { setError('The camera could not be opened. Allow camera access, or type the barcode.'); setOpen(false) })
    return () => { closed = true; stop?.() }
  }, [open])

  return (
    <div className="scanner">
      <button type="button" onClick={() => { setError(''); setOpen(!open) }}>{open ? 'Stop camera' : 'Scan with camera'}</button>
      {open && <video ref={video} muted playsInline />}
      <Problem text={error} />
    </div>
  )
}
