import Image from "next/image";
interface PostContentProps {
  text: string;
  image: string;
}

const MediaCardContent: React.FC<PostContentProps> = ({ text, image }) => {
  return (
    <div className="mt-2 ml-13">
      <p className="text-sm text-gray-800">{text}</p>
      <Image
        src={image}
        alt="Post"
        width={1000}
        height={1000}
        className="rounded-xl mt-2 w-full max-h-[400px] object-cover"
        unoptimized
      />
    </div>
  );
};

export default MediaCardContent;
