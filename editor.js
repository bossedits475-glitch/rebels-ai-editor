
import { FFmpeg } from "https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/esm/index.js";

const ffmpeg = new FFmpeg();

let isLoaded = false;

function readVideoFile(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error("Video file is missing."));
      return;
    }

    if (typeof file.arrayBuffer === "function") {
      file.arrayBuffer()
        .then(buffer => resolve(new Uint8Array(buffer)))
        .catch(reject);
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      resolve(new Uint8Array(reader.result));
    };

    reader.onerror = () => {
      reject(new Error("Could not read video file."));
    };

    reader.readAsArrayBuffer(file);
  });
}

export async function loadEditor(onProgress = () => {}) {
  if (isLoaded) return true;

  ffmpeg.on("progress", ({ progress }) => {
    onProgress(Math.round(progress * 100));
  });

  ffmpeg.on("log", ({ message }) => {
    console.log("FFmpeg:", message);
  });

  const baseURL =
    "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm";

  await ffmpeg.load({
    classWorkerURL:
      "https://bossedits475-glitch.github.io/rebels-ai-editor/worker.js",
    coreURL: `${baseURL}/ffmpeg-core.js`,
    wasmURL: `${baseURL}/ffmpeg-core.wasm`
  });

  isLoaded = true;
  return true;
}

function hexToColorBalance(hex) {
  const clean = String(hex || "#ffffff").replace("#", "");

  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return "colorbalance=rs=0:gs=0:bs=0";
  }

  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;

  const average = (r + g + b) / 3;

  const rs = ((r - average) * 0.25).toFixed(3);
  const gs = ((g - average) * 0.25).toFixed(3);
  const bs = ((b - average) * 0.25).toFixed(3);

  return `colorbalance=rs=${rs}:gs=${gs}:bs=${bs}`;
}

function createVideoFilter(settings = {}) {
  const effectsEnabled = settings.effects !== false;

  const contrast = effectsEnabled ? "1.08" : "1";
  const saturation = effectsEnabled ? "1.12" : "1";

  const mainColor =
    settings.colors?.main || "#eaff00";

  const colorFilter = hexToColorBalance(mainColor);

  return [
    "scale=1080:1920:force_original_aspect_ratio=increase",
    "crop=1080:1920",
    `eq=contrast=${contrast}:saturation=${saturation}`,
    colorFilter,
    "setsar=1"
  ].join(",");
}

export async function createReel(
  videoFile,
  settings = {},
  onProgress = () => {}
) {
  // Backward compatibility with the old callback argument.
  if (typeof settings === "function") {
    onProgress = settings;
    settings = {};
  }

  if (!videoFile || videoFile.size === 0) {
    throw new Error("Video file is empty or missing.");
  }

  const inputName = "rebels_input.mp4";
  const outputName = "rebels_output.mp4";

  try {
    onProgress(2);

    console.log("Reading video...");
    const videoData = await readVideoFile(videoFile);

    if (!videoData.length) {
      throw new Error("Could not read video data.");
    }

    onProgress(5);

    console.log("Loading FFmpeg...");
    await loadEditor(onProgress);

    try {
      await ffmpeg.deleteFile(inputName);
    } catch (_) {}

    try {
      await ffmpeg.deleteFile(outputName);
    } catch (_) {}

    console.log("Writing video...");
    await ffmpeg.writeFile(inputName, videoData);

    const videoFilter = createVideoFilter(settings);

    console.log("Applying Rebels video settings...");

    const exitCode = await ffmpeg.exec([
      "-i", inputName,
      "-vf", videoFilter,
      "-map", "0:v:0",
      "-map", "0:a?",
      "-c:v", "libx264",
      "-preset", "ultrafast",
      "-crf", "23",
      "-pix_fmt", "yuv420p",
      "-c:a", "aac",
      "-b:a", "128k",
      "-movflags", "+faststart",
      outputName
    ]);

    if (exitCode !== 0) {
      throw new Error(
        "Video conversion failed. FFmpeg exit code: " + exitCode
      );
    }

    console.log("Reading exported video...");

    const output = await ffmpeg.readFile(outputName);

    if (!output || output.length === 0) {
      throw new Error("Exported video is empty.");
    }

    onProgress(100);

    return new Blob([output], {
      type: "video/mp4"
    });

  } catch (error) {
    console.error("Rebels editing error:", error);
    throw error;

  } finally {
    try {
      await ffmpeg.deleteFile(inputName);
    } catch (_) {}

    try {
      await ffmpeg.deleteFile(outputName);
    } catch (_) {}
  }
}
