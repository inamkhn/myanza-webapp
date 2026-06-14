"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { CameraSvg } from "@/components/icons";
import { VeerificationDocumentType, FaceAngle } from "@/utils/enum";
import type { VerificationUploadPayload } from "@/components/common/FileUploader/page";
import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
import type { FaceLandmarkerResult } from "@mediapipe/tasks-vision";

const WASM_URL =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32/wasm";
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

type Step = "LEFT" | "RIGHT" | "SMILE" | "DONE";

type CameraCaptureProps = {
  onCaptureComplete?: (
    payload: VerificationUploadPayload,
  ) => void | Promise<void>;
  onAngleDetected?: (
    file: File,
    preview: string,
    faceAngle: FaceAngle,
  ) => void | Promise<void>;
};

export default function CameraCapture({
  onCaptureComplete,
  onAngleDetected,
}: CameraCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [step, setStep] = useState<Step>("LEFT");
  const [progress, setProgress] = useState(0);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingModel, setLoadingModel] = useState(false);

  const processedStepsRef = useRef<Set<Step>>(new Set());

  const dataUrlToFile = (dataUrl: string, fileName: string): File => {
    const arr = dataUrl.split(",");
    const mimeMatch = arr[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : "image/png";
    const bstr = atob(arr[1]);
    const u8arr = new Uint8Array(bstr.length);
    for (let i = 0; i < bstr.length; i++) u8arr[i] = bstr.charCodeAt(i);
    return new File([u8arr], fileName, { type: mime });
  };

  const captureFrame = (): string | null => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return null;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.save();
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0);
    ctx.restore();
    return canvas.toDataURL("image/png");
  };

  const triggerApiForStep = (
    stepName: Step,
    frame: string,
    faceAngle: FaceAngle,
  ) => {
    if (processedStepsRef.current.has(stepName)) return;
    processedStepsRef.current.add(stepName);
    const file = dataUrlToFile(frame, `face-${stepName.toLowerCase()}.png`);
    const result = onAngleDetected?.(file, frame, faceAngle);
    if (result && typeof (result as Promise<void>).catch === "function") {
      (result as Promise<void>).catch((err) => {
        console.error(`onAngleDetected ${stepName} error:`, err);
        processedStepsRef.current.delete(stepName);
      });
    }
  };

  useEffect(() => {
    if (!cameraActive) return;

    let faceLandmarker: FaceLandmarker | null = null;
    let animationId: number;
    let stream: MediaStream | null = null;

    const setupAI = async () => {
      try {
        setLoadingModel(true);
        setError(null);
        const vision = await FilesetResolver.forVisionTasks(WASM_URL);
        faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_URL },
          outputFaceBlendshapes: true,
          outputFacialTransformationMatrixes: true,
          runningMode: "VIDEO",
          numFaces: 1,
        });
        setLoadingModel(false);

        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 480, height: 480, facingMode: "user" },
        });
        if (!videoRef.current) return;
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          setIsLoaded(true);
          setError(null);
          tick();
        };
        videoRef.current.onerror = () => setError("Video failed to load.");
      } catch (e) {
        setLoadingModel(false);
        console.error("[CameraCapture] setup failed:", e);
        setError(
          e instanceof Error
            ? e.message
            : "Failed to start. Check camera and console.",
        );
      }
    };

    const tick = () => {
      const video = videoRef.current;
      if (!video || !faceLandmarker) {
        animationId = requestAnimationFrame(tick);
        return;
      }
      if (video.readyState < 2) {
        animationId = requestAnimationFrame(tick);
        return;
      }

      const result: FaceLandmarkerResult = faceLandmarker.detectForVideo(
        video,
        performance.now(),
      );

      if (
        result.faceBlendshapes?.[0] &&
        result.facialTransformationMatrixes?.[0]
      ) {
        const yaw = Math.asin(-result.facialTransformationMatrixes[0].data[2]);
        const shapes = result.faceBlendshapes[0].categories;
        const smileL =
          shapes.find((s) => s.categoryName === "mouthSmileLeft")?.score ?? 0;
        const smileR =
          shapes.find((s) => s.categoryName === "mouthSmileRight")?.score ?? 0;
        const smileScore = (smileL + smileR) / 2;

        setStep((prev) => {
          if (prev === "LEFT" && yaw > 0.3) {
            const frame = captureFrame();
            if (frame) triggerApiForStep("LEFT", frame, FaceAngle.LEFT);
            setProgress(33);
            return "RIGHT";
          }
          if (prev === "RIGHT" && yaw < -0.3) {
            const frame = captureFrame();
            if (frame) triggerApiForStep("RIGHT", frame, FaceAngle.RIGHT);
            setProgress(66);
            return "SMILE";
          }
          if (prev === "SMILE" && smileScore > 0.45) {
            const frame = captureFrame();
            if (frame) triggerApiForStep("SMILE", frame, FaceAngle.CENTER);
            setProgress(100);
            setCapturedImage(frame ?? null);
            setCameraActive(false);
            if (frame && onCaptureComplete) {
              const file = dataUrlToFile(frame, "face-smile.png");
              const result = onCaptureComplete({
                file,
                preview: frame,
                type: VeerificationDocumentType.FACE_IMAGE,
                faceAngle: FaceAngle.CENTER,
              });
              if (
                result &&
                typeof (result as Promise<void>).catch === "function"
              ) {
                (result as Promise<void>).catch((err) =>
                  console.error("onCaptureComplete error:", err),
                );
              }
            }
            return "DONE";
          }
          return prev;
        });
      }

      animationId = requestAnimationFrame(tick);
    };

    setupAI();

    return () => {
      cancelAnimationFrame(animationId);
      faceLandmarker?.close?.();
      stream?.getTracks().forEach((t) => t.stop());
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };
  }, [cameraActive]);

  const handleStart = () => {
    processedStepsRef.current.clear();
    setStep("LEFT");
    setProgress(0);
    setCapturedImage(null);
    setError(null);
    setIsLoaded(false);
    setCameraActive(true);
  };

  const getInstruction = () => {
    switch (step) {
      case "LEFT":
        return "Look to your left";
      case "RIGHT":
        return "Look to your right";
      case "SMILE":
        return "Smile!";
      case "DONE":
        return "Done!";
      default:
        return "Look to your left";
    }
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <canvas ref={canvasRef} style={{ display: "none" }} />

      {capturedImage ? (
        <Image
          src={capturedImage}
          alt="Captured"
          width={230}
          height={230}
          unoptimized
          className="object-cover rounded-full border border-[#3F51B5] w-[150px] h-[150px] md:w-[230px] md:h-[230px]"
          priority
        />
      ) : cameraActive ? (
        <>
          <div className="relative w-[150px] h-[150px] md:w-[230px] md:h-[230px] flex items-center justify-center">
            <div
              className="relative w-full h-full rounded-full p-[4px]"
              style={{
                background: `conic-gradient(#3F51B5 ${
                  progress * 3.6
                }deg, rgba(255,255,255,0.15) 0deg)`,
              }}
            >
              <div className="w-full h-full rounded-full bg-black overflow-hidden flex items-center justify-center">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover scale-x-[-1]"
                />
              </div>
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <span className="text-white text-sm font-semibold">
                  {Math.round(progress)}%
                </span>
              </div>
            </div>
          </div>

          {loadingModel && (
            <p className="text-amber-300 text-sm">Loading face model…</p>
          )}
          {error && (
            <p className="text-red-400 text-sm" role="alert">
              {error}
            </p>
          )}
          <p className="text-white bg-black/60 px-4 py-1 rounded-full text-sm">
            {getInstruction()}
          </p>
        </>
      ) : (
        <div
          onClick={handleStart}
          className="cursor-pointer w-[150px] h-[150px] md:w-[230px] md:h-[230px] rounded-full border border-[#C6C6C6] bg-[#F6F7FF] flex items-center justify-center hover:bg-[#e8eaff] transition-colors"
        >
          <CameraSvg />
        </div>
      )}
    </div>
  );
}
