import { useNavigate } from 'react-router-dom'
import { Database, FlaskConical } from 'lucide-react'
import { useAnalysis } from '../context/AnalysisContext'
import { EmptyState } from './ui/EmptyState'
import { Button } from './ui/Button'
import { Panel } from './ui/Panel'

export function DataRequired({
  title = 'Данные анализа ещё не загружены',
  description = 'Откройте обзор, выберите CSV через API или включите отдельный демонстрационный режим.',
}: {
  title?: string
  description?: string
}) {
  const navigate = useNavigate()
  const { enterDemo, busy } = useAnalysis()
  const openDemo = async () => {
    await enterDemo()
    navigate('/')
  }

  return (
    <Panel className="overflow-hidden">
      <EmptyState
        icon={Database}
        title={title}
        description={description}
        action={
          <>
            <Button variant="primary" onClick={() => navigate('/')}>
              Перейти к загрузке
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => void openDemo()}>
              <FlaskConical size={16} /> Демонстрационный режим
            </Button>
          </>
        }
      />
    </Panel>
  )
}
