# PLUGcode

**Real robotics programming. No robot required.**

PLUGcode is a web-based robotics programming environment designed for students, educators, and anyone interested in developing robotics programming skills.

Unlike traditional robotics simulators, PLUGcode does not require physical robots, virtual robot environments, graphical movement simulations, or interactive playgrounds. Instead, it provides a dedicated programming workspace where users can write, execute, and debug robotics programs directly in their browser.

## Why PLUGcode?

Learning robotics should not be limited by access to equipment.

General-purpose programming platforms such as Scratch provide excellent introductions to coding through games, animations, and interactive stories. However, these activities do not always provide the same programming experience as working with robotic devices.

PLUGcode bridges this gap by introducing robotics-specific commands, device ports, motors, LEDs, timing, and control logic in a dedicated programming environment.

Even without a physical robot, programming in PLUGcode feels like programming one.

## Features

- **Python Programming** — Write robotics programs using Python and dedicated PLUG commands.
- **Block Programming** — Learn programming through colorful, drag-and-drop blocks.
- **Built-in Python Runtime** — Execute Python programs directly within your browser.
- **Robotics Command Library** — Work with motors, LEDs, device ports, timing, and serial communication.
- **Intelligent Code Suggestions** — Access programming suggestions while writing Python code.
- **Code Validation** — Identify syntax errors and invalid programming instructions.
- **Output Console** — Monitor program output, execution status, and runtime errors.
- **Script Metadata** — Organize programs with titles, authors, versions, descriptions, and other information.
- **Browser-Based Access** — Start programming without installing desktop software.

## Two Ways to Program

### Python

The Python editor provides a dedicated programming workspace for students learning text-based robotics programming.

Students can write structured programs, define functions, use variables, implement control logic, and interact with robotics-specific commands.

### Blocks

The Blocks editor provides a visual programming experience designed for beginners.

Students can connect programming blocks to create robotics programs without needing to memorize Python syntax.

Both programming environments are designed around the same robotics concepts, helping students transition from visual programming to text-based programming.

## Programming Without Simulation

PLUGcode intentionally does not include:

- A virtual robot playground
- A graphical robot movement window
- A 3D robotics simulator
- Sprites or animated characters
- Game development tools
- Virtual reality environments

Instead, PLUGcode focuses on the programming itself.

Students interact with device ports, motor speeds, LED states, timing, and program output through a software-based robotics runtime.

This allows students to concentrate on understanding how robotics programs work rather than managing a virtual environment.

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

## Supported Robotics Commands

| Command | Description |
|---|---|
| `Motor(port)` | Initializes a motor on a specified port. |
| `motor.spin(speed)` | Spins a motor at a specified speed. |
| `motor.stop()` | Stops a motor. |
| `LED(port)` | Initializes an LED on a specified port. |
| `led.on()` | Turns an LED on. |
| `led.off()` | Turns an LED off. |
| `Serial(message)` | Displays a message in the output console. |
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

## Getting Started

1. Open PLUGcode in a supported web browser.
2. Select Python or Blocks from the File menu.
3. Click **Connect** to initialize the programming runtime.
4. Write your Python program or assemble your programming blocks.
5. Click **Run** to execute your program.
6. Review the output console.
7. Debug, improve, and experiment with your program.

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

## System Requirements

- A modern web browser
- JavaScript enabled
- WebAssembly support
- An internet connection to load required libraries

No physical robotics kit or desktop application is required.

## Educational Philosophy

PLUGcode is built around the belief that robotics programming should be accessible regardless of equipment availability.

By separating programming practice from physical hardware and graphical simulation, students can focus on developing the knowledge and confidence needed to program robotic systems.

PLUGcode is not intended to replace hands-on robotics education. Physical robots remain important for learning mechanical design, sensor behavior, environmental interaction, and real-world testing.

Instead, PLUGcode complements practical robotics education by providing a dedicated space to strengthen programming skills anywhere.

## Project Vision

To make robotics programming accessible to every learner, regardless of their access to physical equipment.

---

**No physical robot. No virtual playground. Just robotics programming.**

**PLUGcode — Learn robotics. Code anywhere.**
