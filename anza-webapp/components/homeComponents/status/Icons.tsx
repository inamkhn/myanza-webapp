import {
  LikeGrayIcon,
  MenuMessageIcon2,
  RepostGraySvg,
  RepostGraySvg2,
  ShareUpdatedNewIcon,
  ShareUpdatedNewIcon2,
} from "@/components/icons";

interface Types {
  likeCount: number;
  repost: number;
  commentCount: number;
  shareCount: number;
  isLiked?: boolean;
  onClickRepost?: () => void;
  onClickComment?: () => void;
  onClickLike?: () => void;
  onClickShare?: () => void;
}

const Icons = ({
  likeCount,
  repost,
  commentCount,
  shareCount,
  isLiked,
  onClickRepost,
  onClickLike,
  onClickComment,
  onClickShare,
}: Types) => {
  return (
    <div
      className="flex justify-between py-5 px-2 "
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      {/* <!-- first like icon --> */}
      <div className="flex gap-2 items-end text-center">
        <div
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onClickLike?.();
          }}
          className="cursor-pointer"
        >
          <LikeGrayIcon
            color={isLiked ? "#3F51B5" : "#8E8E8E"}
            width={24}
            height={24}
          />
        </div>
        <h1 className="text-gray-400 md:text-[8px] lg:text-[15px] xl:text-lg">
          {likeCount}
        </h1>
      </div>
      {/* <!-- 2nd repost icon --> */}
      <div className="flex gap-2 items-end text-center">
        <div
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onClickRepost?.();
          }}
          className="cursor-pointer pb-1"
        >
          {/* <RepostGraySvg color={"#8E8E8E"} /> */}
           <RepostGraySvg2 color={"#8E8E8E"} />
        </div>
        <h1 className="text-gray-400 md:text-[8px] lg:text-[15px] xl:text-lg">
          {repost}
        </h1>
      </div>
      {/* <!-- 3rd mesage icon --> */}
      <div
        className="flex gap-2 items-end text-center"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onClickComment?.();
        }}
      >
         <MenuMessageIcon2 color="#8E8E8E" width={22} height={22} />
        <h1 className="text-gray-400 md:text-[8px] lg:text-[15px] xl:text-lg">
          {commentCount}
        </h1>
      </div>
      {/* <!-- 4rth share icon --> */}
      <div className="flex gap-2 items-end text-center">
        <div
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onClickShare?.();
          }}
          className="cursor-pointer"
        >
          {/* <ShareUpdatedNewIcon color="#8E8E8E" width={32} height={32} /> */}
                              <ShareUpdatedNewIcon2
                                color="#8E8E8E"
                                width={22}
                                height={22}
                              />
        </div>
        <h1 className="text-gray-400 md:text-[8px] lg:text-[15px] xl:text-lg">
          {shareCount}
        </h1>
      </div>
    </div>
  );
};

export default Icons;
