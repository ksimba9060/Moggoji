import { Card, Empty, PageTitle, type Accent } from '../components/ui'

type Props = { title: string; accent?: Accent; stage: number; desc?: string; leader?: boolean }

/** 아직 만들지 않은 화면 자리 — 각 단계에서 실제 화면으로 바뀝니다. */
export default function Placeholder({ title, accent = 'coral', stage, desc, leader }: Props) {
  return (
    <>
      <PageTitle sub={leader ? '리더 전용 화면' : undefined}>{title}</PageTitle>
      <Card>
        <Empty color={accent} title={`${stage}단계에서 만들어요`}>
          {desc}
        </Empty>
      </Card>
    </>
  )
}
