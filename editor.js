
import { FFmpeg } from "https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/esm/index.js";

const ffmpeg = new FFmpeg();

let isLoaded = false;

const baseURL =
  "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm";

export async function loadEditor(onProgress = () => {}) {
  if (isLoaded) return true;

  ffmpeg.on("progress", ({ progress }) => {
    onProgress(Math.round(progress * 100));
  });

  ffmpeg.on("log", ({ message }) => {
    console.log("FFmpeg:", message);
  });

  await ffmpeg.load({
    classWorkerURL:
      "https://bossedits475-glitch.github.io/rebels-ai-editor/worker.js",
    coreURL: `${baseURL}/ffmpeg-core.js`,
    wasmURL: `${baseURL}/ffmpeg-core.wasm`
  });

  isLoaded = true;
  return true;
}

// Read selected video safely
async function readVideoFile(file) {
  if (!file || !file.size) {
    throw new Error("Please select a valid video file.");
  }

  try {
    const buffer = await file.arrayBuffer();
    return new Uint8Array(buffer);
  } catch (firstError) {
    console.warn("ArrayBuffer failed. Trying FileReader...", firstError);

    return await new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => {
        if (!reader.result) {
          reject(new Error("Video data is empty."));
          return;
        }

        resolve(new Uint8Array(reader.result));
      };

      reader.onerror = () => {
        reject(new Error(
          "Browser cannot read this video. Please select it again."
        ));
      };

      reader.onabort = () => {
        reject(new Error("Video reading was cancelled."));
      };

      reader.readAsArrayBuffer(file);
    });
  }
}

// Convert video to vertical Reel format
export async function createReel(videoFile, onProgress = () => {}) {
  console.log("Starting video reading...");

  // Read file BEFORE loading FFmpeg
  const videoData = await readVideoFile(videoFile);

  if (!videoData.length) {
    throw new Error("Video data is empty.");
  }

  console.log("Video loaded:", videoData.length, "bytes");

  await loadEditor(onProgress);

  const inputName = "input_video.mp4";
  const outputName = "rebels_reel.mp4";

  try {
    console.log("Writing video to FFmpeg...");

    await ffmpeg.writeFile(inputName, videoData);

    console.log("Converting video...");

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

    if (!output || !output.length) {
      throw new Error("Converted video is empty.");
    }

    console.log("Conversion completed!");

    return new Blob([output], {
      type: "video/mp4"
    });

  } catch (error) {
    console.error("Video processing failed:", error);
    throw error;
  }
}
