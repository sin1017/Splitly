export interface MenuPhoto {
  original: Blob
  stored: File
  name: string
}
const limit = 500 * 1024
async function blob(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (value) => (value ? resolve(value) : reject(new Error('無法處理這張照片'))),
      'image/jpeg',
      quality,
    ),
  )
}
export async function prepareMenuPhoto(file: File): Promise<MenuPhoto> {
  if (
    !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
    !file.size ||
    file.size > 15 * 1024 * 1024
  )
    throw new Error('請選擇 JPG、PNG 或 WebP，每張原始照片上限 15 MB')
  const url = URL.createObjectURL(file),
    image = new Image()
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve()
      image.onerror = () => reject(new Error('無法開啟照片，請改用 JPG、PNG 或 WebP'))
      image.src = url
    })
    const scale = Math.min(1, 2400 / Math.max(image.naturalWidth, image.naturalHeight)),
      canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('此瀏覽器無法處理照片')
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    // Keep the higher-quality image for recognition, then compress only the retained original menu.
    const original = await blob(canvas, 0.96)
    let stored = await blob(canvas, 0.88)
    for (const quality of [0.78, 0.65, 0.5]) {
      if (stored.size <= limit) break
      stored = await blob(canvas, quality)
    }
    while (stored.size > limit && Math.max(canvas.width, canvas.height) > 1000) {
      const smaller = document.createElement('canvas')
      smaller.width = Math.round(canvas.width * 0.8)
      smaller.height = Math.round(canvas.height * 0.8)
      const ctx = smaller.getContext('2d')
      if (!ctx) throw new Error('無法壓縮照片')
      ctx.drawImage(canvas, 0, 0, smaller.width, smaller.height)
      canvas.width = smaller.width
      canvas.height = smaller.height
      context.drawImage(smaller, 0, 0)
      stored = await blob(canvas, 0.78)
    }
    if (stored.size > limit) throw new Error('這張照片壓縮後仍過大，請裁切成單頁菜單再試')
    return {
      original,
      stored: new File([stored], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' }),
      name: file.name,
    }
  } finally {
    URL.revokeObjectURL(url)
  }
}
