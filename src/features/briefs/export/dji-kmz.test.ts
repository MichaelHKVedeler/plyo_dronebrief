import { strFromU8, unzipSync } from 'fflate'
import { expect, test } from 'vitest'
import { createBrief } from '../model/brief'
import { djiKmz, flightStops } from './dji-kmz'

const position = { lat: 59.9138688, lng: 10.7522454 }
const brief = {
  ...createBrief({ name: 'Test', clientName: 'Client' }),
  angles: [
    { id: 'a', label: '360 1', type: '360' as const, position, heightsMeters: [2, 5] },
    { id: 'b', label: '360 2', type: '360' as const, position, heightsMeters: [2, 5] },
    { id: 'd', label: 'DSLR 1', type: 'dslr' as const, position, directionDegrees: 0 },
  ],
  circleRig: { id: 'rig', position, arrowCount: 4, radiusMeters: 40, ovalRatio: 1, rotationDegrees: 0, heightsMeters: [40, 60] },
}

test('flies 360 heights up then down, skips DSLR, and circles each rig once per height facing the centre', () => {
  const stops = flightStops(brief)
  expect(stops.map((stop) => stop.heightMeters)).toEqual([2, 5, 5, 2, 40, 40, 40, 40, 60, 60, 60, 60])
  expect(stops[0].actions.filter((action) => action.kind === 'photo')).toHaveLength(8)
  const firstArrow = stops[4]
  expect(firstArrow.actions).toEqual([{ kind: 'gimbal', pitchDegrees: expect.closeTo(-45, 0) }, { kind: 'photo' }])
  expect(firstArrow.headingDegrees).toBeCloseTo(180, 0)
})

test('writes a KMZ with matching template and wayline placemarks', () => {
  const files = unzipSync(djiKmz(flightStops(brief), 0))
  expect(Object.keys(files).sort()).toEqual(['wpmz/template.kml', 'wpmz/waylines.wpml'])
  const waylines = strFromU8(files['wpmz/waylines.wpml'])
  expect(waylines.match(/<Placemark>/g)).toHaveLength(12)
  expect(waylines).toContain('<wpml:executeHeightMode>relativeToStartPoint</wpml:executeHeightMode>')
  expect(waylines).toContain(`<coordinates>${position.lng.toFixed(7)},${position.lat.toFixed(7)}</coordinates>`)
  expect(strFromU8(files['wpmz/template.kml']).match(/<Placemark>/g)).toHaveLength(12)
})
