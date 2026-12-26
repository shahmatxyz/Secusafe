import { useRef, useState, type DragEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { FileSpreadsheet, FlaskConical, UploadCloud } from 'lucide-react'
import { useAnalysis } from '../../context/AnalysisContext'
import { Button } from './Button'

export function FileDropzone() {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragActive, setDragActive] = useState(false)
  const { uploadCsv, enterDemo, busy, error } = useAnalysis()
  const navigate = useNavigate()

  const chooseFile = (file?: File) => {
    if (file) void uploadCsv(file)
  }

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragActive(false)
    chooseFile(event.dataTransfer.files[0])
  }

  const openDemo = async () => {
    await enterDemo()
    navigate('/')
  }

  return (
    <div>
      <div
        className={`rounded-xl border border-dashed px-6 py-8 text-center transition-colors ${
          dragActive ? 'border-accent bg-accent/10' : 'border-line bg-canvas/40'
        }`}
        onDragEnter={(event) => {
          event.preventDefault()
          setDragActive(true)
        }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragActive(false)
        }}
        onDrop={onDrop}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          aria-label="Выбор CSV-файла"
          onChange={(event) => {
            chooseFile(event.target.files?.[0])
            event.target.value = ''
          }}
        />
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-accent/25 bg-accent/10 text-accent">
          <UploadCloud size={23} aria-hidden="true" />
        </div>
        <p className="text-sm font-semibold text-primary">Перетащите CSV сюда</p>
        <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-muted">
          Или выберите файл на устройстве. Проверка колонок и данных выполняется сервером.
        </p>
        <Button
          variant="primary"
          className="mt-5"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
        >
          <FileSpreadsheet size={16} aria-hidden="true" />
          {busy ? 'Отправка файла…' : 'Выбрать CSV'}
        </Button>
        <p className="mt-3 text-[11px] text-muted">Поддерживается формат CSV</p>
      </div>

      {error && (
        <div role="alert" className="mt-3 rounded-lg border border-risk-medium/30 bg-risk-medium/10 px-3 py-2.5 text-xs leading-5 text-risk-medium">
          {error}
        </div>
      )}

      <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-[0.16em] text-muted">
        <span className="h-px flex-1 bg-line" />
        или
        <span className="h-px flex-1 bg-line" />
      </div>
      <Button variant="secondary" className="w-full" disabled={busy} onClick={() => void openDemo()}>
        <FlaskConical size={16} aria-hidden="true" />
        Открыть демонстрационный режим
      </Button>
      <p className="mt-3 text-center text-[11px] leading-5 text-muted">
        Демо использует только небольшой вымышленный тестовый набор.
      </p>
    </div>
  )
}
