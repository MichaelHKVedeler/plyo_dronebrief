import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { numberedCameras } from '../model/camera-numbers'
import { cameraLabels, type DroneBrief } from '../model/brief'
import { heightsText, pointHeightsMeters } from './point-coordinates'
import type { PdfLanguage } from '../export/pdf-copy'
import { briefingCopy } from './briefing-copy'

export function PointHeightsCallout({ brief, angleId, language, onClose }: {
  brief: DroneBrief
  angleId: string
  language: PdfLanguage
  onClose: () => void
}) {
  const point = numberedCameras(brief.angles).find((item) => item.angle.id === angleId)
  // Extra coverage is a scan-area marker; public briefings do not give it capture heights.
  if (!point || point.angle.type === 'extra-coverage') return null
  const copy = briefingCopy[language]
  const { angle, number } = point
  const name = `${cameraLabels[angle.type]} ${number}`
  return <div role="status" aria-label={`${name} ${copy.heights}`} className="pointer-events-auto relative grid w-max max-w-56 gap-0.5 rounded-lg border bg-card px-2.5 py-1.5 text-sm shadow-md">
    <span aria-hidden="true" className="absolute -bottom-1 left-2.5 size-2 rotate-45 border-b border-l bg-card" />
    <div className="flex items-center justify-between gap-2">
      <p className="font-medium">{copy.heights}</p>
      <Button type="button" variant="ghost" size="icon" className="size-6" aria-label={copy.closeHeights} onClick={onClose}><X /></Button>
    </div>
    <p className="text-muted-foreground">{heightsText(pointHeightsMeters(brief, angle), copy)}</p>
  </div>
}
