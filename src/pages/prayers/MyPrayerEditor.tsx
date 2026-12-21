import { useState } from 'react'
import { Button, Card, CardTitle, Notice, TextArea } from '../../components/ui'
import { useAuth } from '../../auth/AuthProvider'
import { PRAYER_MAX, useDeletePrayer, useSavePrayer, type Prayer } from '../../lib/prayers'
import { errorMessage } from '../../lib/supabase'

/** 이번 주(또는 고른 주) 내 기도제목 — 보기 / 쓰기 / 수정 / 삭제 */
export function MyPrayerEditor({ week, mine, canWrite }: { week: string; mine: Prayer | undefined; canWrite: boolean }) {
  const { profile } = useAuth()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const save = useSavePrayer(profile?.id)
  const remove = useDeletePrayer()

  const showForm = canWrite && (!mine || editing)

  function startEdit() {
    setDraft(mine?.content ?? '')
    setEditing(true)
  }

  async function onSave() {
    if (!draft.trim()) return
    await save.mutateAsync({ week, content: draft })
    setEditing(false)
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
            {canWrite && (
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
