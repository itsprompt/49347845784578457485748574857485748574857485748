let editor;
let worker = null;
let executionId = 0;
let connecting = false;
let executionStarted = 0;
const isBlocksMode = Boolean(document.getElementById("blocklyEditor"));

const output = document.getElementById("output");
const status = document.getElementById("status");
const connectButton = document.getElementById("connect");
const runButton = document.getElementById("run");
const stopButton = document.getElementById("stop");
function playAudio(method, ...args) {
  try {
    const result = window.PLUGAudio?.[method]?.(...args);

    if (result && typeof result.catch === "function") {
      result.catch((error) => {
        console.warn("PLUGAudio:", error);
      });
    }
  } catch (error) {
    console.warn("PLUGAudio:", error);
  }
}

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

// ==================================================
// TERMINAL
// ==================================================

function log(message, level = "info", source = "PLUG") {
  const line = document.createElement("div");
  line.className = `terminal-line terminal-${level}`;

  const timestamp = document.createElement("span");
  timestamp.className = "terminal-time";
  timestamp.textContent = new Date().toLocaleTimeString("en-GB", {
    hour12: false,
  });

  const badge = document.createElement("span");
  badge.className = "terminal-level";
  badge.textContent = level.toUpperCase().padEnd(7);

  const origin = document.createElement("span");
  origin.className = "terminal-source";
  origin.textContent = `[${source}]`;

  const content = document.createElement("span");
  content.className = "terminal-message";
  content.textContent = String(message);

  line.append(timestamp, badge, origin, content);
  output.appendChild(line);

  output.scrollTop = output.scrollHeight;
}

function terminalWrite(message, isError = false) {
  const line = document.createElement("div");

  line.className = isError
    ? "terminal-stdout terminal-error"
    : "terminal-stdout";

  line.textContent = String(message);

  output.appendChild(line);
  output.scrollTop = output.scrollHeight;
}

function terminalDivider() {
  const divider = document.createElement("div");
  divider.className = "terminal-divider";
  output.appendChild(divider);
}

function clearTerminal() {
  output.replaceChildren();
}

function setStatus(message, state = "idle") {
  status.textContent = message;
  status.dataset.state = state;
}

function updateControls() {
  connectButton.disabled = connecting;
  runButton.disabled = !PLUG.connected || PLUG.running || connecting;

  stopButton.disabled = !PLUG.running;
}

// ==================================================
// PYTHON VALIDATOR AND RUNTIME
// ==================================================

const pythonRuntime = String.raw`
import ast
import json
import re
import sys
import types
import traceback
from js import emitSimuEvent

def emit_simu(event, **data):
    emitSimuEvent(json.dumps({
        "event": event,
        **data
    }))

REQUIRED_FIELDS = (
    "scriptTitle",
    "scriptAuthor",
    "scriptVersion",
    "scriptDescription",
    "scriptOrganization",
    "scriptLicense",
    "scriptCategory",
    "scriptFirmware",
)

VERSION_PATTERN = re.compile(
    r"^(0|[1-9][0-9]*)\."
    r"(0|[1-9][0-9]*)\."
    r"(0|[1-9][0-9]*)$"
)

def diagnostic(message, node=None, line=None, column=None):
    return {
        "message": message,
        "line": line or getattr(node, "lineno", 1),
        "column": column or (
            getattr(node, "col_offset", 0) + 1
        ),
        "severity": "error",
    }

def validate_script(source):
    errors = []
    metadata = {}

    # Compile using the actual Python compiler.
    try:
        compile(source, "main.py", "exec")
        tree = ast.parse(source, filename="main.py")

    except SyntaxError as error:
        return json.dumps({
            "valid": False,
            "metadata": {},
            "errors": [
                diagnostic(
                    error.msg,
                    line=error.lineno,
                    column=error.offset
                )
            ],
            "stage": "syntax"
        })

    # Find actual function calls, not text matches.
    blocks = []

    for node in ast.walk(tree):
        if not isinstance(node, ast.Call):
            continue

        function = node.func

        if (
            isinstance(function, ast.Attribute)
            and isinstance(function.value, ast.Name)
            and function.value.id == "plug"
            and function.attr == "scriptDetails"
        ):
            blocks.append(node)

    if not blocks:
        errors.append(
            diagnostic("Missing plug.scriptDetails() declaration.")
        )

    elif len(blocks) > 1:
        for block in blocks[1:]:
            errors.append(
                diagnostic(
                    "Duplicate scriptDetails() declaration.",
                    block
                )
            )

    if blocks:
        block = blocks[0]

        # Metadata must be declared at module level.
        top_level = any(
            isinstance(statement, ast.Expr)
            and statement.value is block
            for statement in tree.body
        )

        if not top_level:
            errors.append(
                diagnostic(
                    "scriptDetails() must be declared at module level.",
                    block
                )
            )

        if block.args:
            errors.append(
                diagnostic(
                    "Metadata requires named keyword arguments.",
                    block
                )
            )

        seen = set()

        for keyword in block.keywords:
            key = keyword.arg

            if key is None:
                errors.append(
                    diagnostic(
                        "Metadata dictionary unpacking is not allowed.",
                        keyword
                    )
                )
                continue

            if key in seen:
                errors.append(
                    diagnostic(
                        f"Duplicate metadata field: {key}",
                        keyword
                    )
                )
                continue

            seen.add(key)

            if key not in REQUIRED_FIELDS:
                errors.append(
                    diagnostic(
                        f"Unknown metadata field: {key}",
                        keyword
                    )
                )
                continue

            value = keyword.value

            if (
                not isinstance(value, ast.Constant)
                or not isinstance(value.value, str)
            ):
                errors.append(
                    diagnostic(
                        f"{key} must be a string literal.",
                        value
                    )
                )
                continue

            if not value.value.strip():
                errors.append(
                    diagnostic(
                        f"{key} cannot be empty.",
                        value
                    )
                )
                continue

            metadata[key] = value.value

            if key in ("scriptVersion", "scriptFirmware"):
                if not VERSION_PATTERN.fullmatch(value.value):
                    errors.append(
                        diagnostic(
                            f"{key} must use X.Y.Z version format.",
                            value
                        )
                    )

        for field in REQUIRED_FIELDS:
            if field not in seen:
                errors.append(
                    diagnostic(
                        f"Missing required metadata: {field}",
                        block
                    )
                )

    return json.dumps({
        "valid": len(errors) == 0,
        "metadata": metadata,
        "errors": errors,
        "stage": "metadata"
    })


# PLUG device runtime

import time
import math

plug_module = types.ModuleType("plug")

device_ports = {}

def validate_port(port):
    if type(port) is not int:
        raise TypeError("Port must be an integer.")

    if port < 1:
        raise ValueError("Invalid port number.")

def register_device(port, device_type):
    validate_port(port)

    if port in device_ports:
        device = device_ports[port]

        if device["type"] != device_type:
            raise RuntimeError(
                f"Port {port} is already assigned to "
                f"{device['type']}."
            )

        return device

    device = {
        "type": device_type,
        "speed": 0,
        "running": False,
        "enabled": False,
    }

    device_ports[port] = device

    return device


def script_details(**kwargs):
    plug_module.metadata = kwargs


def serial(message):
    print(message, flush=True)
    emit_simu("serial", message=str(message))


def wait(seconds):
    if type(seconds) not in (int, float):
        raise TypeError("Duration must be a number.")

    if not math.isfinite(seconds) or seconds < 0:
        raise ValueError("Invalid duration.")

    time.sleep(seconds)

class Motor:
    def __init__(self, port):
        self.port = port
        self._state = register_device(port, "Motor")

    @property
    def speed(self):
        return self._state["speed"]

    @property
    def running(self):
        return self._state["running"]

    def spin(self, speed):
        if type(speed) not in (int, float):
            raise TypeError("Motor speed must be a number.")

        if not math.isfinite(speed) or not -100 <= speed <= 100:
            raise ValueError(
                "Motor speed must be between -100 and 100."
            )

        self._state["speed"] = speed
        self._state["running"] = speed != 0

        emit_simu(
            "motor",
            port=self.port,
            speed=speed
        )

    def stop(self):
        self._state["speed"] = 0
        self._state["running"] = False

        emit_simu(
            "motor",
            port=self.port,
            speed=0
        )

class LED:
    def __init__(self, port):
        self.port = port
        self._state = register_device(port, "LED")

    @property
    def enabled(self):
        return self._state["enabled"]

    def on(self):
        self._state["enabled"] = True

        emit_simu(
            "led",
            port=self.port,
            enabled=True
        )

    def off(self):
        self._state["enabled"] = False

        emit_simu(
            "led",
            port=self.port,
            enabled=False
        )


plug_module.scriptDetails = script_details
plug_module.Serial = serial
plug_module.Motor = Motor
plug_module.LED = LED
plug_module.wait = wait

plug_module.__all__ = [
    "scriptDetails",
    "Serial",
    "Motor",
    "LED",
    "wait",
]

sys.modules["plug"] = plug_module

def execute_script(source):
    device_ports.clear()
    emit_simu("reset")
    namespace = {
        "__name__": "__main__",
        "__file__": "main.py",
    }

    try:
        compiled = compile(source, "main.py", "exec")
        exec(compiled, namespace)

        return json.dumps({
            "success": True,
            "exitCode": 0,
        })

    except BaseException as error:
        frames = traceback.extract_tb(error.__traceback__)

        user_frames = [
            frame for frame in frames
            if frame.filename == "main.py"
        ]

        line = (
            user_frames[-1].lineno
            if user_frames
            else getattr(error, "lineno", 1)
        )

        return json.dumps({
            "success": False,
            "exitCode": 1,
            "message": str(error),
            "type": type(error).__name__,
            "line": line,
            "traceback": traceback.format_exc(),
        })
`;

// ==================================================
// WEB WORKER
// ==================================================

const workerSource = `
let python = null;
let activeExecution = null;

self.emitSimuEvent = function(payload) {
    self.postMessage({
        type: "simu",
        id: activeExecution,
        payload: JSON.parse(payload)
    });
};

async function initialize() {
  importScripts(
    "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide.js"
  );

  python = await loadPyodide({
    indexURL:
      "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/"
  });

  python.setStdout({
    batched(message) {
      self.postMessage({
        type: "stdout",
        id: activeExecution,
        message
      });
    }
  });

  python.setStderr({
    batched(message) {
      self.postMessage({
        type: "stderr",
        id: activeExecution,
        message
      });
    }
  });

  await python.runPythonAsync(
    ${JSON.stringify(pythonRuntime)}
  );

  self.postMessage({
    type: "ready",
    version: python.runPython(
      "sys.version.split()[0]"
    )
  });
}

self.onmessage = async function(event) {
  const data = event.data;

  try {
    if (data.type === "initialize") {
      await initialize();
      return;
    }

    if (!python) {
      throw new Error("Python runtime is unavailable.");
    }

    activeExecution = data.id;

    if (data.type === "validate") {
      const validate = python.globals.get(
        "validate_script"
      );

      try {
        const result = JSON.parse(
          validate(data.code)
        );

        self.postMessage({
          type: "validation",
          id: data.id,
          result
        });
      } finally {
        validate.destroy();
      }
    }

    if (data.type === "execute") {
      const execute = python.globals.get(
        "execute_script"
      );

      try {
        const result = JSON.parse(
          execute(data.code)
        );

        self.postMessage({
          type: "completed",
          id: data.id,
          result
        });
      } finally {
        execute.destroy();
      }
    }

  } catch (error) {
    self.postMessage({
      type: "error",
      id: data.id,
      message: error.message
    });
  }
};
`;

function sendToSimu(payload) {
  switch (payload.event) {
    case "motor":
      playAudio("motor", payload.port, payload.speed);
      break;

    case "led":
      playAudio(payload.enabled ? "ledOn" : "ledOff");
      break;

    case "stop":
      playAudio("stopAllMotors");
      break;

    case "reset":
      playAudio("stopSpeaking");
      playAudio("reset");
      break;

    case "serial":
      playAudio("speak", payload.message);
      break;
  }

  const frame = document.getElementById("simuFrame");

  if (frame?.contentWindow) {
    frame.contentWindow.postMessage(
      {
        ...payload,
        type: "plug-simu",
      },
      window.location.origin,
    );
  }
}

window.addEventListener("message", (event) => {
  const frame = document.getElementById("simuFrame");

  if (event.origin !== window.location.origin) return;
  if (event.source !== frame?.contentWindow) return;

  if (event.data?.type === "plug-simu-reset-request") {
    if (PLUG.running) {
      stopButton.click();
    }

    sendToSimu({ event: "reset" });
  }
});

// ==================================================
// EDITOR DIAGNOSTICS
// ==================================================

function clearDiagnostics() {
  if (isBlocksMode || !editor) return;

  monaco.editor.setModelMarkers(editor.getModel(), "plug-validator", []);
}

function showDiagnostics(errors) {
  if (isBlocksMode || !editor) return;

  const model = editor.getModel();

  const markers = errors.map((error) => {
    const line = Math.max(1, Math.min(error.line || 1, model.getLineCount()));

    const maxColumn = model.getLineMaxColumn(line);

    const column = Math.max(1, Math.min(error.column || 1, maxColumn));

    return {
      severity: monaco.MarkerSeverity.Error,
      message: error.message,
      source: "PLUG Validator",
      startLineNumber: line,
      startColumn: column,
      endLineNumber: line,
      endColumn: Math.min(column + 1, maxColumn),
    };
  });

  monaco.editor.setModelMarkers(model, "plug-validator", markers);
}

// ==================================================
// METADATA DISPLAY
// ==================================================

function displayMetadata(metadata) {
  terminalDivider();

  log("Script manifest", "info", "MANIFEST");

  const labels = {
    scriptTitle: "Title",
    scriptAuthor: "Author",
    scriptVersion: "Version",
    scriptDescription: "Description",
    scriptOrganization: "Organization",
    scriptLicense: "License",
    scriptCategory: "Category",
    scriptFirmware: "Firmware target",
  };

  for (const field of metadataFields) {
    const label = labels[field].padEnd(17);
    terminalWrite(`  ${label} ${metadata[field]}`);
  }

  terminalDivider();
}

// ==================================================
// MONACO CONFIGURATION
// ==================================================
if (!isBlocksMode) {
  require.config({
    paths: {
      vs: "https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min/vs",
    },
  });

  require(["vs/editor/editor.main"], function () {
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

          [/\b(def)(\s+)([a-zA-Z_]\w*)/, ["keyword", "white", "function"]],

          [/\b(class)(\s+)([a-zA-Z_]\w*)/, ["keyword", "white", "type"]],

          [/@[a-zA-Z_]\w*/, "decorator"],

          [/[rRuUbBfF]{0,2}"""/, "string", "@tripleDouble"],
          [/[rRuUbBfF]{0,2}'''/, "string", "@tripleSingle"],

          [/[rRuUbBfF]{0,2}"/, "string", "@doubleString"],
          [/[rRuUbBfF]{0,2}'/, "string", "@singleString"],

          [/\b0[xX][0-9a-fA-F_]+\b/, "number"],
          [/\b0[bB][01_]+\b/, "number"],
          [/\b0[oO][0-7_]+\b/, "number"],

          [/\b\d[\d_]*(?:\.[\d_]+)?(?:[eE][+-]?\d+)?[jJ]?/, "number"],

          [
            /\b[A-Z][a-zA-Z0-9_]*\b/,
            {
              cases: {
                "@constants": "constant",
                "@default": "type",
              },
            },
          ],

          [/([.])([a-zA-Z_]\w*)(?=\s*\()/, ["delimiter.dot", "method"]],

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

        "editorError.foreground": "#FF5555",
        "editorWarning.foreground": "#FFB86C",
        "editorOverviewRuler.errorForeground": "#FF5555",
      },
    });

    editor = monaco.editor.create(document.getElementById("editor"), {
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
      renderValidationDecorations: "on",

      minimap: {
        enabled: false,
      },
    });
    editor.updateOptions({
      contextmenu: false,
    });
    editor.addCommand(monaco.KeyCode.F1, () => {});

    editor.onDidChangeModelContent(() => {
      clearDiagnostics();
    });

    // Metadata autocomplete.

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

        const commands = PLUG.commands.map((command) => ({
          label: command.label,

          kind:
            monaco.languages.CompletionItemKind[command.type] ??
            monaco.languages.CompletionItemKind.Function,

          insertText: command.insertText,

          insertTextRules:
            monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,

          detail: command.detail,
          documentation: command.documentation,
          range,
        }));

        const metadata = metadataFields.map((field) => ({
          label: field,
          kind: monaco.languages.CompletionItemKind.Property,
          insertText: field + ' = "${1:value}"',

          insertTextRules:
            monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,

          detail: "PLUG script metadata",
          range,
        }));

        return {
          suggestions: [...commands, ...metadata],
        };
      },
    });
  });
}
// ==================================================
// RUNTIME CONNECTION
// ==================================================

let activeCode = "";
let activeModelVersion = null;
let validationStarted = 0;
let connectionStarted = 0;

function finishExecution(message, state = "ready") {
  PLUG.running = false;

  setStatus(message, state);
  updateControls();

  sendToSimu({ event: "stop" });

  playAudio(state === "error" ? "error" : "success");
}

function disconnectRuntime() {
  executionId++;

  if (worker) {
    worker.terminate();
    worker = null;
  }

  connecting = false;
  PLUG.connected = false;
  PLUG.running = false;

  connectButton.textContent = "Connect";

  setStatus("Disconnected", "idle");
  updateControls();

  playAudio("stopSpeaking");
  playAudio("reset");
  sendToSimu({ event: "stop" });
}

function connectRuntime() {
  if (connecting || PLUG.connected) return;

  connecting = true;
  connectionStarted = performance.now();

  setStatus("Initializing runtime", "busy");
  updateControls();

  log("Initializing Python runtime.", "info", "RUNTIME");
  log("Loading WebAssembly environment.", "info", "RUNTIME");

  try {
    const blob = new Blob([workerSource], {
      type: "application/javascript",
    });

    const url = URL.createObjectURL(blob);

    try {
      worker = new Worker(url);
    } finally {
      URL.revokeObjectURL(url);
    }

    worker.onmessage = handleWorkerMessage;

    worker.onerror = function (event) {
      log(event.message || "Python worker failed.", "error", "RUNTIME");

      disconnectRuntime();
      setStatus("Runtime unavailable", "error");
    };

    worker.postMessage({
      type: "initialize",
    });
  } catch (error) {
    log(error.message, "error", "RUNTIME");
    disconnectRuntime();
    setStatus("Runtime unavailable", "error");
  }
}

// ==================================================
// WORKER MESSAGE HANDLER
// ==================================================

function handleWorkerMessage(event) {
  const data = event.data;

  if (data.id != null && data.id !== executionId) {
    return;
  }

  switch (data.type) {
    case "ready": {
      connecting = false;
      PLUG.connected = true;
      playAudio("connect");

      const elapsed = (performance.now() - connectionStarted).toFixed(0);

      connectButton.textContent = "Disconnect";

      log(`Python ${data.version} initialized.`, "success", "RUNTIME");

      log(`Runtime ready in ${elapsed} ms.`, "success", "RUNTIME");

      log("Execution target: Local WebAssembly", "info", "SYSTEM");

      log("Connected to PLUGLOCAL3243.", "info", "DEVICE");

      setStatus("Local runtime ready", "ready");
      updateControls();
      break;
    }

    case "validation": {
      const result = data.result;

      const elapsed = (performance.now() - validationStarted).toFixed(2);

      if (!result.valid) {
        for (const error of result.errors) {
          log(
            `main.py:${error.line}:${error.column} ${error.message}`,
            "error",
            "VALIDATOR",
          );
        }

        if (
          !isBlocksMode &&
          editor &&
          editor.getModel().getVersionId() === activeModelVersion
        ) {
          showDiagnostics(result.errors);
        }

        terminalDivider();

        log(
          `Validation failed: ${result.errors.length} error(s).`,
          "error",
          "BUILD",
        );

        log(`Build terminated after ${elapsed} ms.`, "error", "BUILD");

        finishExecution("Validation failed", "error");
        return;
      }

      log("Python compilation passed.", "success", "COMPILER");

      log(
        `${metadataFields.length}/${metadataFields.length} metadata fields validated.`,
        "success",
        "VALIDATOR",
      );

      log(`Validation completed in ${elapsed} ms.`, "success", "BUILD");

      displayMetadata(result.metadata);

      log("Executing main.py", "info", "RUNTIME");

      terminalDivider();

      setStatus("Running", "busy");

      executionStarted = performance.now();

      worker.postMessage({
        type: "execute",
        id: executionId,
        code: activeCode,
      });

      break;
    }

    case "stdout":
      terminalWrite(data.message);
      break;

    case "stderr":
      terminalWrite(data.message, true);
      break;

    case "completed": {
      const elapsed = (performance.now() - executionStarted).toFixed(2);

      terminalDivider();

      if (data.result.success) {
        log("Process exited with code 0.", "success", "PROCESS");

        log(`Execution time: ${elapsed} ms.`, "info", "PROCESS");

        finishExecution("Local runtime ready");
      } else {
        terminalWrite(data.result.traceback, true);

        log(`${data.result.type}: ${data.result.message}`, "error", "RUNTIME");

        log(
          `Process exited with code ${data.result.exitCode}.`,
          "error",
          "PROCESS",
        );

        log(`Execution time: ${elapsed} ms.`, "info", "PROCESS");

        if (
          !isBlocksMode &&
          editor &&
          editor.getModel().getVersionId() === activeModelVersion
        ) {
          showDiagnostics([
            {
              message: `${data.result.type}: ${data.result.message}`,
              line: data.result.line,
              column: 1,
            },
          ]);
        }

        finishExecution("Execution failed", "error");
      }

      break;
    }

    case "error": {
      log(data.message, "error", "RUNTIME");

      if (connecting) {
        disconnectRuntime();
        setStatus("Initialization failed", "error");
      } else {
        finishExecution("Runtime error", "error");
      }

      break;
    }
    case "simu": {
      sendToSimu(data.payload);
      break;
    }
  }
}

// ==================================================
// CONNECT BUTTON
// ==================================================
connectButton.addEventListener("click", () => {
  if (connecting) return;

  playAudio("init");

  if (PLUG.connected) {
    playAudio("disconnect");

    disconnectRuntime();

    log("Local runtime disconnected.", "info", "RUNTIME");

    return;
  }

  connectRuntime();
});

// ==================================================
// RUN BUTTON
// ==================================================
runButton.addEventListener("click", () => {
  if (!PLUG.connected || !worker) {
    log("Connect the runtime first.", "error", "RUNTIME");
    return;
  }

  if (PLUG.running) return;

  clearTerminal();
  clearDiagnostics();

  try {
    if (isBlocksMode) {
      if (!window.PLUGBlocks) {
        throw new Error("Block editor failed to initialize.");
      }

      activeCode = window.PLUGBlocks.getCode();
      activeModelVersion = null;
    } else {
      if (!editor) {
        throw new Error("Python editor is not ready.");
      }

      activeCode = editor.getValue();
      activeModelVersion = editor.getModel().getVersionId();
    }
  } catch (error) {
    log(error.message, "error", "EDITOR");
    setStatus("Code generation failed", "error");
    return;
  }

  executionId++;
  PLUG.running = true;
  playAudio("run");

  updateControls();
  setStatus("Validating main.py", "busy");

  const bytes = new TextEncoder().encode(activeCode).length;
  const lines = activeCode.split("\n").length;

  log("Build started.", "info", "BUILD");

  if (isBlocksMode) {
    log("Blockly source converted to Python.", "success", "GENERATOR");
  }

  log(`Source: main.py (${lines} lines, ${bytes} bytes)`, "info", "BUILD");

  log("Compiling Python source and inspecting AST.", "info", "COMPILER");

  validationStarted = performance.now();

  try {
    worker.postMessage({
      type: "validate",
      id: executionId,
      code: activeCode,
    });
  } catch (error) {
    log(error.message, "error", "RUNTIME");
    finishExecution("Build failed", "error");
  }
});

// ==================================================
// STOP BUTTON
// ==================================================

stopButton.addEventListener("click", () => {
  if (!PLUG.running) return;

  disconnectRuntime();

  terminalDivider();

  log("Execution terminated by user.", "warn", "PROCESS");
  log("Python worker terminated.", "info", "RUNTIME");
  log("Reconnect the runtime before running again.", "info", "RUNTIME");

  setStatus("Execution stopped", "idle");

  playAudio("stop");
});

// ==================================================
// INITIAL STATE
// ==================================================

PLUG.connected = false;
PLUG.running = false;

setStatus("Disconnected", "idle");
updateControls();

log("PLUG IDE initialized.", "info", "SYSTEM");

log("Waiting for runtime connection.", "info", "SYSTEM");
// ==================================================
// MENU BAR
// ==================================================
if (!isBlocksMode) {
  const fileMenuButton = document.getElementById("fileMenuButton");
  const fileMenu = document.getElementById("fileMenu");

  function closeFileMenu() {
    fileMenu.hidden = true;
    fileMenuButton.setAttribute("aria-expanded", "false");
  }

  fileMenuButton.addEventListener("click", (event) => {
    event.stopPropagation();

    fileMenu.hidden = !fileMenu.hidden;

    fileMenuButton.setAttribute("aria-expanded", String(!fileMenu.hidden));
  });

  document.addEventListener("click", (event) => {
    if (!fileMenu.contains(event.target)) {
      closeFileMenu();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeFileMenu();
    }
  });
}
if (!isBlocksMode) {
  const fileInput = document.getElementById("projectFileInput");

  fileInput.accept = ".plugpy";

  function savePythonProject() {
    if (!editor) return;

    const blob = new Blob([editor.getValue()], {
      type: "text/plain;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "main.plugpy";
    link.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  document.getElementById("saveProject").addEventListener("click", (event) => {
    event.preventDefault();
    savePythonProject();
  });

  document.getElementById("openProject").addEventListener("click", (event) => {
    event.preventDefault();
    fileInput.click();
  });

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files[0];

    if (!file || !editor) return;

    try {
      if (!file.name.toLowerCase().endsWith(".plugpy")) {
        throw new Error("Invalid PLUG Python project.");
      }

      editor.setValue(await file.text());
    } catch (error) {
      alert(error.message);
    } finally {
      fileInput.value = "";
    }
  });

  document.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
      event.preventDefault();
      savePythonProject();
    }
  });
}
