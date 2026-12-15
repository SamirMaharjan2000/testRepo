import { calculateFromForm, type Frequency, type InterestType, type TimeUnit } from '../calc/interest';
import { formatNumber } from '../calc/format';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function field(label: string, control: HTMLElement): HTMLLabelElement {
  const lab = el('label', 'field', label);
  lab.appendChild(control);
  return lab;
}

function select(name: string, options: [string, string][]): HTMLSelectElement {
  const s = el('select');
  s.name = name;
  for (const [value, text] of options) {
    const o = el('option', undefined, text);
    o.value = value;
    s.appendChild(o);
  }
  return s;
}

function numberInput(name: string, placeholder: string): HTMLInputElement {
  const i = el('input');
  i.type = 'number';
  i.step = 'any';
  i.min = '0';
  i.name = name;
  i.placeholder = placeholder;
  return i;
}

export function mountInterestPage(root: HTMLElement, onBack: () => void): void {
  root.textContent = '';
  const card = el('div', 'calculator interest-page');
  const back = el('button', 'interest-link back', '← Calculator');
  back.type = 'button';
  back.title = 'Back to the calculator';
  back.addEventListener('click', onBack);

  const principal = numberInput('principal', 'e.g. 10000');
  const rate = numberInput('rate', 'e.g. 5');
  const time = numberInput('time', 'e.g. 2');
  const unit = select('unit', [['years', 'Years'], ['months', 'Months']]);
  const type = select('type', [['simple', 'Simple'], ['compound', 'Compound']]);
  const freq = select('frequency', [
    ['daily', 'Daily'], ['monthly', 'Monthly'], ['quarterly', 'Quarterly'],
    ['half-yearly', 'Half-yearly'], ['annually', 'Annually'],
  ]);
  freq.value = 'annually';
  const freqField = field('Compounding frequency', freq);

  const result = el('div', 'interest-result');
  result.setAttribute('aria-live', 'polite');
  const msg = el('div', 'interest-error');
  const interestOut = el('strong', undefined, '—');
  const totalOut = el('strong', undefined, '—');
  const row = (label: string, v: HTMLElement) => {
    const r = el('div', 'result-row');
    r.append(el('span', undefined, label), v);
    return r;
  };
  result.append(row('Total Interest', interestOut), row('Total Amount', totalOut));

  const render = () => {
    freqField.hidden = type.value !== 'compound';
    const num = (i: HTMLInputElement) => (i.value.trim() === '' ? NaN : Number(i.value));
    const r = calculateFromForm({
      principal: num(principal),
      ratePercent: num(rate),
      time: num(time),
      unit: unit.value as TimeUnit,
      type: type.value as InterestType,
      frequency: freq.value as Frequency,
    });
    if (!r.ok) {
      interestOut.textContent = totalOut.textContent = '—';
      msg.textContent = principal.value || rate.value || time.value ? r.error : '';
      return;
    }
    msg.textContent = '';
    interestOut.textContent = formatNumber(r.value.interest);
    totalOut.textContent = formatNumber(r.value.total);
  };
  card.append(
    back,
    el('h1', 'page-title', 'Interest Calculator'),
    field('Principal Amount', principal),
    field('Annual Interest Rate (%)', rate),
    field('Time Period', time),
    field('Time Unit', unit),
    field('Interest Type', type),
    freqField,
    msg,
    result,
  );
  card.addEventListener('input', render);
  card.addEventListener('change', render);
  root.appendChild(card);
  render();
}
