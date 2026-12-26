/**
 * The flow page: one question at a time, then the commands. The trail above lets the user go back to any answer.
 * The questions, agents and commands come from the files in data/ (see CONTRIBUTING.md).
 */
import { loadFlowData, stepText, visibleSteps } from './engine/index.js';
import { element } from './dom.js';
import { fieldsForm } from './fields-view.js';
import { resultView } from './result-view.js';

const stage = document.getElementById('stage');
const trail = document.getElementById('trail');
let answers = {};
let answeredIds = [];
let isFirstRender = true;
let data;

/** A step text (question, hint, summary) for the current answers. See engine/template.js. */
const resolve = (spec, defaultKey) => stepText(data, answers, spec, defaultKey);
const nextStep = () => visibleSteps(data, answers).find((step) => !answeredIds.includes(step.id));
const findStep = (id) => data.questions.steps.find((step) => step.id === id);

/** Shows a new screen with a short rise, and moves the focus to its heading (not on the first load). */
function show(content) {
  stage.replaceChildren(...content.filter(Boolean));
  stage.classList.remove('enter');
  void stage.offsetWidth;
  stage.classList.add('enter');
  if (!isFirstRender) stage.querySelector('h2').focus();
  isFirstRender = false;
  drawTrail();
}

/** Goes back to an answer. The answers of that step and the later steps go, so no old value stays. */
function goBack(index) {
  for (const id of answeredIds.slice(index)) {
    const step = findStep(id);
    for (const key of step.fields ? step.fields.map((field) => field.key) : [id]) delete answers[key];
  }
  answeredIds = answeredIds.slice(0, index);
  render();
}

function drawTrail() {
  const items = answeredIds.map((id, index) => {
    const step = findStep(id);
    const summary = resolve(step.summary, step.id);
    const label = `Change your answer to "${resolve(step.question)}": ${summary}`;
    const button = element('button', { type: 'button', className: 'chip', textContent: summary, ariaLabel: label });
    button.addEventListener('click', () => goBack(index));
    return element('li', {}, button);
  });
  trail.replaceChildren(...items);
  trail.hidden = items.length === 0;
}

function answer(step) {
  answeredIds.push(step.id);
  render();
}

function heading(step) {
  return [
    element('p', { className: 'count', textContent: `Question ${answeredIds.length + 1}` }),
    element('h2', { tabIndex: -1, id: 'question', textContent: resolve(step.question) }),
  ];
}

/** The help line under a question, when the step has one. */
const helpText = (step) => step.help && element('p', { className: 'help', textContent: resolve(step.help) });

function choiceStep(step) {
  const options = step.options.map((option) => {
    const button = element('button', { type: 'button', className: 'option' }, [
      element('strong', { textContent: option.label }),
      element('span', { textContent: resolve(option.hint) }),
    ]);
    button.addEventListener('click', () => { answers[step.id] = option.value; answer(step); });
    return button;
  });
  return [...heading(step), helpText(step), element('div', { className: 'options' }, options)];
}

/** One tick box of a pick step: the name, and the description with a source link when the item has them. */
function pickBox(item, isChecked) {
  const text = item.description && element('span', {}, [
    `${item.description} `,
    item.link && element('a', { href: item.link, target: '_blank', rel: 'noopener', textContent: 'Source' }),
  ]);
  return element('label', { className: 'option check' }, [
    element('input', { type: 'checkbox', value: item.id, checked: isChecked }),
    element('div', {}, [element('strong', { textContent: item.name }), text]),
  ]);
}

/** A step with tick boxes for the items of a data list (agents.json, companions.json). */
function pickStep(step) {
  const items = data[step.from];
  const chosen = answers[step.id] ?? (step.checked === 'all' ? items.map((item) => item.id) : []);
  const boxes = items.map((item) => pickBox(item, chosen.includes(item.id)));
  const next = element('button', { type: 'button', className: 'btn btn-primary', textContent: step.optional ? 'Next (or skip)' : 'Next' });
  const isShort = items.every((item) => !item.description);
  const group = element('div', { className: isShort ? 'options three' : 'options', role: 'group' }, boxes);
  group.setAttribute('aria-labelledby', 'question');
  const update = () => { next.disabled = !step.optional && !group.querySelector('input:checked'); };
  group.addEventListener('change', update);
  next.addEventListener('click', () => {
    answers[step.id] = [...group.querySelectorAll('input:checked')].map((input) => input.value);
    answer(step);
  });
  update();
  return [...heading(step), helpText(step), group, element('div', { className: 'row' }, next)];
}

/** A step with text boxes. The answers go in only when all boxes pass their checks. */
function fieldsStep(step) {
  const onDone = (values) => { Object.assign(answers, values); answer(step); };
  return [...heading(step), fieldsForm(step, data, answers, onDone)];
}

function render() {
  const step = nextStep();
  if (!step) return show(resultView(data, answers, () => { answers = {}; answeredIds = []; render(); }));
  show({ choice: choiceStep, pick: pickStep, fields: fieldsStep }[step.kind](step));
}

/** Reads one data file next to this page. */
async function readJson(file) {
  const response = await fetch(new URL(`./data/${file}`, import.meta.url));
  if (!response.ok) throw new Error(`${file}: ${response.status}`);
  return response.json();
}

try {
  data = await loadFlowData(readJson);
  render();
} catch (error) {
  stage.replaceChildren(element('p', { className: 'error', textContent: 'The questions did not load. Reload the page.' }));
  console.error(error);
}
