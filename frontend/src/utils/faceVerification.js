import * as faceapi from 'face-api.js';

const MODEL_URL = '/models';
let modelsLoaded = false;

/**
 * Load face-api.js models from public/models directory
 */
export const loadFaceModels = async () => {
  if (modelsLoaded) return;
  try {
    await Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
      faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
      faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
    ]);
    modelsLoaded = true;
    console.log('[FaceAPI] Models loaded.');
  } catch (err) {
    console.error('[FaceAPI] Failed to load models:', err);
    throw new Error('Face verification models failed to load.');
  }
};

/**
 * Detect a single face and return its 128-D descriptor
 * @param {HTMLVideoElement|HTMLImageElement|HTMLCanvasElement} source
 * @returns {Float32Array|null}
 */
export const getFaceDescriptor = async (source) => {
  if (!modelsLoaded) await loadFaceModels();

  const detection = await faceapi
    .detectSingleFace(source, new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 }))
    .withFaceLandmarks()
    .withFaceDescriptor();

  return detection ? detection.descriptor : null;
};

/**
 * Capture a face descriptor from the current webcam video frame
 * @param {HTMLVideoElement} video
 */
export const captureFromVideo = async (video) => {
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext('2d').drawImage(video, 0, 0);
  return getFaceDescriptor(canvas);
};

/**
 * Compare two face descriptors using Euclidean distance
 * Returns { matched: boolean, distance: number, similarity: number }
 */
export const compareFaces = (descriptor1, descriptor2, threshold = 0.5) => {
  if (!descriptor1 || !descriptor2) return { matched: false, distance: 1, similarity: 0 };

  const arr1 = Array.isArray(descriptor1) ? new Float32Array(descriptor1) : descriptor1;
  const arr2 = Array.isArray(descriptor2) ? new Float32Array(descriptor2) : descriptor2;

  const distance = faceapi.euclideanDistance(arr1, arr2);
  const similarity = Math.max(0, Math.round((1 - distance) * 100));
  return {
    matched: distance <= threshold,
    distance: Math.round(distance * 1000) / 1000,
    similarity,
  };
};

/**
 * Convert Float32Array to plain Array for JSON serialization
 */
export const serializeDescriptor = (descriptor) =>
  descriptor ? Array.from(descriptor) : null;
