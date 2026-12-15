/* DERMAVISIONAI — Dashboard 2 · Face scan + skin analysis */
(function () {
  'use strict';

  const { api, toast, escapeHTML, imageToThumbnail, refreshHeader } = window.DG;

  const video = document.getElementById('camera');
  const overlay = document.getElementById('overlay');
  const context = overlay.getContext('2d');
  const startButton = document.getElementById('startButton');
  const restartButton = document.getElementById('restartButton');
  const scanAgainButton = document.getElementById('scanAgainButton');
  const statusDot = document.getElementById('statusDot');
  const statusText = document.getElementById('statusText');
  const guidanceText = document.getElementById('guidanceText');
  const results = document.getElementById('results');
  const scanCameraCard = document.getElementById('scanCameraCard');
  const resultGrid = document.getElementById('resultGrid');
  const scoreRing = document.getElementById('scoreRing');
  const scoreValue = document.getElementById('scoreValue');
  const scoreHeadline = document.getElementById('scoreHeadline');
  const scoreSummary = document.getElementById('scoreSummary');
  const scoreBadges = document.getElementById('scoreBadges');
  const scanDisclaimer = document.getElementById('scanDisclaimer');
  const saveBadge = document.getElementById('saveBadge');
  const saveBadgeText = document.getElementById('saveBadgeText');

  const FACE_OVAL = [
    10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365,
    379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93,
    234, 127, 162, 21, 54, 103, 67, 109,
  ];
  const ANGLES = ['front', 'left', 'right'];
  const ANGLE_NAMES = { front: 'Front', left: 'Left', right: 'Right' };
  const LEVELS = ['low', 'medium', 'high'];
  const SKIN_TEXTURES = ['oily', 'dry', 'combination'];
  const FINDINGS = [
    ['pimples', 'Pimples'],
    ['white_heads', 'White heads'],
    ['black_heads', 'Black heads'],
    ['acne', 'Acne pattern'],
  ];
  const LEVEL_OBSERVATIONS = [
    ['pores', 'Pores'],
    ['visual_texture', 'Image texture'],
    ['skin_type', 'Surface shine'],
  ];
  const LANDMARKER_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/vision_bundle.mjs';
  const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm';

  let stream;
  let faceLandmarker;
  let scanning = false;
  let processing = false;
  let captures = {};
  let currentAngle = 'front';
  let frontYaw = null;
  let yawSamples = [];
  let stableSince = 0;
  let qualityRetryAt = 0;
  let qualityFeedback = '';
  let lastProcessedAt = 0;
  let lastLandmarks = null;
  let captureInProgress = false;
  let scanSummary = null;
  let saving = false;
  let cameraReady = false;

  function setStatus(title, guidance) {
    statusText.textContent = title;
    guidanceText.textContent = guidance;
  }

  async function readApiResponse(response, fallbackMessage) {
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.toLowerCase().includes('application/json')) {
      if (response.status === 404) {
        throw new Error('The scanner API route was not found. Restart the Flask app, then reload this page.');
      }
      throw new Error(`${fallbackMessage} The server returned a non-JSON response (HTTP ${response.status}).`);
    }

    let data;
    try {
      data = await response.json();
    } catch {
      throw new Error(`${fallbackMessage} The server returned invalid JSON (HTTP ${response.status}).`);
    }
    if (!response.ok) {
      throw new Error(data.error || `${fallbackMessage} (HTTP ${response.status}).`);
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error(`${fallbackMessage} The server returned an invalid response.`);
    }
    return data;
  }

  async function startCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Open this page over HTTPS or localhost to use the camera.');
    }
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 960 } },
      audio: false,
    });
    video.srcObject = stream;
    await video.play();
    resizeCanvas();
  }

  async function loadFaceLandmarker() {
    const { FaceLandmarker, FilesetResolver } = await import(LANDMARKER_URL);
    const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
    faceLandmarker = await FaceLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: '/models/face_landmarker.task', delegate: 'GPU' },
      runningMode: 'VIDEO',
      numFaces: 1,
      minFaceDetectionConfidence: 0.65,
      minFacePresenceConfidence: 0.65,
      minTrackingConfidence: 0.65,
    });
  }

  function resizeCanvas() {
    const rect = video.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const pixelRatio = window.devicePixelRatio || 1;
    overlay.width = Math.round(rect.width * pixelRatio);
    overlay.height = Math.round(rect.height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  }

  function toScreen(point) {
    const rect = video.getBoundingClientRect();
    const scale = Math.max(rect.width / video.videoWidth, rect.height / video.videoHeight);
    const renderedWidth = video.videoWidth * scale;
    const renderedHeight = video.videoHeight * scale;
    const cropX = (renderedWidth - rect.width) / 2;
    const cropY = (renderedHeight - rect.height) / 2;
    return {
      x: rect.width - (point.x * renderedWidth - cropX),
      y: point.y * renderedHeight - cropY,
    };
  }

  function getFaceBounds(landmarks) {
    const points = FACE_OVAL.map((index) => landmarks[index]);
    return {
      minX: Math.min(...points.map((point) => point.x)),
      maxX: Math.max(...points.map((point) => point.x)),
      minY: Math.min(...points.map((point) => point.y)),
      maxY: Math.max(...points.map((point) => point.y)),
    };
  }

  function drawFaceOutline(landmarks) {
    const rect = video.getBoundingClientRect();
    context.clearRect(0, 0, rect.width, rect.height);
    if (!landmarks) return;
    context.save();
    context.beginPath();
    FACE_OVAL.forEach((index, pointIndex) => {
      const point = toScreen(landmarks[index]);
      if (pointIndex === 0) context.moveTo(point.x, point.y);
      else context.lineTo(point.x, point.y);
    });
    context.closePath();
    context.strokeStyle = '#f0d5a6';
    context.lineWidth = 2.6;
    context.shadowColor = 'rgba(240, 213, 166, 0.9)';
    context.shadowBlur = 12;
    context.stroke();
    context.restore();
  }

  function getYawOffset(landmarks) {
    const leftEye = landmarks[33];
    const rightEye = landmarks[263];
    const nose = landmarks[1];
    const eyeDistance = Math.max(Math.abs(rightEye.x - leftEye.x), 0.001);
    const eyeMidpoint = (leftEye.x + rightEye.x) / 2;
    return (nose.x - eyeMidpoint) / eyeDistance;
  }

  function median(values) {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
  }

  function checkFraming(landmarks) {
    const bounds = getFaceBounds(landmarks);
    const width = bounds.maxX - bounds.minX;
    const height = bounds.maxY - bounds.minY;
    const centerX = (bounds.minX + bounds.maxX) / 2;
    const centerY = (bounds.minY + bounds.maxY) / 2;
    if (width < 0.22 || height < 0.25) return 'Move a little closer to the camera.';
    if (width > 0.78 || height > 0.88) return 'Move a little farther from the camera.';
    if (centerX < 0.28 || centerX > 0.72) return 'Center your face in the frame.';
    if (centerY < 0.18 || centerY > 0.82) return 'Center your face in the frame.';
    return null;
  }

  function updateAngleProgress() {
    document.querySelectorAll('.angle-step').forEach((step) => {
      const angle = step.dataset.angle;
      step.classList.toggle('active', angle === currentAngle);
      step.classList.toggle('complete', Boolean(captures[angle]));
    });
  }

  function drawFaceCrop(landmarks) {
    const bounds = getFaceBounds(landmarks);
    const width = video.videoWidth;
    const height = video.videoHeight;
    const padding = (bounds.maxX - bounds.minX) * 0.12;
    const left = Math.max(0, Math.floor((bounds.minX - padding) * width));
    const top = Math.max(0, Math.floor((bounds.minY - padding) * height));
    const right = Math.min(width, Math.ceil((bounds.maxX + padding) * width));
    const bottom = Math.min(height, Math.ceil((bounds.maxY + padding) * height));
    const cropWidth = right - left;
    const cropHeight = bottom - top;
    if (!cropWidth || !cropHeight) return null;

    const crop = document.createElement('canvas');
    crop.width = cropWidth;
    crop.height = cropHeight;
    crop.getContext('2d').drawImage(video, left, top, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);

    const ignoredFeatures = [
      [33, 133, 159, 145],
      [362, 263, 386, 374],
      [61, 291, 13, 14, 17, 0],
    ];
    const ignoreRegions = ignoredFeatures.map((indices) => {
      const points = indices.map((index) => landmarks[index]);
      const minX = Math.min(...points.map((point) => point.x * width));
      const maxX = Math.max(...points.map((point) => point.x * width));
      const minY = Math.min(...points.map((point) => point.y * height));
      const maxY = Math.max(...points.map((point) => point.y * height));
      const padX = Math.max(5, (maxX - minX) * 0.4);
      const padY = Math.max(5, (maxY - minY) * 0.7);
      const x = Math.max(0, minX - padX - left) / cropWidth;
      const y = Math.max(0, minY - padY - top) / cropHeight;
      const r = Math.min(width, maxX + padX) - left;
      const b = Math.min(height, maxY + padY) - top;
      return {
        x,
        y,
        width: Math.max(0, r / cropWidth - x),
        height: Math.max(0, b / cropHeight - y),
      };
    });

    return {
      image: crop.toDataURL('image/jpeg', 0.92),
      outline: FACE_OVAL.map((index) => ({
        x: (landmarks[index].x * width - left) / cropWidth,
        y: (landmarks[index].y * height - top) / cropHeight,
      })),
      ignoreRegions,
    };
  }

  async function checkCaptureQuality(crop) {
    const response = await fetch('/check_quality', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: crop.image, face_oval: crop.outline }),
    });
    return readApiResponse(response, 'Unable to check image quality.');
  }

  async function captureCurrentAngle(landmarks, yaw) {
    if (captureInProgress || !scanning) return;
    captureInProgress = true;
    try {
      const crop = drawFaceCrop(landmarks);
      if (!crop) {
        setStatus('Adjust your position', 'Keep your full face inside the frame.');
        stableSince = 0;
        return;
      }

      if (currentAngle === 'front') {
        let quality;
        try {
          quality = await checkCaptureQuality(crop);
        } catch (error) {
          qualityFeedback = error.message;
          qualityRetryAt = performance.now() + 2500;
          stableSince = 0;
          setStatus('Image quality check failed', error.message);
          return;
        }
        if (!quality.accepted) {
          qualityFeedback = `${quality.message} Retake this view.`;
          qualityRetryAt = performance.now() + 2500;
          stableSince = 0;
          setStatus('Image rejected', qualityFeedback);
          return;
        }
        qualityRetryAt = 0;
        qualityFeedback = '';
        captures.front_face = crop.image;
        captures.front_oval = crop.outline;
        captures.front_ignore_regions = crop.ignoreRegions;
        frontYaw = yaw;
      }

      captures[currentAngle] = true;
      const currentIndex = ANGLES.indexOf(currentAngle);
      if (currentIndex < ANGLES.length - 1) {
        currentAngle = ANGLES[currentIndex + 1];
        stableSince = 0;
        updateAngleProgress();
        setStatus(`Scanning ${ANGLE_NAMES[currentAngle].toLowerCase()} view`, `Turn slightly to your ${currentAngle}.`);
      } else {
        scanning = false;
        scanCameraCard.classList.remove('is-scanning');
        updateAngleProgress();
        await finishScan();
      }
    } finally {
      captureInProgress = false;
    }
  }

  async function finishScan() {
    setStatus('Analyzing face', 'Calculating visible skin indicators…');
    startButton.disabled = true;
    try {
      const response = await fetch('/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ captures }),
      });
      const data = await readApiResponse(response, 'Face analysis failed.');
      await renderResults(data);
    } catch (error) {
      setStatus('Analysis failed', error.message);
      startButton.disabled = false;
      scanCameraCard.classList.remove('is-scanning');
    }
  }

  function rankOf(level) {
    return Math.max(0, LEVELS.indexOf(level));
  }

  function calculateScore(levels, skinTexture) {
    const weights = { acne: 9, pimples: 7, white_heads: 4, black_heads: 4, pores: 3, visual_texture: 3 };
    let penalty = 0;
    Object.entries(weights).forEach(([field, weight]) => {
      penalty += rankOf(levels[field] || 'low') * weight;
    });
    if (skinTexture === 'dry') penalty += 2;
    else if (skinTexture === 'oily') penalty += 1;
    return Math.max(42, Math.min(98, 96 - penalty));
  }

  function levelClass(level) {
    return LEVELS.includes(level) ? level : 'low';
  }

  function observationCard(label, badgeText, badgeClass, detail, meterValue) {
    return `
      <article class="observation-card">
        <div class="observation-top">
          <h4>${escapeHTML(label)}</h4>
          <span class="level-badge ${badgeClass}">${escapeHTML(badgeText)}</span>
        </div>
        <p>${escapeHTML(detail)}</p>
        ${typeof meterValue === 'number' ? `<div class="meter" aria-hidden="true"><span style="width:${Math.max(4, Math.min(100, meterValue))}%"></span></div>` : ''}
      </article>
    `;
  }

  function buildLevels(data) {
    return {
      acne: data.acne,
      pimples: data.pimples,
      white_heads: data.white_heads,
      black_heads: data.black_heads,
      pores: data.pores,
      visual_texture: data.visual_texture,
      skin_type: data.skin_type,
    };
  }

  async function saveScan(data, levels) {
    if (saving) return;
    saving = true;
    saveBadge.classList.add('pending');
    saveBadgeText.textContent = 'Saving to your profile…';
    try {
      const thumbnail = await imageToThumbnail(captures.front_face, 260);
      const saved = await api('/api/scans', {
        method: 'POST',
        body: {
          levels,
          findings: data.findings,
          metrics: data.metrics,
          skin_texture: data.skin_texture,
          note: data.note,
          thumbnail,
        },
      });
      saveBadge.classList.remove('pending');
      saveBadgeText.textContent = 'Saved to profile & progress';
      scoreValue.textContent = saved.scan.score;
      scoreRing.style.setProperty('--score', saved.scan.score);
      toast('Scan saved. Your profile, recommendations and progress tracker are updated.');
      refreshHeader();
    } catch (error) {
      saveBadge.classList.add('pending');
      saveBadgeText.textContent = 'Scan not saved';
      toast(error.message, 'error');
    } finally {
      saving = false;
    }
  }

  async function renderResults(data) {
    results.hidden = false;
    resultGrid.innerHTML = '';

    if (data.error) {
      scanSummary = null;
      setStatus('Analysis unavailable', data.error);
      return;
    }

    scanSummary = data;
    const descriptions = data.descriptions || {};
    const findings = data.findings || {};
    const levels = buildLevels(data);
    const score = calculateScore(levels, data.skin_texture);

    scoreValue.textContent = String(score);
    scoreRing.style.setProperty('--score', score);
    const detected = Object.values(findings).filter((finding) => finding && finding.detected).length;
    const textureLabel = SKIN_TEXTURES.includes(data.skin_texture)
      ? { oily: 'Oily shine', dry: 'Dry surface', combination: 'Combination shine' }[data.skin_texture]
      : 'Not estimated';

    if (score >= 82) {
      scoreHeadline.textContent = 'A calm, balanced reading.';
    } else if (score >= 68) {
      scoreHeadline.textContent = 'Mostly calm, with a few areas to watch.';
    } else if (score >= 54) {
      scoreHeadline.textContent = 'A mixed reading — gentle care will help.';
    } else {
      scoreHeadline.textContent = 'Several visible patterns to care for gently.';
    }
    scoreSummary.textContent =
      `${detected ? `${detected} visible bump pattern${detected === 1 ? '' : 's'} stood out in this scan. ` : 'No strong bump patterns stood out in this scan. '}` +
      `Your surface shine reads as ${textureLabel.toLowerCase()}. Treat this as a starting point, not a diagnosis.`;

    scoreBadges.innerHTML = `
      <span class="brand-cat">Skin type · ${escapeHTML(data.skin_texture || 'unknown')}</span>
      <span class="brand-cat">${escapeHTML(new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }))}</span>
      <span class="brand-cat">3-angle scan</span>
    `;

    const cards = [];
    FINDINGS.forEach(([field, label]) => {
      const finding = findings[field];
      if (!finding || typeof finding.detected !== 'boolean') return;
      const confidence = Number.isFinite(finding.confidence) ? finding.confidence : 0;
      const count = Number.isFinite(finding.count) ? finding.count : 0;
      cards.push(observationCard(
        label,
        finding.detected ? 'Detected' : 'Not detected',
        finding.detected ? 'level-detected' : 'level-clear',
        `${descriptions[field] || ''} Confidence ${confidence}% · ${count} structure${count === 1 ? '' : 's'}.`,
        finding.detected ? confidence : 100 - confidence,
      ));
    });

    if (SKIN_TEXTURES.includes(data.skin_texture)) {
      cards.push(observationCard(
        'Skin texture',
        data.skin_texture,
        `texture-${data.skin_texture}`,
        descriptions.skin_texture || '',
        null,
      ));
    }

    LEVEL_OBSERVATIONS.forEach(([field, label]) => {
      const level = data[field];
      if (!LEVELS.includes(level)) return;
      cards.push(observationCard(
        label,
        level,
        levelClass(level),
        descriptions[field] || '',
        { low: 24, medium: 58, high: 88 }[level],
      ));
    });

    resultGrid.innerHTML = cards.join('');
    scanDisclaimer.textContent = data.note ||
      'These experimental visual estimates cannot identify skin conditions or replace advice from a qualified dermatologist.';

    setStatus('Scan complete', 'Review your reading below, then explore products matched to it.');
    results.scrollIntoView({ behavior: 'smooth', block: 'start' });
    await saveScan(data, levels);
  }

  function handleFaceResult(landmarks) {
    lastLandmarks = landmarks;
    drawFaceOutline(landmarks);
    if (!landmarks) {
      yawSamples = [];
      stableSince = 0;
      qualityRetryAt = 0;
      qualityFeedback = '';
      setStatus('Face not found', 'Face the camera and keep your full face visible.');
      return;
    }

    const framingMessage = checkFraming(landmarks);
    if (framingMessage) {
      yawSamples = [];
      stableSince = 0;
      setStatus(scanning ? 'Adjust your position' : 'Face detected', framingMessage);
      return;
    }

    if (performance.now() < qualityRetryAt) {
      setStatus('Image rejected', qualityFeedback);
      return;
    }

    yawSamples.push(getYawOffset(landmarks));
    if (yawSamples.length > 7) yawSamples.shift();
    const yaw = median(yawSamples);
    if (!scanning) {
      setStatus('Face detected', 'Center your face, then start the three-angle scan.');
      return;
    }

    const yawChange = frontYaw === null ? 0 : yaw - frontYaw;
    const aligned = currentAngle === 'front'
      ? Math.abs(yaw) < 0.22
      : currentAngle === 'left'
        ? yawChange > 0.17
        : yawChange < -0.17;
    if (!aligned) {
      stableSince = 0;
      yawSamples = [yaw];
      const instruction = currentAngle === 'front'
        ? 'Look straight at the camera.'
        : `Turn farther to your ${currentAngle}; hold still when aligned.`;
      setStatus(`Align for ${ANGLE_NAMES[currentAngle].toLowerCase()} view`, instruction);
      return;
    }

    const yawSpread = Math.max(...yawSamples) - Math.min(...yawSamples);
    if (yawSamples.length >= 5 && yawSpread > 0.1) {
      stableSince = 0;
      setStatus(`${ANGLE_NAMES[currentAngle]} view detected`, 'Hold still to capture this angle.');
      return;
    }

    if (!stableSince) stableSince = performance.now();
    const elapsed = performance.now() - stableSince;
    setStatus(`${ANGLE_NAMES[currentAngle]} view detected`, elapsed > 400 ? 'Hold still…' : 'Keep your face steady.');
    if (elapsed > 700) captureCurrentAngle(landmarks, yaw);
  }

  function processFrame(now) {
    requestAnimationFrame(processFrame);
    if (!faceLandmarker || !video.videoWidth || processing || now - lastProcessedAt < 60) return;
    processing = true;
    lastProcessedAt = now;
    try {
      const result = faceLandmarker.detectForVideo(video, now);
      handleFaceResult(result.faceLandmarks && result.faceLandmarks[0] ? result.faceLandmarks[0] : null);
    } catch (error) {
      setStatus('Face scan error', error.message);
      scanning = false;
      scanCameraCard.classList.remove('is-scanning');
      startButton.disabled = false;
    } finally {
      processing = false;
    }
  }

  function resetScan() {
    captures = {};
    scanSummary = null;
    currentAngle = 'front';
    frontYaw = null;
    yawSamples = [];
    stableSince = 0;
    qualityRetryAt = 0;
    qualityFeedback = '';
    scanning = false;
    captureInProgress = false;
    saving = false;
    results.hidden = true;
    scanCameraCard.classList.remove('is-scanning');
    updateAngleProgress();
    startButton.disabled = !(faceLandmarker && cameraReady);
    if (lastLandmarks) setStatus('Face detected', 'Center your face, then start the three-angle scan.');
    else setStatus('Face not found', 'Face the camera and keep your full face visible.');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  startButton.addEventListener('click', () => {
    if (!faceLandmarker || !lastLandmarks) return;
    captures = {};
    currentAngle = 'front';
    frontYaw = null;
    yawSamples = [];
    stableSince = 0;
    scanning = true;
    results.hidden = true;
    scanCameraCard.classList.add('is-scanning');
    updateAngleProgress();
    setStatus('Scanning front view', 'Look directly at the camera.');
  });

  restartButton.addEventListener('click', resetScan);
  scanAgainButton.addEventListener('click', resetScan);
  window.addEventListener('resize', resizeCanvas);
  video.addEventListener('loadedmetadata', resizeCanvas);

  async function initialize() {
    // Check authentication first
    try {
      const summary = await api('/api/summary');
      if (summary && summary.mode !== 'user') {
        // Sending the visitor to the sign-in page is friendlier than leaving
        // them on a scan screen that cannot save anything.
        const next = encodeURIComponent(window.location.pathname + window.location.search);
        window.location.replace('/login?next=' + next);
        return;
      }
    } catch (error) {
      setStatus('Authentication required', 'Please sign in or create an account to use the face scan feature.');
      return;
    }
    setStatus('Starting camera and face model', 'Allow camera access to begin.');
    if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatus('HTTPS required for camera', 'Open this page over HTTPS or localhost, then allow camera access.');
      return;
    }

    const [cameraResult, modelResult] = await Promise.allSettled([startCamera(), loadFaceLandmarker()]);
    if (cameraResult.status === 'rejected') {
      setStatus('Camera unavailable', cameraResult.reason.message);
      return;
    }
    cameraReady = true;
    if (modelResult.status === 'rejected') {
      setStatus('Face model unavailable', modelResult.reason.message);
      return;
    }

    statusDot.classList.add('ready');
    const cameraDot = document.getElementById('cameraDot');
    if (cameraDot) cameraDot.classList.add('ready');
    startButton.disabled = false;
    setStatus('Ready to scan', 'Center your face in the frame.');
    requestAnimationFrame(processFrame);
  }

  initialize();
})();
