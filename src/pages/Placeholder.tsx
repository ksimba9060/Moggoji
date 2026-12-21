import { Card, Empty, PageTitle, type Accent } from '../components/ui'

type Props = { title: string; accent?: Accent; desc?: string }

/** 아직 열리지 않은 화면 */
export default function Placeholder({ title, accent = 'coral', desc }: Props) {
  return (
    <>
      <PageTitle>{title}</PageTitle>
      <Card>
        <Empty color={accent} title="곧 열려요">
          {desc}
        </Empty>
      </Card>
    </>
  )
}
