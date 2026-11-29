function escapeAttribute(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("\"", "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function formatNumber(value) {
  return String(Number(value));
}

export function generateSvg(intermediateCode) {
  const canvasCall = intermediateCode.instructions.find((instruction) => instruction.op === "CALL" && instruction.operands.target === "CANVAS");
  if (!canvasCall) throw new Error("Target generation requires a CANVAS call instruction.");
  const { width, height } = canvasCall.operands;
  const lines = [`<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`];

  for (const instruction of intermediateCode.instructions) {
    if (instruction.op !== "CALL" || instruction.operands.target === "CANVAS") continue;
    const operands = instruction.operands;
    const { target } = operands;
    if (target === "BACKGROUND") {
      lines.push(`  <rect x="0" y="0" width="${width}" height="${height}" fill="${escapeAttribute(operands.color)}"/>`);
    } else if (target === "DRAW_CIRCLE") {
      lines.push(`  <circle cx="${formatNumber(operands.cx)}" cy="${formatNumber(operands.cy)}" r="${formatNumber(operands.radius)}" fill="${escapeAttribute(operands.color)}"/>`);
    } else if (target === "DRAW_RECT") {
      lines.push(`  <rect x="${formatNumber(operands.x)}" y="${formatNumber(operands.y)}" width="${formatNumber(operands.width)}" height="${formatNumber(operands.height)}" fill="${escapeAttribute(operands.color)}"/>`);
    } else if (target === "DRAW_LINE") {
      lines.push(`  <line x1="${formatNumber(operands.x1)}" y1="${formatNumber(operands.y1)}" x2="${formatNumber(operands.x2)}" y2="${formatNumber(operands.y2)}" stroke="${escapeAttribute(operands.color)}" stroke-width="2"/>`);
    } else if (target === "DRAW_POLYGON") {
      const points = operands.points.map((point) => `${formatNumber(point.x)},${formatNumber(point.y)}`).join(" ");
      lines.push(`  <polygon points="${points}" fill="${escapeAttribute(operands.color)}"/>`);
    }
  }

  lines.push("</svg>");
  return lines.join("\n");
}
