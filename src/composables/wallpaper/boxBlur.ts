/** 方框模糊；耗时和半径无关 */
export function boxBlur(input: Float32Array, width: number, height: number, radius: number) {
  const pass = new Float32Array(input.length)
  const output = new Float32Array(input.length)
  for (let y = 0; y < height; y += 1) {
    const row = y * width
    let sum = 0
    for (let x = 0; x < Math.min(radius, width); x += 1) sum += input[row + x]
    for (let x = 0; x < width; x += 1) {
      if (x + radius < width) sum += input[row + x + radius]
      if (x - radius - 1 >= 0) sum -= input[row + x - radius - 1]
      pass[row + x] = sum / (Math.min(width - 1, x + radius) - Math.max(0, x - radius) + 1)
    }
  }
  for (let x = 0; x < width; x += 1) {
    let sum = 0
    for (let y = 0; y < Math.min(radius, height); y += 1) sum += pass[y * width + x]
    for (let y = 0; y < height; y += 1) {
      if (y + radius < height) sum += pass[(y + radius) * width + x]
      if (y - radius - 1 >= 0) sum -= pass[(y - radius - 1) * width + x]
      output[y * width + x] = sum / (Math.min(height - 1, y + radius) - Math.max(0, y - radius) + 1)
    }
  }
  return output
}
