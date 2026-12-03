let editor;
let executionId = 0;

const output = document.getElementById("output");
const status = document.getElementById("status");
const connectButton = document.getElementById("connect");

const metadataFields = [
  "scriptTitle",
  "scriptAuthor",
  "scriptVersion",
  "scriptDescription",
  "scriptOrganization",
  "scriptLicense",
  "scriptCategory",
  "scriptFirmware",
];

function log(message) {
  output.textContent += message + "\n";
  output.scrollTop = output.scrollHeight;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ========================================
// METADATA VALIDATION
// ========================================

function checkMetadata(code) {
  const metadata = Object.create(null);
  const errors = [];

  const blockPattern =
    /^[ \t]*plug\.scriptDetails\s*\(((?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|#[^\n]*|[^"'()#])*)\)/gm;

  const blocks = [...code.matchAll(blockPattern)];

  if (blocks.length === 0) {
    return {
      valid: false,
      metadata,
      errors: [
        "Missing or invalid plug.scriptDetails().",
      ],
    };
  }

  if (blocks.length > 1) {
    return {
      valid: false,
      metadata,
      errors: [
        "Multiple scriptDetails() blocks detected.",
      ],
    };
  }

  const content = blocks[0][1];

  const fieldPattern =
    /\s*(?:#[^\n]*(?:\n|$)\s*)*(\w+)\s*=\s*(?:"((?:\\.|[^"\\\r\n])*)"|'((?:\\.|[^'\\\r\n])*)')\s*(?:,|$)/y;

  let position = 0;

  while (position < content.length) {
    const remaining = content.slice(position);

    if (/^(?:\s|#[^\n]*(?:\n|$))*$/.test(remaining)) {
      break;
    }

    fieldPattern.lastIndex = position;

    const match = fieldPattern.exec(content);

    if (!match) {
      errors.push(
        "Invalid metadata syntax near: " +
          remaining.trim().split("\n")[0]
      );
      break;
    }

    const key = match[1];
    const value = match[2] ?? match[3];

    if (!metadataFields.includes(key)) {
      errors.push(`Unknown metadata field: ${key}`);
    } else if (Object.hasOwn(metadata, key)) {
      errors.push(`Duplicate metadata field: ${key}`);
    } else {
      metadata[key] = value;
    }

    position = fieldPattern.lastIndex;
  }

  for (const field of metadataFields) {
    if (!metadata[field]?.trim()) {
      errors.push(`Missing or empty metadata: ${field}`);
    }
  }

  const versionPattern = /^\d+\.\d+\.\d+$/;

  if (
    metadata.scriptVersion &&
    !versionPattern.test(metadata.scriptVersion)
  ) {
    errors.push(
      "Invalid scriptVersion. Expected X.Y.Z."
    );
  }

  if (
    metadata.scriptFirmware &&
    !versionPattern.test(metadata.scriptFirmware)
  ) {
    errors.push(
      "Invalid scriptFirmware. Expected X.Y.Z."
    );
  }

  return {
    valid: errors.length === 0,
    metadata,
    errors,
  };
}

function displayMetadata(metadata) {
  log("----------------------------------------");
  log("SCRIPT INFORMATION");
  log("----------------------------------------");
  log(`Title:        ${metadata.scriptTitle}`);
  log(`Author:       ${metadata.scriptAuthor}`);
  log(`Version:      ${metadata.scriptVersion}`);
  log(`Description:  ${metadata.scriptDescription}`);
  log(`Organization: ${metadata.scriptOrganization}`);
  log(`License:      ${metadata.scriptLicense}`);
  log(`Category:     ${metadata.scriptCategory}`);
  log(`Firmware:     ${metadata.scriptFirmware}`);
  log("----------------------------------------");
  log("");
}

// ========================================
// MONACO CONFIGURATION
// ========================================

require.config({
  paths: {
    vs: "https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min/vs",
  },
});

require(["vs/editor/editor.main"], function () {
  // ========================================
  // SYNTAX HIGHLIGHTING
  // ========================================

  monaco.languages.setMonarchTokensProvider("python", {
    defaultToken: "variable",
    tokenPostfix: ".python",

    keywords: [
      "from",
      "import",
      "as",
      "def",
      "class",
      "return",
      "if",
      "elif",
      "else",
      "for",
      "while",
      "in",
      "is",
      "not",
      "and",
      "or",
      "break",
      "continue",
      "pass",
      "try",
      "except",
      "finally",
      "raise",
      "with",
      "lambda",
      "yield",
      "global",
      "nonlocal",
      "assert",
      "del",
      "async",
      "await",
    ],

    constants: ["True", "False", "None"],

    builtins: [
      "print",
      "input",
      "range",
      "len",
      "int",
      "float",
      "str",
      "bool",
      "list",
      "dict",
      "tuple",
      "set",
      "sum",
      "min",
      "max",
      "abs",
      "round",
      "enumerate",
      "zip",
      "type",
      "open",
      "super",
      "isinstance",
    ],

    tokenizer: {
      root: [
        [/#.*$/, "comment"],

        [
          /\b(from|import)(\s+)([a-zA-Z_]\w*)/,
          ["keyword", "white", "module"],
        ],

        [
          /\b(def)(\s+)([a-zA-Z_]\w*)/,
          ["keyword", "white", "function"],
        ],

        [
          /\b(class)(\s+)([a-zA-Z_]\w*)/,
          ["keyword", "white", "type"],
        ],

        [/@[a-zA-Z_]\w*/, "decorator"],

        [/[rRuUbBfF]{0,2}"""/, "string", "@tripleDouble"],

        [/[rRuUbBfF]{0,2}'''/, "string", "@tripleSingle"],

        [/[rRuUbBfF]{0,2}"/, "string", "@doubleString"],

        [/[rRuUbBfF]{0,2}'/, "string", "@singleString"],

        [/\b0[xX][0-9a-fA-F_]+\b/, "number"],

        [/\b0[bB][01_]+\b/, "number"],

        [/\b0[oO][0-7_]+\b/, "number"],

        [
          /\b\d[\d_]*(?:\.[\d_]+)?(?:[eE][+-]?\d+)?[jJ]?/,
          "number",
        ],

        [
          /\b[A-Z][a-zA-Z0-9_]*\b/,
          {
            cases: {
              "@constants": "constant",
              "@default": "type",
            },
          },
        ],

        [
          /([.])([a-zA-Z_]\w*)(?=\s*\()/,
          ["delimiter.dot", "method"],
        ],

        [
          /[a-zA-Z_]\w*(?=\s*\()/,
          {
            cases: {
              "@keywords": "keyword",
              "@builtins": "builtin",
              "@default": "function",
            },
          },
        ],

        [/\bself\b|\bcls\b/, "self"],

        [
          /[a-zA-Z_]\w*/,
          {
            cases: {
              "@keywords": "keyword",
              "@constants": "constant",
              "@builtins": "builtin",
              "@default": "variable",
            },
          },
        ],

        [/[()]/, "delimiter.parenthesis"],
        [/[\[\]]/, "delimiter.square"],
        [/[{}]/, "delimiter.curly"],
        [/[,:;]/, "delimiter"],
        [/\./, "delimiter.dot"],

        [/[+\-*\/%=!<>|&^~]+/, "operator"],
        [/\s+/, "white"],
      ],

      doubleString: [
        [/\\./, "string.escape"],
        [/"/, "string", "@pop"],
        [/[^\\"]+/, "string"],
      ],

      singleString: [
        [/\\./, "string.escape"],
        [/'/, "string", "@pop"],
        [/[^\\']+/, "string"],
      ],

      tripleDouble: [
        [/"""/, "string", "@pop"],
        [/./, "string"],
      ],

      tripleSingle: [
        [/'''/, "string", "@pop"],
        [/./, "string"],
      ],
    },
  });

  // ========================================
  // PLUG COLORFUL THEME
  // ========================================

  monaco.editor.defineTheme("plug-colorful", {
    base: "vs-dark",
    inherit: true,

    rules: [
      { token: "keyword", foreground: "FF79C6" },
      { token: "variable", foreground: "82AAFF" },
      { token: "module", foreground: "FFB86C" },
      { token: "type", foreground: "8BE9FD" },
      { token: "function", foreground: "50FA7B" },
      { token: "method", foreground: "50FA7B" },
      { token: "builtin", foreground: "56D6C9" },
      { token: "constant", foreground: "FF9AC1" },
      { token: "number", foreground: "BD93F9" },
      { token: "string", foreground: "F1FA8C" },
      { token: "string.escape", foreground: "FF5555" },
      { token: "operator", foreground: "FF79C6" },
      { token: "decorator", foreground: "FFB86C" },
      { token: "self", foreground: "FF9E64" },
      { token: "delimiter", foreground: "FFB86C" },
      { token: "delimiter.dot", foreground: "FF5555" },
      { token: "delimiter.parenthesis", foreground: "FFD866" },
      { token: "delimiter.square", foreground: "82AAFF" },
      { token: "delimiter.curly", foreground: "C792EA" },
      {
        token: "comment",
        foreground: "78869B",
        fontStyle: "italic",
      },
    ],

    colors: {
      "editor.background": "#15151B",
      "editor.foreground": "#82AAFF",
      "editorCursor.foreground": "#FFB86C",

      "editorLineNumber.foreground": "#555568",
      "editorLineNumber.activeForeground": "#FFB86C",

      "editor.lineHighlightBackground": "#20202A",
      "editor.selectionBackground": "#454568",
      "editor.inactiveSelectionBackground": "#303045",

      "editorIndentGuide.background1": "#292936",
      "editorIndentGuide.activeBackground1": "#77778A",

      "editorBracketMatch.background": "#34344A",
      "editorBracketMatch.border": "#FFB86C",

      "editorSuggestWidget.background": "#202027",
      "editorSuggestWidget.border": "#383845",
      "editorSuggestWidget.foreground": "#E5E5EB",
      "editorSuggestWidget.selectedBackground": "#35354A",
      "editorSuggestWidget.highlightForeground": "#FFB86C",

      "editorBracketHighlight.foreground1": "#FFD866",
      "editorBracketHighlight.foreground2": "#82AAFF",
      "editorBracketHighlight.foreground3": "#FF79C6",
      "editorBracketHighlight.foreground4": "#50FA7B",
      "editorBracketHighlight.foreground5": "#FFB86C",
      "editorBracketHighlight.foreground6": "#BD93F9",
    },
  });

  // ========================================
  // EDITOR INITIALIZATION
  // ========================================

  editor = monaco.editor.create(
    document.getElementById("editor"),
    {
      value: `from plug import *

import plug

plug.scriptDetails(
    scriptTitle = "My Script",
    scriptAuthor = "Your Name",
    scriptVersion = "1.0.0",
    scriptDescription = "My Robot program",
    scriptOrganization = "Organization Name",
    scriptLicense = "Private",
    scriptCategory = "Robotics",
    scriptFirmware = "1.0.0",
)
`,
      language: "python",
      theme: "plug-colorful",
      automaticLayout: true,

      fontSize: 14,
      fontFamily: "Cascadia Code, Consolas, monospace",

      cursorSmoothCaretAnimation: "on",
      scrollBeyondLastLine: false,
      wordWrap: "off",

      folding: true,
      foldingStrategy: "indentation",
      showFoldingControls: "always",
      foldingHighlight: true,

      quickSuggestions: true,

      minimap: {
        enabled: false,
      },
    }
  );

  editor.addCommand(monaco.KeyCode.F1, () => {});

  // ========================================
  // AUTOCOMPLETE
  // ========================================

  monaco.languages.registerCompletionItemProvider("python", {
    triggerCharacters: ["."],

    provideCompletionItems(model, position) {
      const word = model.getWordUntilPosition(position);

      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };

      return {
        suggestions: PLUG.commands.map((command) => ({
          label: command.label,

          kind:
            monaco.languages.CompletionItemKind[command.type],

          insertText: command.insertText,

          insertTextRules:
            monaco.languages.CompletionItemInsertTextRule
              .InsertAsSnippet,

          detail: command.detail,
          documentation: command.documentation,
          range,
        })),
      };
    },
  });
});

// ========================================
// DEVICE CONNECTION
// ========================================

connectButton.addEventListener("click", () => {
  PLUG.connected = !PLUG.connected;

  if (PLUG.connected) {
    status.textContent = "PLUGLOCAL connected";
    connectButton.textContent = "Disconnect";

    log("USB connected.");
    log("Connection established.");
  } else {
    executionId++;
    PLUG.running = false;

    status.textContent = "Disconnected";
    connectButton.textContent = "Connect";

    log("Device disconnected.");
  }
});

// ========================================
// PROGRAM EXECUTION
// ========================================

document
  .getElementById("run")
  .addEventListener("click", async () => {
    if (!editor) {
      log("Editor is loading.");
      return;
    }

    if (!PLUG.connected) {
      log("Error: No PLUGLOCAL connected.");
      return;
    }

    if (PLUG.running) {
      log("A program is already running.");
      return;
    }

    const currentExecution = ++executionId;
    const code = editor.getValue();

    output.textContent = "";

    // Check script metadata before uploading.

    status.textContent = "Checking metadata...";

    log("Checking script metadata...");

    const result = checkMetadata(code);

    if (!result.valid) {
      log("");
      log("Metadata validation failed.");
      log("");

      for (const error of result.errors) {
        log(`[ERROR] ${error}`);
      }

      log("");
      log("Upload cancelled.");
      log("Correct the metadata and try again.");

      status.textContent = "Metadata Error";

      return;
    }

    log("Metadata validation successful.");
    log("");

    displayMetadata(result.metadata);

    PLUG.running = true;

    try {
      // Upload program.

      status.textContent = "Uploading...";

      log("Uploading main.py...");

      await delay(700);

      if (currentExecution !== executionId) return;

      log("............Upload Success");

      // Start program.

      status.textContent = "Running";

      log("Starting program...");
      log("");

      const pattern =
        /^\s*print\(\s*(["'])(.*?)\1\s*\)\s*$/gm;

      for (const match of code.matchAll(pattern)) {
        if (currentExecution !== executionId) return;

        log(match[2]);
      }

      await delay(1000);

      if (currentExecution !== executionId) return;

      log("");
      log("Program completed.");

      status.textContent = "PLUG44323LOCAL Connected";
    } catch (error) {
      if (currentExecution !== executionId) return;

      log(`[ERROR] ${error.message}`);
      status.textContent = "Execution Error";
    } finally {
      if (currentExecution === executionId) {
        PLUG.running = false;
      }
    }
  });

// ========================================
// STOP PROGRAM
// ========================================

document
  .getElementById("stop")
  .addEventListener("click", () => {
    if (!PLUG.running) return;

    executionId++;
    PLUG.running = false;

    log("Program stopped.");

    status.textContent = PLUG.connected
      ? "Connected to PLUG44323LOCAL"
      : "Disconnected";
  });
