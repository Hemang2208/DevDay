const MODEL_URL = "./model/model.json";
const METADATA_URL = "./model/metadata.json";

const state = {
  model: null,
  stream: null,
  animationFrameId: null,
  isRunning: false,
};

const el = {
  video: document.getElementById("webcam"),
  overlay: document.getElementById("overlay"),
  prediction: document.getElementById("prediction"),
  status: document.getElementById("status"),
  startBtn: document.getElementById("startBtn"),
  stopBtn: document.getElementById("stopBtn"),
  viewer: document.getElementById("viewer"),
};

el.startBtn.addEventListener("click", startCameraAndPredict);
el.stopBtn.addEventListener("click", stopCamera);

async function loadModelIfNeeded() {
  if (state.model) {
    return;
  }

  setStatus("Loading model...");
  state.model = await tmImage.load(MODEL_URL, METADATA_URL);
}

async function setupWebcam() {
  const constraints = {
    video: {
      facingMode: "user",
      width: { ideal: 640 },
      height: { ideal: 480 },
    },
    audio: false,
  };

  state.stream = await navigator.mediaDevices.getUserMedia(constraints);
  el.video.srcObject = state.stream;

  await new Promise((resolve) => {
    el.video.onloadedmetadata = () => resolve();
  });

  await el.video.play();
  el.video.classList.add("ready");
  el.viewer.classList.add("active");
  el.overlay.classList.add("hidden");
}

async function startCameraAndPredict() {
  if (state.isRunning) {
    return;
  }

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    setStatus("Webcam not supported in this browser.");
    return;
  }

  try {
    state.isRunning = true;
    setControls(true);
    setPrediction("Starting...");

    await loadModelIfNeeded();
    await setupWebcam();

    setStatus("Camera active");
    setPrediction("Detecting...");
    predictLoop();
  } catch (error) {
    console.error(error);
    setStatus("Unable to start camera or model.");
    setPrediction("Start failed");
    state.isRunning = false;
    setControls(false);
  }
}

async function predictLoop() {
  if (!state.isRunning || !state.model) {
    return;
  }

  const predictions = await state.model.predict(el.video);
  const topPrediction = getTopPrediction(predictions);

  if (topPrediction) {
    const probability = (topPrediction.probability * 100).toFixed(1);
    setPrediction(`${topPrediction.className}: ${probability}%`, true);
  }

  state.animationFrameId = requestAnimationFrame(() => {
    predictLoop();
  });
}

function getTopPrediction(predictions) {
  if (!Array.isArray(predictions) || predictions.length === 0) {
    return null;
  }

  return predictions.reduce((best, current) => {
    return current.probability > best.probability ? current : best;
  });
}

function stopCamera() {
  if (!state.isRunning) {
    return;
  }

  state.isRunning = false;

  if (state.animationFrameId) {
    cancelAnimationFrame(state.animationFrameId);
    state.animationFrameId = null;
  }

  if (state.stream) {
    state.stream.getTracks().forEach((track) => track.stop());
    state.stream = null;
  }

  el.video.pause();
  el.video.srcObject = null;
  el.video.classList.remove("ready");
  el.viewer.classList.remove("active");
  el.overlay.classList.remove("hidden");

  setControls(false);
  setStatus("Camera stopped");
  setPrediction("Waiting to start");
}

function setPrediction(text, active = false) {
  el.prediction.textContent = text;
  el.prediction.classList.toggle("active", active);
}

function setStatus(text) {
  el.status.textContent = text;
}

function setControls(isRunning) {
  el.startBtn.disabled = isRunning;
  el.stopBtn.disabled = !isRunning;
}
