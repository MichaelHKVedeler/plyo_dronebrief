import { strToU8, zipSync } from 'fflate'
import { bearingDegrees, distanceMeters, rigArrows } from '@/features/map/geometry'
import { circleRigs, effectivePanoramaHeights, effectiveRigHeights, type DroneBrief, type Position } from '../model/brief'

// shortcut: best guess at DJI Fly's WPML (Mini 4 Pro enum 68, WPML 1.0.6); replace with the values from a KMZ made on the operator's own drone.
const wpmlNamespace = 'http://www.dji.com/wpmz/1.0.6'
const droneEnumValue = 68
const droneSubEnumValue = 0
const speedMetersPerSecond = 5
// shortcut: drone image points have no aim target in the brief, so the gimbal uses a fixed tilt.
const droneImagePitchDegrees = -30
const panoramaYawSteps = 8

type Action = { kind: 'gimbal'; pitchDegrees: number } | { kind: 'yaw'; headingDegrees: number } | { kind: 'photo' }
export type FlightStop = { position: Position; heightMeters: number; headingDegrees: number; actions: Action[] }

const pointHeading = (degrees: number) => Math.round((degrees > 180 ? degrees - 360 : degrees) * 10) / 10
const fixed = (value: number, digits = 1) => Number(value.toFixed(digits))
/** Alternates up and down so the drone does not drop back to the lowest height between neighbouring points. */
const snake = (heights: number[], index: number) => index % 2 ? [...heights].sort((a, b) => b - a) : [...heights].sort((a, b) => a - b)

/** Drone stops in brief order: 360 and drone image points at each height, then each rig circled once per height. DSLR points are ground-level and left out. */
export function flightStops(brief: DroneBrief): FlightStop[] {
  const stops: FlightStop[] = []
  brief.angles.forEach((angle, index) => {
    if (angle.type === '360') {
      const yaw = Array.from({ length: panoramaYawSteps }, (_, step) => step * 360 / panoramaYawSteps)
      for (const heightMeters of snake(effectivePanoramaHeights(brief.typeSettings['360'].heightsMeters, angle), index)) {
        stops.push({ position: angle.position, heightMeters, headingDegrees: 0, actions: [{ kind: 'gimbal', pitchDegrees: 0 }, ...yaw.flatMap((headingDegrees): Action[] => [{ kind: 'yaw', headingDegrees }, { kind: 'photo' }])] })
      }
    } else if (angle.type === 'drone-image') {
      for (const heightMeters of snake(brief.typeSettings['drone-image'].heightsMeters, index)) {
        stops.push({ position: angle.position, heightMeters, headingDegrees: angle.directionDegrees, actions: [{ kind: 'gimbal', pitchDegrees: droneImagePitchDegrees }, { kind: 'photo' }] })
      }
    }
  })
  for (const rig of circleRigs(brief)) {
    const arrows = rigArrows(rig)
    for (const heightMeters of effectiveRigHeights(brief, rig)) {
      for (const arrow of arrows) {
        // Tilt down towards the rig centre on the ground.
        const pitchDegrees = -Math.atan2(heightMeters, distanceMeters(arrow.position, rig.position)) * 180 / Math.PI
        stops.push({ position: arrow.position, heightMeters, headingDegrees: bearingDegrees(arrow.position, rig.position), actions: [{ kind: 'gimbal', pitchDegrees }, { kind: 'photo' }] })
      }
    }
  }
  return stops
}

function actionXml(action: Action, id: number) {
  const param = action.kind === 'gimbal'
    ? `<wpml:gimbalHeadingYawBase>aircraft</wpml:gimbalHeadingYawBase><wpml:gimbalRotateMode>absoluteAngle</wpml:gimbalRotateMode><wpml:gimbalPitchRotateEnable>1</wpml:gimbalPitchRotateEnable><wpml:gimbalPitchRotateAngle>${fixed(action.pitchDegrees)}</wpml:gimbalPitchRotateAngle><wpml:gimbalRollRotateEnable>0</wpml:gimbalRollRotateEnable><wpml:gimbalRollRotateAngle>0</wpml:gimbalRollRotateAngle><wpml:gimbalYawRotateEnable>0</wpml:gimbalYawRotateEnable><wpml:gimbalYawRotateAngle>0</wpml:gimbalYawRotateAngle><wpml:gimbalRotateTimeEnable>0</wpml:gimbalRotateTimeEnable><wpml:gimbalRotateTime>0</wpml:gimbalRotateTime><wpml:payloadPositionIndex>0</wpml:payloadPositionIndex>`
    : action.kind === 'yaw'
      ? `<wpml:aircraftHeading>${pointHeading(action.headingDegrees)}</wpml:aircraftHeading><wpml:aircraftPathMode>clockwise</wpml:aircraftPathMode>`
      : '<wpml:payloadPositionIndex>0</wpml:payloadPositionIndex><wpml:useGlobalPayloadLensIndex>0</wpml:useGlobalPayloadLensIndex>'
  const func = { gimbal: 'gimbalRotate', yaw: 'rotateYaw', photo: 'takePhoto' }[action.kind]
  return `<wpml:action><wpml:actionId>${id}</wpml:actionId><wpml:actionActuatorFunc>${func}</wpml:actionActuatorFunc><wpml:actionActuatorFuncParam>${param}</wpml:actionActuatorFuncParam></wpml:action>`
}

function placemarkXml(stop: FlightStop, index: number, template: boolean) {
  const height = fixed(stop.heightMeters)
  const heights = template
    ? `<wpml:ellipsoidHeight>${height}</wpml:ellipsoidHeight><wpml:height>${height}</wpml:height><wpml:useGlobalHeight>0</wpml:useGlobalHeight><wpml:useGlobalSpeed>1</wpml:useGlobalSpeed><wpml:useGlobalHeadingParam>0</wpml:useGlobalHeadingParam><wpml:useGlobalTurnParam>1</wpml:useGlobalTurnParam>`
    : `<wpml:executeHeight>${height}</wpml:executeHeight><wpml:waypointSpeed>${speedMetersPerSecond}</wpml:waypointSpeed>`
  const turn = template ? '' : '<wpml:waypointTurnParam><wpml:waypointTurnMode>toPointAndStopWithDiscontinuityCurvature</wpml:waypointTurnMode><wpml:waypointTurnDampingDist>0</wpml:waypointTurnDampingDist></wpml:waypointTurnParam>'
  return `<Placemark><Point><coordinates>${stop.position.lng.toFixed(7)},${stop.position.lat.toFixed(7)}</coordinates></Point><wpml:index>${index}</wpml:index>${heights}`
    + `<wpml:waypointHeadingParam><wpml:waypointHeadingMode>smoothTransition</wpml:waypointHeadingMode><wpml:waypointHeadingAngle>${pointHeading(stop.headingDegrees)}</wpml:waypointHeadingAngle><wpml:waypointPoiPoint>0.000000,0.000000,0.000000</wpml:waypointPoiPoint><wpml:waypointHeadingAngleEnable>1</wpml:waypointHeadingAngleEnable><wpml:waypointHeadingPathMode>followBadArc</wpml:waypointHeadingPathMode></wpml:waypointHeadingParam>`
    + `${turn}<wpml:useStraightLine>0</wpml:useStraightLine>`
    + `<wpml:actionGroup><wpml:actionGroupId>${index}</wpml:actionGroupId><wpml:actionGroupStartIndex>${index}</wpml:actionGroupStartIndex><wpml:actionGroupEndIndex>${index}</wpml:actionGroupEndIndex><wpml:actionGroupMode>sequence</wpml:actionGroupMode><wpml:actionTrigger><wpml:actionTriggerType>reachPoint</wpml:actionTriggerType></wpml:actionTrigger>${stop.actions.map(actionXml).join('')}</wpml:actionGroup>`
    + '</Placemark>'
}

/** A DJI Fly waypoint mission (KMZ with wpmz/template.kml and wpmz/waylines.wpml). Heights are relative to the take-off point. */
export function djiKmz(stops: FlightStop[], now = Date.now()) {
  const missionConfig = `<wpml:missionConfig><wpml:flyToWaylineMode>safely</wpml:flyToWaylineMode><wpml:finishAction>goHome</wpml:finishAction><wpml:exitOnRCLost>executeLostAction</wpml:exitOnRCLost><wpml:executeRCLostAction>goBack</wpml:executeRCLostAction><wpml:globalTransitionalSpeed>${speedMetersPerSecond}</wpml:globalTransitionalSpeed><wpml:droneInfo><wpml:droneEnumValue>${droneEnumValue}</wpml:droneEnumValue><wpml:droneSubEnumValue>${droneSubEnumValue}</wpml:droneSubEnumValue></wpml:droneInfo></wpml:missionConfig>`
  const distance = stops.reduce((total, stop, index) => {
    const previous = stops[index - 1]
    return previous ? total + Math.hypot(distanceMeters(previous.position, stop.position), stop.heightMeters - previous.heightMeters) : total
  }, 0)
  const photos = stops.reduce((total, stop) => total + stop.actions.length, 0)
  const doc = (body: string) => `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:wpml="${wpmlNamespace}"><Document>${body}</Document></kml>\n`
  const template = doc(`<wpml:author>Dronebrief</wpml:author><wpml:createTime>${now}</wpml:createTime><wpml:updateTime>${now}</wpml:updateTime>${missionConfig}`
    + `<Folder><wpml:templateType>waypoint</wpml:templateType><wpml:templateId>0</wpml:templateId><wpml:waylineCoordinateSysParam><wpml:coordinateMode>WGS84</wpml:coordinateMode><wpml:heightMode>relativeToStartPoint</wpml:heightMode></wpml:waylineCoordinateSysParam><wpml:autoFlightSpeed>${speedMetersPerSecond}</wpml:autoFlightSpeed><wpml:globalHeight>${fixed(stops[0]?.heightMeters ?? 0)}</wpml:globalHeight><wpml:caliFlightEnable>0</wpml:caliFlightEnable><wpml:gimbalPitchMode>usePointSetting</wpml:gimbalPitchMode>`
    + `<wpml:globalWaypointHeadingParam><wpml:waypointHeadingMode>followWayline</wpml:waypointHeadingMode><wpml:waypointHeadingAngle>0</wpml:waypointHeadingAngle><wpml:waypointPoiPoint>0.000000,0.000000,0.000000</wpml:waypointPoiPoint><wpml:waypointHeadingPathMode>followBadArc</wpml:waypointHeadingPathMode></wpml:globalWaypointHeadingParam><wpml:globalWaypointTurnMode>toPointAndStopWithDiscontinuityCurvature</wpml:globalWaypointTurnMode><wpml:globalUseStraightLine>0</wpml:globalUseStraightLine>`
    + `${stops.map((stop, index) => placemarkXml(stop, index, true)).join('')}</Folder>`)
  const waylines = doc(`${missionConfig}<Folder><wpml:templateId>0</wpml:templateId><wpml:executeHeightMode>relativeToStartPoint</wpml:executeHeightMode><wpml:waylineId>0</wpml:waylineId><wpml:distance>${fixed(distance)}</wpml:distance>`
    // Rough: flying time plus about two seconds per action.
    + `<wpml:duration>${fixed(distance / speedMetersPerSecond + photos * 2)}</wpml:duration><wpml:autoFlightSpeed>${speedMetersPerSecond}</wpml:autoFlightSpeed>`
    + `${stops.map((stop, index) => placemarkXml(stop, index, false)).join('')}</Folder>`)
  return zipSync({ 'wpmz/template.kml': strToU8(template), 'wpmz/waylines.wpml': strToU8(waylines) })
}
