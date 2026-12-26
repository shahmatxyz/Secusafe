import { Link } from 'react-router-dom'
import { ArrowLeft, Compass } from 'lucide-react'
import { EmptyState } from '../components/ui/EmptyState'
import { Panel } from '../components/ui/Panel'

export function NotFoundPage() {
  return (
    <Panel>
      <EmptyState icon={Compass} title="Страница не найдена" description="Проверьте адрес или вернитесь в рабочее пространство TRACE Lite." action={<Link to="/" className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-accent bg-accent px-4 py-2 text-sm font-semibold text-[#082B27] hover:bg-[var(--accent-hover)]"><ArrowLeft size={15} /> На обзор</Link>} />
    </Panel>
  )
}
