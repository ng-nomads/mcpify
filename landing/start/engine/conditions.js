/**
 * Conditions in the data files, such as `when`.
 * A condition is an object. All its keys must match the answers:
 * - "role": "library"      the answer is this value
 * - "ship": ["own", "repo"] the answer is one of these values
 * - "url": true / false    the answer is filled / empty
 * - "agents": "vibe"       for a list answer: the list has this value
 * - "any": [ {...}, {...} ] one of these conditions matches (OR)
 * - "not": { ... }          this condition does not match
 * No condition (undefined) always matches.
 */

/** True when the answers match the condition. */
export function matches(condition, answers) {
  if (!condition) return true;
  return Object.entries(condition).every(([key, expected]) => matchesKey(key, expected, answers));
}

function matchesKey(key, expected, answers) {
  if (key === 'any') return expected.some((condition) => matches(condition, answers));
  if (key === 'not') return !matches(expected, answers);
  return matchesValue(answers[key], expected);
}

function matchesValue(value, expected) {
  if (expected === true) return isFilled(value);
  if (expected === false) return !isFilled(value);
  if (Array.isArray(value)) return [].concat(expected).some((item) => value.includes(item));
  if (Array.isArray(expected)) return expected.includes(value);
  return value === expected;
}

/** An answer is filled when it is not missing, not an empty text and not an empty list. */
function isFilled(value) {
  if (Array.isArray(value)) return value.length > 0;
  return value !== undefined && value !== null && value !== '';
}
