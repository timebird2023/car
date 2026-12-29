import { CarSpec, InputState, TransmissionMode } from './types';

export interface PhysicsState {
  speedMs: number; // signed forward speed (m/s)
  latSpeedMs: number;
  steerAngle: number; // wheel angle in radians
  heading: number;
  rpm: number;
  gear: number; // -1 = R, 0 = N, 1..maxGear
  clutchPos: number; // 0 = released/engaged, 1 = pressed/disengaged
  engineRunning: boolean;
  stalled: boolean;
  clutchTemp: number; // 0..100
  brakeTemp: number; // 0..100
  engineHealth: number; // 0..100
  gearboxHealth: number; // 0..100
  suspensionHealth: number; // 0..100
  wheelSpin: number;
  pitch: number; // chassis squat/dive + bump pitch (rad)
  pitchVel: number;
  roll: number; // chassis body roll (rad)
  rollVel: number;
  heave: number; // vertical suspension offset (m)
  heaveVel: number;
  absActive: boolean;
  skidIntensity: number; // 0..1
  lugIntensity: number; // 0..1
  bumpCooldown: number;
  shiftCooldown: number;
  revLimiterTimer: number;
  stallDebounce: number;
  autoShiftTimer: number;
}

export interface PhysicsEvent {
  type:
    | 'stall'
    | 'gear-grind'
    | 'over-rev'
    | 'clutch-overheat'
    | 'brake-fade'
    | 'bump-hard'
    | 'bump-soft'
    | 'shift-ok'
    | 'starter-need-clutch'
    | 'engine-start'
    | 'engine-stop'
    | 'lug';
  intensity?: number;
}

export function createInitialPhysics(car: CarSpec): PhysicsState {
  return {
    speedMs: 0,
    latSpeedMs: 0,
    steerAngle: 0,
    heading: 0,
    rpm: car.idleRpm,
    gear: 0,
    clutchPos: 0,
    engineRunning: true,
    stalled: false,
    clutchTemp: 12,
    brakeTemp: 18,
    engineHealth: 100,
    gearboxHealth: 100,
    suspensionHealth: 100,
    wheelSpin: 0,
    pitch: 0,
    pitchVel: 0,
    roll: 0,
    rollVel: 0,
    heave: 0,
    heaveVel: 0,
    absActive: false,
    skidIntensity: 0,
    lugIntensity: 0,
    bumpCooldown: 0,
    shiftCooldown: 0,
    revLimiterTimer: 0,
    stallDebounce: 0,
    autoShiftTimer: 0,
  };
}

function getTorqueRatio(rpm: number, car: CarSpec): number {
  const norm = Math.max(0, Math.min(1.2, rpm / car.maxRpm));
  const peak = car.peakTorqueRpm / car.maxRpm;
  if (norm < peak) {
    return 0.55 + 0.45 * Math.sin((norm / peak) * (Math.PI / 2));
  }
  const over = (norm - peak) / Math.max(0.1, 1 - peak);
  return Math.max(0.28, 1 - 0.52 * over * over);
}

// Smooth nonlinear clutch engagement curve (1 = fully coupled, 0 = fully pressed/open)
// Realistic bite point sits between 0.28 and 0.72 of pedal travel
export function clutchEngagement(clutchPos: number): number {
  const biteStart = 0.25;
  const biteEnd = 0.74;
  if (clutchPos >= biteEnd) return 0;
  if (clutchPos <= biteStart) return 1;
  const t = 1 - (clutchPos - biteStart) / (biteEnd - biteStart);
  return t * t * (3 - 2 * t);
}

export function attemptGearChange(
  p: PhysicsState,
  car: CarSpec,
  targetGear: number,
  transmission: TransmissionMode,
  emit: (ev: PhysicsEvent) => void
): boolean {
  const maxGear = car.gearRatios.length - 1;
  const clamped = Math.max(-1, Math.min(maxGear, targetGear));
  if (clamped === p.gear) return false;

  // Switching into Reverse at forward speed > 8 km/h grinds horribly
  if (clamped === -1 && p.speedMs > 2.2) {
    p.gearboxHealth = Math.max(5, p.gearboxHealth - 4.5);
    emit({ type: 'gear-grind', intensity: 1 });
    return false;
  }
  // Switching into 1st at very high speed (> 70 km/h) in manual is blocked / grinds
  if (transmission === 'manual' && clamped === 1 && p.speedMs > 19.5) {
    p.gearboxHealth = Math.max(5, p.gearboxHealth - 3);
    emit({ type: 'gear-grind', intensity: 0.9 });
    return false;
  }

  // In manual mode, shifting between gears without pressing clutch >= 0.55 grinds the synchros!
  const needsClutch = transmission === 'manual' && p.gear !== clamped;
  if (needsClutch && p.clutchPos < 0.52) {
    const severe = p.clutchPos < 0.25 ? 1 : 0.6;
    p.gearboxHealth = Math.max(5, p.gearboxHealth - 2.6 * severe);
    emit({ type: 'gear-grind', intensity: severe });
    // Still allow forcing it in if clutch partially pressed
    if (p.clutchPos < 0.22 && clamped !== 0) {
      return false;
    }
  }

  p.gear = clamped;
  p.shiftCooldown = 0.14;
  emit({ type: 'shift-ok' });

  // Check money shift / over-rev when downshifting
  if (p.gear > 0 && p.engineRunning) {
    const ratio = car.gearRatios[p.gear] * car.finalDrive;
    const wheelRpm = (Math.abs(p.speedMs) / (2 * Math.PI * car.wheelRadius)) * 60;
    const targetRpm = wheelRpm * Math.abs(ratio);
    if (targetRpm > car.maxRpm * 1.04) {
      p.engineHealth = Math.max(10, p.engineHealth - 6);
      p.rpm = car.maxRpm * 1.08;
      emit({ type: 'over-rev', intensity: 1 });
    }
  }
  return true;
}

export function toggleEngine(
  p: PhysicsState,
  car: CarSpec,
  transmission: TransmissionMode,
  emit: (ev: PhysicsEvent) => void
): void {
  if (p.engineRunning) {
    p.engineRunning = false;
    p.stalled = false;
    emit({ type: 'engine-stop' });
    return;
  }
  // Realistic starter rule in manual: must be in Neutral OR have clutch pressed!
  if (transmission === 'manual' && p.gear !== 0 && p.clutchPos < 0.65) {
    emit({ type: 'starter-need-clutch' });
    return;
  }
  p.engineRunning = true;
  p.stalled = false;
  p.rpm = car.idleRpm + 420;
  emit({ type: 'engine-start' });
}

export function triggerSpeedBump(
  p: PhysicsState,
  intensity: number, // 0.5..1.2
  emit: (ev: PhysicsEvent) => void
): void {
  if (p.bumpCooldown > 0) return;
  p.bumpCooldown = 0.55;
  const kmh = Math.abs(p.speedMs) * 3.6;
  if (kmh < 4) return;

  // Suspension impulse scales dramatically with speed!
  const hitScale = Math.min(1.8, (kmh / 32) ** 1.35) * intensity;
  p.heaveVel += 1.65 * hitScale;
  p.pitchVel -= 0.72 * hitScale;
  p.rollVel += (Math.random() - 0.5) * 0.25 * hitScale;

  if (kmh > 36) {
    const dmg = Math.min(9, (kmh - 30) * 0.085);
    p.suspensionHealth = Math.max(8, p.suspensionHealth - dmg);
    p.speedMs *= Math.max(0.76, 1 - 0.045 * hitScale);
    emit({ type: 'bump-hard', intensity: Math.min(1, hitScale / 1.4) });
  } else {
    emit({ type: 'bump-soft', intensity: Math.min(1, hitScale) });
  }
}

export function stepPhysics(
  p: PhysicsState,
  car: CarSpec,
  input: InputState,
  transmission: TransmissionMode,
  slopeRad: number,
  isWet: boolean,
  dt: number,
  emit: (ev: PhysicsEvent) => void
): { accelLong: number; steerTurnRate: number } {
  const safeDt = Math.min(0.05, Math.max(0.001, dt));
  p.bumpCooldown = Math.max(0, p.bumpCooldown - safeDt);
  p.shiftCooldown = Math.max(0, p.shiftCooldown - safeDt);
  p.revLimiterTimer = Math.max(0, p.revLimiterTimer - safeDt);
  p.stallDebounce = Math.max(0, p.stallDebounce - safeDt);
  p.autoShiftTimer = Math.max(0, p.autoShiftTimer - safeDt);

  // Smooth clutch pedal input
  const targetClutch = transmission === 'auto' ? 0 : input.clutch;
  p.clutchPos += (targetClutch - p.clutchPos) * Math.min(1, safeDt * 18);

  // Grip scales down in rain & with damaged suspension
  const weatherGrip = isWet ? 0.74 : 1.0;
  const suspGrip = 0.78 + 0.22 * (p.suspensionHealth / 100);
  const effectiveGrip = car.grip * weatherGrip * suspGrip;

  // Steering (speed sensitive so high-speed driving feels planted on phone)
  const kmhAbs = Math.abs(p.speedMs) * 3.6;
  const maxSteer = 0.56 / (1 + kmhAbs * 0.011);
  const targetSteer = -input.steer * maxSteer;
  p.steerAngle += (targetSteer - p.steerAngle) * Math.min(1, safeDt * 10.5);

  // Automatic transmission convenience mode
  if (transmission === 'auto' && p.engineRunning) {
    if (p.gear === 0 && input.throttle > 0.08) {
      p.gear = 1;
    } else if (p.gear === 1 && p.speedMs < 0.5 && input.brake > 0.5) {
      // Allow reversing smoothly by holding brake when stopped
      p.autoShiftTimer += safeDt * 2.2;
      if (p.autoShiftTimer > 0.55) {
        p.gear = -1;
        p.autoShiftTimer = 0;
      }
    } else if (p.gear === -1 && input.throttle > 0.15 && p.speedMs > -1.0) {
      p.gear = 1;
      p.autoShiftTimer = 0;
    }
    const maxGear = car.gearRatios.length - 1;
    if (p.gear > 0 && p.autoShiftTimer <= 0) {
      if (p.rpm > car.redlineRpm * 0.88 && p.gear < maxGear) {
        p.gear += 1;
        p.autoShiftTimer = 0.45;
        emit({ type: 'shift-ok' });
      } else if (p.rpm < car.idleRpm * 1.95 && p.gear > 1 && input.throttle < 0.75) {
        p.gear -= 1;
        p.autoShiftTimer = 0.42;
        emit({ type: 'shift-ok' });
      }
    }
  }

  // Gravity along slope (+slopeRad = climbing uphill, slows forward motion & causes hill rollback!)
  const g = 9.81;
  const gravityForce = -car.massKg * g * Math.sin(slopeRad);

  // Engine & clutch coupling math
  const gearIdx = p.gear === -1 ? 0 : p.gear;
  const gearRatio = p.gear === 0 ? 0 : car.gearRatios[gearIdx] * car.finalDrive;
  const wheelOmega = p.speedMs / car.wheelRadius;
  const wheelRpmSigned = (wheelOmega * 60) / (2 * Math.PI);
  const coupledTargetRpm = Math.abs(wheelRpmSigned * gearRatio);

  // In Auto mode, simulate a torque converter slip at launch
  let couple = 0;
  if (p.gear === 0) {
    couple = 0;
  } else if (transmission === 'auto') {
    couple = kmhAbs < 12 ? 0.35 + 0.65 * Math.min(1, kmhAbs / 12) : 1.0;
  } else {
    couple = clutchEngagement(p.clutchPos);
  }

  // Clutch overheat slip penalty
  const clutchEfficiency = p.clutchTemp > 85 ? Math.max(0.45, 1 - (p.clutchTemp - 85) * 0.025) : 1.0;
  const effectiveCouple = couple * clutchEfficiency;

  let driveForce = 0;
  let engineBrakeForce = 0;
  p.lugIntensity = 0;

  if (p.engineRunning) {
    const engineHealthFactor = 0.72 + 0.28 * (p.engineHealth / 100);
    const torqueNm = car.torqueNm * getTorqueRatio(p.rpm, car) * engineHealthFactor;
    const throttle = p.revLimiterTimer > 0 ? 0 : input.throttle;

    // Free engine RPM dynamics (when neutral or clutch pressed)
    const freeAccel = (throttle * 4200 - (1 - throttle) * 2600) * safeDt;
    const freeRpm = Math.max(car.idleRpm, Math.min(car.maxRpm, p.rpm + freeAccel));

    if (p.gear === 0) {
      p.rpm += (freeRpm - p.rpm) * Math.min(1, safeDt * 12);
    } else {
      // Blend between free engine RPM and wheel-locked RPM through clutch engagement
      const targetRpm = freeRpm * (1 - effectiveCouple) + Math.max(0, coupledTargetRpm) * effectiveCouple;
      p.rpm += (targetRpm - p.rpm) * Math.min(1, safeDt * (6 + 10 * effectiveCouple));

      // Subtle anti-stall idle assist only in auto mode or light bite point
      if (transmission === 'auto' && p.rpm < car.idleRpm) {
        p.rpm = car.idleRpm;
      }

      // Compute torque delivered to wheels
      const wheelTorque = torqueNm * throttle * gearRatio * effectiveCouple * 0.88;
      // Add slight idle creep torque in 1st/R near bite point (feels SO authentic!)
      const creepTorque =
        throttle < 0.05 && Math.abs(p.gear) === 1 && kmhAbs < 9 && effectiveCouple > 0.15
          ? car.torqueNm * 0.16 * gearRatio * effectiveCouple
          : 0;
      driveForce = (wheelTorque + creepTorque) / car.wheelRadius;

      // Engine braking when off throttle in gear
      if (throttle < 0.05 && effectiveCouple > 0.2) {
        const ebSign = p.speedMs >= 0 ? -1 : 1;
        engineBrakeForce = ebSign * Math.abs(gearRatio) * 105 * effectiveCouple * Math.min(1, Math.abs(p.speedMs) / 4);
      }

      // Realistic clutch heat buildup when slipping clutch at high RPM under load
      const slipAmount = 1 - Math.abs(1 - 2 * couple); // peaks at half-engaged bite point
      if (transmission === 'manual' && slipAmount > 0.25 && throttle > 0.25 && p.rpm > car.idleRpm * 1.45) {
        p.clutchTemp = Math.min(100, p.clutchTemp + slipAmount * throttle * (p.rpm / 2600) * 14 * safeDt);
        if (p.clutchTemp > 86 && p.stallDebounce <= 0) {
          emit({ type: 'clutch-overheat', intensity: p.clutchTemp / 100 });
          p.stallDebounce = 3.5;
        }
      }

      // Realistic engine lugging (high gear at very low speed)
      if (p.gear >= 3 && kmhAbs < p.gear * 9.5 && kmhAbs > 4 && throttle > 0.35 && effectiveCouple > 0.7) {
        p.lugIntensity = Math.min(1, (p.gear * 9.5 - kmhAbs) / 14);
        driveForce *= 1 - p.lugIntensity * 0.55;
        if (p.lugIntensity > 0.55 && p.stallDebounce <= 0) {
          emit({ type: 'lug' });
          p.stallDebounce = 2.8;
        }
      }

      // Rev limiter bounce
      if (p.rpm >= car.redlineRpm * 1.01) {
        p.rpm = car.redlineRpm * 0.96;
        p.revLimiterTimer = 0.065;
      }

      // === REALISTIC ENGINE STALL (CALAGE!) in Manual Mode ===
      if (
        transmission === 'manual' &&
        effectiveCouple > 0.55 &&
        coupledTargetRpm < car.idleRpm * 0.52 &&
        throttle < 0.32 &&
        kmhAbs < 11
      ) {
        // Holding brake in gear without pressing clutch stalls almost immediately!
        const brakeKill = input.brake > 0.45 && kmhAbs < 6 && p.clutchPos < 0.4;
        const lowRpmKill = p.rpm < car.idleRpm * 0.62;
        if ((brakeKill || lowRpmKill) && p.stallDebounce <= 0) {
          p.engineRunning = false;
          p.stalled = true;
          p.rpm = 0;
          p.pitchVel -= 0.35;
          p.stallDebounce = 1.6;
          emit({ type: 'stall' });
        }
      }
    }
  } else {
    p.rpm += (0 - p.rpm) * Math.min(1, safeDt * 7);
  }

  // Cool clutch gradually
  p.clutchTemp = Math.max(12, p.clutchTemp - 4.2 * safeDt);

  // Brakes with realistic thermal fade
  const brakeFadeFactor = p.brakeTemp > 78 ? Math.max(0.45, 1 - (p.brakeTemp - 78) * 0.022) : 1.0;
  let brakeInput = input.brake;
  // In auto mode when reversing, throttle reverses & brake stops
  if (transmission === 'auto' && p.gear === -1 && input.throttle > 0.05) {
    // Normal reverse via throttle handled in driveForce (gearRatio is negative!)
  }
  const maxBrakeForce = car.massKg * g * 1.05 * effectiveGrip * brakeFadeFactor;
  let brakeForce = 0;
  p.absActive = false;

  if (brakeInput > 0.01 && Math.abs(p.speedMs) > 0.08) {
    const sign = p.speedMs > 0 ? -1 : 1;
    brakeForce = sign * maxBrakeForce * brakeInput;
    // ABS kicks in on hard braking at speed
    if (brakeInput > 0.85 && kmhAbs > 22) {
      p.absActive = true;
      const pulse = 0.86 + 0.14 * Math.sin(performance.now() * 0.048);
      brakeForce *= pulse;
    }
    // Heat brakes on hard use
    p.brakeTemp = Math.min(100, p.brakeTemp + brakeInput * Math.min(1.8, kmhAbs / 60) * 8.5 * safeDt);
    if (p.brakeTemp > 84 && p.stallDebounce <= 0) {
      emit({ type: 'brake-fade' });
      p.stallDebounce = 4.0;
    }
  } else {
    p.brakeTemp = Math.max(18, p.brakeTemp - (2.8 + kmhAbs * 0.05) * safeDt);
  }

  // Handbrake locks rear wheels
  let handbrakeForce = 0;
  if (input.handbrake) {
    if (Math.abs(p.speedMs) > 0.08) {
      handbrakeForce = (p.speedMs > 0 ? -1 : 1) * car.massKg * g * 0.78 * weatherGrip;
    } else if (Math.abs(gravityForce) < car.massKg * g * 0.55) {
      // Holds car firmly on hill!
      p.speedMs = 0;
    }
  }

  // Aero drag + rolling resistance
  const aeroDrag = -0.44 * p.speedMs * Math.abs(p.speedMs);
  const rollingRes = -car.massKg * 0.13 * p.speedMs - (Math.abs(p.speedMs) > 0.02 ? Math.sign(p.speedMs) * car.massKg * 0.12 : 0);

  // Clamp total drive force to tire traction limit
  const maxTireForce = car.massKg * g * effectiveGrip * (car.drivetrain === 'AWD' ? 1.12 : 0.92);
  let wheelSlip = 0;
  if (Math.abs(driveForce) > maxTireForce) {
    wheelSlip = Math.min(1, (Math.abs(driveForce) - maxTireForce) / maxTireForce);
    driveForce = Math.sign(driveForce) * maxTireForce;
  }

  const totalForce = driveForce + engineBrakeForce + brakeForce + handbrakeForce + gravityForce + aeroDrag + rollingRes;
  const accelLong = totalForce / car.massKg;

  const prevSpeed = p.speedMs;
  p.speedMs += accelLong * safeDt;

  // Prevent braking from reversing direction when stopped
  if (brakeInput > 0.05 && Math.sign(prevSpeed) !== 0 && Math.sign(p.speedMs) !== Math.sign(prevSpeed) && Math.abs(p.speedMs) < 1.2) {
    if (Math.abs(gravityForce) < maxBrakeForce * brakeInput) {
      p.speedMs = 0;
    }
  }

  // Top speed soft cap
  const maxSpeedMs = car.topSpeedKmh / 3.6;
  if (p.speedMs > maxSpeedMs) p.speedMs = maxSpeedMs;
  if (p.speedMs < -12) p.speedMs = -12;

  // Heading turn rate (bicycle model + handbrake drift boost)
  const driftBonus = input.handbrake && kmhAbs > 18 ? 1.48 : 1.0;
  const turnSpeed = Math.abs(p.speedMs) < 0.15 ? 0 : Math.sign(p.speedMs) * Math.min(Math.abs(p.speedMs), 36);
  const steerTurnRate = (turnSpeed / car.wheelbase) * Math.tan(p.steerAngle) * driftBonus;
  p.heading += steerTurnRate * safeDt;

  // Lateral tire skid estimate
  const latG = Math.abs(p.speedMs * steerTurnRate) / g;
  const steerSkid = Math.max(0, (latG - effectiveGrip * 0.72) * 1.6);
  const hbSkid = input.handbrake && kmhAbs > 14 ? Math.min(1, kmhAbs / 40) : 0;
  const targetSkid = Math.min(1, Math.max(wheelSlip * 0.85, steerSkid, hbSkid, p.absActive ? 0.32 : 0));
  p.skidIntensity += (targetSkid - p.skidIntensity) * Math.min(1, safeDt * 12);

  // Spin wheels
  p.wheelSpin += (p.speedMs / car.wheelRadius) * safeDt;

  // 2nd-order suspension & body dynamics (squat, dive, roll, heave from speed bumps)
  const kPitch = 36;
  const cPitch = 7.2;
  const targetPitch = Math.max(-0.08, Math.min(0.08, -accelLong * 0.0055));
  p.pitchVel += ((targetPitch - p.pitch) * kPitch - p.pitchVel * cPitch) * safeDt;
  p.pitch += p.pitchVel * safeDt;

  const kRoll = 34;
  const cRoll = 7.0;
  const targetRoll = Math.max(-0.11, Math.min(0.11, -p.speedMs * steerTurnRate * 0.0075));
  p.rollVel += ((targetRoll - p.roll) * kRoll - p.rollVel * cRoll) * safeDt;
  p.roll += p.rollVel * safeDt;

  const kHeave = 62;
  const cHeave = 8.4;
  p.heaveVel += (-p.heave * kHeave - p.heaveVel * cHeave) * safeDt;
  p.heave += p.heaveVel * safeDt;
  p.heave = Math.max(-0.18, Math.min(0.28, p.heave));

  // Subtle vibration when lugging
  if (p.lugIntensity > 0.1) {
    p.pitch += Math.sin(performance.now() * 0.055) * 0.006 * p.lugIntensity;
  }

  return { accelLong, steerTurnRate };
}
