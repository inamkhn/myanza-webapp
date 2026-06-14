import FaceRecognitionComp from "@/components/Verifications/FaceRecognitionComp";

const FaceRecognition = () => {
  return (
    <div className="w-full max-w-sm mx-auto">
      {/* max-w-sm = 24rem (≈ 384px) – perfect mobile width */}
      <FaceRecognitionComp />
    </div>
  );
};

export default FaceRecognition;
