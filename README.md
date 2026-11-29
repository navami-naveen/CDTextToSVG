# CDTextToSVG – Text-to-SVG Transpiler

A browser-based text-to-SVG transpiler built using JavaScript. The project allows users to write drawing instructions in a simple custom language and convert them into SVG graphics through a structured compiler pipeline.

It also provides an interactive compiler inspector to explore the different stages involved in translating source code into vector graphics.

## Overview

CDTextToSVG demonstrates the working of a compiler through a practical drawing application. Users can define a canvas, declare variables, set background colors, and draw shapes using simple text-based instructions.

The source program passes through multiple compiler phases before the final SVG markup is generated and displayed as a visual preview.

## Features

- **Custom Drawing Language:** Write drawing instructions using simple commands for creating SVG graphics.
- **Lexical Analysis:** Converts source code into tokens with line and column information.
- **Syntax Analysis:** Uses a recursive-descent parser to validate the source structure and generate an Abstract Syntax Tree (AST).
- **Semantic Analysis:** Validates variable declarations, data types, colors, canvas dimensions, and shape boundaries.
- **Symbol Table:** Maintains information about declared variables and drawing objects.
- **Intermediate Code Generation:** Generates Three-Address Code (TAC), quadruples, and triples.
- **SVG Code Generation:** Converts intermediate instructions into SVG 1.1 markup.
- **Live SVG Preview:** Displays the generated vector graphic.
- **Compiler Inspector:** Allows users to inspect tokens, the AST, intermediate code, semantic validation, and symbol table.
- **Error Reporting:** Displays errors encountered during lexical, syntax, and semantic analysis.

## Compiler Pipeline

The project follows these stages:

1. **Lexical Analysis:** Identifies keywords, identifiers, numbers, colors, and other tokens.
2. **Syntax Analysis:** Parses the tokens using a recursive-descent parser and constructs an AST.
3. **Semantic Analysis:** Checks declarations, types, colors, dimensions, and drawing constraints.
4. **Intermediate Code Generation:** Produces TAC, quadruples, and triples.
5. **Target Code Generation:** Converts intermediate instructions into SVG 1.1 markup.

## Supported Drawing Commands

| Command | Description |
|---|---|
| `CANVAS` | Defines canvas width and height |
| `LET` | Declares a variable |
| `BACKGROUND` | Sets the canvas background color |
| `DRAW CIRCLE` | Draws a circle |
| `DRAW RECT` | Draws a rectangle |
| `DRAW LINE` | Draws a line |
| `DRAW POLYGON` | Draws a polygon |
| `COLOR` | Specifies the color of a shape |

The language supports numeric values, variables, hexadecimal colors, and CSS color names.

## Example Program

```text
// Define canvas
CANVAS 640 420

// Declare variables
LET sunX = 480
LET sunY = 132
LET sunColor = #e46e4c

// Set background
BACKGROUND #f4f0e8

// Draw shapes
DRAW CIRCLE sunX sunY 48 COLOR sunColor
DRAW RECT 38 38 200 100 COLOR white
DRAW LINE 88 264 552 264 COLOR black
DRAW POLYGON 320,98 432,218 320,218 COLOR teal
```

## Technologies Used

- HTML5
- CSS3
- JavaScript (ES Modules)
- SVG 1.1

## Project Structure

```text
CDTextToSVG/
│
├── index.html       # Main application interface
├── style.css        # Application styling
├── app.js           # Application logic and UI interaction
├── lexer.js         # Lexical analysis
├── parser.js        # Syntax analysis and AST generation
├── semantic.js      # Semantic analysis and symbol table
├── ircode.js        # Intermediate code generation
└── codegen.js       # SVG target code generation
```

## Getting Started

### Prerequisites

- A modern web browser
- Visual Studio Code (recommended)
- Live Server extension for VS Code (or another local static web server)

### Running the Project

1. Clone the repository:

   ```bash
   git clone https://github.com/navami-naveen/CDTextToSVG.git
   ```

2. Open the project folder in Visual Studio Code.

3. Install the Live Server extension if it is not already installed.

4. Right-click `index.html` and select **Open with Live Server**.

5. The application will open in your browser.

No additional packages or runtime dependencies are required.

## Using the Application

1. Enter drawing instructions in the source editor or select **Load sample**.
2. Click **Compile / Run** or use `Ctrl + Enter`.
3. View the generated SVG in the live preview.
4. Explore the compiler stages using the inspector tabs.
5. View or copy the generated SVG markup using the Copy option.

## Project Purpose

This project explores the fundamental concepts of compiler design by implementing a complete source-to-target translation pipeline in JavaScript. It connects theoretical compiler concepts with a practical application, making the individual compilation stages easier to understand and inspect.

---

**Developed as a Compiler Design project.**