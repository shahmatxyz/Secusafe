import { useRef, useState, type DragEvent } from 'react'
import { UploadCloud } from 'lucide-react'

type Props = {
  accept?: string
  maxSizeMB?: number
  onFile: (file: File) => void
  disabled?: boolean
}

// Стиль и поведение dropzone по мотивам компонентов с 21st.dev (Tailwind + lucide).
export function FileDropzone({ accept = '.csv', maxSizeMB = 10, onFile, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handle = (file: File | undefined) => {
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setError('Нужен файл в формате CSV.')
      return
    }
    if (file.size > maxSizeMB * 1024 * 1024) {
      setError(`Файл больше ${maxSizeMB} МБ.`)
      return
    }
    setError(null)
    onFile(file)
  }

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(false)
    if (!disabled) handle(e.dataTransfer.files[0])
  }

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        aria-disabled={disabled}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !disabled) inputRef.current?.click()
        }}
        onDragOver={(e) => {
          e.preventDefault()
          if (!disabled) setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={[
          'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition',
          dragging ? 'border-teal bg-ocean/60' : 'border-cobalt/60 bg-navy/60 hover:border-azure',
          disabled ? 'cursor-not-allowed opacity-50' : '',
        ].join(' ')}
      >
        <UploadCloud className="h-8 w-8 text-amber" aria-hidden />
        <p className="text-sm font-medium text-white">Перетащите CSV-файл сюда или нажмите, чтобы выбрать</p>
        <p className="text-xs text-fog">Колонки: transaction_id, timestamp, sender_account, receiver_account, amount, channel, city, sender_account_age_days</p>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          handle(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      {error && <p className="mt-2 text-sm text-sunrise">{error}</p>}
    </div>
  )
}
