export const ROBOT_GEOMETRY = `
const float robotBevelWidth = 0.068;
const float robotBevelDepth = 0.112;
const float wallBevelWidth = 0.056;
const float wallBevelDepth = 0.095;
const float goalBevelWidth = 0.048;
const float goalBevelDepth = 0.082;
int tracePart;

float smoothUnion(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}

float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float sdCapsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

float robotEyes(vec2 p) {
  vec2 mirrored = vec2(abs(p.x) - 0.12, p.y - 0.035);
  return sdRoundBox(mirrored, vec2(0.032, 0.068), 0.030);
}

float robotOutline(vec2 p) {
  float head = sdRoundBox(p - vec2(0.0, 0.02), vec2(0.365, 0.295), 0.15);
  float stem = sdCapsule(p, vec2(0.0, 0.29), vec2(0.0, 0.48), 0.034);
  float bulb = length(p - vec2(0.0, 0.515)) - 0.072;
  float antenna = smoothUnion(stem, bulb, 0.045);
  float ears = sdRoundBox(vec2(abs(p.x) - 0.365, p.y - 0.02), vec2(0.05, 0.105), 0.042);
  float base = sdRoundBox(p - vec2(0.0, -0.365), vec2(0.24, 0.082), 0.068);
  float body = smoothUnion(head, antenna, 0.055);
  body = smoothUnion(body, ears, 0.045);
  return smoothUnion(body, base, 0.07);
}

float robotBody(vec2 p) {
  vec2 slope = p * vec2(0.26, 0.22);
  float dome = 0.098 - dot(slope, slope) + 0.022 * p.y;
  float eyeSocket = 0.068 * smoothstep(0.034, -0.014, robotEyes(p));
  return max(0.018, dome - eyeSocket);
}

float wallOutline(vec2 p) {
  float bottom = sdRoundBox(p - vec2(0.0, -0.255), vec2(0.185, 0.102), 0.052);
  float middle = sdRoundBox(p - vec2(0.0, -0.015), vec2(0.185, 0.102), 0.052);
  float top = sdRoundBox(p - vec2(0.0, 0.225), vec2(0.185, 0.102), 0.052);
  return min(bottom, min(middle, top));
}

float wallBody(vec2 p) {
  vec2 slope = p * vec2(0.32, 0.18);
  return 0.086 - dot(slope, slope) + 0.016 * p.y;
}

float goalOutline(vec2 p) {
  vec2 rotated = mat2(0.70710678, -0.70710678, 0.70710678, 0.70710678) * p;
  return sdRoundBox(rotated, vec2(0.112), 0.044);
}

float goalBody(vec2 p) {
  return 0.072 - dot(p, p) * 0.45;
}

float partOutline(vec2 p) {
  if (tracePart == 0) return robotOutline(p);
  if (tracePart == 1) return wallOutline(p);
  return goalOutline(p);
}

float partBody(vec2 p) {
  if (tracePart == 0) return robotBody(p);
  if (tracePart == 1) return wallBody(p);
  return goalBody(p);
}

vec2 partBevel() {
  if (tracePart == 0) return vec2(robotBevelWidth, robotBevelDepth);
  if (tracePart == 1) return vec2(wallBevelWidth, wallBevelDepth);
  return vec2(goalBevelWidth, goalBevelDepth);
}

float distanceToGlass(vec3 p, float breath) {
  vec2 bevel = partBevel();
  vec2 section = vec2(1.0 + partOutline(p.xy) / bevel.x,
    (abs(p.z) / breath - partBody(p.xy)) / bevel.y);
  return (length(max(section, 0.0)) + min(max(section.x, section.y), 0.0) - 1.0) * bevel.x;
}

float frontDepth(vec2 p, float silhouette) {
  vec2 bevel = partBevel();
  float section = max(0.0, 1.0 + silhouette / bevel.x);
  return partBody(p) + bevel.y * sqrt(max(0.0, 1.0 - section * section));
}

vec2 robotPlane(vec2 point) {
  float span = min(cssSize.x, cssSize.y * 1.15);
  return (point - cssSize * 0.5) / span * vec2(2.45, -2.45);
}

mat2 robotRoll(float angle) {
  vec2 direction = vec2(cos(angle), sin(angle));
  return mat2(direction, -direction.y, direction.x);
}
`;

export const ROBOT_SCENE = `
vec4 robotImpulse(vec2 point) {
  vec3 response = vec3(0.0);
  float nudge = 0.0;
  float width = clamp(cssSize.x * 0.055, 14.0, 28.0);
  for (int i = 0; i < RIPPLE_CAPACITY; i++) {
    vec4 ripple = ripples[i];
    if (ripple.w < 0.5) break;
    float travel = (length(point - ripple.xy) - ripple.z * reach * 1.15) / width;
    float fade = 1.0 - smoothstep(0.77, 1.0, ripple.z);
    float crest = exp2(-travel * travel * 3.8);
    float wake = travel + 0.75;
    response += fade * vec3(0.06 * crest * sin(travel * 2.4), crest, exp2(-wake * wake * 0.82));
    nudge += sin(ripple.z * 3.1415926) * exp(-ripple.z * 4.2) * 0.048;
  }
  return vec4(response, nudge);
}

void main() {
  vec2 point = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / size * cssSize;
  vec2 plane = robotPlane(point);
  vec2 pointerPlane = robotPlane(hill);
  float hover = min(lift, 1.5);
  vec4 impulse = robotImpulse(point);

  vec2 robotRest = vec2(-0.32, -0.04);
  vec2 wallRest = vec2(0.50, -0.07);
  vec2 goalRest = vec2(0.50, 0.52);

  vec2 toRobot = clamp(pointerPlane - robotRest, -1.0, 1.0);
  float robotHover = hover * exp2(-dot(toRobot, toRobot) * 0.55);
  vec2 robotDrift = vec2(cos(phase) * 0.008 + impulse.w, sin(phase) * 0.024 + robotHover * 0.052)
    + robotHover * toRobot * 0.048;
  float robotAngle = sin(phase) * 0.032 + robotHover * clamp(-toRobot.x * 0.13, -0.16, 0.16);
  mat2 intoRobot = robotRoll(-robotAngle);
  vec2 localRobot = intoRobot * (plane - robotRest - robotDrift);
  float dRobot = robotOutline(localRobot);

  vec2 localWall = plane - wallRest;
  float dWall = wallOutline(localWall);

  vec2 goalDrift = vec2(0.0, sin(phase * 1.5 + 1.2) * 0.022);
  float goalAngle = sin(phase + 0.8) * 0.08;
  mat2 intoGoal = robotRoll(-goalAngle);
  vec2 localGoal = intoGoal * (plane - goalRest - goalDrift);
  float dGoal = goalOutline(localGoal);

  float silhouette = dRobot;
  vec2 local = localRobot;
  float angle = robotAngle;
  vec2 rest = robotRest;
  float breath = 1.0 + 0.07 * cos(phase);
  tracePart = 0;

  if (dWall < silhouette) {
    silhouette = dWall;
    local = localWall;
    angle = 0.0;
    rest = wallRest;
    breath = 1.0 + 0.025 * cos(phase + 1.6);
    tracePart = 1;
  }
  if (dGoal < silhouette) {
    silhouette = dGoal;
    local = localGoal;
    angle = goalAngle;
    rest = goalRest;
    breath = 1.0 + 0.06 * cos(phase * 1.5 + 1.2);
    tracePart = 2;
  }

  if (silhouette > 0.042) {
    gl_FragColor = vec4(0.0);
    return;
  }

  vec3 front = vec3(local, breath * frontDepth(local, silhouette));
  vec3 normal = surfaceNormal(front, breath);
  float flow = sin(dot(local, vec2(11.0, 7.5)) + phase + float(tracePart) * 1.7) * 0.024;
  vec2 relPointer = clamp(pointerPlane - rest, -1.0, 1.0);
  float localHover = hover * exp2(-dot(relPointer, relPointer) * (tracePart == 0 ? 0.85 : 1.9));
  mat2 intoPart = robotRoll(-angle);
  vec2 tilt = intoPart * (localHover * relPointer * (tracePart == 0 ? 0.34 : 0.18));
  normal = normalize(normal + vec3(flow + impulse.x + tilt.x, tilt.y - impulse.x, 0.0));
  vec3 transmitted = refract(vec3(0.0, 0.0, -1.0), normal, 1.0 / 1.49);
  vec3 exitPoint = traceExit(front, transmitted, breath);
  vec3 back = surfaceNormal(exitPoint, breath);
  mat2 outOfPart = robotRoll(angle);
  vec2 pulse = impulse.yz;
  if (tracePart == 2) pulse.y += 0.22 + 0.12 * sin(phase * 1.5);
  vec3 color = glass(vec3(outOfPart * normal.xy, normal.z), vec3(outOfPart * back.xy, back.z),
    length(exitPoint - front), pulse);
  gl_FragColor = vec4(color, clamp(0.5 - 12.0 * silhouette, 0.0, 1.0));
}
`;
