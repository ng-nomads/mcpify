/** The form of a step with text boxes: the boxes, their checks and the Next button. */
import { checkField as checkValue, fill, makeScope } from './engine/index.js';
import { element } from './dom.js';

/** Checks one text box. Gives true, or shows the error on the box and gives false. */
function checkBox({ field, input, error }, data, answers) {
  const value = input.value.trim();
  const result = checkValue(data, field, value, answers);
  const ok = result === true;
  error.textContent = ok ? '' : result;
  input.setAttribute('aria-invalid', String(!ok));
  return ok;
}

/** One text box with its label and error line. The value is the old answer, else the default of the field. */
function textBox(step, field, index, data, answers) {
  const errorId = `${step.id}-error-${index}`;
  const value = answers[field.key] ?? fill(field.value ?? '', makeScope(data, answers));
  const input = element('input', { type: 'text', value, placeholder: field.placeholder ?? '', spellcheck: false, autocomplete: 'off' });
  input.setAttribute('aria-describedby', errorId);
  const error = element('span', { className: 'error', id: errorId });
  return { field, input, error, node: element('label', { className: 'field' }, [element('span', { textContent: field.label }), input, error]) };
}

/** The form. When all boxes pass, `onDone` gets the values ({ key: value }); else the first wrong box gets the focus. */
export function fieldsForm(step, data, answers, onDone) {
  const boxes = step.fields.map((field, index) => textBox(step, field, index, data, answers));
  const label = step.fields.every((field) => field.optional) ? 'Next (or skip)' : 'Next';
  const next = element('button', { type: 'submit', className: 'btn btn-primary', textContent: label });
  const form = element('form', { className: 'fields', noValidate: true }, [...boxes.map((box) => box.node), element('div', { className: 'row' }, next)]);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const invalid = boxes.filter((box) => !checkBox(box, data, answers));
    if (invalid.length) { invalid[0].input.focus(); return; }
    onDone(Object.fromEntries(boxes.map(({ field, input }) => [field.key, input.value.trim()])));
  });
  return form;
}
