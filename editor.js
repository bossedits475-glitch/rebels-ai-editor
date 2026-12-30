
import { FFmpeg } from "https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/esm/index.js";

const ffmpeg = new FFmpeg();

let isLoaded = false;

// Load video editing engine
export async function loadEditor(onProgress = () => {}) {
  if (isLoaded) return true;

  ffmpeg.on("progress", ({ progress }) => {
    onProgress(Math.round(progress * 100));
  });

  ffmpeg.on("log", ({ message }) => {
    console.log("FFmpeg:", message);
  });

  const baseURL =
    "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm";

  await ffmpeg.load({
    classWorkerURL:
      "https://bossedits475-glitch.github.io/rebels-ai-editor/worker.js",

    coreURL: `${baseURL}/ffmpeg-core.js`,
    wasmURL: `${baseURL}/ffmpeg-core.wasm`
  });

  isLoaded = true;
  return true;
}

// Convert video to vertical Reel format
export async function createReel(videoFile, onProgress = () => {}) {
  if (!videoFile || videoFile.size === 0) {
    throw new Error("Video file is empty or missing.");
  }

  await loadEditor(onProgress);

  const inputName = "input_video.mp4";
  const outputName = "rebels_reel.mp4";

  try {
    console.log("Reading video file...");

    const arrayBuffer = await videoFile.arrayBuffer();
    const videoData = new Uint8Array(arrayBuffer);

    if (videoData.length === 0) {
      throw new Error("Could not read video data.");
    }

    console.log("Video size:", videoData.length, "bytes");

    console.log("Writing video into FFmpeg...");
    await ffmpeg.writeFile(inputName, videoData);

    console.log("Starting video conversion...");

    const exitCode = await ffmpeg.exec([
      "-i", inputName,
      "-vf",
      "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920",
      "-c:v", "libx264",
      "-preset", "ultrafast",
      "-c:a", "aac",
      "-movflags", "+faststart",
      outputName
    ]);

    if (exitCode !== 0) {
      throw new Error("Video conversion failed. Exit code: " + exitCode);
    }

    console.log("Reading converted video...");

    const output = await ffmpeg.readFile(outputName);

    if (!output || output.length === 0) {
      throw new Error("Converted video is empty.");
    }

    return new Blob([output], {
      type: "video/mp4"
    });

  } catch (error) {
    console.error("Video processing failed:", error);
    throw error;
  }
}
