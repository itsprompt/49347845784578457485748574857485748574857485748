const robot = document.getElementById("robot");

const robotLEDOn = document.getElementById("robotLEDOn");
const robotLEDOff = document.getElementById("robotLEDOff");

const leftMotorTreads = document.getElementById("leftMotorTreads");
const rightMotorTreads = document.getElementById("rightMotorTreads");

const status = document.getElementById("simuStatus");
const coordinates = document.getElementById("coordinates");
const resetButton = document.getElementById("reset");

// Simulation configuration

const WORLD_WIDTH = 600;
const WORLD_HEIGHT = 450;

const ROBOT_RADIUS = 94;
const MAX_SPEED = 400;
const WHEEL_BASE = 152;

const LEFT_MOTOR_PORT = 1;
const RIGHT_MOTOR_PORT = 2;
const LED_PORT = 2;

// Robot state

const state = {
  x: WORLD_WIDTH / 2,
  y: WORLD_HEIGHT / 2,
  angle: 0,

  motors: {
    [LEFT_MOTOR_PORT]: 0,
    [RIGHT_MOTOR_PORT]: 0,
  },

  leds: {},

  leftTreadOffset: 0,
  rightTreadOffset: 0,
};

// Robot rendering

function render() {
  robot.setAttribute(
    "transform",
    `translate(${state.x} ${state.y}) rotate(${state.angle})`,
  );

  leftMotorTreads.setAttribute(
    "transform",
    `translate(0 ${state.leftTreadOffset})`,
  );

  rightMotorTreads.setAttribute(
    "transform",
    `translate(0 ${state.rightTreadOffset})`,
  );

  coordinates.textContent =
    `X: ${Math.round(state.x)} | ` +
    `Y: ${Math.round(state.y)} | ` +
    `Angle: ${Math.round(state.angle)}°`;
}

// LED rendering

function renderLEDs() {
  const enabled = state.leds[LED_PORT] === true;

  robotLEDOn.setAttribute("visibility", enabled ? "visible" : "hidden");

  robotLEDOff.setAttribute("visibility", enabled ? "hidden" : "visible");
}

// Motor physics

let lastTime = performance.now();

function update(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.05);

  lastTime = now;

  const left = (state.motors[LEFT_MOTOR_PORT] / 100) * MAX_SPEED;

  const right = (state.motors[RIGHT_MOTOR_PORT] / 100) * MAX_SPEED;

  const velocity = (left + right) / 2;
  const angularVelocity = (right - left) / WHEEL_BASE;

  state.angle += angularVelocity * dt * (180 / Math.PI);

  state.angle = ((state.angle % 360) + 360) % 360;

  const radians = state.angle * (Math.PI / 180);

  state.x -= Math.sin(radians) * velocity * dt;
  state.y += Math.cos(radians) * velocity * dt;

  // World boundaries

  state.x = Math.max(
    ROBOT_RADIUS,
    Math.min(WORLD_WIDTH - ROBOT_RADIUS, state.x),
  );

  state.y = Math.max(
    ROBOT_RADIUS,
    Math.min(WORLD_HEIGHT - ROBOT_RADIUS, state.y),
  );

  // Animate wheel treads

  state.leftTreadOffset =
    (((state.leftTreadOffset - left * dt) % 12) + 12) % 12;

  state.rightTreadOffset =
    (((state.rightTreadOffset - right * dt) % 12) + 12) % 12;

  render();

  requestAnimationFrame(update);
}

// Motor control

function setMotor(port, speed) {
  if (![LEFT_MOTOR_PORT, RIGHT_MOTOR_PORT].includes(port)) {
    return;
  }

  if (!Number.isFinite(speed)) {
    return;
  }

  if (speed < -100 || speed > 100) {
    return;
  }

  state.motors[port] = speed;

  const moving = Object.values(state.motors).some((speed) => speed !== 0);

  status.textContent = moving ? "Running" : "Stopped";
}

// LED control

function setLED(port, enabled) {
  state.leds[port] = enabled === true;

  renderLEDs();
}

// Stop motors

function stopMotors() {
  state.motors[LEFT_MOTOR_PORT] = 0;
  state.motors[RIGHT_MOTOR_PORT] = 0;

  status.textContent = "Stopped";
}

// Reset simulation

function resetRobot() {
  stopMotors();

  state.x = WORLD_WIDTH / 2;
  state.y = WORLD_HEIGHT / 2;
  state.angle = 0;

  state.leds = {};

  state.leftTreadOffset = 0;
  state.rightTreadOffset = 0;

  render();
  renderLEDs();

  status.textContent = "Ready";
}

// Communication with PLUGcode

window.addEventListener("message", (event) => {
  if (event.origin !== window.location.origin) return;
  if (event.source !== window.parent) return;

  const data = event.data;

  if (data?.type !== "plug-simu") return;

  switch (data.event) {
    case "motor":
      setMotor(data.port, data.speed);
      break;

    case "led":
      setLED(data.port, data.enabled);
      break;

    case "stop":
      stopMotors();
      break;

    case "reset":
      resetRobot();
      break;
  }
});

// Reset button

resetButton.addEventListener("click", () => {
  window.parent.postMessage(
    {
      type: "plug-simu-reset-request",
    },
    window.location.origin,
  );

  resetRobot();
});

// Initialize simulation

resetRobot();

requestAnimationFrame(update);
