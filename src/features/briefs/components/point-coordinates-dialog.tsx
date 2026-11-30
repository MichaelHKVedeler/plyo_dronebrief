import { useState } from 'react'
import { Check, Copy, Download, LocateFixed } from 'lucide-react'
import { downloadBytes } from '@/lib/download'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { DroneBrief } from '../model/brief'
import type { PdfLanguage } from '../export/pdf-copy'
import { djiKmz, flightStops } from '../export/dji-kmz'
import { briefingCopy } from './briefing-copy'
import { briefPointCoordinates, formatCoordinate, heightsText } from './point-coordinates'

export function PointCoordinatesDialog({ brief, language }: { brief: DroneBrief; language: PdfLanguage }) {
  const copy = briefingCopy[language]
  const [copied, setCopied] = useState<{ id: string; ok: boolean } | null>(null)
  const points = briefPointCoordinates(brief)
  const stops = flightStops(brief)
  function copyPoint(id: string, text: string) {
    navigator.clipboard.writeText(text).then(() => setCopied({ id, ok: true }), () => setCopied({ id, ok: false }))
  }
  return <Dialog onOpenChange={() => setCopied(null)}>
    <DialogTrigger asChild>
      <Button type="button" variant="outline" size="icon" aria-label={copy.coordinates} title={copy.coordinates}
        className="pointer-events-auto size-[2.875rem] !rounded-lg bg-card shadow-sm"><LocateFixed className="size-5" /></Button>
    </DialogTrigger>
    {/* A minmax(0,1fr) middle grid row gives the scroll area a definite height, so its viewport scrolls instead of growing. */}
    <DialogContent className="max-h-[85dvh] grid-rows-[auto_minmax(0,1fr)_auto] gap-3">
      <DialogHeader>
        <DialogTitle>{copy.coordinates}</DialogTitle>
        <DialogDescription>{copy.coordinatesHint}</DialogDescription>
      </DialogHeader>
      {points.length === 0 ? <p className="text-sm text-muted-foreground">{copy.noPoints}</p>
        : <ScrollArea className="min-h-0 [&_[data-slot=scroll-area-viewport]]:overscroll-contain">
          <ul className="grid gap-1 pr-3">
            {points.map((point) => {
              const coordinate = formatCoordinate(point.position)
              const state = copied?.id === point.id ? copied : null
              return <li key={point.id}>
                <Button type="button" variant="ghost" className="h-auto w-full justify-between gap-3 px-2 py-2 text-left" onClick={() => copyPoint(point.id, coordinate)}>
                  <span className="grid min-w-0 gap-0.5">
                    <span className="font-medium">{point.name}</span>
                    <span className="font-mono text-xs tabular-nums">{coordinate}</span>
                    <span className="whitespace-normal text-xs text-muted-foreground">{copy.heights}: {heightsText(point.heightsMeters, copy)}</span>
                  </span>
                  <span role="status" className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                    {state ? state.ok ? <><Check />{copy.copied}</> : copy.copyFailed : <Copy aria-hidden="true" />}
                  </span>
                </Button>
              </li>
            })}
          </ul>
        </ScrollArea>}
      {stops.length > 0 && <div className="grid gap-2 border-t pt-3">
        <p className="text-xs text-muted-foreground">{copy.flightPathDisclaimer}</p>
        <Button type="button" onClick={() => downloadBytes(djiKmz(stops), 'dronebrief-flight-path.kmz', 'application/vnd.google-earth.kmz')}><Download />{copy.downloadFlightPath}</Button>
      </div>}
    </DialogContent>
  </Dialog>
}
