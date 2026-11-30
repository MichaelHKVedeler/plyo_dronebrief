import { expect, test } from 'vitest'
import { createBrief } from '../model/brief'
import { briefPointCoordinates, formatCoordinate } from './point-coordinates'

test('lists camera points and rig arrows with their heights, skipping extra coverage', () => {
  const base = createBrief({ name: 'Test', clientName: 'Client' })
  const position = { lat: 59.9138688, lng: 10.7522454 }
  const brief = {
    ...base,
    angles: [
      { id: 'p', label: '360 1', type: '360' as const, position, heightsMeters: [2, 5] },
      { id: 'x', label: 'Extra coverage 1', type: 'extra-coverage' as const, position },
      { id: 'd', label: 'DSLR 1', type: 'dslr' as const, position, directionDegrees: 0 },
    ],
    circleRig: { id: 'rig', position, arrowCount: 3, radiusMeters: 20, ovalRatio: 1, rotationDegrees: 0, heightsMeters: [30] },
  }
  const points = briefPointCoordinates(brief)
  expect(points.map((point) => [point.name, point.heightsMeters])).toEqual([
    ['360 1', [2, 5]], ['DSLR 1', null], ['Circle 1.1', [30]], ['Circle 1.2', [30]], ['Circle 1.3', [30]],
  ])
  expect(formatCoordinate(position)).toBe('59.913869, 10.752245')
})
