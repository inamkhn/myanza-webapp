"use client";
import { VERIFY_YOURSELF_MUTATION } from "@/lib/graphql/apis";
import { useMutation } from "@apollo/client/react";
import { useParams, useRouter } from "next/navigation";
import { useRef, useState, useEffect } from "react";
import { VerificationBack } from "../icons";

const FaceRecognitionComp = () => {
  const params = useParams();
  const kyctoken = params?.session as string;
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkDevice = () => {
      const ua = navigator.userAgent.toLowerCase();
      const isMobileDevice =
        /iphone|ipad|ipod|android|blackberry|windows phone/.test(ua) ||
        window.innerWidth < 768;

      setIsMobile(isMobileDevice);
    };

    checkDevice();
    window.addEventListener("resize", checkDevice);

    return () => window.removeEventListener("resize", checkDevice);
  }, []);

  useEffect(() => {
    if (cameraActive) {
      startCamera();
    }
    return stopCamera;
  }, [cameraActive]);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
        audio: false,
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error("Error accessing camera:", err);
    }
  };

  const stopCamera = () => {
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const ctx = canvasRef.current.getContext("2d");
      if (!ctx) return;

      canvasRef.current.width = videoRef.current.videoWidth;
      canvasRef.current.height = videoRef.current.videoHeight;

      ctx.drawImage(videoRef.current, 0, 0);
      const imageData = canvasRef.current.toDataURL("image/png");

      setCapturedImage(imageData);
      stopCamera();
    }
  };

  const [verifyYourself, { loading: verifying }] = useMutation(
    VERIFY_YOURSELF_MUTATION
  );

  const handleNextFunction = async () => {
    try {
      const response = await verifyYourself();

      // Ensure response.data is typed as any to avoid TS error if verifyYourself property is missing
      const verified = (response.data as any)?.verifyYourself === true;

      if (verified) {
        router.push(`/verify/${kyctoken}/success`);
      } else {
        alert("Verification failed. Please try again.");
      }
    } catch (err) {
      console.error("Verification error:", err);
      alert("Something went wrong during verification.");
    }
  };

  return (
    <div
      className={`relative w-full px-1  ${
        !isMobile ? "border border-gray-300 h-screen" : "h-[730px]"
      }`}
    >
      <div className="h-[50px] w-full"></div>

      {/* Back Icon */}
      <div className="h-[50px] w-full flex justify-between items-center px-2 ">
        <div onClick={() => router.back()} className="w-[18%] md:w-[10%]">
          {/* SVG stays same */}
          <VerificationBack />
        </div>
      </div>

      <h1 className="text-lg font-bold px-5 text-black">Verify your account</h1>

      {/* Pink message section stays untouched */}
      <div className="w-full p-5 flex flex-col gap-5">
        <div className="bg-pink-100 w-full rounded-2xl p-5 hidden gap-2">
          <div className="w-[10%]">…</div>
          <p className="text-xs text-gray-400">
            We couldn’t verify your ID. Make sure the images are well-lit…
          </p>
        </div>
      </div>

      {/* CAMERA SECTION */}
      <div className="flex flex-col items-center gap-40 p-5">
        <div className="h-[150px] w-[150px] flex justify-center items-center border bg-slate-100 border-amber-600 relative rounded-full">
          {/* Spinner */}
          {!capturedImage && !cameraActive && (
            <div className="absolute h-[150px] w-[150px] flex justify-center items-center border border-transparent border-l-[#3F51B5] animate-spin [animation-duration:3s] rounded-full pointer-events-none"></div>
          )}
          {/* 1️⃣ Initial state: camera icon */}
          {!cameraActive && !capturedImage && (
            <button onClick={() => setCameraActive(true)}>
              <svg width="30" height="30" fill="none" viewBox="0 0 33 32">
                <path
                  d="M24.5004 7.99996C23.6871 7.99996 22.9404 7.53329 22.5671 6.81329L21.6071 4.87996C20.9937 3.66663 19.3937 2.66663 18.0337 2.66663H14.9804C13.6071 2.66663 12.0071 3.66663 11.3937 4.87996L10.4337 6.81329C10.0604 7.53329 9.31372 7.99996 8.50039 7.99996C5.60705 7.99996 3.31372 10.44 3.50039 13.32L4.19372 24.3333C4.35372 27.08 5.83372 29.3333 9.51372 29.3333H23.4871C27.1671 29.3333 28.6337 27.08 28.8071 24.3333L29.5004 13.32C29.6871 10.44 27.3937 7.99996 24.5004 7.99996ZM14.5004 9.66663H18.5004C19.0471 9.66663 19.5004 10.12 19.5004 10.6666C19.5004 11.2133 19.0471 11.6666 18.5004 11.6666H14.5004C13.9537 11.6666 13.5004 11.2133 13.5004 10.6666C13.5004 10.12 13.9537 9.66663 14.5004 9.66663ZM16.5004 24.16C14.0204 24.16 11.9937 22.1466 11.9937 19.6533C11.9937 17.16 14.0071 15.1466 16.5004 15.1466C18.9937 15.1466 21.0071 17.16 21.0071 19.6533C21.0071 22.1466 18.9804 24.16 16.5004 24.16Z"
                  fill="#3F51B5"
                />
              </svg>
            </button>
          )}

          {/* 2️⃣ Camera active state: live video + capture button */}
          {cameraActive && !capturedImage && (
            <div className="relative w-[150px] h-[150px]">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                className="rounded-full h-[150px] w-[150px] object-cover"
              />

              {/* Capture button
              <button className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-[#3F51B5] text-white rounded-full px-3 py-1 text-xs shadow">
                
              </button> */}
            </div>
          )}

          {/* 3️⃣ Captured state: image + retake button */}
          {capturedImage && (
            <div className="relative w-[150px] h-[150px]">
              <img
                src={capturedImage}
                alt="Captured Face"
                className="rounded-full h-[150px] w-[150px] object-cover"
              />
            </div>
          )}

          <canvas ref={canvasRef} style={{ display: "none" }} />
        </div>
        <div
          className={`flex flex-col items-center justify-end gap-2 w-full absolute ${
            isMobile ? "bottom-5" : "bottom-2"
          }`}
        >
          {/* Capture  Button remains same */}
          {capturedImage ? (
            <button
              onClick={() => {
                setCapturedImage(null); // remove captured image
                setCameraActive(false); // stop camera state first
                setTimeout(() => setCameraActive(true), 50); // restart camera
              }}
              className="text-[#3F51B5] text-sm border border-[#3F51B5] rounded-full p-3 w-full"
            >
              Retake
            </button>
          ) : (
            <>
              {cameraActive && !capturedImage && (
                <button
                  onClick={capturePhoto}
                  className="text-[#3F51B5] text-sm border border-[#3F51B5] rounded-full p-3 w-full"
                >
                  {"Capture"}
                </button>
              )}
            </>
          )}

          {/* Bottom Next Button remains same */}
          <button
            onClick={handleNextFunction}
            disabled={verifying}
            className="text-white text-sm bg-[#3F51B5] rounded-full p-3 w-full"
          >
            {verifying ? "Verifying..." : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default FaceRecognitionComp;
