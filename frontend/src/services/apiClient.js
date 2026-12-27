export async function postJson(path, data) {
  const response = await fetch(path, {
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify(data)
  })
  if (response.status === 413) throw Error('Слишком большой файл для анализа. Уменьшите объём данных.')
  if (!response.headers.get('content-type')?.includes('application/json')) throw Error('Сервис анализа временно недоступен.')
  const result = await response.json()
  if (!response.ok) throw Error(result.error || 'Не удалось обработать данные.')
  return result
}
