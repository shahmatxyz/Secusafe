function reasonBlock(container, title, text) {
  const section = document.createElement('details')
  const summary = document.createElement('summary')
  summary.textContent = title
  const description = document.createElement('p')
  description.textContent = text
  section.append(summary, description)
  container.append(section)
  return section
}

function duration(minutes) {
  const n = Math.round(minutes*60)
  if (!n) return '0 с'
  return [Math.floor(n/3600)+' ч',Math.floor(n%3600/60)+' мин',n%60+' с']
    .filter(part=>!part.startsWith('0 ')).join(' ')
}

function reasonContext(reason,row) {
  const [, ,from,to,amount] = row
  const [a,b,c,d,e] = reason.facts
  const money = value=>Number(value).toLocaleString('ru-RU')+' ₸'
  switch(reason.code) {
    case 'f01': {
      const [ratio,count,enough,threshold,,relative] = reason.facts
      if (enough && relative > 0) return 'Сумма существенно выше доступной истории отправителя: перевод на '+money(amount)+' примерно в '+ratio.toLocaleString('ru-RU',{maximumFractionDigits:1})+' раза больше медианы других операций этого отправителя. Для сравнения доступно '+count+' операций в файле.'
      if (!enough) return 'Крупная сумма: перевод на '+money(amount)+'. В файле всего '+count+' других операций отправителя — этого недостаточно для надёжного сравнения с обычным поведением.'
      return 'Крупная сумма: перевод на '+money(amount)+'. Она превышает порог '+money(threshold)+'. Сравнение с доступной историей отправителя не выявило превышения.'
    }
    case 'f02': return 'Перевод сделан в '+a+'. Ночное окно — с 00:00 до 04:59.'
    case 'f03': return 'От первой до последней отправки прошло '+duration(b)+'. Всего переводов — '+a+'.'
    case 'f04': return 'На момент перевода возраст счёта '+a+' составлял '+b+' дн.'
    case 'f05': return 'На счёт '+a+' поступило '+money(b)+'. Через '+duration(d)+' после последнего поступления с него отправили '+money(c)+'.'
    case 'f06': return 'За '+duration(b)+' на счёт '+to+' поступили деньги от '+a+' разных отправителей.'
    case 'f07': return 'До порога '+money(a)+' не хватило '+money(a-amount)+'.'+(b>1?' Похожих переводов за сутки — '+b+'.':'')
    case 'f08': return 'На счёте '+a+' совпали канал ('+d+') и секунда минуты ('+e+') у '+b+' из '+c+' операций.'
    case 'f09': return 'На счёт '+to+' поступило по '+money(b)+' от '+a+' разных отправителей.'
    case 'f10': return 'За '+duration(b)+' со счёта '+from+' отправили деньги на '+a+' разных счетов.'
    case 'f11': return 'Через '+a+' прошли '+b+' из '+c+' операций серии.'
    case 'f12': return 'В цепочке '+a+' переводов. От первого до последнего прошло '+duration(b)+'.'
    case 'f13': return 'Сумма снижалась на каждом шаге — с '+money(a)+' до '+money(b)+'.'
    case 'f14': return 'Деньги вернулись на исходный счёт через '+duration(b)+'. Переводов по пути — '+a+'.'
    case 'f15': return 'После поступления '+money(a)+' отправили '+money(c)+' на '+b+' разных счетов.'
    case 'f16': return 'За '+duration(c)+' на счёт '+to+' поступило '+money(b)+' от '+a+' отправителей.'
    case 'f17': return 'За период файла на счёт '+to+' поступило '+money(a)+', а списано '+money(b)+'.'
    case 'f18': return 'В файле найдено '+a+' переводов со счёта '+from+' на '+to+'.'
    case 'f19': return 'Между переводами из разных городов ('+a+' → '+b+') прошло '+duration(c)+'.'
    case 'f20': return 'Города связанных переводов — '+reason.facts.join(', ')+'.'
    case 'f21': return 'Через банкомат прошло '+money(amount)+(a?' в конце цепочки.':' после транзитного перевода.')
    case 'f22': return 'В файле у '+from+' всего '+a+' исходящих операций, включая перевод на '+money(amount)+'.'
    case 'f23': return 'Со счёта '+from+' пришло '+a+' из '+b+' поступлений на '+to+'.'
    case 'f24': return 'В '+b+' по общему счёту прошла ещё одна операция — '+a+'.'
  }
}

function renderReasons(container,row,analysis,accountRows) {
  container.replaceChildren()
  if (accountRows) {
    const ties = accountRows.filter(r=>r[8]===row[8])
    const section = reasonBlock(container,'Почему оценка счёта — '+row[8]+'?',
      'Оценка счёта равна максимальному риск-скору среди связанных операций. Всего операций — '+accountRows.length+'. Максимум — '+row[8]+'. '+(ties.length>1?'Такой балл получили '+ties.length+' операций. ':'')+'Ниже приведены причины для '+row[0]+'.')
    for (const r of ties) {
      const link = document.createElement('a')
      link.textContent = 'Открыть операцию '+r[0]
      link.href = 'transactions.html?selected='+encodeURIComponent(r[0])
      section.append(link)
    }
  }
  for (const reason of analysis?.reasons || []) {
    if (!reason.code) continue
    reasonBlock(container,reason.label,reasonContext(reason,row))
  }
  if (!accountRows && !analysis?.reasons?.length) container.textContent = 'Правила не выявили признаков риска.'
}

export {renderReasons, reasonContext}
