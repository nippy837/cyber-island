import { Vector3 } from 'three'
export const angles = [0.34, 1.82, 3.36, 4.96]
export function seat(anchors, id, index) {
  const anchor = anchors[id],
    bench = id === 'foodBench',
    a = angles[index]
  const p = bench
    ? new Vector3(index === 0 ? -0.258 : 0.258, 0.37, 0.065)
    : new Vector3(0.59 * Math.sin(a), 0.331, 0.59 * Math.cos(a))
  const { x, y, z } = anchor.localToWorld(p)
  return { x, y, z, yaw: anchor.rotation.y + (bench ? 0 : a + Math.PI) }
}
export function seatStatus(shift, table, index) {
  const g = shift?.guests.find((g) => g.table === table && g.seat === index)
  if (!g) return 'free'
  return (
    { arrive: 'reserved', menu: 'reserved', seat: 'entering', clean: 'dirty', leave: 'leaving' }[g.phase] ||
    'occupied'
  )
}
