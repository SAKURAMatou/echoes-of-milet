const EXTENSION = /\.(jpe?g|png|webp|heic|heif|avif|gif)$/i

/** 太长时省略中间；截图、相机照片往往只有末尾不同，首尾都要留着。报错时用它，扩展名看得到 */
export function shortName(name: string, max = 28) {
  const chars = [...name]
  if (chars.length <= max) return name
  const tail = Math.floor((max - 1) * 0.4)
  return `${chars.slice(0, max - 1 - tail).join('')}…${chars.slice(-tail).join('')}`
}

/** 列表里显示的照片名称，不带扩展名 */
export const fileLabel = (name: string) => shortName(name.replace(EXTENSION, ''), 20)
