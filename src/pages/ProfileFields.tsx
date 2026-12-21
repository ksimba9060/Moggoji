import { Field } from '../components/ui'

export type ProfileExtra = { job: string; hometown: string; faith: string }

/** 처음 등록·내 정보 수정에서 같이 쓰는 입력칸: 직업(학생은 전공) · 본가 · 신앙생활 이력 */
export function ProfileExtraFields({ value, onChange }: { value: ProfileExtra; onChange: (next: ProfileExtra) => void }) {
  const set = (k: keyof ProfileExtra) => (e: { target: { value: string } }) => onChange({ ...value, [k]: e.target.value })
  return (
    <>
      <Field label="직업" placeholder="예: 회사원 / 학생이면 전공 (예: 경영학과)" value={value.job} onChange={set('job')} maxLength={50} />
      <Field label="본가" placeholder="예: 대전" value={value.hometown} onChange={set('hometown')} maxLength={50} />
      <Field
        label="신앙생활 이력"
        placeholder="예: 모태신앙, 초신자"
        value={value.faith}
        onChange={set('faith')}
        maxLength={100}
        hint="직업·본가·신앙생활 이력은 리더만 볼 수 있어요."
      />
    </>
  )
}

/** 비어 있는 칸 안내 문구 (다 채웠으면 null) */
export function profileExtraError(v: ProfileExtra) {
  if (!v.job.trim()) return '직업(학생이면 전공)을 입력해 주세요.'
  if (!v.hometown.trim()) return '본가를 입력해 주세요.'
  if (!v.faith.trim()) return '신앙생활 이력을 입력해 주세요.'
  return null
}
