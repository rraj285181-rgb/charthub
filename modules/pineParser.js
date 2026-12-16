/**
 * Pine Script v4/v5/v6 Tokenizer & Recursive-Descent AST Parser
 * Supports indentation blocks, multi-line expressions, optional type annotations,
 * var/varip declarations, := reassignment, tuple destructuring, if/else expressions,
 * switch expressions, for/while loops, user-defined functions, and UDT type blocks.
 */

const KEYWORDS = new Set([
  'if', 'else', 'for', 'to', 'by', 'in', 'while', 'switch',
  'var', 'varip', 'and', 'or', 'not', 'break', 'continue', 'return',
  'import', 'export', 'type', 'method', 'true', 'false', 'na'
]);

const TYPE_KEYWORDS = new Set([
  'int', 'float', 'bool', 'string', 'color', 'line', 'box', 'label',
  'table', 'polyline', 'linefill', 'chart.point', 'series', 'simple', 'const', 'array', 'matrix', 'map'
]);

const CONTINUATION_OPS = new Set([
  '+', '-', '*', '/', '%', '=', ':=', '+=', '-=', '*=', '/=', '%=',
  '==', '!=', '<', '<=', '>', '>=', '?', ':', ',', 'and', 'or'
]);

export function tokenizePine(source) {
  const lines = String(source || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const tokens = [];
  const indentStack = [0];
  let parenDepth = 0;
  let lastSignificantTok = null;

  const pushTok = (type, value, line, col) => {
    const tok = { type, value, line, col };
    tokens.push(tok);
    if (type !== 'NEWLINE' && type !== 'INDENT' && type !== 'DEDENT') {
      lastSignificantTok = tok;
    }
  };

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const rawLine = lines[lineIdx];
    const lineNum = lineIdx + 1;

    // Measure leading indentation (tabs count as 4 spaces)
    let pos = 0;
    let indent = 0;
    while (pos < rawLine.length && (rawLine[pos] === ' ' || rawLine[pos] === '\t')) {
      indent += rawLine[pos] === '\t' ? 4 : 1;
      pos++;
    }

    // Skip blank or full-line comment lines
    if (pos >= rawLine.length || (rawLine[pos] === '/' && rawLine[pos + 1] === '/')) {
      continue;
    }

    // Check if this line continues an unclosed expression (inside parens/brackets or trailing op)
    const restTrimmed = rawLine.slice(pos).trim();
    const startsWithDot = restTrimmed.startsWith('.');
    const startsWithClose = restTrimmed.startsWith(')') || restTrimmed.startsWith(']');
    const prevWasContOp = lastSignificantTok && (
      (lastSignificantTok.type === 'OP' && CONTINUATION_OPS.has(lastSignificantTok.value)) ||
      (lastSignificantTok.type === 'KW' && CONTINUATION_OPS.has(lastSignificantTok.value))
    );

    const isContinuation = parenDepth > 0 || startsWithDot || startsWithClose || prevWasContOp;

    if (!isContinuation) {
      const topIndent = indentStack[indentStack.length - 1];
      if (indent > topIndent) {
        indentStack.push(indent);
        pushTok('INDENT', indent, lineNum, 1);
      } else if (indent < topIndent) {
        while (indentStack.length > 1 && indent < indentStack[indentStack.length - 1]) {
          indentStack.pop();
          pushTok('DEDENT', indent, lineNum, 1);
        }
      }
    }

    // Tokenize line characters
    while (pos < rawLine.length) {
      const ch = rawLine[pos];

      if (ch === ' ' || ch === '\t') {
        pos++;
        continue;
      }

      // Line comment
      if (ch === '/' && rawLine[pos + 1] === '/') {
        break;
      }

      // String literal
      if (ch === '"' || ch === "'") {
        const quote = ch;
        const startCol = pos + 1;
        pos++;
        let str = '';
        while (pos < rawLine.length && rawLine[pos] !== quote) {
          if (rawLine[pos] === '\\' && pos + 1 < rawLine.length) {
            const esc = rawLine[pos + 1];
            if (esc === 'n') str += '\n';
            else if (esc === 't') str += '\t';
            else if (esc === 'r') str += '\r';
            else str += esc;
            pos += 2;
          } else {
            str += rawLine[pos];
            pos++;
          }
        }
        if (pos < rawLine.length && rawLine[pos] === quote) pos++;
        pushTok('STRING', str, lineNum, startCol);
        continue;
      }

      // Hex color literal #RRGGBB or #RRGGBBAA
      if (ch === '#') {
        const startCol = pos + 1;
        const m = rawLine.slice(pos).match(/^#[0-9a-fA-F]{6,8}/);
        if (m) {
          pushTok('HEXCOLOR', m[0], lineNum, startCol);
          pos += m[0].length;
          continue;
        }
      }

      // Number literal (int, float, .5, 1e-4)
      if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(rawLine[pos + 1] || ''))) {
        const startCol = pos + 1;
        const m = rawLine.slice(pos).match(/^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/);
        if (m) {
          pushTok('NUMBER', parseFloat(m[0]), lineNum, startCol);
          pos += m[0].length;
          continue;
        }
      }

      // Identifier or keyword
      if (/[a-zA-Z_]/.test(ch)) {
        const startCol = pos + 1;
        let end = pos + 1;
        while (end < rawLine.length && /[a-zA-Z0-9_]/.test(rawLine[end])) end++;
        const word = rawLine.slice(pos, end);
        pos = end;
        if (word === 'true' || word === 'false') {
          pushTok('BOOL', word === 'true', lineNum, startCol);
        } else if (word === 'na') {
          pushTok('NA', null, lineNum, startCol);
        } else if (KEYWORDS.has(word)) {
          pushTok('KW', word, lineNum, startCol);
        } else {
          pushTok('IDENT', word, lineNum, startCol);
        }
        continue;
      }

      // Multi-char operators
      const two = rawLine.slice(pos, pos + 2);
      if (two === ':=' || two === '=>' || two === '==' || two === '!=' ||
          two === '<=' || two === '>=' || two === '+=' || two === '-=' ||
          two === '*=' || two === '/=' || two === '%=') {
        pushTok('OP', two, lineNum, pos + 1);
        pos += 2;
        continue;
      }

      // Single-char operators & punctuation
      if ('+-*/%=<>?:.,()[]'.includes(ch)) {
        if (ch === '(' || ch === '[') parenDepth++;
        else if ((ch === ')' || ch === ']') && parenDepth > 0) parenDepth--;
        pushTok('OP', ch, lineNum, pos + 1);
        pos++;
        continue;
      }

      // Unknown character: skip safely
      pos++;
    }

    if (parenDepth === 0) {
      // Only emit NEWLINE if the line didn't end with a continuation operator
      const endsWithCont = lastSignificantTok && (
        (lastSignificantTok.type === 'OP' && CONTINUATION_OPS.has(lastSignificantTok.value)) ||
        (lastSignificantTok.type === 'KW' && (lastSignificantTok.value === 'and' || lastSignificantTok.value === 'or'))
      );
      if (!endsWithCont) {
        pushTok('NEWLINE', '\n', lineNum, rawLine.length + 1);
      }
    }
  }

  // Close remaining indents at EOF
  while (indentStack.length > 1) {
    indentStack.pop();
    pushTok('DEDENT', 0, lines.length + 1, 1);
  }
  pushTok('EOF', null, lines.length + 1, 1);
  return tokens;
}

export function parsePine(source) {
  const tokens = tokenizePine(source);
  let idx = 0;
  let nextCallId = 1;
  const definedTypes = new Set();

  const peek = (offset = 0) => tokens[Math.min(idx + offset, tokens.length - 1)];
  const advance = () => tokens[idx++];
  const at = (type, value = undefined) => {
    const t = peek();
    return t.type === type && (value === undefined || t.value === value);
  };
  const match = (type, value = undefined) => {
    if (at(type, value)) return advance();
    return null;
  };
  const expect = (type, value = undefined, msg = '') => {
    const t = peek();
    if (t.type === type && (value === undefined || t.value === value)) return advance();
    throw new Error(msg || `Line ${t.line}: Expected ${value ?? type}, got '${t.value ?? t.type}'`);
  };
  const skipNewlines = () => {
    while (at('NEWLINE')) advance();
  };

  function parseProgram() {
    const body = [];
    skipNewlines();
    while (!at('EOF')) {
      if (at('DEDENT')) { advance(); continue; }
      body.push(parseStatement());
      skipNewlines();
    }
    return { type: 'Program', body };
  }

  function parseBlock() {
    skipNewlines();
    if (match('INDENT')) {
      const body = [];
      skipNewlines();
      while (!at('DEDENT') && !at('EOF')) {
        body.push(parseStatement());
        skipNewlines();
      }
      match('DEDENT');
      return { type: 'Block', body };
    }
    // Single-line statement block
    const stmt = parseStatement();
    return { type: 'Block', body: [stmt] };
  }

  function looksLikeTypePrefix() {
    // Check for optional qualifier + type annotation before an identifier/tuple declaration:
    // e.g. `float x = 1`, `series<float> x = ...`, `array<float> a = ...`, `float[] a = ...`, `Zone z = ...`
    let offset = 0;
    const t0 = peek(offset);
    if (t0.type !== 'IDENT') return null;
    if (!TYPE_KEYWORDS.has(t0.value) && !definedTypes.has(t0.value)) return null;

    offset++;
    if (peek(offset).type === 'IDENT' && (TYPE_KEYWORDS.has(peek(offset).value) || definedTypes.has(peek(offset).value))) {
      offset++;
    }
    // Handle `chart.point` dotted type
    if (peek(offset).type === 'OP' && peek(offset).value === '.' && peek(offset + 1).type === 'IDENT') {
      offset += 2;
    }
    // Handle generic <...>
    if (peek(offset).type === 'OP' && peek(offset).value === '<') {
      let depth = 1;
      offset++;
      while (offset < tokens.length && depth > 0) {
        const tk = peek(offset);
        if (tk.type === 'OP' && tk.value === '<') depth++;
        else if (tk.type === 'OP' && tk.value === '>') depth--;
        offset++;
      }
    }
    // Handle array suffix []
    if (peek(offset).type === 'OP' && peek(offset).value === '[' &&
        peek(offset + 1).type === 'OP' && peek(offset + 1).value === ']') {
      offset += 2;
    }
    const after = peek(offset);
    if (after.type === 'IDENT' || (after.type === 'OP' && after.value === '[')) {
      return offset;
    }
    return null;
  }

  function parseFuncHeader() {
    // Lookahead for `name(params) =>`
    if (peek(0).type !== 'IDENT' || peek(1).type !== 'OP' || peek(1).value !== '(') return null;
    let p = 2;
    let depth = 1;
    while (p < tokens.length && depth > 0) {
      const tk = peek(p);
      if (tk.type === 'OP' && tk.value === '(') depth++;
      else if (tk.type === 'OP' && tk.value === ')') depth--;
      else if (tk.type === 'EOF' || tk.type === 'NEWLINE') return null;
      p++;
    }
    if (peek(p).type === 'OP' && peek(p).value === '=>') {
      return true;
    }
    return null;
  }

  function parseFuncDef(isMethod = false) {
    const nameTok = expect('IDENT');
    expect('OP', '(');
    const params = [];
    while (!at('OP', ')') && !at('EOF')) {
      // Optional type annotation on param (e.g. `series float src`, `Zone this`, `float[] arr`, `int len = 14`)
      let pOffset = looksLikeTypePrefix();
      if (pOffset) {
        for (let k = 0; k < pOffset; k++) advance();
      } else if (peek(0).type === 'IDENT' && peek(1).type === 'IDENT') {
        advance(); // custom UDT type annotation on method param
      }
      const pName = expect('IDENT').value;
      let defaultExpr = null;
      if (match('OP', '=')) {
        defaultExpr = parseExpression();
      }
      params.push({ name: pName, defaultExpr });
      if (!match('OP', ',')) break;
    }
    expect('OP', ')');
    expect('OP', '=>');

    if (at('NEWLINE')) {
      const body = parseBlock();
      return { type: 'FuncDef', name: nameTok.value, params, body, isMethod };
    }
    const expr = parseExpression();
    match('NEWLINE');
    return {
      type: 'FuncDef',
      name: nameTok.value,
      params,
      body: { type: 'Block', body: [{ type: 'ExprStmt', expr }] },
      isMethod
    };
  }

  function parseStatement() {
    skipNewlines();
    const t = peek();

    // `export` modifier (strip and parse inner statement)
    if (at('KW', 'export')) {
      advance();
      return parseStatement();
    }

    // `import` statement
    if (at('KW', 'import')) {
      advance();
      const parts = [];
      while (!at('NEWLINE') && !at('EOF') && !at('DEDENT')) {
        parts.push(advance().value);
      }
      match('NEWLINE');
      return { type: 'ImportStmt', spec: parts.join(' '), line: t.line };
    }

    // `type Name` UDT declaration
    if (at('KW', 'type')) {
      advance();
      const typeName = expect('IDENT').value;
      definedTypes.add(typeName);
      const fields = [];
      skipNewlines();
      if (match('INDENT')) {
        skipNewlines();
        while (!at('DEDENT') && !at('EOF')) {
          const prefixLen = looksLikeTypePrefix();
          if (prefixLen) {
            for (let k = 0; k < prefixLen; k++) advance();
          }
          const fName = expect('IDENT').value;
          let defaultExpr = null;
          if (match('OP', '=')) {
            defaultExpr = parseExpression();
          }
          fields.push({ name: fName, defaultExpr });
          skipNewlines();
        }
        match('DEDENT');
      }
      return { type: 'TypeDef', name: typeName, fields };
    }

    // `method` function definition
    if (at('KW', 'method')) {
      advance();
      return parseFuncDef(true);
    }

    // `var` or `varip` declaration
    if (at('KW', 'var') || at('KW', 'varip')) {
      const qualifier = advance().value;
      const prefixLen = looksLikeTypePrefix();
      if (prefixLen) {
        for (let k = 0; k < prefixLen; k++) advance();
      }
      if (at('OP', '[')) {
        const names = parseTupleTarget();
        expect('OP', '=');
        const init = parseExpression();
        match('NEWLINE');
        return { type: 'VarDecl', qualifier, tuple: names, init };
      }
      const name = expect('IDENT').value;
      expect('OP', '=');
      const init = parseExpression();
      match('NEWLINE');
      return { type: 'VarDecl', qualifier, name, init };
    }

    // `if` statement
    if (at('KW', 'if')) {
      return parseIfNode(false);
    }

    // `switch` statement
    if (at('KW', 'switch')) {
      return parseSwitchNode();
    }

    // `for` loop (`for i = a to b [by s]` or `for [idx, val] in arr` or `for val in arr`)
    if (at('KW', 'for')) {
      advance();
      if (at('OP', '[')) {
        const tuple = parseTupleTarget();
        expect('KW', 'in');
        const iterable = parseExpression();
        const body = parseBlock();
        return { type: 'ForInStmt', indexName: tuple[0], itemName: tuple[1] || '_', iterable, body };
      }
      const varName = expect('IDENT').value;
      if (match('KW', 'in')) {
        const iterable = parseExpression();
        const body = parseBlock();
        return { type: 'ForInStmt', indexName: null, itemName: varName, iterable, body };
      }
      expect('OP', '=');
      const start = parseExpression();
      expect('KW', 'to');
      const end = parseExpression();
      let step = null;
      if (match('KW', 'by')) {
        step = parseExpression();
      }
      const body = parseBlock();
      return { type: 'ForRangeStmt', varName, start, end, step, body };
    }

    // `while` loop
    if (at('KW', 'while')) {
      advance();
      const test = parseExpression();
      const body = parseBlock();
      return { type: 'WhileStmt', test, body };
    }

    if (at('KW', 'break')) {
      advance();
      match('NEWLINE');
      return { type: 'BreakStmt' };
    }

    if (at('KW', 'continue')) {
      advance();
      match('NEWLINE');
      return { type: 'ContinueStmt' };
    }

    if (at('KW', 'return')) {
      advance();
      const expr = (!at('NEWLINE') && !at('EOF') && !at('DEDENT')) ? parseExpression() : null;
      match('NEWLINE');
      return { type: 'ReturnStmt', expr };
    }

    // User-defined function `foo(a, b) => ...`
    if (parseFuncHeader()) {
      return parseFuncDef();
    }

    // Tuple assignment `[a, b] = ...` or `[a, b] := ...`
    if (at('OP', '[')) {
      let saveIdx = idx;
      try {
        const names = parseTupleTarget();
        if (at('OP', '=') || at('OP', ':=')) {
          const op = advance().value;
          const expr = parseExpression();
          match('NEWLINE');
          return { type: 'TupleAssign', names, reassign: op === ':=', expr };
        }
      } catch {
        // Fall through if it wasn't a tuple assignment
      }
      idx = saveIdx;
    }

    // Optional typed variable declaration: `float x = ...`
    const typePrefixLen = looksLikeTypePrefix();
    if (typePrefixLen) {
      let saveIdx = idx;
      for (let k = 0; k < typePrefixLen; k++) advance();
      if (at('OP', '[')) {
        const names = parseTupleTarget();
        if (at('OP', '=') || at('OP', ':=')) {
          const op = advance().value;
          const expr = parseExpression();
          match('NEWLINE');
          return { type: 'TupleAssign', names, reassign: op === ':=', expr };
        }
      } else if (at('IDENT') && (peek(1).type === 'OP' && (peek(1).value === '=' || peek(1).value === ':='))) {
        const varName = advance().value;
        const op = advance().value;
        const expr = parseExpression();
        match('NEWLINE');
        return { type: 'AssignStmt', name: varName, reassign: op === ':=', expr };
      }
      idx = saveIdx;
    }

    // Simple assignment / reassignment / compound assignment: `x = ...`, `x := ...`, `x += ...`
    if (at('IDENT') && peek(1).type === 'OP' &&
        ['=', ':=', '+=', '-=', '*=', '/=', '%='].includes(peek(1).value)) {
      const varName = advance().value;
      const op = advance().value;
      const expr = parseExpression();
      match('NEWLINE');
      return { type: 'AssignStmt', name: varName, op, reassign: op === ':=', expr };
    }

    // Expression statement
    const expr = parseExpression();
    match('NEWLINE');
    return { type: 'ExprStmt', expr };
  }

  function parseTupleTarget() {
    expect('OP', '[');
    const names = [];
    while (!at('OP', ']') && !at('EOF')) {
      const prefixLen = looksLikeTypePrefix();
      if (prefixLen) {
        for (let k = 0; k < prefixLen; k++) advance();
      }
      names.push(expect('IDENT').value);
      if (!match('OP', ',')) break;
    }
    expect('OP', ']');
    return names;
  }

  function parseIfNode() {
    expect('KW', 'if');
    const test = parseExpression();
    const consequent = parseBlock();
    let alternate = null;
    skipNewlines();
    if (match('KW', 'else')) {
      if (at('KW', 'if')) {
        alternate = parseIfNode();
      } else {
        alternate = parseBlock();
      }
    }
    return { type: 'IfNode', test, consequent, alternate };
  }

  function parseSwitchNode() {
    expect('KW', 'switch');
    let discriminant = null;
    if (!at('NEWLINE')) {
      discriminant = parseExpression();
    }
    skipNewlines();
    const cases = [];
    if (match('INDENT')) {
      skipNewlines();
      while (!at('DEDENT') && !at('EOF')) {
        let tests = null;
        if (match('OP', '=>')) {
          // Default branch `=> body`
          tests = null;
        } else {
          tests = [parseExpression()];
          while (match('OP', ',')) {
            tests.push(parseExpression());
          }
          expect('OP', '=>');
        }
        let body;
        if (at('NEWLINE')) {
          body = parseBlock();
        } else {
          const expr = parseExpression();
          match('NEWLINE');
          body = { type: 'Block', body: [{ type: 'ExprStmt', expr }] };
        }
        cases.push({ tests, test: tests ? tests[0] : null, body });
        skipNewlines();
      }
      match('DEDENT');
    }
    return { type: 'SwitchNode', discriminant, cases };
  }

  function parseExpression() {
    if (at('KW', 'if')) return parseIfNode();
    if (at('KW', 'switch')) return parseSwitchNode();
    return parseTernary();
  }

  function parseTernary() {
    const cond = parseOr();
    if (match('OP', '?')) {
      const yes = parseExpression();
      expect('OP', ':');
      const no = parseExpression();
      return { type: 'TernaryExpr', cond, yes, no };
    }
    return cond;
  }

  function parseOr() {
    let left = parseAnd();
    while (match('KW', 'or')) {
      const right = parseAnd();
      left = { type: 'BinaryExpr', op: 'or', left, right };
    }
    return left;
  }

  function parseAnd() {
    let left = parseEquality();
    while (match('KW', 'and')) {
      const right = parseEquality();
      left = { type: 'BinaryExpr', op: 'and', left, right };
    }
    return left;
  }

  function parseEquality() {
    let left = parseComparison();
    while (at('OP', '==') || at('OP', '!=')) {
      const op = advance().value;
      const right = parseComparison();
      left = { type: 'BinaryExpr', op, left, right };
    }
    return left;
  }

  function parseComparison() {
    let left = parseAdditive();
    while (at('OP', '<') || at('OP', '<=') || at('OP', '>') || at('OP', '>=')) {
      const op = advance().value;
      const right = parseAdditive();
      left = { type: 'BinaryExpr', op, left, right };
    }
    return left;
  }

  function parseAdditive() {
    let left = parseMultiplicative();
    while (at('OP', '+') || at('OP', '-')) {
      const op = advance().value;
      const right = parseMultiplicative();
      left = { type: 'BinaryExpr', op, left, right };
    }
    return left;
  }

  function parseMultiplicative() {
    let left = parseUnary();
    while (at('OP', '*') || at('OP', '/') || at('OP', '%')) {
      const op = advance().value;
      const right = parseUnary();
      left = { type: 'BinaryExpr', op, left, right };
    }
    return left;
  }

  function parseUnary() {
    if (at('OP', '-') || at('OP', '+')) {
      const op = advance().value;
      return { type: 'UnaryExpr', op, arg: parseUnary() };
    }
    if (at('KW', 'not')) {
      advance();
      return { type: 'UnaryExpr', op: 'not', arg: parseUnary() };
    }
    return parsePostfix();
  }

  function parsePostfix() {
    let expr = parsePrimary();
    while (true) {
      if (match('OP', '.')) {
        const propTok = advance();
        if (propTok.type !== 'IDENT' && propTok.type !== 'KW') {
          throw new Error(`Line ${propTok.line}: Expected property name after '.'`);
        }
        expr = { type: 'MemberExpr', object: expr, prop: propTok.value };
        continue;
      }
      if (match('OP', '(')) {
        if (expr.type === 'Literal' && expr.kind === 'NA') {
          expr = { type: 'Identifier', name: 'na' };
        }
        const args = [];
        const kwargs = [];
        while (!at('OP', ')') && !at('EOF')) {
          if (at('IDENT') && peek(1).type === 'OP' && peek(1).value === '=') {
            const key = advance().value;
            advance(); // '='
            const val = parseExpression();
            kwargs.push({ key, val });
          } else {
            args.push(parseExpression());
          }
          if (!match('OP', ',')) break;
        }
        expect('OP', ')');
        expr = { type: 'CallExpr', callee: expr, args, kwargs, callId: nextCallId++ };
        continue;
      }
      if (match('OP', '[')) {
        const indexExpr = parseExpression();
        expect('OP', ']');
        expr = { type: 'IndexExpr', object: expr, index: indexExpr, callId: nextCallId++ };
        continue;
      }
      break;
    }
    return expr;
  }

  function parsePrimary() {
    const t = peek();
    if (match('NUMBER') || match('STRING') || match('BOOL') || match('NA') || match('HEXCOLOR')) {
      return { type: 'Literal', kind: t.type, value: t.value };
    }
    if (match('IDENT')) {
      return { type: 'Identifier', name: t.value };
    }
    if (match('OP', '(')) {
      const expr = parseExpression();
      expect('OP', ')');
      return expr;
    }
    if (match('OP', '[')) {
      const items = [];
      while (!at('OP', ']') && !at('EOF')) {
        items.push(parseExpression());
        if (!match('OP', ',')) break;
      }
      expect('OP', ']');
      return { type: 'TupleLiteral', items };
    }
    throw new Error(`Line ${t.line}: Unexpected token '${t.value ?? t.type}'`);
  }

  return parseProgram();
}
