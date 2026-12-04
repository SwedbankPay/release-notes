// Finds the first syntax error in a JSON text and explains it in plain words, with the line and column where it can be
// fixed. JSON.parse says what is wrong but not always where (a trailing comma has no position), and its wording is
// written for developers. Free of Node-only code.

const QUOTE_LOOKALIKES = "'‘’“”«»";
const NUMBER = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;

class JsonProblem {
  constructor(at, reason) {
    this.at = at;
    this.reason = reason;
  }
}

function lineAndColumn(text, at) {
  const before = text.slice(0, at).split("\n");
  return { line: before.length, column: before.at(-1).length + 1 };
}

/**
 * Returns `{ line, column, reason }` for the first syntax error in `text`, or null if it is valid JSON. Line and
 * column are 1-based and point at the place to fix, for example the end of the line where a comma is missing.
 */
export function findJsonError(text) {
  let i = 0;
  const fail = (reason, at = i) => {
    throw new JsonProblem(at, reason);
  };
  const skipSpace = () => {
    while (i < text.length && " \t\n\r".includes(text[i])) i++;
  };
  const lineOf = at => lineAndColumn(text, at).line;
  const startsValue = c => c !== undefined && (`"{[-tfn${QUOTE_LOOKALIKES}`.includes(c) || (c >= "0" && c <= "9"));

  function unexpected(expected) {
    const c = text[i];
    if (c === undefined) fail(`the file ends too early, ${expected} is missing`);
    if (QUOTE_LOOKALIKES.includes(c)) fail(`use straight double quotes (") around names and text, not ${c}`);
    fail(`expected ${expected}, found ${JSON.stringify(c)}`);
  }

  function string() {
    const start = i++;
    while (i < text.length) {
      const c = text[i];
      if (c === '"') {
        i++;
        return;
      }
      if (c === "\n") break;
      if (c < " ") fail("text cannot contain tabs or other control characters, write \\t for a tab");
      if (c === "\\") {
        const next = text[i + 1];
        if (next === "u" && /^[0-9a-fA-F]{4}$/.test(text.slice(i + 2, i + 6))) i += 6;
        else if (next !== undefined && '"\\/bfnrt'.includes(next)) i += 2;
        else fail('a backslash must be followed by ", \\, /, b, f, n, r, t or u, write \\\\ for a backslash');
      } else i++;
    }
    fail("the text is missing its closing quotation mark", start);
  }

  function value() {
    skipSpace();
    const c = text[i];
    if (c === "{") return container("{", "}", "property");
    if (c === "[") return container("[", "]", "item");
    if (c === '"') return string();
    if (c === "-" || (c >= "0" && c <= "9")) {
      NUMBER.lastIndex = i;
      if (!NUMBER.test(text)) fail("this is not a valid number");
      i = NUMBER.lastIndex;
      return;
    }
    for (const word of ["true", "false", "null"]) {
      if (text.startsWith(word, i)) {
        i += word.length;
        return;
      }
    }
    unexpected("a value (text in double quotes, a number, true, false, null, a list or an object)");
  }

  function container(open, close, kind) {
    const start = i++;
    const what = open === "[" ? "list" : "object";
    const unclosed = `the ${what} that starts on line ${lineOf(start)} is not closed with ${close}`;
    skipSpace();
    if (text[i] === close) {
      i++;
      return;
    }
    for (;;) {
      skipSpace();
      if (text[i] === undefined) fail(unclosed);
      if (open === "{") {
        if (text[i] !== '"') unexpected("a property name in double quotes");
        string();
        skipSpace();
        if (text[i] !== ":") unexpected(`a colon (:) after the property name`);
        i++;
      }
      value();
      const end = i;
      skipSpace();
      const c = text[i];
      if (c === close) {
        i++;
        return;
      }
      if (c === ",") {
        const comma = i++;
        skipSpace();
        if (text[i] === close) fail(`remove the comma after the last ${kind}`, comma);
        continue;
      }
      if (c === undefined) fail(unclosed);
      if (startsValue(c)) fail(`a comma is missing after this ${kind}`, end);
      if (c === "]" || c === "}") fail(`${unclosed}, or there is one ${c} too many`);
      unexpected(`a comma or ${close}`);
    }
  }

  try {
    if (text.charCodeAt(0) === 0xfeff)
      fail("the file starts with an invisible byte order mark, save it as UTF-8 without BOM");
    value();
    skipSpace();
    if (i < text.length) fail("there is more after the end of the JSON, possibly one } or ] too many");
    return null;
  } catch (error) {
    if (!(error instanceof JsonProblem)) throw error;
    return { ...lineAndColumn(text, error.at), reason: error.reason };
  }
}

/** The line with the error and the one before it, with a caret under the column. */
export function excerpt(text, { line, column }) {
  const lines = text.split("\n");
  const width = String(line).length;
  const show = n => `${n === line ? ">" : " "} ${String(n).padStart(width)} | ${lines[n - 1].replace(/\r$/, "")}`;
  return [
    ...(line > 1 ? [show(line - 1)] : []),
    show(line),
    `  ${" ".repeat(width)} | ${" ".repeat(column - 1)}^`
  ].join("\n");
}
