const experience = document.getElementById("experience");
const modalBackdrop = document.getElementById("modal-backdrop");
const playingLabel = document.getElementById("playing-label");
const nowTime = document.getElementById("now-time");
const flowerBurst = document.querySelector(".flower-burst");
const daydreamVideo = document.getElementById("daydream-video");
const daydreamOffline = document.querySelector(".youtube-offline");
const trackList = document.querySelector(".track-list");
const audioPlayer = document.getElementById("audio-player");
const cassetteStatus = document.getElementById("cassette-status");
const cassetteTrackTitle = document.getElementById("cassette-track-title");
const cassetteTrackArtist = document.getElementById("cassette-track-artist");
const cassetteTrackNumber = document.getElementById("cassette-track-number");
const cassettePlaybackTrack = document.getElementById("cassette-playback-track");
const cassettePlaybackFill = document.getElementById("cassette-playback-fill");
const trackData = [
  { title: "Aphrodite", artist: "The Ridleys", src: "assets/music/Aphrodite - The Ridleys.mp3", duration: 237 },
  { title: "Aya", artist: "Earl Agustin", src: "assets/music/Aya - Earl Agustin.mp3", duration: 230 },
  { title: "Daylight", artist: "Taylor Swift", src: "assets/music/Daylight - Taylor Swift.mp3", duration: 293 },
  { title: "Dito Sa'kin", artist: "Earl Agustin", src: "assets/music/Dito Sa'kin - Earl Agustin.mp3", duration: 330 },
  { title: "drop dead", artist: "Olivia Rodrigo", src: "assets/music/drop dead - Olivia Rodrigo.mp3", duration: 225 },
  { title: "Kabisado", artist: "IV Of Spades", src: "assets/music/Kabisado - IV Of Spades.mp3", duration: 208 },
  { title: "Pag-ibig ng Ikaw at Ako", artist: "Earl Agustin", src: "assets/music/Pag-ibig ng Ikaw at Ako - Earl Agustin.mp3", duration: 280 },
  { title: "Passenger Seat", artist: "Stephen Speaks", src: "assets/music/Passenger Seat - Stephen Speaks.mp3", duration: 274 },
  { title: "Wi$h Li$t", artist: "Taylor Swift", src: "assets/music/Wi$h Li$t - Taylor Swift.mp3", duration: 207 },
];
const tracks = trackData.map((song, index) => {
  const button = document.createElement("button");
  button.className = "track";
  button.type = "button";
  button.dataset.track = String(index);
  button.setAttribute("aria-label", `Play ${song.title} by ${song.artist}`);

  const number = document.createElement("span");
  number.className = "track-number";
  number.textContent = String(index + 1).padStart(2, "0");

  const info = document.createElement("span");
  info.className = "track-info";
  const title = document.createElement("strong");
  title.textContent = song.title;
  const artist = document.createElement("small");
  artist.textContent = song.artist;
  info.append(title, artist);

  const duration = document.createElement("span");
  duration.className = "track-duration";
  duration.textContent = formatTime(song.duration);

  const play = document.createElement("span");
  play.className = "track-play";
  play.textContent = "▶";

  button.append(number, info, duration, play);
  trackList.append(button);
  return button;
});
const reelControls = [...document.querySelectorAll(".reel")];
const rewindReel = document.querySelector(".reel-rewind");
const forwardReel = document.querySelector(".reel-forward");
document.querySelector(".bouquet-song strong").textContent = trackData[0].title;
document.querySelector(".bouquet-song small").textContent = `${trackData[0].artist} · your song`;
let activeTrack = -1;
let voiceTimer;
let lastFocusedElement;
let seekTimer;
let activeSeekReel;
let resumeAfterSeek = false;
let windingAudioContext;
let windingSound;

function launchFlowerBurst() {
  const count = 56;
  const maxDistance = Math.hypot(window.innerWidth, window.innerHeight) * 0.62;
  const flowers = ["✿", "❀", "✾", "✽", "✻", "❁", "✼"];
  const particles = Array.from({ length: count }, (_, index) => {
    const angle = index * Math.PI * (3 - Math.sqrt(5));
    const spread = 0.22 + 0.78 * ((index * 23) % count) / (count - 1);
    const distance = 25 + spread * maxDistance;
    const particle = document.createElement("span");
    particle.className = "flower-particle";
    particle.textContent = flowers[index % flowers.length];
    particle.style.setProperty("--flower-x", `${Math.cos(angle) * distance}px`);
    particle.style.setProperty("--flower-y", `${Math.sin(angle) * distance}px`);
    particle.style.setProperty("--flower-size", `${18 + (index % 5) * 4}px`);
    particle.style.setProperty("--flower-scale", `${0.8 + (index % 5) * 0.11}`);
    particle.style.setProperty("--flower-rotation", `${(index % 2 ? 1 : -1) * (120 + (index % 4) * 35)}deg`);
    particle.style.animationDuration = `${1.1 + (index % 5) * 0.08}s`;
    particle.style.animationDelay = `${(index % 5) * 0.025}s`;
    return particle;
  });
  flowerBurst.replaceChildren(...particles);
}

function openMixtape() {
  if (experience.classList.contains("is-opening")) return;
  experience.classList.add("is-opening");
  window.setTimeout(() => {
    launchFlowerBurst();
    experience.classList.add("is-open", "blooming");
    window.setTimeout(() => {
      experience.classList.remove("blooming");
      flowerBurst.replaceChildren();
    }, 1550);
  }, 450);
}
document.getElementById("open-envelope").addEventListener("click", openMixtape);
document.getElementById("tap-prompt").addEventListener("click", openMixtape);

function formatTime(seconds) {
  return `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${Math.floor(seconds % 60).toString().padStart(2, "0")}`;
}
function updateCassettePlayback() {
  const trackNumber = activeTrack + 1;
  const duration = activeTrack >= 0 && Number.isFinite(audioPlayer.duration) && audioPlayer.duration > 0
    ? audioPlayer.duration
    : activeTrack >= 0 ? trackData[activeTrack].duration : 0;
  const progress = duration > 0 ? Math.min(100, Math.max(0, audioPlayer.currentTime / duration * 100)) : 0;
  cassetteTrackNumber.textContent = `${String(Math.max(0, trackNumber)).padStart(2, "0")} / ${String(trackData.length).padStart(2, "0")}`;
  cassettePlaybackFill.style.width = `${progress}%`;
  cassettePlaybackTrack.setAttribute("aria-valuenow", String(Math.round(progress)));
  cassettePlaybackTrack.setAttribute("aria-label", activeTrack >= 0
    ? `Track ${trackNumber} of ${trackData.length}, ${Math.round(progress)}% played`
    : `No song selected, 0 of ${trackData.length}`);
}
function updateTrackUI() {
  tracks.forEach((track, index) => {
    const playing = index === activeTrack && !audioPlayer.paused;
    track.classList.toggle("active", index === activeTrack);
    track.setAttribute("aria-label", `${playing ? "Pause" : "Play"} ${trackData[index].title} by ${trackData[index].artist}`);
    track.querySelector(".track-play").textContent = playing ? "Ⅱ" : "▶";
  });
  reelControls.forEach((reel) => { reel.disabled = activeTrack < 0; });
  const bouquetPlay = document.getElementById("bouquet-play");
  const bouquetPlaying = activeTrack === 0 && !audioPlayer.paused;
  bouquetPlay.textContent = bouquetPlaying ? "Ⅱ" : "▶";
  bouquetPlay.setAttribute("aria-label", `${bouquetPlaying ? "Pause" : "Play"} ${trackData[0].title} by ${trackData[0].artist}`);
  const cassetteTrack = activeTrack >= 0 ? trackData[activeTrack] : undefined;
  const displayTitle = cassetteTrack?.title || "Songs for you";
  if (cassetteTrackTitle.textContent !== displayTitle) {
    cassetteTrackTitle.textContent = displayTitle;
    cassetteTrackTitle.classList.remove("cassette-title-enter");
    void cassetteTrackTitle.offsetWidth;
    cassetteTrackTitle.classList.add("cassette-title-enter");
  }
  cassetteTrackArtist.textContent = cassetteTrack?.artist || "made with love";
  cassetteStatus.textContent = cassetteTrack
    ? audioPlayer.paused ? "PAUSED" : "NOW PLAYING"
    : "A MIXTAPE FOR";
  updateCassettePlayback();
  if (activeTrack < 0) {
    playingLabel.textContent = "YOUR MIXTAPE IS WAITING";
    nowTime.textContent = "00:00";
    experience.classList.remove("is-playing");
    return;
  }
  const current = trackData[activeTrack];
  playingLabel.textContent = `${audioPlayer.paused ? "PAUSED" : "PLAYING"}: ${current.title.toUpperCase()} · ${current.artist.toUpperCase()}`;
  nowTime.textContent = formatTime(audioPlayer.currentTime);
}
function stopWindingSound() {
  if (!windingSound) return;
  const { context, output, sources, nodes } = windingSound;
  windingSound = undefined;
  const now = context.currentTime;
  output.gain.cancelScheduledValues(now);
  output.gain.setTargetAtTime(0.0001, now, 0.025);
  sources.forEach((source) => source.stop(now + 0.12));
  sources[0].onended = () => nodes.forEach((node) => node.disconnect());
}
function startWindingSound(direction) {
  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextConstructor) return;
  if (!windingAudioContext) windingAudioContext = new AudioContextConstructor();
  if (windingAudioContext.state === "suspended") {
    windingAudioContext.resume().catch((error) => console.error("Unable to resume the cassette sound effect.", error));
  }
  const context = windingAudioContext;
  const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const noise = buffer.getChannelData(0);
  for (let index = 0; index < noise.length; index += 1) {
    noise[index] = (Math.random() * 2 - 1) * Math.sin(Math.PI * index / noise.length);
  }

  const noiseSource = context.createBufferSource();
  noiseSource.buffer = buffer;
  noiseSource.loop = true;
  const noiseFilter = context.createBiquadFilter();
  noiseFilter.type = "bandpass";
  noiseFilter.frequency.value = direction > 0 ? 1250 : 700;
  noiseFilter.Q.value = 0.7;
  const noiseGain = context.createGain();
  noiseGain.gain.value = 0.12;

  const motor = context.createOscillator();
  motor.type = "triangle";
  motor.frequency.value = direction > 0 ? 78 : 55;
  const motorFilter = context.createBiquadFilter();
  motorFilter.type = "lowpass";
  motorFilter.frequency.value = 180;
  const motorGain = context.createGain();
  motorGain.gain.value = 0.04;
  const flutter = context.createOscillator();
  flutter.frequency.value = 5;
  const flutterDepth = context.createGain();
  flutterDepth.gain.value = 1.5;
  flutter.connect(flutterDepth);
  flutterDepth.connect(motor.frequency);

  const output = context.createGain();
  output.gain.setValueAtTime(0.0001, context.currentTime);
  output.gain.linearRampToValueAtTime(0.55, context.currentTime + 0.04);
  noiseSource.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(output);
  motor.connect(motorFilter);
  motorFilter.connect(motorGain);
  motorGain.connect(output);
  output.connect(context.destination);
  const sources = [noiseSource, motor, flutter];
  const nodes = [...sources, noiseFilter, noiseGain, motorFilter, motorGain, flutterDepth, output];
  windingSound = { context, output, sources, nodes };
  sources.forEach((source) => source.start());
}
function stopSeeking(resumePlayback = true) {
  const shouldResume = resumePlayback && resumeAfterSeek;
  resumeAfterSeek = false;
  window.clearInterval(seekTimer);
  seekTimer = undefined;
  activeSeekReel?.classList.remove("is-seeking", "is-rewinding");
  activeSeekReel = undefined;
  stopWindingSound();
  if (shouldResume && activeTrack >= 0) {
    audioPlayer.play().catch((error) => {
      experience.classList.remove("is-playing");
      updateTrackUI();
      playingLabel.textContent = `UNABLE TO RESUME: ${trackData[activeTrack].title.toUpperCase()}`;
      console.error(`Unable to resume ${trackData[activeTrack].title} by ${trackData[activeTrack].artist}.`, error);
    });
  }
}
function startSeeking(direction, reel) {
  if (activeTrack < 0) return;
  const wasSeeking = Boolean(activeSeekReel);
  const shouldResume = wasSeeking ? resumeAfterSeek : !audioPlayer.paused;
  stopSeeking(false);
  resumeAfterSeek = shouldResume;
  if (!wasSeeking && shouldResume) {
    audioPlayer.pause();
    experience.classList.remove("is-playing");
    updateTrackUI();
  }
  activeSeekReel = reel;
  reel.classList.add("is-seeking");
  if (direction < 0) reel.classList.add("is-rewinding");
  startWindingSound(direction);
  seekTimer = window.setInterval(() => {
    if (audioPlayer.readyState < HTMLMediaElement.HAVE_METADATA) return;
    const duration = Number.isFinite(audioPlayer.duration) ? audioPlayer.duration : Infinity;
    audioPlayer.currentTime = Math.max(0, Math.min(duration, audioPlayer.currentTime + direction));
    nowTime.textContent = formatTime(audioPlayer.currentTime);
    updateCassettePlayback();
    if (direction < 0 && audioPlayer.currentTime <= 0) stopSeeking();
    else if (direction > 0 && audioPlayer.currentTime >= duration) stopSeeking(false);
  }, 100);
}
function bindReelHold(reel, direction) {
  reel.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    reel.setPointerCapture(event.pointerId);
    startSeeking(direction, reel);
  });
  reel.addEventListener("pointerup", stopSeeking);
  reel.addEventListener("pointercancel", stopSeeking);
  reel.addEventListener("lostpointercapture", stopSeeking);
  reel.addEventListener("keydown", (event) => {
    if ((event.code === "Space" || event.code === "Enter") && !event.repeat) {
      event.preventDefault();
      startSeeking(direction, reel);
    }
  });
  reel.addEventListener("keyup", (event) => {
    if (event.code === "Space" || event.code === "Enter") stopSeeking();
  });
  reel.addEventListener("blur", stopSeeking);
}
bindReelHold(rewindReel, -1);
bindReelHold(forwardReel, 1);
function pauseTrack() {
  stopSeeking(false);
  audioPlayer.pause();
  experience.classList.remove("is-playing");
  updateTrackUI();
}
async function startTrack(index) {
  stopSeeking(false);
  if (activeTrack !== index) {
    audioPlayer.src = trackData[index].src;
    audioPlayer.load();
  } else if (audioPlayer.ended) {
    audioPlayer.currentTime = 0;
  }
  activeTrack = index;
  updateTrackUI();
  try {
    await audioPlayer.play();
  } catch (error) {
    experience.classList.remove("is-playing");
    updateTrackUI();
    playingLabel.textContent = `UNABLE TO PLAY: ${trackData[index].title.toUpperCase()}`;
    console.error(`Unable to play ${trackData[index].title} by ${trackData[index].artist}.`, error);
  }
}
audioPlayer.addEventListener("play", () => {
  experience.classList.add("is-playing");
  updateTrackUI();
});
audioPlayer.addEventListener("pause", () => {
  experience.classList.remove("is-playing");
  updateTrackUI();
});
audioPlayer.addEventListener("timeupdate", () => {
  nowTime.textContent = formatTime(audioPlayer.currentTime);
  updateCassettePlayback();
});
audioPlayer.addEventListener("ended", () => {
  stopSeeking(false);
  experience.classList.remove("is-playing");
  if (activeTrack < 0) return;
  startTrack((activeTrack + 1) % trackData.length);
});
tracks.forEach((track) => track.addEventListener("click", () => {
  const index = Number(track.dataset.track);
  if (activeTrack === index && !audioPlayer.paused) pauseTrack();
  else startTrack(index);
}));
document.getElementById("bouquet-play").addEventListener("click", () => {
  if (activeTrack === 0 && !audioPlayer.paused) pauseTrack();
  else startTrack(0);
});
updateTrackUI();

const voiceButton = document.getElementById("voice-button");
const voiceProgress = document.getElementById("voice-progress");
function stopVoiceNote() {
  window.clearInterval(voiceTimer);
  voiceTimer = undefined;
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  voiceButton.textContent = "▶";
  voiceButton.setAttribute("aria-label", "Play voice note");
  voiceProgress.style.width = "0%";
}
function playVoiceNote() {
  if (voiceTimer) {
    stopVoiceNote();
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
    const note = new SpeechSynthesisUtterance("Hey undefined, just wanted to say that I hope this makes you smile. I miss you already, and I'm really glad you are in my life. Press play. All my love, Heart.");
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
  stopVoiceNote();
  modalBackdrop.hidden = true;
  modalBackdrop.querySelectorAll(".modal").forEach((modal) => { modal.hidden = true; });
  daydreamVideo.removeAttribute("src");
  daydreamOffline.hidden = true;
  if (lastFocusedElement) lastFocusedElement.focus();
}
function showModal(selector) {
  stopSeeking(false);
  lastFocusedElement = document.activeElement;
  modalBackdrop.hidden = false;
  modalBackdrop.querySelectorAll(".modal").forEach((modal) => { modal.hidden = true; });
  const modal = document.querySelector(selector);
  modal.hidden = false;
  modal.querySelector(".modal-close").focus();
}
document.getElementById("help-button").addEventListener("click", () => showModal(".help-modal"));
document.getElementById("bouquet-trigger").addEventListener("click", () => {
  if (!audioPlayer.paused) pauseTrack();
  if (navigator.onLine) {
    daydreamOffline.hidden = true;
    daydreamVideo.src = "https://www.youtube-nocookie.com/embed/Rt9tW3cMLhI?autoplay=1&rel=0";
  } else {
    daydreamVideo.removeAttribute("src");
    daydreamOffline.hidden = false;
  }
  showModal(".bouquet-modal");
});
document.getElementById("finish-button").addEventListener("click", () => showModal(".thank-you-modal"));
modalBackdrop.querySelectorAll(".modal-close").forEach((button) => button.addEventListener("click", closeModals));
modalBackdrop.addEventListener("click", (event) => { if (event.target === modalBackdrop) closeModals(); });
document.addEventListener("keydown", (event) => { if (event.key === "Escape" && !modalBackdrop.hidden) closeModals(); });
document.addEventListener("visibilitychange", () => {
  stopSeeking(false);
  if (document.hidden && experience.classList.contains("is-playing")) pauseTrack();
});
