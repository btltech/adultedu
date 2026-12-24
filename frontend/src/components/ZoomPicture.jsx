import { useState } from 'react'
import { ZoomIn, ZoomOut } from 'lucide-react'

/** A picture on a white card. On a phone it can be enlarged and scrolled sideways, so small labels can be read. */
export default function ZoomPicture({ src, alt, width, height, lazy = false, maxHeight = 'sm:max-h-96' }) {
    const [enlarged, setEnlarged] = useState(false)
    const Icon = enlarged ? ZoomOut : ZoomIn
    return (
        <div className="w-full">
            <div className="overflow-x-auto" tabIndex={enlarged ? 0 : undefined} role={enlarged ? 'group' : undefined} aria-label={enlarged ? 'Enlarged picture, scroll sideways to see all of it' : undefined}>
                <img
                    src={src}
                    alt={alt}
                    width={width}
                    height={height}
                    loading={lazy ? 'lazy' : undefined}
                    className={`mx-auto h-auto object-contain ${enlarged ? 'w-[44rem] max-w-none sm:w-full sm:max-w-full' : 'w-full'} ${maxHeight}`}
                />
            </div>
            <button
                type="button"
                onClick={() => setEnlarged(!enlarged)}
                aria-pressed={enlarged}
                className="mx-auto mt-2 flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium text-slate-700 underline underline-offset-4 sm:hidden"
            >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {enlarged ? 'Fit picture to screen' : 'Enlarge picture'}
            </button>
        </div>
    )
}
