import { rigArrows } from '@/features/map/geometry'
import { numberedCameras } from '../model/camera-numbers'
import { cameraLabels, circleRigs, effectivePanoramaHeights, effectiveRigHeights, formatHeightsMeters, rigPointLabel, type CameraAngle, type DroneBrief, type Position } from '../model/brief'
import type { BriefingCopy } from './briefing-copy'

/** Plain "lat, lng" that drone apps such as DJI Fly accept when pasted. Six decimals is about 10 cm. */
export function formatCoordinate(position: Position) {
  return `${position.lat.toFixed(6)}, ${position.lng.toFixed(6)}`
}

/** Capture heights for a point; null means ground level (DSLR). */
export function pointHeightsMeters(brief: DroneBrief, angle: CameraAngle) {
  if (angle.type === 'drone-image') return brief.typeSettings['drone-image'].heightsMeters
  if (angle.type === '360') return effectivePanoramaHeights(brief.typeSettings['360'].heightsMeters, angle)
  return null
}

export function heightsText(meters: number[] | null, copy: BriefingCopy) {
  if (!meters) return copy.ground
  if (!meters.length) return copy.noHeights
  return formatHeightsMeters(meters).replaceAll(', ', ' m, ') + ' m'
}

/** Every capture position in map order: camera points, then rig arrows. Extra coverage has no capture heights. */
export function briefPointCoordinates(brief: DroneBrief) {
  const cameras = numberedCameras(brief.angles).filter(({ angle }) => angle.type !== 'extra-coverage').map(({ angle, number }) => ({
    id: angle.id, name: `${cameraLabels[angle.type]} ${number}`, position: angle.position, heightsMeters: pointHeightsMeters(brief, angle),
  }))
  const rigs = circleRigs(brief)
  const arrows = rigs.flatMap((rig, rigIndex) => rigArrows(rig).map((arrow) => ({
    id: `${rig.id}:${arrow.number}`, name: rigPointLabel(rigs.length, rigIndex, arrow.number), position: arrow.position, heightsMeters: effectiveRigHeights(brief, rig),
  })))
  return [...cameras, ...arrows]
}
