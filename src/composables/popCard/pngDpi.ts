/** 浏览器存的 PNG 不带实际尺寸，印刷软件会按 72 dpi 打开；这里补上，让它一打开就是正确的大小 */

function crc32(bytes: Uint8Array) {
  let crc = ~0
  for (const byte of bytes) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  return ~crc >>> 0
}

export function withDpi(png: Uint8Array, dpi: number): Uint8Array {
  const chunk = new Uint8Array(21)
  const view = new DataView(chunk.buffer)
  view.setUint32(0, 9)
  chunk.set([112, 72, 89, 115], 4) // pHYs
  const perMeter = Math.round(dpi / 0.0254)
  view.setUint32(8, perMeter)
  view.setUint32(12, perMeter)
  chunk[16] = 1
  view.setUint32(17, crc32(chunk.subarray(4, 17)))
  // 文件头 8 字节，IHDR 25 字节，尺寸信息紧跟在后面
  const head = 33
  const file = new Uint8Array(png.length + chunk.length)
  file.set(png.subarray(0, head))
  file.set(chunk, head)
  file.set(png.subarray(head), head + chunk.length)
  return file
}
