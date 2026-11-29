import { CompileError } from "./parser.js";

function semanticError(statement, message, line = statement.line) {
  throw new CompileError("Semantic", line, message);
}

function insideCanvas(value, limit) {
  return value >= 0 && value <= limit;
}

function validateColor(color, statement) {
  if (!CSS.supports("color", color)) semanticError(statement, `"${color}" is not a valid CSS color.`);
}

function validatePoint(x, y, width, height, statement, label) {
  if (!insideCanvas(x, width) || !insideCanvas(y, height)) {
    semanticError(statement, `${label} (${x}, ${y}) is outside the ${width} × ${height} canvas.`);
  }
}

function displayValue(value, type) {
  return type === "color" ? `"${value}"` : String(value);
}

export class SymbolTable {
  constructor() {
    this.bindings = new Map();
  }

  define(name, binding, statement) {
    if (this.bindings.has(name)) semanticError(statement, `variable "${name}" is already declared in ${binding.scope} scope.`);
    this.bindings.set(name, binding);
  }

  lookup(name) {
    return this.bindings.get(name) || null;
  }

  entries() {
    return [...this.bindings.entries()].map(([name, binding]) => ({ name: binding.displayName || name, ...binding }));
  }
}

function resolveValue(valueNode, expectedType, symbols, statement) {
  let resolved;
  if (valueNode.kind === "Literal") {
    resolved = { value: valueNode.value, type: valueNode.valueType };
  } else {
    const binding = symbols.lookup(valueNode.name);
    if (binding) {
      resolved = { value: binding.value, type: binding.type };
    } else if (valueNode.literalColor && CSS.supports("color", valueNode.name)) {
      resolved = { value: valueNode.name, type: "color" };
    } else {
      semanticError(statement, `variable "${valueNode.name}" is not declared.`, valueNode.line);
    }
  }

  if (expectedType && resolved.type !== expectedType) {
    semanticError(statement, `expected a ${expectedType} value but received ${resolved.type} value ${displayValue(resolved.value, resolved.type)}.`, valueNode.line);
  }
  if (resolved.type === "number" && !Number.isFinite(resolved.value)) {
    semanticError(statement, "numeric values must be finite numbers.", valueNode.line);
  }
  if (resolved.type === "color") validateColor(resolved.value, statement);
  return resolved;
}

export function analyze(ast) {
  const symbols = new SymbolTable();
  const validationLog = [];
  const resolvedStatements = [];
  let canvas = null;
  let background = null;
  let backgroundSeen = false;
  let hasDrawn = false;

  try {
    ast.statements.forEach((statement, statementIndex) => {
    if (statement.type === "canvas") {
      if (canvas) semanticError(statement, "only one CANVAS declaration is allowed.");
      if (statementIndex !== 0) semanticError(statement, "CANVAS must be the first statement in the program.");
      const widthResult = resolveValue(statement.width, "number", symbols, statement);
      const heightResult = resolveValue(statement.height, "number", symbols, statement);
      if (!Number.isInteger(widthResult.value) || widthResult.value <= 0 || !Number.isInteger(heightResult.value) || heightResult.value <= 0) {
        semanticError(statement, "canvas width and height must be positive integers.");
      }
      canvas = { width: widthResult.value, height: heightResult.value };
      symbols.define("canvas", { kind: "Canvas", type: `${canvas.width} × ${canvas.height}`, value: `${canvas.width} × ${canvas.height}`, scope: "global", line: statement.line }, statement);
      validationLog.push(`line ${statement.line}: canvas dimensions are positive integers.`);
      resolvedStatements.push({ ...canvas, type: "canvas", line: statement.line });
      return;
    }

    if (!canvas) semanticError(statement, "CANVAS must be declared first, before variables, background, or drawing commands.");

    if (statement.type === "let") {
      const initializer = resolveValue(statement.value, null, symbols, statement);
      const binding = {
        kind: "Variable",
        type: initializer.type,
        value: initializer.value,
        scope: "global",
        line: statement.line
      };
      symbols.define(statement.name, binding, statement);
      validationLog.push(`line ${statement.line}: ${statement.name} = ${displayValue(binding.value, binding.type)} declared in global scope.`);
      resolvedStatements.push({ type: "let", name: statement.name, value: binding.value, valueType: binding.type, line: statement.line });
      return;
    }

    if (statement.type === "background") {
      if (backgroundSeen) semanticError(statement, "only one BACKGROUND declaration is allowed.");
      const resolvedColor = resolveValue(statement.color, "color", symbols, statement);
      backgroundSeen = true;
      background = resolvedColor.value;
      validationLog.push(`line ${statement.line}: background color is valid.`);
      resolvedStatements.push({ type: "background", color: background, line: statement.line });
      return;
    }

    if (!canvas) semanticError(statement, "declare CANVAS before drawing shapes.");
    hasDrawn = true;
    const resolvedShape = { type: statement.type, line: statement.line };

    if (statement.type === "circle") {
      resolvedShape.cx = resolveValue(statement.cx, "number", symbols, statement).value;
      resolvedShape.cy = resolveValue(statement.cy, "number", symbols, statement).value;
      resolvedShape.radius = resolveValue(statement.radius, "number", symbols, statement).value;
      resolvedShape.color = resolveValue(statement.color, "color", symbols, statement).value;
      if (resolvedShape.radius <= 0) semanticError(statement, "circle radius must be greater than zero.");
      if (resolvedShape.cx - resolvedShape.radius < 0 || resolvedShape.cy - resolvedShape.radius < 0 || resolvedShape.cx + resolvedShape.radius > canvas.width || resolvedShape.cy + resolvedShape.radius > canvas.height) {
        semanticError(statement, "the full circle must fit within the canvas bounds.");
      }
    } else if (statement.type === "rect") {
      resolvedShape.x = resolveValue(statement.x, "number", symbols, statement).value;
      resolvedShape.y = resolveValue(statement.y, "number", symbols, statement).value;
      resolvedShape.width = resolveValue(statement.width, "number", symbols, statement).value;
      resolvedShape.height = resolveValue(statement.height, "number", symbols, statement).value;
      resolvedShape.color = resolveValue(statement.color, "color", symbols, statement).value;
      if (resolvedShape.width <= 0 || resolvedShape.height <= 0) semanticError(statement, "rectangle width and height must be greater than zero.");
      if (resolvedShape.x < 0 || resolvedShape.y < 0 || resolvedShape.x + resolvedShape.width > canvas.width || resolvedShape.y + resolvedShape.height > canvas.height) {
        semanticError(statement, "the full rectangle must fit within the canvas bounds.");
      }
    } else if (statement.type === "line") {
      resolvedShape.x1 = resolveValue(statement.x1, "number", symbols, statement).value;
      resolvedShape.y1 = resolveValue(statement.y1, "number", symbols, statement).value;
      resolvedShape.x2 = resolveValue(statement.x2, "number", symbols, statement).value;
      resolvedShape.y2 = resolveValue(statement.y2, "number", symbols, statement).value;
      resolvedShape.color = resolveValue(statement.color, "color", symbols, statement).value;
      validatePoint(resolvedShape.x1, resolvedShape.y1, canvas.width, canvas.height, statement, "line start");
      validatePoint(resolvedShape.x2, resolvedShape.y2, canvas.width, canvas.height, statement, "line end");
    } else if (statement.type === "polygon") {
      resolvedShape.points = statement.points.map((point, index) => ({
        x: resolveValue(point.x, "number", symbols, statement).value,
        y: resolveValue(point.y, "number", symbols, statement).value,
        index: index + 1
      }));
      resolvedShape.color = resolveValue(statement.color, "color", symbols, statement).value;
      if (resolvedShape.points.length < 3) semanticError(statement, "a polygon requires at least 3 coordinate pairs.");
      resolvedShape.points.forEach((point) => validatePoint(point.x, point.y, canvas.width, canvas.height, statement, `polygon point ${point.index}`));
      resolvedShape.points = resolvedShape.points.map(({ x, y }) => ({ x, y }));
    }

    validationLog.push(`line ${statement.line}: ${statement.type} geometry and color are valid within canvas scope.`);
    resolvedStatements.push(resolvedShape);
    const shapeName = `shape${resolvedStatements.filter((entry) => ["circle", "rect", "line", "polygon"].includes(entry.type)).length}`;
    symbols.define(`#${shapeName}`, {
      kind: statement.type,
      type: "SVG element",
      value: "",
      scope: "canvas",
      line: statement.line,
      displayName: shapeName
    }, statement);
    });

    if (!canvas) throw new CompileError("Semantic", 1, "declare CANVAS as the first statement before compiling a drawing.");
    return {
      canvas,
      background,
      shapes: resolvedStatements.filter((statement) => ["circle", "rect", "line", "polygon"].includes(statement.type)),
      symbols: symbols.entries(),
      validationLog,
      resolvedAst: { type: "Program", statements: resolvedStatements }
    };
  } catch (error) {
    error.symbols = symbols.entries();
    error.validationLog = validationLog.slice();
    throw error;
  }
}
