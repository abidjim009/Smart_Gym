// MediaPipe Pose Landmarker live camera coach.

import { FilesetResolver, PoseLandmarker, DrawingUtils } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/vision_bundle.mjs';
import { EXERCISE_RULES } from './exercises.js';
import { store } from './store.js';

const MIRRORED_LANDMARKS = new Map([
  [11, 12], [12, 11], [13, 14], [14, 13], [15, 16], [16, 15],
  [23, 24], [24, 23], [25, 26], [26, 25], [27, 28], [28, 27]
]);

export class LiveCameraCoach {
  constructor({ videoEl, canvasEl, onStatus, onCue, onRep, onFinish, onExerciseMatch }) {
    this.video = videoEl;
    this.canvas = canvasEl;
    this.ctx = canvasEl.getContext('2d');
    this.onStatus = onStatus;
    this.onCue = onCue;
    this.onRep = onRep;
    this.onFinish = onFinish;
    this.onExerciseMatch = onExerciseMatch || (() => {});
    this.drawer = new DrawingUtils(this.ctx);

    this.landmarker = null;
    this.stream = null;
    this.objectUrl = null;
    this.mode = 'live';
    this.rafId = null;
    this.running = false;
    this.phase = 'idle';
    this.rule = EXERCISE_RULES.squat;
    this.exerciseSlug = 'squat';
    this.limitations = [];
    this.voiceEnabled = true;

    this.repState = 'up';
    this.repCount = 0;
    this.repScores = [];
    this.repStartTime = 0;
    this.minAngleInRep = 180;
    this.repStartAngle = null;
    this.lastSpokenAt = 0;
    this.holdMs = 0;
    this.lastHoldSecond = 0;
    this.lastFrameTs = 0;
    this.confidenceTotal = 0;
    this.confidenceSampleCount = 0;
    this.activeJoints = null;
    this.angleHistory = [];
    this.lastMlAnalysisAt = 0;
    this.mlRequestPending = false;
    this.modelInitPromise = null;
    this.lastDetectionTs = 0;
    this.exerciseSamples = [];
    this.mismatchStreak = 0;
    this.exerciseCandidateSlug = null;
    this.exerciseMismatchFound = false;
    this.mismatchDetectedExercise = null;
    this.lastDetectedExercise = null;
    this.lastReportedDetectedExercise = null;
    this.lastMismatchState = false;

    this.video.addEventListener('ended', () => {
      if (this.running && this.mode === 'upload') this.stopCamera(true);
    });
  }

  async initModel() {
    if (this.landmarker) return;
    if (this.modelInitPromise) return this.modelInitPromise;

    this.onStatus('Loading on-device pose model...');

    this.modelInitPromise = (async () => {
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/wasm'
      );

      const options = {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
          delegate: 'GPU'
        },
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.5,
        minPosePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5
      };

      try {
        this.landmarker = await PoseLandmarker.createFromOptions(vision, options);
      } catch {
        this.onStatus('GPU pose model unavailable; loading faster CPU model...');
        this.landmarker = await PoseLandmarker.createFromOptions(vision, {
          ...options,
          baseOptions: { ...options.baseOptions, delegate: 'CPU' }
        });
      }
    })().catch((error) => {
      this.modelInitPromise = null;
      this.onStatus('Pose model could not load. Check internet connection and try again.', false);
      throw error;
    });

    return this.modelInitPromise;
  }

  setExercise(slug, limitations = []) {
    this.exerciseSlug = slug || 'squat';
    this.rule = EXERCISE_RULES[slug] || EXERCISE_RULES.squat;
    this.limitations = limitations;
    this.resetMetrics();
  }

  resetMetrics() {
    this.repState = 'up';
    this.repCount = 0;
    this.repScores = [];
    this.repStartTime = performance.now();
    this.minAngleInRep = 180;
    this.repStartAngle = null;
    this.holdMs = 0;
    this.lastHoldSecond = 0;
    this.confidenceTotal = 0;
    this.confidenceSampleCount = 0;
    this.activeJoints = null;
    this.angleHistory = [];
    this.exerciseSamples = [];
    this.mismatchStreak = 0;
    this.exerciseCandidateSlug = null;
    this.exerciseMismatchFound = false;
    this.mismatchDetectedExercise = null;
    this.lastDetectedExercise = null;
    this.lastReportedDetectedExercise = null;
    this.lastMismatchState = false;
    this.onExerciseMatch({ mismatch: false, selectedName: this.rule.name, detectedName: null });
  }

  async startCamera(beginImmediately = false) {
    this.stopCamera(false);
    this.mode = 'live';
    if (!window.isSecureContext) {
      throw new Error('Camera access requires HTTPS or localhost.');
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('This browser does not support camera access.');
    }

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false
      });
    } catch (firstError) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      } catch {
        throw firstError;
      }
    }
    this.stream = stream;

    this.video.removeAttribute('src');
    this.video.controls = false;
    this.video.srcObject = this.stream;
    await this.video.play().catch(() => {});

    this.canvas.width = this.video.videoWidth || 640;
    this.canvas.height = this.video.videoHeight || 480;

    this.running = true;
    this.phase = beginImmediately ? 'active' : 'setup_check';
    this.resetMetrics();
    this.lastFrameTs = performance.now();
    this.lastDetectionTs = 0;
    void this.initModel().catch(() => {});
    this.loop();
  }

  async startVideoFile(file, playbackRate = 1.0) {
    this.stopCamera(false);
    this.mode = 'upload';

    this.objectUrl = URL.createObjectURL(file);
    this.video.srcObject = null;
    this.video.src = this.objectUrl;
    this.video.controls = true;
    this.video.playbackRate = playbackRate;

    await new Promise((resolve, reject) => {
      this.video.onloadedmetadata = () => resolve();
      this.video.onerror = () => reject(new Error('Could not decode this video file. Try MP4 or WebM.'));
    });

    this.canvas.width = this.video.videoWidth || 640;
    this.canvas.height = this.video.videoHeight || 480;

    this.running = true;
    this.phase = 'active';
    this.resetMetrics();
    this.lastFrameTs = this.video.currentTime * 1000;
    this.lastDetectionTs = 0;
    this.onCue(`Analyzing ${file.name}...`);
    await this.video.play();
    void this.initModel().catch(() => {});
    this.loop();
  }

  stopCamera(emitReport = false) {
    const wasRunning = this.running;
    const finishedMode = this.mode;
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);

    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }

    this.video.pause();
    this.video.srcObject = null;
    this.video.removeAttribute('src');
    this.video.controls = false;

    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }

    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    if (emitReport && wasRunning) {
      const avgConfidence = this.confidenceSampleCount
        ? Math.round((this.confidenceTotal / this.confidenceSampleCount) * 100)
        : 0;
      const setScore = this.repScores.length
        ? Math.round(this.repScores.reduce((sum, value) => sum + value.score, 0) / this.repScores.length)
        : 0;

      this.onFinish({
        sourceMode: finishedMode,
        exerciseSlug: this.rule.id,
        exerciseName: this.rule.name,
        detectedExercise: this.lastDetectedExercise || this.mismatchDetectedExercise,
        exerciseMismatchFound: this.exerciseMismatchFound,
        reps: this.rule.repType === 'hold' ? Math.round(this.holdMs / 1000) : this.repCount,
        repType: this.rule.repType,
        score: avgConfidence < 50 || !this.repScores.length ? null : setScore,
        confidence: avgConfidence,
        repDetails: this.repScores
      });
    }

    this.onExerciseMatch({ mismatch: false, selectedName: this.rule.name, detectedName: null });
    this.phase = 'idle';
  }

  speak(text) {
    this.onCue(text);
    if (!this.voiceEnabled || this.mode === 'upload' || !('speechSynthesis' in window)) return;

    const now = performance.now();
    if (now - this.lastSpokenAt < 3200) return;

    this.lastSpokenAt = now;
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 1.05;
    window.speechSynthesis.speak(utter);
  }

  calcAngle(a, b, c) {
    const ab = [a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0)];
    const cb = [c.x - b.x, c.y - b.y, (c.z || 0) - (b.z || 0)];
    const abLength = Math.hypot(...ab);
    const cbLength = Math.hypot(...cb);
    if (abLength < 1e-8 || cbLength < 1e-8) return 0;

    const dot = ab.reduce((sum, value, index) => sum + value * cb[index], 0);
    const cosine = Math.max(-1, Math.min(1, dot / (abLength * cbLength)));
    return Math.acos(cosine) * (180 / Math.PI);
  }

  classifyObservedExercise(lm, worldLm, frameTimeMs) {
    const required = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
    if (required.some((index) => Number(lm[index]?.visibility || 0) < 0.4)) return null;
    const mid = (first, second) => ({
      x: (lm[first].x + lm[second].x) / 2,
      y: (lm[first].y + lm[second].y) / 2
    });
    const meanAngle = (triplets) => {
      const angleLandmarks = worldLm?.length >= 33 ? worldLm : lm;
      const angles = triplets.map(([a, b, c]) => this.calcAngle(angleLandmarks[a], angleLandmarks[b], angleLandmarks[c]));
      return angles.reduce((sum, value) => sum + value, 0) / angles.length;
    };
    const shoulder = mid(11, 12);
    const hip = mid(23, 24);
    const ankle = mid(27, 28);
    const bodyDx = Math.abs(shoulder.x - ankle.x);
    const bodyDy = Math.abs(shoulder.y - ankle.y);
    const features = {
      knee: meanAngle([[23, 25, 27], [24, 26, 28]]),
      elbow: meanAngle([[11, 13, 15], [12, 14, 16]]),
      hip: meanAngle([[11, 23, 25], [12, 24, 26]]),
      horizontal: bodyDx > bodyDy * 1.2
    };
    this.exerciseSamples.push({ time: frameTimeMs, ...features });
    this.exerciseSamples = this.exerciseSamples.filter((sample) => frameTimeMs - sample.time <= 2400);
    if (this.exerciseSamples.length < 10 || frameTimeMs - this.exerciseSamples[0].time < 900) return null;

    const range = (key) => {
      const values = this.exerciseSamples.map((sample) => sample[key]);
      return Math.max(...values) - Math.min(...values);
    };
    const average = (key) => this.exerciseSamples.reduce((sum, sample) => sum + sample[key], 0) / this.exerciseSamples.length;
    const kneeRange = range('knee');
    const elbowRange = range('elbow');
    const hipRange = range('hip');
    const horizontalRatio = this.exerciseSamples.filter((sample) => sample.horizontal).length / this.exerciseSamples.length;
    const elbowAverage = average('elbow');
    const kneeAverage = average('knee');

    if (horizontalRatio >= 0.7) {
      if (hipRange >= 18 && kneeAverage < 155) return 'glute_bridge';
      if (elbowRange >= 22) return 'pushup';
      if (elbowAverage < 140 && elbowRange < 24) return 'plank';
    } else {
      if (kneeRange >= 22 && kneeAverage < 160 && elbowRange < 25) return 'squat';
      if (elbowRange >= 22 && kneeRange < 22) return 'row';
    }
    return null;
  }

  updateExerciseMatch(lm, worldLm, frameTimeMs) {
    const detectedSlug = this.classifyObservedExercise(lm, worldLm, frameTimeMs);
    const selectedGroup = this.rule.id === 'dumbbell_row' || this.rule.id === 'band_row' ? 'row' : this.rule.id;
    if (!detectedSlug) return this.lastMismatchState;
    if (detectedSlug === this.exerciseCandidateSlug) {
      this.mismatchStreak += 1;
    } else {
      this.exerciseCandidateSlug = detectedSlug;
      this.mismatchStreak = 1;
    }
    const isMismatch = detectedSlug !== selectedGroup;
    const confirmedMismatch = this.mismatchStreak >= 5 && isMismatch;
    const confirmedMatch = this.mismatchStreak >= 5 && !isMismatch;
    const detectedName = detectedSlug === 'row'
      ? 'Row movement (dumbbell or band row)'
      : detectedSlug ? EXERCISE_RULES[detectedSlug]?.name || detectedSlug : null;
    if (detectedName) this.lastDetectedExercise = detectedName;
    const previousDetectedName = this.mismatchDetectedExercise;

    if (confirmedMismatch) {
      this.exerciseMismatchFound = true;
      this.mismatchDetectedExercise = detectedName;
    }
    const nextMismatchState = confirmedMatch ? false : confirmedMismatch ? true : this.lastMismatchState;
    const nextDetectedName = confirmedMismatch ? detectedName : this.mismatchDetectedExercise;
    const stableDetectionChanged = (confirmedMismatch || confirmedMatch)
      && detectedName !== this.lastReportedDetectedExercise;
    if (nextMismatchState !== this.lastMismatchState || (nextMismatchState && nextDetectedName !== previousDetectedName) || stableDetectionChanged) {
      const startedMismatch = nextMismatchState && !this.lastMismatchState;
      this.lastMismatchState = nextMismatchState;
      this.lastReportedDetectedExercise = detectedName;
      this.onExerciseMatch({
        mismatch: nextMismatchState,
        selectedName: this.rule.name,
        detectedName: nextMismatchState ? nextDetectedName : detectedName
      });
      if (startedMismatch || confirmedMatch) {
        this.speak(nextMismatchState
          ? `Wrong exercise. You selected ${this.rule.name}, but I detect ${nextDetectedName}.`
          : 'Movement is back in the selected exercise range.');
      }
    }
    return this.lastMismatchState;
  }

  selectJointTriplet(lm) {
    const primary = this.rule.joints;
    const mirrored = primary.map((index) => MIRRORED_LANDMARKS.get(index) || index);
    const visibility = (indices) => Math.min(...indices.map((index) => Number(lm[index]?.visibility || 0)));
    const primaryVisibility = visibility(primary);
    const mirroredVisibility = visibility(mirrored);
    const activeIsMirrored = this.activeJoints
      && this.activeJoints.every((index, position) => index === mirrored[position]);
    const activeVisibility = activeIsMirrored ? mirroredVisibility : primaryVisibility;
    const otherVisibility = activeIsMirrored ? primaryVisibility : mirroredVisibility;

    if (!this.activeJoints || otherVisibility > activeVisibility + 0.15) {
      const nextJoints = !this.activeJoints
        ? (mirroredVisibility > primaryVisibility ? mirrored : primary)
        : (activeIsMirrored ? primary : mirrored);
      if (this.activeJoints) this.angleHistory = [];
      this.activeJoints = nextJoints;
    }

    return this.activeJoints;
  }

  checkSetup(landmarksList) {
    if (!landmarksList || landmarksList.length === 0) {
      return { ok: false, reason: 'Step into view so your whole body is visible.' };
    }

    if (landmarksList.length > 1) {
      return { ok: false, reason: 'Multiple people detected. Ensure only one person is in frame.' };
    }

    const lm = landmarksList[0];
    const keyIndices = [11, 12, 23, 24, 25, 26, 27, 28];
    const visibleCount = keyIndices.filter((i) => (lm[i]?.visibility || 0) > 0.55).length;
    const inBounds = keyIndices.every((i) => (
      lm[i].x > 0.03
      && lm[i].x < 0.97
      && lm[i].y > 0.03
      && lm[i].y < 0.98
    ));

    if (visibleCount < 6 || !inBounds) {
      return {
        ok: false,
        reason: 'Move back slightly and brighten the room until head-to-ankle joints turn green.'
      };
    }

    return { ok: true, reason: 'Setup check passed! Full body clear.' };
  }

  async analyzePoseWithMl(lm) {
    const token = store.state.token || localStorage.getItem('token') || localStorage.getItem('sg_token');
    if (!token || lm.length < 33 || this.mode !== 'live' || this.mlRequestPending) return;

    this.mlRequestPending = true;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);
    try {
      const response = await fetch('http://localhost:4000/api/analyze-form', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        signal: controller.signal,
        body: JSON.stringify({
          exercise: this.exerciseSlug,
          landmarks: lm.map(({ x, y, z = 0 }) => ({ x, y, z }))
        })
      });
      if (!response.ok || this.lastMismatchState || !this.running) return;
      const prediction = await response.json();
      if (prediction.cue && !this.lastMismatchState && this.running) this.onCue(prediction.cue);
    } catch {
      // The local MediaPipe heuristic remains the primary coach.
    } finally {
      clearTimeout(timeoutId);
      this.mlRequestPending = false;
    }
  }

  processExercise(lm, worldLm, dtMs, frameTimeMs) {
    const [a, b, c] = this.selectJointTriplet(lm);
    const vis = Math.min(
      Number(lm[a]?.visibility || 0),
      Number(lm[b]?.visibility || 0),
      Number(lm[c]?.visibility || 0)
    );
    this.confidenceTotal += vis;
    this.confidenceSampleCount += 1;

    if (vis < 0.5) {
      this.onCue('Low visibility — adjust lighting or angle');
      return false;
    }

    const angleLandmarks = worldLm?.length >= 33
      ? worldLm
      : lm.map((point) => ({
        x: point.x * (this.video.videoWidth || 1),
        y: point.y * (this.video.videoHeight || 1),
        z: (point.z || 0) * (this.video.videoWidth || 1)
      }));
    const angle = this.calcAngle(angleLandmarks[a], angleLandmarks[b], angleLandmarks[c]);
    this.angleHistory.push(angle);
    if (this.angleHistory.length > 5) this.angleHistory.shift();
    const sortedAngles = [...this.angleHistory].sort((first, second) => first - second);
    const smoothedAngle = sortedAngles[Math.floor(sortedAngles.length / 2)];

    if (this.rule.repType === 'hold') {
      const aligned = smoothedAngle >= this.rule.minAngle && smoothedAngle <= this.rule.maxAngle;

      if (aligned) {
        this.holdMs += dtMs;
        const sec = Math.floor(this.holdMs / 1000);
        if (sec > this.lastHoldSecond) {
          this.lastHoldSecond = sec;
          this.repScores.push({ rep: sec, score: 92 });
          this.onRep(sec, 92, true);

          if (sec % 10 === 0) {
            this.speak(`${sec} seconds held. Keep breathing.`);
          }
        }
      } else {
        this.speak('Keep shoulders, hips, and ankles in a straight line.');
      }

      return aligned;
    }

    let targetDown = this.rule.downAngle;

    if (this.rule.injuryAdjustedDownAngle) {
      for (const injury of this.limitations) {
        if (this.rule.injuryAdjustedDownAngle[injury]) {
          targetDown = this.rule.injuryAdjustedDownAngle[injury];
        }
      }
    }

    if (!this.rule.inverted) {
      // Learn the user's actual extended position instead of requiring a
      // camera-independent textbook angle. This handles camera tilt, mirrored
      // views, and natural differences in limb proportions.
      if (this.repState === 'up') {
        this.repStartAngle = this.repStartAngle === null
          ? smoothedAngle
          : Math.max(this.repStartAngle, smoothedAngle);
        const downEntryAngle = Math.min(targetDown + 25, this.repStartAngle - 20);
        if (smoothedAngle <= downEntryAngle) {
          this.repState = 'down';
          this.repStartTime = frameTimeMs;
          this.minAngleInRep = smoothedAngle;
        }
      } else {
        this.minAngleInRep = Math.min(this.minAngleInRep, smoothedAngle);
        const excursion = this.repStartAngle - this.minAngleInRep;
        const returnAngle = Math.min(this.repStartAngle - 10, this.minAngleInRep + 25);
        if (excursion >= 20 && smoothedAngle >= returnAngle) {
          this.repState = 'up';
          const durationMs = frameTimeMs - this.repStartTime;
          const depthOk = this.minAngleInRep <= targetDown + 15 || excursion >= 40;
          this.scoreDynamicRep(depthOk, durationMs);
          // Slowly re-calibrate at the returned position for the next rep.
          this.repStartAngle = Math.max(this.repStartAngle, smoothedAngle);
        }
      }
    } else {
      // For pulling movements, the extended arm is the start position. Count
      // only after the arm contracts and returns through the learned range.
      if (this.repState === 'up') {
        this.repStartAngle = this.repStartAngle === null
          ? smoothedAngle
          : Math.max(this.repStartAngle, smoothedAngle);
        const contractedEntryAngle = Math.min(targetDown + 20, this.repStartAngle - 20);
        if (smoothedAngle <= contractedEntryAngle) {
          this.repState = 'down';
          this.repStartTime = frameTimeMs;
          this.minAngleInRep = smoothedAngle;
        }
      } else {
        this.minAngleInRep = Math.min(this.minAngleInRep, smoothedAngle);
        const excursion = this.repStartAngle - this.minAngleInRep;
        const returnAngle = this.repStartAngle - 10;
        if (excursion >= 20 && smoothedAngle >= returnAngle) {
          this.repState = 'up';
          const durationMs = frameTimeMs - this.repStartTime;
          this.scoreDynamicRep(this.minAngleInRep <= targetDown + 15 || excursion >= 40, durationMs);
          this.repStartAngle = Math.max(this.repStartAngle, smoothedAngle);
        }
      }
    }

    return true;
  }

  scoreDynamicRep(depthOk, durationMs) {
    if (durationMs < 350) return;

    this.repCount += 1;
    let score = 100;
    let tip = 'Smooth rep! Nice control.';

    if (!depthOk) {
      score -= 22;
      tip = this.rule.cues?.shallow || 'Try slightly fuller range of motion';
    } else if (durationMs < 950) {
      score -= 15;
      tip = 'Slow down slightly for better control';
    }

    if (this.repCount > 8 && !depthOk) score -= 5;
    score = Math.max(40, score);

    this.repScores.push({
      rep: this.repCount,
      score,
      durationMs: Math.round(durationMs),
      tip
    });

    this.onRep(this.repCount, score, depthOk);
    this.speak(depthOk ? `Rep ${this.repCount}. ${tip}` : tip);
  }

  beginActiveSet() {
    if (!this.running) return false;
    this.resetMetrics();
    this.phase = 'active';
    this.onStatus('Set active — follow the live coaching cues.', true);
    this.onCue('Set started. Follow the form cues.');
    return true;
  }

  loop() {
    if (!this.running) return;

    const now = performance.now();
    const frameTimeMs = this.mode === 'upload' ? this.video.currentTime * 1000 : now;
    const hasNewVideoFrame = this.mode !== 'upload' || frameTimeMs > this.lastFrameTs;
    // Pose inference is the expensive step. A steady 20 fps feels real-time
    // while leaving more room for rendering on mid-range devices.
    const detectIntervalMs = this.mode === 'upload' ? 100 : 50;
    const isDetectionDue = now - this.lastDetectionTs >= detectIntervalMs;

    if (!this.video.paused && !this.video.ended && this.video.readyState >= 2 && this.landmarker && hasNewVideoFrame && isDetectionDue) {
      this.lastDetectionTs = now;
      const dtMs = Math.min(150, Math.max(0, frameTimeMs - this.lastFrameTs));
      this.lastFrameTs = frameTimeMs;
      const results = this.landmarker.detectForVideo(this.video, now);
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

      const setup = this.phase === 'setup_check'
        ? this.checkSetup(results.landmarks)
        : { ok: true, reason: '' };

      if (this.phase === 'setup_check') {
        this.onStatus(setup.reason, setup.ok);
      }

      if (results.landmarks && results.landmarks[0]) {
        const lm = results.landmarks[0];
        let formGood = setup.ok;

        if (this.phase === 'active') {
          const exerciseMismatch = this.updateExerciseMatch(lm, results.worldLandmarks?.[0], frameTimeMs);
          formGood = !exerciseMismatch && this.processExercise(lm, results.worldLandmarks?.[0], dtMs, frameTimeMs);
          if (this.mode === 'live' && !exerciseMismatch && now - this.lastMlAnalysisAt >= 2500) {
            this.lastMlAnalysisAt = now;
            void this.analyzePoseWithMl(lm);
          }
        }

        this.drawer.drawConnectors(lm, PoseLandmarker.POSE_CONNECTIONS, {
          color: this.lastMismatchState ? '#ef4444' : formGood ? '#10b981' : '#f59e0b',
          lineWidth: 3
        });
        this.drawer.drawLandmarks(lm, {
          color: this.lastMismatchState ? '#f87171' : formGood ? '#34d399' : '#ef4444',
          radius: 4
        });
      }
    }

    this.rafId = requestAnimationFrame(() => this.loop());
  }
}
