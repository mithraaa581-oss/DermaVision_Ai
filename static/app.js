const video = document.getElementById("camera");
const overlay = document.getElementById("overlay");
const context = overlay.getContext("2d");
const startButton = document.getElementById("startButton");
const restartButton = document.getElementById("restartButton");
const statusDot = document.getElementById("statusDot");
const statusText = document.getElementById("statusText");
const guidanceText = document.getElementById("guidanceText");
const results = document.getElementById("results");
const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");
const chatMessagesElement = document.getElementById("chatMessages");
const chatSendButton = document.getElementById("chatSendButton");
const routineSection = document.getElementById("routineSection");
const brandSelect = document.getElementById("brandSelect");
const productQuestions = document.getElementById("productQuestions");
const recommendProductsButton = document.getElementById("recommendProductsButton");
const recommendationMessage = document.getElementById("recommendationMessage");
const recommendedProducts = document.getElementById("recommendedProducts");
const catalogSourceNote = document.getElementById("catalogSourceNote");

const FACE_OVAL = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365,
  379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93,
  234, 127, 162, 21, 54, 103, 67, 109,
];
const ANGLES = ["front", "left", "right"];
const ANGLE_NAMES = { front: "Front", left: "Left", right: "Right" };
const LEVELS = ["low", "medium", "high"];
const SKIN_TEXTURES = ["oily", "dry", "combination"];
const FINDINGS = [
  ["pimples", "Pimples"],
  ["white_heads", "White heads"],
  ["black_heads", "Black heads"],
  ["acne", "Acne pattern"],
];
const LEVEL_OBSERVATIONS = [
  ["pores", "Pores"],
  ["visual_texture", "Image texture"],
  ["skin_type", "Skin type (shine estimate)"],
];
const LANDMARKER_URL =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/vision_bundle.mjs";
const WASM_URL =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm";

let stream;
let faceLandmarker;
let scanning = false;
let processing = false;
let captures = {};
let currentAngle = "front";
let frontYaw = null;
let yawSamples = [];
let stableSince = 0;
let qualityRetryAt = 0;
let qualityFeedback = "";
let lastProcessedAt = 0;
let lastLandmarks = null;
let captureInProgress = false;
let chatMessages = [];
let scanSummary = null;
let productCatalog = [];

function setStatus(title, guidance) {
  statusText.textContent = title;
  guidanceText.textContent = guidance;
}

async function readApiResponse(response, fallbackMessage) {
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    if (response.status === 404) {
      throw new Error("The scanner API route was not found. Restart the Flask app, then reload this page.");
    }
    throw new Error(
      `${fallbackMessage} The server returned a non-JSON response (HTTP ${response.status}).`,
    );
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error(
      `${fallbackMessage} The server returned invalid JSON (HTTP ${response.status}).`,
    );
  }
  if (!response.ok) {
    throw new Error(data.error || `${fallbackMessage} (HTTP ${response.status}).`);
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error(`${fallbackMessage} The server returned an invalid response.`);
  }
  return data;
}

async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Open this page over HTTPS or localhost to use the camera.");
  }

  stream = await navigator.mediaDevices.getUserMedia({
    video: {
      facingMode: "user",
      width: { ideal: 720 },
      height: { ideal: 960 },
    },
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
    baseOptions: {
      modelAssetPath: "/models/face_landmarker.task",
      delegate: "GPU",
    },
    runningMode: "VIDEO",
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
  context.strokeStyle = "#85dfbd";
  context.lineWidth = 2.5;
  context.shadowColor = "rgba(133, 223, 189, .9)";
  context.shadowBlur = 10;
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

  if (width < 0.22 || height < 0.25) return "Move a little closer to the camera.";
  if (width > 0.78 || height > 0.88) return "Move a little farther from the camera.";
  if (centerX < 0.28 || centerX > 0.72) return "Center your face in the frame.";
  if (centerY < 0.18 || centerY > 0.82) return "Center your face in the frame.";
  return null;
}

function updateAngleProgress() {
  document.querySelectorAll(".angle-step").forEach((step) => {
    const angle = step.dataset.angle;
    step.classList.toggle("active", angle === currentAngle);
    step.classList.toggle("complete", Boolean(captures[angle]));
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

  const crop = document.createElement("canvas");
  crop.width = cropWidth;
  crop.height = cropHeight;
  crop.getContext("2d").drawImage(
    video, left, top, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight,
  );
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
    const right = Math.min(width, maxX + padX) - left;
    const bottom = Math.min(height, maxY + padY) - top;
    return {
      x,
      y,
      width: Math.max(0, right / cropWidth - x),
      height: Math.max(0, bottom / cropHeight - y),
    };
  });

  return {
    image: crop.toDataURL("image/jpeg", 0.92),
    outline: FACE_OVAL.map((index) => ({
      x: (landmarks[index].x * width - left) / cropWidth,
      y: (landmarks[index].y * height - top) / cropHeight,
    })),
    ignoreRegions,
    sourceRect: { left, top, width: cropWidth, height: cropHeight },
  };
}

async function checkCaptureQuality(crop) {
  const response = await fetch("/check_quality", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ image: crop.image, face_oval: crop.outline }),
  });
  return readApiResponse(response, "Unable to check image quality.");
}

async function captureCurrentAngle(landmarks, yaw) {
  if (captureInProgress || !scanning) return;
  captureInProgress = true;
  try {
    const crop = drawFaceCrop(landmarks);
    if (!crop) {
      setStatus("Adjust your position", "Keep your full face inside the frame.");
      stableSince = 0;
      return;
    }

    if (currentAngle === "front") {
      let quality;
      try {
        quality = await checkCaptureQuality(crop);
      } catch (error) {
        qualityFeedback = error.message;
        qualityRetryAt = performance.now() + 2500;
        stableSince = 0;
        setStatus("Image quality check failed", error.message);
        return;
      }
      if (!quality.accepted) {
        qualityFeedback = `${quality.message} Retake this view.`;
        qualityRetryAt = performance.now() + 2500;
        stableSince = 0;
        setStatus("Image rejected", qualityFeedback);
        return;
      }
      qualityRetryAt = 0;
      qualityFeedback = "";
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
      setStatus(`Scanning ${ANGLE_NAMES[currentAngle].toLowerCase()} view`,
        `Turn slightly to your ${currentAngle}.`);
    } else {
      scanning = false;
      updateAngleProgress();
      await finishScan();
    }
  } finally {
    captureInProgress = false;
  }
}

async function finishScan() {
  setStatus("Analyzing face", "Calculating visual skin indicators...");
  startButton.disabled = true;
  try {
    const response = await fetch("/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ captures }),
    });
    const data = await readApiResponse(response, "Face analysis failed.");
    await renderResults(data);
  } catch (error) {
    setStatus("Analysis failed", error.message);
    startButton.disabled = false;
  }
}

async function renderResults(data) {
  results.hidden = false;
  const grid = document.getElementById("resultGrid");
  grid.replaceChildren();

  if (data.error) {
    scanSummary = null;
    routineSection.hidden = true;
    setStatus("Analysis unavailable", data.error);
    return;
  }

  scanSummary = data;
  const descriptions = data.descriptions || {};
  const findings = data.findings || {};

  FINDINGS.forEach(([field, label]) => {
    const finding = findings[field];
    if (!finding || typeof finding.detected !== "boolean") return;
    const item = document.createElement("div");
    item.className = "result-item";
    const title = document.createElement("span");
    title.textContent = label;
    const badge = document.createElement("strong");
    badge.className = `level ${finding.detected ? "level-detected" : "level-clear"}`;
    badge.textContent = finding.detected ? "DETECTED" : "NOT DETECTED";
    const detail = document.createElement("small");
    const confidence = Number.isFinite(finding.confidence) ? finding.confidence : 0;
    const count = Number.isFinite(finding.count) ? finding.count : 0;
    detail.textContent =
      `Confidence ${confidence}% · ${count} bump structure(s). ` +
      (descriptions[field] || "");
    item.append(title, badge, detail);
    grid.appendChild(item);
  });

  if (SKIN_TEXTURES.includes(data.skin_texture)) {
    const item = document.createElement("div");
    item.className = "result-item";
    const title = document.createElement("span");
    title.textContent = "Skin texture";
    const badge = document.createElement("strong");
    badge.className = `level texture-${data.skin_texture}`;
    badge.textContent = data.skin_texture.toUpperCase();
    const detail = document.createElement("small");
    detail.textContent = descriptions.skin_texture || "";
    item.append(title, badge, detail);
    grid.appendChild(item);
  }

  LEVEL_OBSERVATIONS.forEach(([field, label]) => {
    const level = data[field];
    if (!LEVELS.includes(level)) return;
    const item = document.createElement("div");
    item.className = "result-item";
    const title = document.createElement("span");
    title.textContent = label;
    const badge = document.createElement("strong");
    badge.className = `level level-${level}`;
    badge.textContent = level.toUpperCase();
    const description = document.createElement("small");
    description.textContent = descriptions[field] || "";
    item.append(title, badge, description);
    grid.appendChild(item);
  });
  results.querySelector(".disclaimer").textContent = data.note;

  try {
    await loadProductCatalog();
  } catch (error) {
    routineSection.hidden = false;
    recommendationMessage.textContent = `Product catalog unavailable: ${error.message}`;
  }

  setStatus("Scan complete", "Review the bump findings and skin texture below.");
  results.scrollIntoView({ behavior: "smooth" });
}

async function loadProductCatalog() {
  const response = await fetch("/product_catalog");
  const data = await readApiResponse(response, "Unable to load the product catalog.");
  if (!Array.isArray(data.brands) || typeof data.source_note !== "string") {
    throw new Error("The product catalog response is invalid.");
  }

  productCatalog = data.brands;
  brandSelect.replaceChildren(new Option("Choose a brand", ""));
  productCatalog.forEach((brand) => {
    if (typeof brand.name !== "string" || !Array.isArray(brand.products)) {
      throw new Error("The product catalog contains invalid brand data.");
    }
    brandSelect.add(new Option(brand.name, brand.name));
  });
  catalogSourceNote.textContent = data.source_note;
  routineSection.hidden = false;
  renderProductQuestions();
}

function renderProductQuestions() {
  productQuestions.replaceChildren();
  recommendedProducts.replaceChildren();
  recommendedProducts.hidden = true;
  recommendationMessage.textContent = "";
  const brand = productCatalog.find((item) => item.name === brandSelect.value);
  if (!brand) {
    recommendProductsButton.disabled = true;
    return;
  }

  brand.products.forEach((product, index) => {
    const fieldset = document.createElement("fieldset");
    fieldset.className = "product-question";
    fieldset.dataset.productId = product.id;

    const legend = document.createElement("legend");
    legend.textContent = `${product.category}: ${product.name}`;
    const acid = document.createElement("p");
    acid.textContent = product.main_acid
      ? `Main acid named in the product title: ${product.main_acid}.`
      : "Main acid is not specified in the supplied image; check the current label.";
    const question = document.createElement("p");
    question.textContent =
      "Do you have a known allergy to this product or any ingredient on its current label?";

    const options = document.createElement("div");
    options.className = "allergy-options";
    [
      ["yes", "Yes"],
      ["no", "No known allergy"],
      ["unsure", "Not sure"],
    ].forEach(([value, labelText]) => {
      const label = document.createElement("label");
      const input = document.createElement("input");
      input.type = "radio";
      input.name = `allergy-${product.id}-${index}`;
      input.value = value;
      input.addEventListener("change", handleAllergyAnswerChange);
      label.append(input, document.createTextNode(labelText));
      options.appendChild(label);
    });

    fieldset.append(legend, acid, question, options);
    productQuestions.appendChild(fieldset);
  });
  updateRecommendationButton();
}

function handleAllergyAnswerChange() {
  recommendedProducts.replaceChildren();
  recommendedProducts.hidden = true;
  recommendationMessage.textContent = "";
  updateRecommendationButton();
}

function updateRecommendationButton() {
  const questions = [...productQuestions.querySelectorAll("fieldset[data-product-id]")];
  recommendProductsButton.disabled = (
    questions.length === 0
    || questions.some((question) => !question.querySelector("input:checked"))
  );
}

async function submitProductRecommendations() {
  const allergyStatuses = {};
  productQuestions.querySelectorAll("fieldset[data-product-id]").forEach((question) => {
    const answer = question.querySelector("input:checked");
    if (answer) allergyStatuses[question.dataset.productId] = answer.value;
  });
  if (recommendProductsButton.disabled) return;

  recommendProductsButton.disabled = true;
  recommendationMessage.textContent = "Applying the product and allergy rules...";
  recommendedProducts.replaceChildren();
  recommendedProducts.hidden = true;
  try {
    const response = await fetch("/recommendations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ brand: brandSelect.value, allergy_statuses: allergyStatuses }),
    });
    const data = await readApiResponse(response, "Unable to generate routine examples.");
    data.recommendations.forEach((product, index) => {
      const item = document.createElement("li");
      const acid = product.main_acid || "Not specified in supplied image; verify current label";
      item.textContent = `${index + 1}. ${product.category}: ${product.name} — main acid: ${acid}.`;
      recommendedProducts.appendChild(item);
    });
    recommendedProducts.hidden = data.recommendations.length === 0;
    recommendationMessage.textContent = data.recommendations.length
      ? `${data.recommendations.length} item(s) shown. These are general examples, not a medical assessment.`
      : "No products shown: all items were marked as an allergy or uncertain.";
  } catch (error) {
    recommendationMessage.textContent = error.message;
  } finally {
    updateRecommendationButton();
  }
}

function addChatMessage(role, text) {
  const message = document.createElement("div");
  message.className = `chat-message ${role}`;
  const speaker = document.createElement("strong");
  speaker.textContent = role === "user" ? "You" : "DermaVision AI";
  const content = document.createElement("p");
  content.textContent = text;
  message.append(speaker, content);
  chatMessagesElement.appendChild(message);
  chatMessagesElement.scrollTop = chatMessagesElement.scrollHeight;
  return message;
}

function getRecentChatHistory() {
  const recent = chatMessages.slice(-12);
  while (recent.reduce((total, message) => total + message.text.length, 0) > 8000) {
    recent.shift();
  }
  return recent;
}

function buildScanContext() {
  if (!scanSummary) return undefined;
  const context = {};
  LEVEL_OBSERVATIONS.forEach(([field]) => {
    if (LEVELS.includes(scanSummary[field])) context[field] = scanSummary[field];
  });
  if (SKIN_TEXTURES.includes(scanSummary.skin_texture)) {
    context.skin_texture = scanSummary.skin_texture;
  }
  if (scanSummary.findings && typeof scanSummary.findings === "object") {
    const findings = {};
    FINDINGS.forEach(([field]) => {
      const finding = scanSummary.findings[field];
      if (finding && typeof finding.detected === "boolean"
          && Number.isFinite(finding.confidence)) {
        findings[field] = {
          detected: finding.detected,
          confidence: Math.round(finding.confidence),
        };
      }
    });
    if (Object.keys(findings).length) context.findings = findings;
  }
  return Object.keys(context).length ? context : undefined;
}

async function sendChatMessage(event) {
  event.preventDefault();
  const text = chatInput.value.trim();
  if (!text || chatSendButton.disabled) return;

  const userMessage = { role: "user", text };
  chatMessages.push(userMessage);
  chatMessagesElement.querySelector(".chat-empty")?.remove();
  addChatMessage("user", text);
  chatInput.value = "";
  chatSendButton.disabled = true;
  chatSendButton.textContent = "Thinking...";
  const pendingMessage = addChatMessage("model", "Thinking...");
  pendingMessage.classList.add("pending");

  try {
    const response = await fetch("/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: getRecentChatHistory(),
        scan_context: buildScanContext(),
      }),
    });
    const data = await readApiResponse(response, "Chat request failed.");
    if (typeof data.reply !== "string" || !data.reply.trim()) {
      throw new Error("The chat service returned an empty response.");
    }
    chatMessages.push({ role: "model", text: data.reply });
    pendingMessage.remove();
    addChatMessage("model", data.reply);
  } catch (error) {
    pendingMessage.remove();
    const errorMessage = addChatMessage("error", error.message);
    errorMessage.setAttribute("role", "alert");
  } finally {
    chatSendButton.disabled = false;
    chatSendButton.textContent = "Send";
    chatInput.focus();
  }
}

function handleFaceResult(landmarks) {
  lastLandmarks = landmarks;
  drawFaceOutline(landmarks);
  if (!landmarks) {
    yawSamples = [];
    stableSince = 0;
    qualityRetryAt = 0;
    qualityFeedback = "";
    if (scanning) setStatus("Face not found", "Face the camera and keep your full face visible.");
    else setStatus("Face not found", "Face the camera and keep your full face visible.");
    return;
  }

  const framingMessage = checkFraming(landmarks);
  if (framingMessage) {
    yawSamples = [];
    stableSince = 0;
    if (scanning) setStatus("Adjust your position", framingMessage);
    else setStatus("Face detected", framingMessage);
    return;
  }

  if (performance.now() < qualityRetryAt) {
    setStatus("Image rejected", qualityFeedback);
    return;
  }

  yawSamples.push(getYawOffset(landmarks));
  if (yawSamples.length > 7) yawSamples.shift();
  const yaw = median(yawSamples);
  if (!scanning) {
    setStatus("Face detected", "Center your face, then start the three-angle scan.");
    return;
  }

  const yawChange = frontYaw === null ? 0 : yaw - frontYaw;
  const aligned = currentAngle === "front"
    ? Math.abs(yaw) < 0.22
    : currentAngle === "left"
      ? yawChange > 0.17
      : yawChange < -0.17;
  if (!aligned) {
    stableSince = 0;
    yawSamples = [yaw];
    const instruction = currentAngle === "front"
      ? "Look straight at the camera."
      : `Turn farther to your ${currentAngle}; hold still when aligned.`;
    setStatus(`Align for ${ANGLE_NAMES[currentAngle].toLowerCase()} view`, instruction);
    return;
  }

  const yawSpread = Math.max(...yawSamples) - Math.min(...yawSamples);
  if (yawSamples.length >= 5 && yawSpread > 0.1) {
    stableSince = 0;
    setStatus(`${ANGLE_NAMES[currentAngle]} view detected`, "Hold still to capture this angle.");
    return;
  }

  if (!stableSince) stableSince = performance.now();
  const elapsed = performance.now() - stableSince;
  setStatus(
    `${ANGLE_NAMES[currentAngle]} view detected`,
    elapsed > 400 ? "Hold still..." : "Keep your face steady.",
  );
  if (elapsed > 700) captureCurrentAngle(landmarks, yaw);
}

function processFrame(now) {
  requestAnimationFrame(processFrame);
  if (!faceLandmarker || !video.videoWidth || processing || now - lastProcessedAt < 60) return;
  processing = true;
  lastProcessedAt = now;
  try {
    const result = faceLandmarker.detectForVideo(video, now);
    const landmarks = result.faceLandmarks?.[0] || null;
    handleFaceResult(landmarks);
  } catch (error) {
    setStatus("Face scan error", error.message);
    scanning = false;
    startButton.disabled = false;
  } finally {
    processing = false;
  }
}

function resetScan() {
  captures = {};
  scanSummary = null;
  currentAngle = "front";
  frontYaw = null;
  yawSamples = [];
  stableSince = 0;
  qualityRetryAt = 0;
  qualityFeedback = "";
  scanning = false;
  captureInProgress = false;
  results.hidden = true;
  routineSection.hidden = true;
  brandSelect.value = "";
  renderProductQuestions();
  updateAngleProgress();
  startButton.disabled = false;
  if (lastLandmarks) {
    setStatus("Face detected", "Center your face, then start the three-angle scan.");
  } else {
    setStatus("Face not found", "Face the camera and keep your full face visible.");
  }
}

startButton.disabled = true;
startButton.addEventListener("click", () => {
  if (!faceLandmarker || !lastLandmarks) return;
  captures = {};
  currentAngle = "front";
  frontYaw = null;
  yawSamples = [];
  stableSince = 0;
  scanning = true;
  results.hidden = true;
  routineSection.hidden = true;
  updateAngleProgress();
  setStatus("Scanning front view", "Look directly at the camera.");
});
restartButton.addEventListener("click", resetScan);
brandSelect.addEventListener("change", renderProductQuestions);
recommendProductsButton.addEventListener("click", submitProductRecommendations);
chatForm.addEventListener("submit", sendChatMessage);
chatInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    chatForm.requestSubmit();
  }
});
window.addEventListener("resize", resizeCanvas);
video.addEventListener("loadedmetadata", resizeCanvas);

async function initialize() {
  setStatus("Starting camera and face model", "Allow camera access to begin.");
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    setStatus(
      "HTTPS required for camera",
      "Forward port 5000 in VS Code and open its HTTPS address on your phone.",
    );
    return;
  }

  const [cameraResult, modelResult] = await Promise.allSettled([
    startCamera(),
    loadFaceLandmarker(),
  ]);
  if (cameraResult.status === "rejected") {
    setStatus("Camera unavailable", cameraResult.reason.message);
    return;
  }
  if (modelResult.status === "rejected") {
    setStatus("Face model unavailable", modelResult.reason.message);
    return;
  }

  statusDot.classList.add("ready");
  startButton.disabled = false;
  setStatus("Ready to scan", "Center your face in the frame.");
  requestAnimationFrame(processFrame);
}

initialize();
