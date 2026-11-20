import { idleTool } from '@/features/map/placement'
import { useMemo, useState } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { MapPanel } from '@/features/map/map-panel'
import { briefingCopy } from '@/features/briefs/components/briefing-copy'
import { briefingContentBrief } from '@/features/briefs/components/briefing-content'
import { BriefingDetails } from '@/features/briefs/components/briefing-details'
import { useBriefingAddress } from '@/features/briefs/components/use-pdf-address'
import { pdfProjectPosition } from '@/features/briefs/export/pdf-project'
import { BriefingMapLayers } from '@/features/briefs/components/briefing-map-layers'
import { PointCoordinatesDialog } from '@/features/briefs/components/point-coordinates-dialog'
import { PointHeightsCallout } from '@/features/briefs/components/point-heights-callout'
import { useLocalImages } from '@/features/briefs/state/use-local-images'
import type { BriefAction, BriefSession } from '@/features/briefs/state/brief-session'
import type { ImageTransport } from '@/features/briefs/storage/image-transport'
import type { BriefingPresentation } from '@/features/briefs/storage/public-brief-link'
import type { CaptureToggleKey } from '@/features/briefs/components/capture-instructions'

export function BriefingPage({ session, dispatch, error, imageTransport, presentation }: {
  session: BriefSession
  dispatch: (action: BriefAction) => void
  error: string | null
  imageTransport?: ImageTransport
  presentation: BriefingPresentation
}) {
  const scanOnly = presentation.content === 'scan'
  const brief = useMemo(() => briefingContentBrief(session.brief, presentation.content), [session.brief, presentation.content])
  const shown = useMemo(() => ({ ...session, brief }), [session, brief])
  const address = useBriefingAddress(pdfProjectPosition(session.brief), presentation.address)
  const images = useLocalImages(session.brief.imageOverlays, imageTransport)
  const referenceImages = useLocalImages(session.brief.references, imageTransport)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selectedCameraIds, setSelectedCameraIds] = useState<string[]>([])
  // The scan covers everything else, so a normal link starts with it hidden; a drone scan link shows it.
  const [hiddenKinds, setHiddenKinds] = useState<ReadonlySet<CaptureToggleKey>>(() => new Set(scanOnly ? [] : ['droneScan', 'extra-coverage']))
  const [infoOpen, setInfoOpen] = useState(false)
  const copy = briefingCopy[presentation.language]
  function select(id: string | null) {
    setSelectedId(id)
    setSelectedCameraIds(id && brief.angles.some((angle) => angle.id === id) ? [id] : [])
  }
  function selectCamera(id: string, additive: boolean) {
    if (!additive && selectedId === id) { select(null); return }
    if (!additive) { select(id); return }
    setSelectedId(id)
    setSelectedCameraIds((ids) => ids.includes(id) ? ids : [...ids, id])
  }
  return <div className="relative flex min-h-0 w-full min-w-0 flex-1 overflow-hidden overscroll-none">
    <div className="relative min-h-0 min-w-0 flex-1">
      <MapPanel presentation="briefing" objectSizePercent={presentation.overlaySize} images={images} selectedCameraIds={selectedCameraIds} onSelectCamera={selectCamera} session={shown} dispatch={dispatch} tool={idleTool} onToolChange={() => {}} selectedId={selectedId} onSelect={select} hiddenKinds={hiddenKinds}
        pointCallout={selectedId && brief.angles.some((angle) => angle.id === selectedId && angle.type !== 'extra-coverage') ? <PointHeightsCallout brief={brief} angleId={selectedId} language={presentation.language} onClose={() => select(null)} /> : null}
        bottomLeading={<div className="flex items-center gap-2">{!infoOpen && <Button type="button" variant="destructive" aria-expanded={false} aria-controls="briefing-details" onClick={() => setInfoOpen(true)}
          className="pointer-events-auto h-[2.875rem] !rounded-lg px-4 bg-red-700 text-white shadow-sm hover:bg-red-700/90 dark:bg-red-700 animate-glow motion-reduce:animate-none lg:hidden">
          {copy.instructions}
        </Button>}
        <PointCoordinatesDialog brief={brief} language={presentation.language} /></div>}
        layerControls={(sliders) => <BriefingMapLayers brief={brief} sliders={sliders} language={presentation.language} hiddenKinds={hiddenKinds} onHiddenKinds={setHiddenKinds} scanSplit={scanOnly}
          floorplanVisible={session.visibility.imageOverlays}
          onFloorplanVisible={(visible) => dispatch({ type: 'visibility', layer: 'imageOverlays', visible })}
          zonesVisible={session.visibility.droneZones}
          onZonesVisible={(visible) => dispatch({ type: 'visibility', layer: 'droneZones', visible })} />} />
      {error && <Alert variant="destructive" className="pointer-events-auto absolute inset-x-3 top-3 z-50 max-h-28 overflow-y-auto sm:left-auto sm:max-w-sm"><AlertDescription>{error}</AlertDescription></Alert>}
    </div>
    <aside id="briefing-details" aria-label="Brief details" className={infoOpen
      ? 'absolute inset-0 z-40 flex min-h-0 min-w-0 lg:static lg:inset-auto lg:z-auto lg:w-[360px] lg:shrink-0'
      : 'hidden lg:flex lg:w-[360px] lg:shrink-0'}>
      <BriefingDetails session={shown} presentation={{ ...presentation, address }} copy={copy} hiddenKinds={hiddenKinds} referenceImages={referenceImages} onClose={() => setInfoOpen(false)} />
    </aside>
  </div>
}
