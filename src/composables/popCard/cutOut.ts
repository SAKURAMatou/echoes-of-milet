/** 把照片按遮罩抠出来 */
export function cutOut(image: HTMLCanvasElement, mask: HTMLCanvasElement) {
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  const context = canvas.getContext('2d')!
  context.imageSmoothingQuality = 'high'
  context.drawImage(mask, 0, 0, canvas.width, canvas.height)
  context.globalCompositeOperation = 'source-in'
  context.drawImage(image, 0, 0)
  return canvas
}
