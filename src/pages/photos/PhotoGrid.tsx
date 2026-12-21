import { Icon } from '../../components/Icon'
import { useSignedUrls, type Photo } from '../../lib/photos'

/** 사진 추가 칸 (점선 + 아이콘) */
export function AddPhotoTile({ onClick, label = '사진 추가' }: { onClick: () => void; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-coral/40 bg-white/70 text-coral transition hover:bg-white active:scale-[0.98]"
    >
      <Icon name="plus" className="size-7 stroke-[2.4]" />
      <span className="text-[11px] font-semibold">{label}</span>
    </button>
  )
}

/** 썸네일 그리드 — onAdd를 주면 맨 앞에 사진 추가 칸이 생겨요 */
export function PhotoGrid({ photos, onOpen, onAdd, cols = 3 }: { photos: Photo[]; onOpen: (index: number) => void; onAdd?: () => void; cols?: 3 | 4 }) {
  const signed = useSignedUrls(photos.map((p) => p.thumb_path ?? p.storage_path))

  return (
    <ul className={`grid gap-1 ${cols === 4 ? 'grid-cols-4' : 'grid-cols-3'} sm:grid-cols-4`}>
      {onAdd && (
        <li>
          <AddPhotoTile onClick={onAdd} />
        </li>
      )}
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
