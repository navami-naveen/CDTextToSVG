export class CompileError extends Error {
  constructor(phase, line, message) {
    super(`${phase} error on line ${line}: ${message}`);
    this.name = `${phase}Error`;
    this.phase = phase;
    this.line = line;
  }
}

export const EBNF_GRAMMAR = `program      = canvas, { variableDeclaration | background | draw } ;
variableDeclaration = "LET", identifier, assignment, value ;
assignment   = "=" ;
identifier   = IDENTIFIER | CSS_COLOR_NAME ;
canvas       = "CANVAS", integer, integer ;
background   = "BACKGROUND", color ;
draw         = "DRAW", ( circle | rectangle | line | polygon ) ;
circle       = "CIRCLE", number, number, positiveNumber, "COLOR", color ;
rectangle    = "RECT", number, number, positiveNumber, positiveNumber, "COLOR", color ;
line         = "LINE", number, number, number, number, "COLOR", color ;
polygon      = "POLYGON", point, point, point, { point }, "COLOR", color ;
point        = number, COMMA, number ;
integer      = DIGIT, { DIGIT } ;
positiveNumber = number ; (* semantic constraint: value > 0 *)
number       = [ "+" | "-" ], ( DIGIT, { DIGIT }, [ ".", { DIGIT } ] | ".", DIGIT, { DIGIT } ), [ ( "e" | "E" ), [ "+" | "-" ], DIGIT, { DIGIT } ] ;
color        = HEX_COLOR | CSS_COLOR_NAME | identifier ;
value        = number | color | identifier ;`;

class StatementParser {
  constructor(tokens, line) {
    this.tokens = tokens;
    this.line = line;
    this.position = 0;
  }

  current() {
    return this.tokens[this.position];
  }

  syntaxError(message) {
    throw new CompileError("Syntax", this.line, message);
  }

  expectKeyword(expected) {
    const token = this.current();
    if (!token || token.type !== "KEYWORD" || token.value.toUpperCase() !== expected) {
      this.syntaxError(`expected ${expected}${token ? `, found "${token.value}"` : " at end of statement"}.`);
    }
    this.position += 1;
  }

  expectIdentifier(label) {
    const token = this.current();
    if (!token || token.type !== "IDENTIFIER") {
      this.syntaxError(`expected ${label}${token ? `, found "${token.value}"` : " at end of statement"}.`);
    }
    this.position += 1;
    return token.value.toUpperCase();
  }

  expectShape(expected) {
    const token = this.current();
    if (!token || token.type !== "IDENTIFIER" || token.value.toUpperCase() !== expected) {
      this.syntaxError(`expected ${expected}${token ? `, found "${token.value}"` : " at end of statement"}.`);
    }
    this.position += 1;
  }

  expectVariableName() {
    const token = this.current();
    if (!token || !["IDENTIFIER", "COLOR"].includes(token.type) || token.value.startsWith("#")) {
      this.syntaxError(`expected a variable identifier${token ? `, found "${token.value}"` : " at end of statement"}.`);
    }
    this.position += 1;
    return token;
  }

  parseValue() {
    const token = this.current();
    if (!token || !["NUMBER", "COLOR", "IDENTIFIER"].includes(token.type)) {
      this.syntaxError(`expected a number, color, or variable identifier${token ? `, found "${token.value}"` : " at end of statement"}.`);
    }
    this.position += 1;
    if (token.type === "NUMBER") {
      const value = Number(token.value);
      if (!Number.isFinite(value)) this.syntaxError(`"${token.value}" is not a finite number.`);
      return { kind: "Literal", value, valueType: "number", line: token.line, column: token.column };
    }
    if (token.type === "COLOR" && token.value.startsWith("#")) {
      return { kind: "Literal", value: token.value, valueType: "color", line: token.line, column: token.column };
    }
    return { kind: "Name", name: token.value, literalColor: token.type === "COLOR", line: token.line, column: token.column };
  }

  parseLet() {
    this.expectKeyword("LET");
    const name = this.expectVariableName();
    const assignment = this.current();
    if (!assignment || assignment.type !== "ASSIGN") {
      this.syntaxError(`expected "=" after variable name "${name.value}"${assignment ? `, found "${assignment.value}"` : " at end of statement"}.`);
    }
    this.position += 1;
    const value = this.parseValue();
    this.expectEnd();
    return { type: "let", name: name.value, value, line: this.line, column: name.column };
  }

  expectNumber(label) {
    const token = this.current();
    if (!token || !["NUMBER", "IDENTIFIER", "COLOR"].includes(token.type)) {
      this.syntaxError(`expected a number or variable identifier for ${label}${token ? `, found "${token.value}"` : " at end of statement"}.`);
    }
    this.position += 1;
    if (token.type === "NUMBER") {
      const value = Number(token.value);
      if (!Number.isFinite(value)) this.syntaxError(`"${token.value}" is not a finite number for ${label}.`);
      return { kind: "Literal", value, valueType: "number", line: token.line, column: token.column };
    }
    return { kind: "Name", name: token.value, literalColor: token.type === "COLOR", line: token.line, column: token.column };
  }

  expectColor() {
    this.expectKeyword("COLOR");
    const token = this.current();
    if (!token || !["COLOR", "IDENTIFIER"].includes(token.type)) this.syntaxError(`expected a color or variable identifier after COLOR${token ? `, found "${token.value}"` : "."}`);
    return this.parseValue();
  }

  expectComma() {
    const token = this.current();
    if (!token || token.type !== "COMMA") this.syntaxError("expected a comma between polygon x and y coordinates.");
    this.position += 1;
  }

  expectEnd() {
    const token = this.current();
    if (token) this.syntaxError(`unexpected token "${token.value}" after statement.`);
  }

  parseCanvas() {
    this.expectKeyword("CANVAS");
    const width = this.expectNumber("canvas width");
    const height = this.expectNumber("canvas height");
    this.expectEnd();
    return { type: "canvas", width, height, line: this.line };
  }

  parseBackground() {
    this.expectKeyword("BACKGROUND");
    const token = this.current();
    if (!token || !["COLOR", "IDENTIFIER"].includes(token.type)) {
      this.syntaxError(`expected a color or variable identifier after BACKGROUND${token ? `, found "${token.value}"` : "."}`);
    }
    const color = this.parseValue();
    this.expectEnd();
    return { type: "background", color, line: this.line };
  }

  parseCircle() {
    this.expectShape("CIRCLE");
    const cx = this.expectNumber("center x");
    const cy = this.expectNumber("center y");
    const radius = this.expectNumber("radius");
    const color = this.expectColor();
    this.expectEnd();
    return { type: "circle", cx, cy, radius, color, line: this.line };
  }

  parseRect() {
    this.expectShape("RECT");
    const x = this.expectNumber("x");
    const y = this.expectNumber("y");
    const width = this.expectNumber("width");
    const height = this.expectNumber("height");
    const color = this.expectColor();
    this.expectEnd();
    return { type: "rect", x, y, width, height, color, line: this.line };
  }

  parseLine() {
    this.expectShape("LINE");
    const x1 = this.expectNumber("x1");
    const y1 = this.expectNumber("y1");
    const x2 = this.expectNumber("x2");
    const y2 = this.expectNumber("y2");
    const color = this.expectColor();
    this.expectEnd();
    return { type: "line", x1, y1, x2, y2, color, line: this.line };
  }

  parsePolygon() {
    this.expectShape("POLYGON");
    const points = [];
    while (this.current() && !(this.current().type === "KEYWORD" && this.current().value.toUpperCase() === "COLOR")) {
      const x = this.expectNumber(`polygon point ${points.length + 1} x-coordinate`);
      this.expectComma();
      const y = this.expectNumber(`polygon point ${points.length + 1} y-coordinate`);
      points.push({ x, y });
    }
    if (points.length < 3) this.syntaxError("POLYGON requires at least 3 coordinate pairs.");
    const color = this.expectColor();
    this.expectEnd();
    return { type: "polygon", points, color, line: this.line };
  }

  parseDraw() {
    this.expectKeyword("DRAW");
    const token = this.current();
    if (!token || token.type !== "IDENTIFIER") {
      this.syntaxError(`expected a shape name after DRAW${token ? `, found "${token.value}"` : "."}`);
    }
    const shape = token.value.toUpperCase();
    if (shape === "CIRCLE") return this.parseCircle();
    if (shape === "RECT") return this.parseRect();
    if (shape === "LINE") return this.parseLine();
    if (shape === "POLYGON") return this.parsePolygon();
    this.syntaxError(`unknown shape "${shape}".`);
  }

  parseStatement() {
    const command = this.current();
    if (!command || command.type !== "KEYWORD") {
      this.syntaxError(`unexpected token "${command?.value ?? ""}"; expected CANVAS, BACKGROUND, or DRAW.`);
    }
    const name = command.value.toUpperCase();
    if (name === "CANVAS") return this.parseCanvas();
    if (name === "BACKGROUND") return this.parseBackground();
    if (name === "DRAW") return this.parseDraw();
    if (name === "LET") return this.parseLet();
    this.syntaxError(`unexpected command "${command.value}"; expected CANVAS, BACKGROUND, or DRAW.`);
  }
}

export function parse(tokens) {
  const statementsByLine = new Map();
  for (const token of tokens.filter((entry) => entry.type !== "COMMENT")) {
    if (!statementsByLine.has(token.line)) statementsByLine.set(token.line, []);
    statementsByLine.get(token.line).push(token);
  }

  const statements = [];
  for (const [line, statementTokens] of statementsByLine) {
    statements.push(new StatementParser(statementTokens, line).parseStatement());
  }
  return { type: "Program", statements };
}
