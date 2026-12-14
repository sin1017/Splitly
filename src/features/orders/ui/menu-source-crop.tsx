import { useEffect, useState } from 'react'
import { ImagePreview } from '@/components/image-preview'
import type { MenuDraft } from '../model/parse-menu'
/** Generated locally; only mounted while an item is expanded. */
export function MenuSourceCrop({ photo, box }: { photo: Blob; box: NonNullable<MenuDraft['sourceBox']> }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    let active = true
    async function draw() {
      if (typeof createImageBitmap !== 'function') return
      const image = await createImageBitmap(photo)
      try {
        const x = Math.max(0, box.x0 - 8),
          y = Math.max(0, box.y0 - 8)
        const width = Math.min(image.width - x, box.x1 - x + 8),
          height = Math.min(image.height - y, box.y1 - y + 8)
        if (width <= 0 || height <= 0) return
        const canvas = document.createElement('canvas'),
          scale = Math.min(3, 800 / width)
        canvas.width = Math.ceil(width * scale)
        canvas.height = Math.ceil(height * scale)
        const context = canvas.getContext('2d')
        if (!context) return
        context.drawImage(image, x, y, width, height, 0, 0, canvas.width, canvas.height)
        if (active) setSrc(canvas.toDataURL('image/png'))
      } finally {
        image.close()
      }
    }
    void draw().catch(() => {
      /* The full original remains available above if cropping is unsupported. */
    })
    return () => {
      active = false
    }
  }, [photo, box])
  return src ? (
    <div className="space-y-1">
      <p className="muted-note">對應菜單原圖（可放大）</p>
      <ImagePreview
        src={src}
        alt="此品項的菜單原文"
        className="max-h-32 w-full rounded-lg border border-border object-contain"
      />
    </div>
  ) : null
}
