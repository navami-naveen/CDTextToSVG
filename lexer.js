const KEYWORDS = new Set(["CANVAS", "BACKGROUND", "DRAW", "COLOR", "LET"]);
const CSS_COLOR_NAMES = new Set((`aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen transparent currentcolor`).split(/\s+/));

export const TOKEN_TYPES = Object.freeze(["KEYWORD", "IDENTIFIER", "NUMBER", "COLOR", "COMMA", "ASSIGN", "COMMENT"]);

function tokenType(value) {
  const upper = value.toUpperCase();
  if (KEYWORDS.has(upper)) return "KEYWORD";
  if (CSS_COLOR_NAMES.has(value.toLowerCase())) return "COLOR";
  return "IDENTIFIER";
}

export function tokenize(source) {
  const tokens = [];
  const lines = String(source).split(/\r?\n/);
  const numberPattern = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/;

  lines.forEach((lineText, lineIndex) => {
    let offset = 0;
    while (offset < lineText.length) {
      const character = lineText[offset];
      if (/\s/.test(character)) {
        offset += 1;
        continue;
      }
      if (character === "/" && lineText[offset + 1] === "/") {
        tokens.push({ type: "COMMENT", value: lineText.slice(offset), line: lineIndex + 1, column: offset + 1 });
        break;
      }

      const start = offset;
      let value;
      let type;
      if (character === "\"" || character === "'") {
        const error = new Error(`Lexical error on line ${lineIndex + 1}, column ${start + 1}: string literals are not supported.`);
        error.phase = "Lexical";
        error.line = lineIndex + 1;
        error.column = start + 1;
        throw error;
      } else if (character === "#") {
        offset += 1;
        while (offset < lineText.length && !/\s|,/.test(lineText[offset])) {
          if (lineText[offset] === "/" && lineText[offset + 1] === "/") break;
          offset += 1;
        }
        value = lineText.slice(start, offset);
        type = "COLOR";
      } else {
        const numberMatch = lineText.slice(offset).match(numberPattern);
        const numberEnd = offset + (numberMatch?.[0].length || 0);
        const followedByComment = lineText[numberEnd] === "/" && lineText[numberEnd + 1] === "/";
        if (numberMatch && (numberEnd === lineText.length || /\s|,/.test(lineText[numberEnd]) || followedByComment)) {
          value = numberMatch[0];
          offset += value.length;
          type = "NUMBER";
        } else if (/[A-Za-z_]/.test(character)) {
          offset += 1;
          while (offset < lineText.length && /[A-Za-z0-9_-]/.test(lineText[offset])) offset += 1;
          value = lineText.slice(start, offset);
          type = tokenType(value);
        } else {
          if (character === ",") {
            value = character;
            offset += 1;
            type = "COMMA";
          } else if (character === "=") {
            value = character;
            offset += 1;
            type = "ASSIGN";
          } else {
            const error = new Error(`Lexical error on line ${lineIndex + 1}, column ${start + 1}: unexpected character "${character}".`);
            error.phase = "Lexical";
            error.line = lineIndex + 1;
            error.column = start + 1;
            throw error;
          }
        }
      }

      tokens.push({ type, value, line: lineIndex + 1, column: start + 1 });
    }
  });

  return tokens;
}
