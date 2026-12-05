# PLUGcode

**Real robotics programming. No robot required.**

PLUGcode is a web-based robotics programming environment designed for students, educators, and anyone interested in developing robotics programming skills.

Combining Python programming, visual block programming, and an integrated robot simulator, PLUGcode allows users to write, execute, debug, and visualize robotics programs directly in their browser.

Students can control virtual motors, activate LEDs, observe robot movement, hear synthesized sound effects, and interact with a programmable virtual robot without requiring physical robotics equipment.

## Why PLUGcode?

Learning robotics should not be limited by access to equipment.

General-purpose programming platforms such as Scratch provide excellent introductions to coding through games, animations, and interactive stories. However, these activities do not always provide the same programming experience as working with robotic devices.

PLUGcode bridges this gap by introducing robotics-specific commands, device ports, motors, LEDs, timing, and control logic in a dedicated programming environment.

Through integrated simulation and real Python execution, students can observe how their programming instructions affect a virtual robot.

Even without a physical robot, programming in PLUGcode feels like programming one.

## Features

- **Python Programming** — Write robotics programs using Python and dedicated PLUG commands.
- **Block Programming** — Create robotics programs through drag-and-drop programming blocks.
- **PLUGcode Simu** — Observe robot behavior through an integrated graphical simulation environment.
- **Real-Time Robot Movement** — Control the robot's movement, speed, and direction using motor commands.
- **Motor Animation** — Visualize motor operation during program execution.
- **LED Simulation** — Observe changes to the robot's LED states.
- **Synthesized Sound Effects** — Experience motor sounds, connection tones, LED feedback, and execution notifications.
- **Robot Speech** — Receive spoken feedback through serial communication.
- **Built-in Python Runtime** — Execute Python programs directly within your browser.
- **Robotics Command Library** — Work with motors, LEDs, device ports, timing, and serial communication.
- **Intelligent Code Suggestions** — Access programming suggestions while writing Python code.
- **Code Validation** — Identify syntax errors and invalid programming instructions.
- **Output Console** — Monitor program output, execution status, and runtime errors.
- **Script Metadata** — Organize programs with titles, authors, versions, descriptions, and other information.
- **Browser-Based Access** — Start programming without installing desktop software.

## PLUGcode Simu

PLUGcode Simu is an integrated robotics simulation environment that provides visual and audible feedback during program execution.

Available alongside both the Python and Blocks editors, the simulator allows students to observe robot behavior without leaving their programming workspace.

### Motor Control

Control virtual motors using dedicated robotics commands. Motor speed and direction determine the robot's movement within the simulation environment.

Motor animations and synthesized motor sounds provide additional feedback during operation.

### LED Control

Activate and deactivate virtual LEDs using programming commands. Changes are reflected visually within the simulator.

### Serial Communication

The `Serial()` command displays messages in the output console and allows the virtual robot to acknowledge messages through speech synthesis.

For example:

```python
Serial("Hello World")
```

The robot responds:

> Code sent: Hello World

### Audio Feedback

PLUGcode generates sound effects directly within the browser using the Web Audio API.

Audio feedback includes:

- Motor operation
- Motor speed changes
- LED activation and deactivation
- Runtime connection and disconnection
- Program execution
- Successful program completion
- Execution errors

Sound effects are generated programmatically without requiring prerecorded audio files.

### Simulation Reset

Reset the virtual robot to its initial position and restore its simulation state before beginning another programming experiment.

## Two Ways to Program

### Python

The Python editor provides a dedicated programming workspace for students learning text-based robotics programming.

Powered by Monaco Editor, the Python environment includes syntax highlighting, intelligent code suggestions, code folding, validation, and runtime diagnostics.

Students can write structured programs, define functions, use variables, implement control logic, and interact with robotics-specific commands.

The integrated simulator provides visual and audible feedback during program execution.

### Blocks

The Blocks editor provides a visual programming experience designed for beginners.

Powered by Blockly, students can connect programming blocks to create robotics programs without needing to memorize Python syntax.

Visual programs are converted into Python code and executed using the same runtime as the Python editor.

Both programming environments share the same robotics command library and simulation system, helping students transition from visual programming to text-based programming.

## Designed for Learning at Home

PLUGcode makes robotics programming practice possible outside the classroom.

Students do not need to purchase a robotics kit, borrow school equipment, or install a complicated simulation environment to continue developing their programming skills.

PLUGcode is suitable for:

- Independent learning
- Classroom instruction
- Robotics homework
- Programming exercises
- Robotics competition programming practice
- Preparing for physical robotics projects
- Learning Python through robotics
- Virtual robotics experimentation

## Supported Robotics Commands

| Command | Description |
|---|---|
| `Motor(port)` | Initializes a motor on a specified port. |
| `motor.spin(speed)` | Spins a motor at a specified speed between -100 and 100. |
| `motor.stop()` | Stops a motor. |
| `motor.speed` | Returns the current motor speed. |
| `motor.running` | Returns whether the motor is running. |
| `LED(port)` | Initializes an LED on a specified port. |
| `led.on()` | Turns an LED on. |
| `led.off()` | Turns an LED off. |
| `led.enabled` | Returns the current LED state. |
| `Serial(message)` | Displays a message in the output console and produces spoken feedback. |
| `wait(seconds)` | Pauses program execution. |

## Example Program

The following program initializes a motor and an LED, runs the motor for three seconds, and then stops it.

```python
from plug import *
import plug

plug.scriptDetails(
    scriptTitle="Motor and LED Control",
    scriptAuthor="Student",
    scriptVersion="1.0.0",
    scriptDescription="Basic robotics program",
    scriptOrganization="BitCode Academy",
    scriptLicense="Private",
    scriptCategory="Robotics",
    scriptFirmware="1.0.0"
)

motor = Motor(1)
led = LED(2)

Serial("Program started")

led.on()
motor.spin(50)

wait(3)

motor.stop()
led.off()

Serial("Program completed")
```

During execution, students can observe the robot's movement, LED state, motor sounds, spoken messages, and terminal output.

## Getting Started

1. Open PLUGcode in a supported web browser.
2. Select Python or Blocks from the File menu.
3. Click **Connect** to initialize the programming runtime.
4. Write your Python program or assemble your programming blocks.
5. Click **Run** to execute your program.
6. Observe the robot's behavior in PLUGcode Simu.
7. Review the output console.
8. Debug, improve, and experiment with your program.

The Connect button initializes the software runtime. A physical robot connection is not required.

## Learning Objectives

PLUGcode helps students develop skills in:

- Computational thinking
- Sequential programming
- Variables and data types
- Conditional statements
- Loops and repetition
- Functions and reusable code
- Motor and LED control
- Device port management
- Serial communication
- Robot movement and direction
- Program validation
- Debugging and troubleshooting
- Algorithm development
- Robotics programming logic

## Technologies

PLUGcode is built using modern web technologies:

| Technology | Purpose |
|---|---|
| HTML | Application structure |
| CSS | Interface design |
| JavaScript | Application functionality |
| Monaco Editor | Python code editing |
| Blockly | Visual block programming |
| Pyodide | Browser-based Python execution |
| WebAssembly | Python runtime support |
| Web Workers | Background program execution |
| SVG | Simulation rendering and motor animation |
| Web Audio API | Procedurally generated sound effects |
| Web Speech API | Robot speech synthesis |
| Window Messaging API | Communication between the programming environment and simulator |

## System Requirements

- A modern web browser
- JavaScript enabled
- WebAssembly support
- An internet connection to load required libraries
- Web Audio API support for sound effects
- Speech synthesis support for spoken feedback

No physical robotics kit or desktop application is required.

## Educational Philosophy

PLUGcode is built around the belief that robotics programming should be accessible regardless of equipment availability.

By combining programming practice with an integrated simulation environment, students can experiment with robotics concepts, observe program behavior, and develop the knowledge and confidence needed to program robotic systems.

PLUGcode is not intended to replace hands-on robotics education. Physical robots remain important for learning mechanical design, sensor behavior, environmental interaction, and real-world testing.

Instead, PLUGcode complements practical robotics education by providing an accessible environment for developing programming skills, experimenting with control logic, and understanding fundamental robotics concepts.

## Project Vision

To make robotics programming accessible to every learner, regardless of their access to physical equipment.

PLUGcode aims to provide a unified educational robotics programming environment that combines accessible programming tools, real Python execution, interactive simulation, and immediate feedback.

---

**No physical robot required. Just code, simulate, and learn.**

**PLUGcode — Learn robotics. Code anywhere.**
