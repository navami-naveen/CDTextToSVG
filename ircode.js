function scalar(value) {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(4)));
}

function operationFor(statement) {
  if (statement.type === "canvas") return "CANVAS";
  if (statement.type === "background") return "BACKGROUND";
  return `DRAW_${statement.type.toUpperCase()}`;
}

function assignmentValue(statement) {
  return statement.valueType === "color" ? `"${statement.value}"` : scalar(statement.value);
}

function parametersFor(statement) {
  if (statement.type === "canvas") return [statement.width, statement.height].map(scalar);
  if (statement.type === "background") return [statement.color];
  if (statement.type === "circle") return [statement.cx, statement.cy, statement.radius].map(scalar).concat(statement.color);
  if (statement.type === "rect") return [statement.x, statement.y, statement.width, statement.height].map(scalar).concat(statement.color);
  if (statement.type === "line") return [statement.x1, statement.y1, statement.x2, statement.y2].map(scalar).concat(statement.color);
  if (statement.type === "polygon") {
    const pointParameters = statement.points.map((point) => `${scalar(point.x)},${scalar(point.y)}`);
    return pointParameters.concat(statement.color);
  }
  return [];
}

function operandsFor(statement) {
  if (statement.type === "canvas") return { width: statement.width, height: statement.height };
  if (statement.type === "background") return { color: statement.color };
  if (statement.type === "circle") return { cx: statement.cx, cy: statement.cy, radius: statement.radius, color: statement.color };
  if (statement.type === "rect") return { x: statement.x, y: statement.y, width: statement.width, height: statement.height, color: statement.color };
  if (statement.type === "line") return { x1: statement.x1, y1: statement.y1, x2: statement.x2, y2: statement.y2, color: statement.color };
  if (statement.type === "polygon") return { points: statement.points.map((point) => ({ x: point.x, y: point.y })), color: statement.color };
  return {};
}

export function generateIntermediateCode(ast) {
  const instructions = [];
  let temporaryIndex = 1;

  for (const statement of ast.statements) {
    if (statement.type === "let") {
      const value = assignmentValue(statement);
      instructions.push({
        index: instructions.length,
        op: "=",
        arg1: value,
        arg2: "-",
        result: statement.name,
        line: statement.line,
        operands: { target: "LET", name: statement.name, value: statement.value, valueType: statement.valueType }
      });
      continue;
    }
    const target = operationFor(statement);
    const parameters = parametersFor(statement);
    for (const parameter of parameters) {
      instructions.push({
        index: instructions.length,
        op: "PARAM",
        arg1: parameter,
        arg2: "-",
        result: "-",
        line: statement.line,
        operands: { value: parameter }
      });
    }
    instructions.push({
      index: instructions.length,
      op: "CALL",
      arg1: target,
      arg2: String(parameters.length),
      result: `t${temporaryIndex}`,
      line: statement.line,
      operands: { target, ...operandsFor(statement), parameters }
    });
    temporaryIndex += 1;
  }

  const tac = instructions.map((instruction) => {
    if (instruction.op === "PARAM") return `param ${instruction.arg1}`;
    if (instruction.op === "=") return `${instruction.result} = ${instruction.arg1}`;
    return `${instruction.result} = call ${instruction.arg1}, ${instruction.arg2}`;
  });
  const quadruples = instructions.map((instruction) => [instruction.op, instruction.arg1, instruction.arg2, instruction.result]);
  const triples = instructions.map((instruction) => [instruction.index, instruction.op, instruction.arg1, instruction.arg2]);

  return { instructions, tac, quadruples, triples };
}
