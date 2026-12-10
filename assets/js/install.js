const installAction = document.getElementById("save-offline-action");
const installOptions = document.getElementById("install-options");
const retryAction = document.getElementById("retry-action");
const installStatus = document.getElementById("install-status");
const downloadProgress = document.getElementById("download-progress");
const progressTrack = document.getElementById("progress-track");
const progressFill = document.getElementById("progress-fill");
const progressLabel = document.getElementById("progress-label");
const progressPercent = document.getElementById("progress-percent");
const progressDetail = document.getElementById("progress-detail");
let registration;
let deferredInstallPrompt;
let downloadStarted = false;
let serviceReady = false;
let persistencePromise;

function showSaveOptions(statusMessage) {
  installOptions.hidden = false;
  installAction.disabled = !serviceReady;
  installAction.textContent = "Save offline";
  installStatus.textContent = statusMessage || (serviceReady
    ? deferredInstallPrompt
      ? "Install the app and save all nine songs on this device."
      : "Save the songs here for offline listening. You can install the app from your browser menu too."
    : "Preparing offline saving. You can continue without downloading at any time.");
}

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  showSaveOptions();
});

function updateProgress(message) {
  const total = message.totalBytes || 1;
  const percent = Math.min(100, Math.round(message.loadedBytes / total * 100));
  progressFill.style.width = `${percent}%`;
  progressTrack.setAttribute("aria-valuenow", String(percent));
  progressPercent.textContent = `${percent}%`;
  progressDetail.textContent = message.currentTrack
    ? `Saving “${message.currentTrack}”…`
    : "Getting everything ready…";
}

async function requestPersistentStorage() {
  if (!navigator.storage?.persisted || !navigator.storage?.persist) return false;
  try {
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch (error) {
    console.error("Could not request persistent offline storage.", error);
    return false;
  }
}

async function finishOfflineSetup() {
  const persistentStorage = await (persistencePromise || requestPersistentStorage());
  try {
    window.localStorage.setItem("letter-mixtape-offline-ready", "true");
  } catch (error) {
    console.error("Could not remember that offline setup is complete.", error);
  }
  installStatus.textContent = persistentStorage
    ? "Everything is saved on this device. Opening your mixtape…"
    : "Your songs are saved offline. Browser storage may still be cleared by this device. Opening your mixtape…";
  progressLabel.textContent = "Ready to listen offline";
  progressFill.style.width = "100%";
  progressTrack.setAttribute("aria-valuenow", "100");
  progressPercent.textContent = "100%";
  progressDetail.textContent = "All nine songs are saved on this device.";
  window.setTimeout(() => {
    window.location.replace("./index.html?install=complete");
  }, 900);
}

function handleServiceWorkerMessage(event) {
  const message = event.data;
  if (message?.type === "OFFLINE_MEDIA_PROGRESS") {
    updateProgress(message);
    return;
  }
  if (message?.type === "OFFLINE_MEDIA_READY") {
    finishOfflineSetup();
    return;
  }
  if (message?.type === "OFFLINE_MEDIA_ERROR") {
    downloadStarted = false;
    installOptions.hidden = false;
    installStatus.textContent = `${message.message} Check your connection and available storage, then try again.`;
    retryAction.hidden = false;
  }
}

function beginOfflineDownload() {
  if (downloadStarted) return;
  const worker = navigator.serviceWorker.controller || registration?.active;
  if (!worker) {
    installStatus.textContent = "The offline service is not ready yet. Reload this page and try again.";
    installAction.hidden = false;
    installAction.disabled = false;
    return;
  }
  downloadStarted = true;
  installOptions.hidden = true;
  retryAction.hidden = true;
  downloadProgress.hidden = false;
  progressLabel.textContent = "Saving your songs…";
  progressDetail.textContent = "Getting everything ready…";
  installStatus.textContent = "Downloading the mixtape to this device. Keep this page open.";
  persistencePromise = requestPersistentStorage();
  worker.postMessage({ type: "CACHE_OFFLINE_MEDIA" });
}

installAction.addEventListener("click", async () => {
  if (!serviceReady) return;
  if (!deferredInstallPrompt) {
    beginOfflineDownload();
    return;
  }
  const prompt = deferredInstallPrompt;
  deferredInstallPrompt = undefined;
  installAction.disabled = true;
  installStatus.textContent = "Waiting for your install choice…";
  try {
    const response = await prompt.prompt();
    const choice = response || await prompt.userChoice;
    if (choice.outcome === "accepted") {
      beginOfflineDownload();
    } else {
      showSaveOptions("Install was canceled. Choose Save offline to save the songs without installing, or continue without downloading.");
    }
  } catch (error) {
    console.error("The install prompt could not be opened.", error);
    showSaveOptions("The install prompt couldn't open. Choose Save offline to cache the songs, or continue without downloading.");
  }
});

retryAction.addEventListener("click", () => {
  beginOfflineDownload();
});

navigator.serviceWorker?.addEventListener("message", handleServiceWorkerMessage);

async function initializeInstallPage() {
  if (!window.isSecureContext || !("serviceWorker" in navigator)) {
    installAction.disabled = true;
    installStatus.textContent = "Offline saving is not supported in this browser. You can continue without downloading.";
    return;
  }
  try {
    registration = await navigator.serviceWorker.register("./service-worker.js");
    await navigator.serviceWorker.ready;
    serviceReady = true;
    showSaveOptions();
  } catch (error) {
    console.error("The offline service could not be installed.", error);
    installAction.disabled = true;
    installStatus.textContent = "Offline saving could not be prepared. You can continue without downloading.";
  }
}

initializeInstallPage();
