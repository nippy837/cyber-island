export function flyCoin(start, balance, layer) {
  if (!balance || !start) return
  const rect = balance.getBoundingClientRect()
  const coin = new Image()
  coin.src = '/art/coin.svg'
  coin.alt = ''
  layer.append(coin)
  const endX = rect.x + rect.width / 2
  const endY = rect.y + rect.height / 2
  const position = (x, y, scale) => 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')'
  const flight = coin.animate(
    [
      { transform: position(start.x, start.y, 0.4), opacity: 0 },
      { transform: position(start.x, start.y - 26, 1.1), opacity: 1, offset: 0.2 },
      {
        transform: position((start.x + endX) * 0.5 - 30, (start.y + endY) * 0.5 - 65, 1),
        opacity: 1,
        offset: 0.62,
      },
      { transform: position(endX, endY, 0.6), opacity: 0 },
    ],
    { delay: 420, duration: 650, easing: 'cubic-bezier(.27,.78,.46,1)' },
  )
  flight.onfinish = () => coin.remove()
}
