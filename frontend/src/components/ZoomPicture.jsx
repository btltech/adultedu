import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { ZoomIn, ZoomOut } from 'lucide-react'

/** A picture on a white card. On a phone, tapping it or the button enlarges it, and it scrolls sideways, so small labels can be read. */
export default function ZoomPicture({ src, alt, width, height, lazy = false, maxHeight = 'sm:max-h-96' }) {
    const [enlarged, setEnlarged] = useState(false)
    const frame = useRef(null)

    // Tapping the picture enlarges the part that was tapped. The button does the same job for keyboards.
    const zoomAt = (event) => {
        const box = event.currentTarget.getBoundingClientRect()
        const across = box.width ? (event.clientX - box.left) / box.width : 0
        flushSync(() => setEnlarged(!enlarged))
        if (!enlarged && frame.current) frame.current.scrollLeft = across * frame.current.scrollWidth - frame.current.clientWidth / 2
    }

    const Icon = enlarged ? ZoomOut : ZoomIn
    return (
        <div className="w-full">
            <div ref={frame} className="overflow-x-auto" tabIndex={enlarged ? 0 : undefined} role={enlarged ? 'group' : undefined} aria-label={enlarged ? 'Enlarged picture, scroll sideways to see all of it' : undefined}>
                <img
                    src={src}
                    alt={alt}
                    width={width}
                    height={height}
                    loading={lazy ? 'lazy' : undefined}
                    onClick={zoomAt}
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
