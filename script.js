const experience = document.getElementById("experience");
const modalBackdrop = document.getElementById("modal-backdrop");
const tracks = [...document.querySelectorAll(".track")];
const playingLabel = document.getElementById("playing-label");
const nowTime = document.getElementById("now-time");
const trackData = [
  { title: "Perfect", artist: "Ed Sheeran", duration: 263, frequency: 261.63 },
  { title: "All of Me", artist: "John Legend", duration: 269, frequency: 220 },
];
let activeTrack = -1;
let elapsed = 0;
let playbackTimer;
let audioContext;
let toneTimer;
let activeOscillators = [];
let voiceTimer;
let videoTimer;
let videoElapsed = 0;
let lastFocusedElement;

function openMixtape() {
  if (experience.classList.contains("is-opening")) return;
  experience.classList.add("is-opening");
  window.setTimeout(() => {
    experience.classList.add("is-open", "blooming");
    window.setTimeout(() => experience.classList.remove("blooming"), 850);
  }, 450);
}
document.getElementById("open-envelope").addEventListener("click", openMixtape);
document.getElementById("tap-prompt").addEventListener("click", openMixtape);

function ensureAudioContext() {
  const Constructor = window.AudioContext || window.webkitAudioContext;
  if (!Constructor) return null;
  if (!audioContext) audioContext = new Constructor();
  if (audioContext.state === "suspended") audioContext.resume();
  return audioContext;
}
function stopTones() {
  window.clearTimeout(toneTimer);
  activeOscillators.forEach((oscillator) => {
    try { oscillator.stop(); } catch { /* The note has already ended. */ }
  });
  activeOscillators = [];
}
function playTonePhrase() {
  const context = ensureAudioContext();
  if (!context || activeTrack < 0 || !experience.classList.contains("is-playing")) return;
  const root = trackData[activeTrack].frequency;
  [root, root * 1.25, root * 1.5, root * 1.25, root * 1.12, root * 1.5].forEach((frequency, index) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const at = context.currentTime + 0.02 + index * 0.48;
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.045, at + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.42);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(at);
    oscillator.stop(at + 0.43);
    oscillator.onended = () => { activeOscillators = activeOscillators.filter((item) => item !== oscillator); };
    activeOscillators.push(oscillator);
  });
  toneTimer = window.setTimeout(playTonePhrase, 3100);
}
function formatTime(seconds) {
  return `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${Math.floor(seconds % 60).toString().padStart(2, "0")}`;
}
function updateTrackUI() {
  tracks.forEach((track, index) => {
    const playing = index === activeTrack && experience.classList.contains("is-playing");
    track.classList.toggle("active", index === activeTrack);
    track.setAttribute("aria-label", `${playing ? "Pause" : "Play"} ${trackData[index].title} by ${trackData[index].artist}`);
    track.querySelector(".track-play").textContent = playing ? "Ⅱ" : "▶";
  });
  if (activeTrack < 0) {
    playingLabel.textContent = "YOUR MIXTAPE IS WAITING";
    nowTime.textContent = "00:00";
    experience.classList.remove("is-playing");
    return;
  }
  const current = trackData[activeTrack];
  playingLabel.textContent = `${experience.classList.contains("is-playing") ? "PLAYING" : "PAUSED"}: ${current.title.toUpperCase()} · ${current.artist.toUpperCase()}`;
  nowTime.textContent = formatTime(elapsed);
}
function pauseTrack() {
  experience.classList.remove("is-playing");
  window.clearInterval(playbackTimer);
  stopTones();
  updateTrackUI();
}
function startTrack(index) {
  activeTrack = index;
  elapsed = 0;
  experience.classList.add("is-playing");
  stopTones();
  playTonePhrase();
  window.clearInterval(playbackTimer);
  playbackTimer = window.setInterval(() => {
    elapsed += 1;
    if (elapsed >= trackData[activeTrack].duration) elapsed = 0;
    updateTrackUI();
  }, 1000);
  updateTrackUI();
}
tracks.forEach((track) => track.addEventListener("click", () => {
  const index = Number(track.dataset.track);
  if (activeTrack === index && experience.classList.contains("is-playing")) pauseTrack();
  else startTrack(index);
}));
document.getElementById("bouquet-play").addEventListener("click", () => {
  if (activeTrack === 0 && experience.classList.contains("is-playing")) pauseTrack();
  else startTrack(0);
});

const voiceButton = document.getElementById("voice-button");
const voiceProgress = document.getElementById("voice-progress");
function playVoiceNote() {
  if (voiceTimer) {
    window.clearInterval(voiceTimer);
    voiceTimer = undefined;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    voiceButton.textContent = "▶";
    voiceButton.setAttribute("aria-label", "Play voice note");
    voiceProgress.style.width = "0%";
    return;
  }
  voiceButton.textContent = "Ⅱ";
  voiceButton.setAttribute("aria-label", "Pause voice note");
  let seconds = 0;
  voiceProgress.style.width = "0%";
  voiceTimer = window.setInterval(() => {
    seconds += 1;
    voiceProgress.style.width = `${Math.min(seconds / 18 * 100, 100)}%`;
    if (seconds >= 18) {
      window.clearInterval(voiceTimer);
      voiceTimer = undefined;
      voiceButton.textContent = "▶";
      voiceButton.setAttribute("aria-label", "Play voice note");
    }
  }, 1000);
  if ("speechSynthesis" in window) {
    const note = new SpeechSynthesisUtterance("Hey Sam, just wanted to say that I hope this makes you smile. I miss you already, and I'm really glad you are in my life. Press play. All my love, Alex.");
    note.rate = 0.88;
    note.pitch = 1.08;
    note.onend = () => {
      if (voiceTimer) {
        window.clearInterval(voiceTimer);
        voiceTimer = undefined;
        voiceProgress.style.width = "100%";
        voiceButton.textContent = "▶";
        voiceButton.setAttribute("aria-label", "Play voice note");
      }
    };
    window.speechSynthesis.speak(note);
  }
}
voiceButton.addEventListener("click", playVoiceNote);

function closeModals() {
  modalBackdrop.hidden = true;
  modalBackdrop.querySelectorAll(".modal").forEach((modal) => { modal.hidden = true; });
  window.clearInterval(videoTimer);
  videoTimer = undefined;
  if (lastFocusedElement) lastFocusedElement.focus();
}
function showModal(selector) {
  lastFocusedElement = document.activeElement;
  modalBackdrop.hidden = false;
  modalBackdrop.querySelectorAll(".modal").forEach((modal) => { modal.hidden = true; });
  const modal = document.querySelector(selector);
  modal.hidden = false;
  modal.querySelector(".modal-close").focus();
}
document.getElementById("help-button").addEventListener("click", () => showModal(".help-modal"));
document.getElementById("bouquet-trigger").addEventListener("click", () => showModal(".bouquet-modal"));
document.getElementById("finish-button").addEventListener("click", () => showModal(".thank-you-modal"));
modalBackdrop.querySelectorAll(".modal-close").forEach((button) => button.addEventListener("click", closeModals));
modalBackdrop.addEventListener("click", (event) => { if (event.target === modalBackdrop) closeModals(); });
document.addEventListener("keydown", (event) => { if (event.key === "Escape" && !modalBackdrop.hidden) closeModals(); });

document.getElementById("watch-button").addEventListener("click", () => {
  showModal(".video-modal");
  document.getElementById("video-scene").classList.add("video-playing");
  document.getElementById("video-play").textContent = "Ⅱ";
  videoElapsed = 0;
  updateVideoProgress();
  window.clearInterval(videoTimer);
  videoTimer = window.setInterval(() => {
    videoElapsed = (videoElapsed + 1) % 84;
    updateVideoProgress();
  }, 1000);
});
function updateVideoProgress() {
  document.querySelector(".video-time").textContent = `${Math.floor(videoElapsed / 60)}:${(videoElapsed % 60).toString().padStart(2, "0")} / 1:24`;
  const seek = document.getElementById("video-progress");
  seek.value = String(videoElapsed);
  seek.style.setProperty("--progress", `${videoElapsed / 84 * 100}%`);
}
const progressTrack = document.querySelector(".video-progress");
const videoSeek = document.createElement("input");
videoSeek.type = "range";
videoSeek.id = "video-progress";
videoSeek.className = "video-progress";
videoSeek.min = "0";
videoSeek.max = "84";
videoSeek.value = "0";
videoSeek.setAttribute("aria-label", "Seek video");
progressTrack.replaceWith(videoSeek);
videoSeek.addEventListener("input", () => {
  videoElapsed = Number(videoSeek.value);
  updateVideoProgress();
});
document.getElementById("video-play").addEventListener("click", (event) => {
  const scene = document.getElementById("video-scene");
  const playing = scene.classList.toggle("video-playing");
  event.currentTarget.textContent = playing ? "Ⅱ" : "▶";
  if (playing && !videoTimer) videoTimer = window.setInterval(() => { videoElapsed = (videoElapsed + 1) % 84; updateVideoProgress(); }, 1000);
  else if (!playing) { window.clearInterval(videoTimer); videoTimer = undefined; }
});
document.getElementById("video-mute").addEventListener("click", (event) => {
  const muted = event.currentTarget.dataset.muted !== "true";
  event.currentTarget.dataset.muted = String(muted);
  event.currentTarget.textContent = muted ? "◖̸" : "◖";
  event.currentTarget.setAttribute("aria-label", muted ? "Turn sound on" : "Turn sound off");
});
document.getElementById("video-fullscreen").addEventListener("click", async () => {
  const scene = document.getElementById("video-scene");
  if (!document.fullscreenElement && scene.requestFullscreen) await scene.requestFullscreen();
  else if (document.fullscreenElement && document.exitFullscreen) await document.exitFullscreen();
});
document.getElementById("more-videos").addEventListener("click", () => {
  const caption = document.getElementById("video-caption");
  const title = document.getElementById("video-title");
  const isExtra = caption.dataset.extra === "true";
  caption.dataset.extra = String(!isExtra);
  caption.innerHTML = isExtra ? 'A little daydream <span>♡</span>' : 'A rainy afternoon <span>♡</span>';
  title.textContent = isExtra ? "A little daydream" : "A rainy afternoon";
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && experience.classList.contains("is-playing")) pauseTrack();
});
