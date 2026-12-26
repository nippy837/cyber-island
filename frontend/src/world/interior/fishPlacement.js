// 同一次摆放决定柜子、猫咪的落脚点和取景方向。矮柜留出前景，把相机凳挪到空出的窗边。
export const fishSpots = {
  window: {
    cabinet: [2.35, 0, 0.264],
    album: [-0.256, 0, 1.887],
    cat: [0.908, 0.045, -0.308],
    facing: 0.974,
    yaw: 0.367,
    pitch: 0.497,
  },
  shelf: {
    cabinet: [-1.403, 0, 1.873],
    album: [2.32, 0, 0.33],
    cat: [-0.292, 0.046, 0.973],
    facing: -0.87,
    yaw: 0.07,
    pitch: 0.398,
  },
}

export const fishPlacement = (state) => (state.life?.voyage?.placement === 'shelf' ? 'shelf' : 'window')
