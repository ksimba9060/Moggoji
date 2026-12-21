import { useSignedUrls, type Photo } from '../../lib/photos'

/** 썸네일 3열 그리드 */
export function PhotoGrid({ photos, onOpen, cols = 3 }: { photos: Photo[]; onOpen: (index: number) => void; cols?: 3 | 4 }) {
  const signed = useSignedUrls(photos.map((p) => p.thumb_path ?? p.storage_path))

  return (
    <ul className={`grid gap-1 ${cols === 4 ? 'grid-cols-4' : 'grid-cols-3'} sm:grid-cols-4`}>
      {photos.map((p, i) => {
        const url = signed.data?.[p.thumb_path ?? p.storage_path]
        return (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => onOpen(i)}
              className="block aspect-square w-full overflow-hidden rounded-lg bg-navy/5"
              aria-label="사진 크게 보기"
            >
              {url && <img src={url} alt={p.caption ?? ''} loading="lazy" className="size-full object-cover" />}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
