import { useState } from 'react'
import { Minus, Plus, RotateCcw } from 'lucide-react'
import { Button } from './ui/button'
import { Modal } from './shared'
export function ImagePreview({
  src,
  alt,
  className = 'media-preview',
}: {
  src: string
  alt: string
  className?: string
}) {
  const [open, setOpen] = useState(false),
    [zoom, setZoom] = useState(1)
  const allowed =
    /^\/api\/photos\/[0-9a-f-]{36}$/.test(src) ||
    src === '/mock-menu.svg' ||
    src.startsWith('blob:') ||
    /^data:image\/(?:jpeg|png|webp);base64,/.test(src)
  if (!allowed) return <p className="muted-note">無法預覽此照片，請重新上傳菜單。</p>
  return (
    <>
      <button
        type="button"
        className="block w-full cursor-zoom-in rounded-lg focus-visible:outline-2 focus-visible:outline-primary"
        aria-label={`${alt}，放大預覽`}
        onClick={() => {
          setZoom(1)
          setOpen(true)
        }}
      >
        <img src={src} alt={alt} className={className} referrerPolicy="no-referrer" />
      </button>
      <Modal open={open} onOpenChange={setOpen} title="菜單照片預覽" description={alt} wide>
        <div className="flex flex-wrap items-center justify-center gap-2 pb-3">
          <Button
            variant="outline"
            size="icon"
            className="size-11"
            aria-label="縮小照片"
            disabled={zoom <= 1}
            onClick={() => setZoom((v) => Math.max(1, v - 0.5))}
          >
            <Minus />
          </Button>
          <span aria-live="polite" className="min-w-16 text-center text-sm">
            {Math.round(zoom * 100)}%
          </span>
          <Button
            variant="outline"
            size="icon"
            className="size-11"
            aria-label="放大照片"
            disabled={zoom >= 4}
            onClick={() => setZoom((v) => Math.min(4, v + 0.5))}
          >
            <Plus />
          </Button>
          <Button variant="ghost" onClick={() => setZoom(1)}>
            <RotateCcw />
            重設
          </Button>
        </div>
        <div className="max-h-[65dvh] overflow-auto overscroll-contain rounded-lg bg-muted">
          <img
            src={src}
            alt={`${alt}放大圖`}
            className="block h-auto max-w-none"
            style={{ width: `${zoom * 100}%` }}
            referrerPolicy="no-referrer"
          />
        </div>
      </Modal>
    </>
  )
}
