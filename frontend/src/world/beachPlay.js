// 高度按重力积分。连点只在余下的高度内补速度，不会把球弹出镜头。
export function createBeachPlay(scene) {
  const ball = scene.getObjectByName('beachBall')
  const shade = scene.getObjectByName('sunshade')
  const floor = ball.position.y
  const gravity = 9.8
  let velocity = 0
  let spin = 0
  let speed = 0

  function settle() {
    velocity = speed = spin = 0
    ball.position.y = floor
    shade.parent.rotation.z = 0.17
  }

  return {
    play(id, still) {
      if (still) {
        settle()
        if (id === 'ball') ball.rotation.x += Math.PI / 3
        else shade.rotation.y += Math.PI / 12
      } else if (id === 'ball') {
        velocity = Math.min(4.9, Math.sqrt(2 * gravity * Math.max(0, floor + 1.7 - ball.position.y)))
        spin = Math.min(10, spin + 6)
      } else if (id === 'umbrella') {
        speed = Math.min(11, speed + 6.4)
      }
    },
    tick(dt, still) {
      if (!velocity && !speed && !spin) return
      if (still) return settle()
      if (speed) {
        const damping = Math.exp(-3.2 * dt)
        shade.rotation.y += (speed / 3.2) * (1 - damping)
        speed = speed * damping < 0.025 ? 0 : speed * damping
        shade.parent.rotation.z = 0.17 + Math.sin(shade.rotation.y * 3) * speed * 0.011
      }
      if (velocity || ball.position.y > floor) {
        ball.position.y += dt * (velocity - 0.5 * gravity * dt)
        velocity -= gravity * dt
        if (ball.position.y <= floor) {
          ball.position.y = floor
          velocity = velocity < -0.85 ? -velocity * 0.52 : 0
          spin *= 0.48
        }
        ball.rotation.x += dt * spin
      } else spin = 0
    },
  }
}
