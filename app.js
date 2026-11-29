import { tokenize } from "./lexer.js";
import { EBNF_GRAMMAR, parse } from "./parser.js";
import { analyze } from "./semantic.js";
import { generateIntermediateCode } from "./ircode.js";
import { generateSvg } from "./codegen.js";

const SAMPLE = `// A small poster, composed from simple shapes
CANVAS 640 420
LET paperColor = #f4f0e8
LET sunX = 480
LET sunY = 132
LET sunRadius = 48
LET sunColor = #e46e4c
LET accentColor = #3a8271
BACKGROUND paperColor

// Framed title block
DRAW RECT 38 38 564 344 COLOR white
DRAW RECT 52 52 536 316 COLOR #f4f0e8

// Sun and horizon
DRAW CIRCLE sunX sunY sunRadius COLOR sunColor
DRAW LINE 88 264 552 264 COLOR #283b36

// Folded paper form
DRAW POLYGON 320,98 432,218 320,218 208,218 COLOR accentColor
DRAW POLYGON 208,228 432,228 320,350 COLOR #263d38

// Ground detail
DRAW RECT 88 286 138 8 COLOR #c7a66b
DRAW RECT 88 306 202 8 COLOR #c7a66b`;

const editor = document.querySelector("#source-editor");
const lineNumbers = document.querySelector("#line-numbers");
const compileButton = document.querySelector("#compile-button");
const sampleButton = document.querySelector("#sample-button");
const clearButton = document.querySelector("#clear-button");
const copyButton = document.querySelector("#copy-button");
const preview = document.querySelector("#preview");
const tokenRows = document.querySelector("#token-rows");
const tokenCount = document.querySelector("#token-count");
const generatedCode = document.querySelector("#generated-code");
const buildLog = document.querySelector("#build-log");
const compileState = document.querySelector("#compile-state");
const canvasSize = document.querySelector("#canvas-size");
const shapeCount = document.querySelector("#shape-count");
const inspectorState = document.querySelector("#inspector-state");
const astOutput = document.querySelector("#ast-output");
const grammarOutput = document.querySelector("#grammar-output");
const tacOutput = document.querySelector("#tac-output");
const quadrupleRows = document.querySelector("#quadruple-rows");
const tripleRows = document.querySelector("#triple-rows");
const semanticLog = document.querySelector("#semantic-log");
const symbolRows = document.querySelector("#symbol-rows");

let currentPreviewUrl = null;

function updateLineNumbers() {
  const count = Math.max(1, editor.value.split("\n").length);
  lineNumbers.textContent = Array.from({ length: count }, (_, index) => index + 1).join("\n");
  lineNumbers.scrollTop = editor.scrollTop;
}

function clearPreview() {
  if (currentPreviewUrl) URL.revokeObjectURL(currentPreviewUrl);
  currentPreviewUrl = null;
  preview.replaceChildren();
  const empty = document.createElement("div");
  empty.className = "preview-empty";
  empty.innerHTML = '<span class="empty-mark" aria-hidden="true">◇</span><span>Your drawing appears here</span><span class="empty-caption">Compile a script to render the canvas</span>';
  preview.append(empty);
  canvasSize.textContent = "NO CANVAS";
  shapeCount.textContent = "0 OBJECTS";
}

function showTokens(tokens) {
  tokenRows.replaceChildren();
  tokenCount.textContent = `${tokens.length} ${tokens.length === 1 ? "TOKEN" : "TOKENS"}`;
  if (tokens.length === 0) {
    const row = document.createElement("tr");
    row.className = "empty-row";
    const cell = document.createElement("td");
    cell.colSpan = 4;
    cell.textContent = "No tokens found";
    row.append(cell);
    tokenRows.append(row);
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const token of tokens) {
    const row = document.createElement("tr");
    for (const value of [token.line, token.column, token.type, token.value]) {
      const cell = document.createElement("td");
      cell.textContent = String(value);
      row.append(cell);
    }
    fragment.append(row);
  }
  tokenRows.append(fragment);
}

function showRows(container, rows, emptyText) {
  container.replaceChildren();
  if (rows.length === 0) {
    const row = document.createElement("tr");
    row.className = "empty-row";
    const cell = document.createElement("td");
    cell.colSpan = container.closest("table").querySelectorAll("thead th").length;
    cell.textContent = emptyText;
    row.append(cell);
    container.append(row);
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const values of rows) {
    const row = document.createElement("tr");
    for (const value of values) {
      const cell = document.createElement("td");
      cell.textContent = String(value);
      row.append(cell);
    }
    fragment.append(row);
  }
  container.append(fragment);
}

function clearPhaseViews() {
  astOutput.textContent = "Compile source to build its abstract syntax tree.";
  tacOutput.textContent = "Compile source to generate TAC.";
  showRows(quadrupleRows, [], "No intermediate instructions");
  showRows(tripleRows, [], "No intermediate instructions");
  showRows(symbolRows, [], "No symbols");
  semanticLog.replaceChildren();
  const note = document.createElement("p");
  note.className = "empty-note";
  note.textContent = "Compile source to validate types, ranges, colors, and scope.";
  semanticLog.append(note);
}

function createAstNode(label, value, depth = 0) {
  if (value !== null && typeof value === "object") {
    const details = document.createElement("details");
    details.className = "ast-node";
    details.open = depth < 2;
    const summary = document.createElement("summary");
    const kind = Array.isArray(value) ? `Array(${value.length})` : value.type || "Object";
    summary.textContent = `${label}: ${kind}`;
    details.append(summary);

    const entries = Array.isArray(value) ? value.map((entry, index) => [String(index), entry]) : Object.entries(value);
    for (const [key, child] of entries) details.append(createAstNode(key, child, depth + 1));
    return details;
  }

  const leaf = document.createElement("div");
  leaf.className = "ast-leaf";
  leaf.textContent = `${label}: ${String(value)}`;
  return leaf;
}

function showAst(ast) {
  astOutput.replaceChildren(createAstNode("Program", ast));
}

function showIntermediate(intermediateCode) {
  tacOutput.textContent = intermediateCode.tac.map((line, index) => `${String(index + 1).padStart(2, "0")}  ${line}`).join("\n");
  showRows(quadrupleRows, intermediateCode.quadruples.map((tuple, index) => [index, ...tuple]), "No intermediate instructions");
  showRows(tripleRows, intermediateCode.triples, "No intermediate instructions");
}

function showSemanticResult(program) {
  semanticLog.replaceChildren();
  for (const message of program.validationLog) {
    const row = document.createElement("p");
    row.className = "semantic-entry";
    row.textContent = message;
    semanticLog.append(row);
  }
  showRows(symbolRows, program.symbols.map((symbol) => [symbol.name, symbol.kind, symbol.type, symbol.value, symbol.scope, symbol.line]), "No symbols");
}

function activateTab(name, moveFocus = false) {
  for (const tab of document.querySelectorAll(".inspector-tab")) {
    const selected = tab.dataset.tab === name;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
    if (selected && moveFocus) tab.focus();
  }
  for (const panel of document.querySelectorAll(".tab-panel")) {
    panel.hidden = panel.dataset.panel !== name;
  }
}

function setLog(entries) {
  buildLog.replaceChildren();
  for (const entry of entries) {
    const row = document.createElement("div");
    row.className = `log-line ${entry.kind}`;
    const prefix = document.createElement("span");
    prefix.className = "log-prefix";
    prefix.textContent = entry.prefix;
    const message = document.createElement("span");
    message.className = "log-message";
    message.textContent = entry.message;
    row.append(prefix, message);
    buildLog.append(row);
  }
}

function setState(state, message) {
  compileState.dataset.state = state;
  compileState.lastChild.textContent = ` ${message}`;
}

function compile() {
  const source = editor.value;
  updateLineNumbers();
  generatedCode.textContent = "";
  copyButton.disabled = true;
  clearPreview();
  clearPhaseViews();

  if (!source.trim()) {
    showTokens([]);
    setLog([{ kind: "warning", prefix: "WARN", message: "Source is empty. Add a CANVAS declaration and drawing commands." }]);
    setState("warning", "No source to compile");
    inspectorState.textContent = "EMPTY SOURCE";
    return;
  }

  let tokens = [];
  try {
    tokens = tokenize(source);
    showTokens(tokens);
    if (tokens.length === 0) {
      setLog([{ kind: "warning", prefix: "WARN", message: "No statements found. Comments do not produce tokens." }]);
      setState("warning", "No statements found");
      inspectorState.textContent = "NO TOKENS";
      return;
    }
    const ast = parse(tokens);
    showAst(ast);
    if (ast.statements.length === 0) {
      setLog([{ kind: "warning", prefix: "WARN", message: "No statements found. Comment-only source produces an empty program." }]);
      setState("warning", "No statements found");
      inspectorState.textContent = "EMPTY PROGRAM";
      return;
    }
    const program = analyze(ast);
    showSemanticResult(program);
    const intermediateCode = generateIntermediateCode(program.resolvedAst);
    showIntermediate(intermediateCode);
    const svg = generateSvg(intermediateCode);
    generatedCode.textContent = svg;
    copyButton.disabled = false;
    canvasSize.textContent = `${program.canvas.width} × ${program.canvas.height}`;
    shapeCount.textContent = `${program.shapes.length} ${program.shapes.length === 1 ? "OBJECT" : "OBJECTS"}`;
    currentPreviewUrl = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const image = document.createElement("img");
    image.alt = `Compiled ${program.canvas.width} by ${program.canvas.height} SVG drawing`;
    image.src = currentPreviewUrl;
    preview.replaceChildren(image);
    setLog([
      { kind: "success", prefix: "LEXER", message: `${tokens.length} tokens recognized.` },
      { kind: "success", prefix: "PARSER", message: `${ast.statements.length} statements parsed.` },
      { kind: "success", prefix: "SEMANTIC", message: `Canvas and ${program.shapes.length} shape${program.shapes.length === 1 ? "" : "s"} validated.` },
      { kind: "success", prefix: "ICG", message: `${intermediateCode.instructions.length} intermediate instructions generated.` },
      { kind: "success", prefix: "CODEGEN", message: "SVG 1.1 markup generated from intermediate code." }
    ]);
    setState("success", "Compiled successfully");
    inspectorState.textContent = "ALL PHASES PASSED";
  } catch (error) {
    showTokens(tokens);
    const phase = error.phase || "Compiler";
    setLog([{ kind: "error", prefix: phase.toUpperCase(), message: error.message || "An unexpected compilation error occurred." }]);
    setState("error", `${phase} error`);
    inspectorState.textContent = `${phase.toUpperCase()} ERROR`;
    if (phase === "Semantic") {
      semanticLog.replaceChildren();
      for (const message of error.validationLog || []) {
        const entry = document.createElement("p");
        entry.className = "semantic-entry";
        entry.textContent = message;
        semanticLog.append(entry);
      }
      const row = document.createElement("p");
      row.className = "semantic-entry semantic-error";
      row.textContent = error.message;
      semanticLog.append(row);
      showRows(symbolRows, (error.symbols || []).map((symbol) => [symbol.name, symbol.kind, symbol.type, symbol.value, symbol.scope, symbol.line]), "No symbols");
    }
  }
}

editor.addEventListener("input", updateLineNumbers);
editor.addEventListener("scroll", () => { lineNumbers.scrollTop = editor.scrollTop; });
compileButton.addEventListener("click", compile);
sampleButton.addEventListener("click", () => {
  editor.value = SAMPLE;
  updateLineNumbers();
  compile();
  editor.focus();
});
clearButton.addEventListener("click", () => {
  editor.value = "";
  updateLineNumbers();
  compile();
  editor.focus();
});
editor.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
    event.preventDefault();
    compile();
  }
});
for (const tab of document.querySelectorAll(".inspector-tab")) {
  tab.addEventListener("click", () => activateTab(tab.dataset.tab));
  tab.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const tabs = [...document.querySelectorAll(".inspector-tab")];
    const currentIndex = tabs.indexOf(tab);
    const nextIndex = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (currentIndex + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
    activateTab(tabs[nextIndex].dataset.tab, true);
  });
}
copyButton.addEventListener("click", async () => {
  if (!generatedCode.textContent) return;
  try {
    await navigator.clipboard.writeText(generatedCode.textContent);
    setLog([{ kind: "success", prefix: "CLIPBOARD", message: "SVG markup copied to clipboard." }]);
  } catch {
    setLog([{ kind: "error", prefix: "CLIPBOARD", message: "Clipboard access is unavailable in this browser context." }]);
  }
});

editor.value = SAMPLE;
grammarOutput.textContent = EBNF_GRAMMAR;
updateLineNumbers();
compile();
