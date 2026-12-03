const PLUG = {
  connected: false,
  running: false,

  commands: [
    {
      label: "Motor",
      insertText: "Motor(${1:1})",
      detail: "Motor(port)",
      documentation: "Initializes a motor on the specified port.",
      type: "Class",
    },
    {
      label: "Serial",
      insertText: "Serial('Hello World!')",
      detail: "Serial('message')",
      documentation: "Send messages to your plug",
      type: "Class",
    },
    {
      label: "LED",
      insertText: "LED(${1:2})",
      detail: "LED(port)",
      documentation: "Initializes an LED on the specified port.",
      type: "Class",
    },
    {
      label: "wait",
      insertText: "wait(${1:1})",
      detail: "wait(seconds)",
      documentation: "Waits for the specified number of seconds.",
      type: "Function",
    },
    {
      label: "spin",
      insertText: "spin(${1:100})",
      detail: "Motor.spin(speed)",
      documentation: "Spins the motor at the specified speed.",
      type: "Method",
    },
    {
      label: "stop",
      insertText: "stop()",
      detail: "Motor.stop()",
      documentation: "Stops the motor.",
      type: "Method",
    },
    {
      label: "on",
      insertText: "on()",
      detail: "LED.on()",
      documentation: "Turns the LED on.",
      type: "Method",
    },
    {
      label: "off",
      insertText: "off()",
      detail: "LED.off()",
      documentation: "Turns the LED off.",
      type: "Method",
    },
  ],
};
