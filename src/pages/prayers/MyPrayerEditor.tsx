import { useState } from 'react'
import { Button, Card, CardTitle, Notice, TextArea } from '../../components/ui'
import { useAuth } from '../../auth/AuthProvider'
import { PRAYER_MAX, canEditPrayer, useDeletePrayer, useSavePrayer, type Prayer } from '../../lib/prayers'
import { errorMessage } from '../../lib/supabase'

/**
 * 고른 주의 내 기도제목 — 보기 / 쓰기 / 수정 / 삭제
 *  - 새로 쓰기: 이번 주에만 (다음 주는 미리 못 씀)
 *  - 수정·삭제: 처음 쓴 뒤 7일 안에만
 */
export function MyPrayerEditor({ week, thisWeek, mine }: { week: string; thisWeek: string; mine: Prayer | undefined }) {
  const { profile } = useAuth()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const save = useSavePrayer(profile?.id)
  const remove = useDeletePrayer()

  const future = week > thisWeek
  const canWrite = week === thisWeek && !mine
  const canEdit = !!mine && canEditPrayer(mine)
  const showForm = canWrite || (canEdit && editing)

  function startEdit() {
    setDraft(mine?.content ?? '')
    setEditing(true)
  }

  async function onSave() {
    if (!draft.trim()) return
    await save.mutateAsync({ id: mine?.id, week, content: draft })
    setEditing(false)
  }

  if (future) {
    return (
      <Card className="border-2 border-mustard/50">
        <CardTitle accent="mustard">내 기도제목</CardTitle>
        <p className="text-sm text-navy/55">이 주가 되면 기도제목을 쓸 수 있어요.</p>
      </Card>
    )
  }
  if (!mine && !canWrite) return null

  return (
    <Card className="border-2 border-mustard/50">
      <CardTitle accent="mustard">내 기도제목</CardTitle>
      {showForm ? (
        <div className="flex flex-col gap-3">
          <TextArea
            value={draft}
            onChange={(e) => setDraft(e.target.value.slice(0, PRAYER_MAX))}
            placeholder="모두 함께 기도해줄 기도제목을 작성해주세요"
            className="placeholder:text-[clamp(12px,3.55vw,15px)] placeholder:tracking-tight"
            rows={4}
            autoFocus={editing}
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-navy/40">
              {draft.length}/{PRAYER_MAX}
            </span>
            <div className="flex gap-2">
              {editing && (
                <Button variant="soft" onClick={() => setEditing(false)}>
                  취소
                </Button>
              )}
              <Button onClick={() => void onSave()} disabled={save.isPending || !draft.trim()}>
                {save.isPending ? '저장 중…' : mine ? '수정하기' : '올리기'}
              </Button>
            </div>
          </div>
          {save.isError && <Notice>{errorMessage(save.error)}</Notice>}
        </div>
      ) : (
        mine && (
          <div className="flex flex-col gap-3">
            <p className="whitespace-pre-wrap break-words leading-relaxed">{mine.content}</p>
            {canEdit && (
              <div className="flex gap-2">
                <Button variant="soft" onClick={startEdit}>
                  수정
                </Button>
                <Button
                  variant="danger"
                  disabled={remove.isPending}
                  onClick={() => {
                    if (window.confirm('이 주의 기도제목을 지울까요?')) remove.mutate(mine.id)
                  }}
                >
                  삭제
                </Button>
              </div>
            )}
            {remove.isError && <Notice>{errorMessage(remove.error)}</Notice>}
          </div>
        )
      )}
    </Card>
  )
}
