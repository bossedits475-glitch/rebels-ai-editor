
import { FFmpeg } from "https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/esm/index.js";
import { fetchFile, toBlobURL } from "https://cdn.jsdelivr.net/npm/@ffmpeg/util@0.12.2/dist/esm/index.js";

const ffmpeg = new FFmpeg();

let isLoaded = false;

// Load video editing engine
export async function loadEditor(onProgress = () => {}) {
  if (isLoaded) return true;

  ffmpeg.on("progress", ({ progress }) => {
    onProgress(Math.round(progress * 100));
  });

  const baseURL = "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd";

  await ffmpeg.load({
  classWorkerURL: "https://bossedits475-glitch.github.io/rebels-ai-editor/worker.js",

  coreURL: await toBlobURL(
    `${baseURL}/ffmpeg-core.js`,
    "text/javascript"
  ),

  wasmURL: await toBlobURL(
    `${baseURL}/ffmpeg-core.wasm`,
    "application/wasm"
  )
});

  isLoaded = true;
  return true;
}

// Convert video to vertical Reel format
export async function createReel(videoFile, onProgress = () => {}) {
  await loadEditor(onProgress);

  const inputName = "input_video";
  const outputName = "rebels_reel.mp4";

  await ffmpeg.writeFile(inputName, await fetchFile(videoFile));

  await ffmpeg.exec([
    "-i", inputName,
    "-vf", "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920",
    "-c:v", "libx264",
    "-preset", "ultrafast",
    "-c:a", "aac",
    "-movflags", "+faststart",
    outputName
  ]);

  const output = await ffmpeg.readFile(outputName);

  return new Blob([output], { type: "video/mp4" });
}
