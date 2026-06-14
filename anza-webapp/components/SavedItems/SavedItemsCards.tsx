"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import { MoreThreeDotIcon } from "../icons";
import CollectionModal from "./CollectionModal";
import CollectionPickerModal from "./CollectionPickerModal";
import { useMutation } from "@apollo/client/react";
import Toast from "../common/TostComponent";
import {
  CreateCollectionResponse,
  CreateCollectionVariables,
  RemovePostFromCollectionResponse,
  RemovePostFromCollectionVariables,
  RemoveSavedPostResponse,
  RemoveSavedPostVariables,
  SavedPostItem,
  SaveToExistingCollectionResponse,
  SaveToExistingCollectionVariables,
} from "@/utils/savedPageTypes";
import {
  CREATE_COLLECTION_MUTATION,
  REMOVE_POST_FROM_COLLECTION_MUTATION,
  REMOVE_SAVED_POST_MUTATION,
  SAVE_POST_TO_EXISTING_COLLECTION_MUTATION,
} from "@/lib/graphql/apis";
import { getImageUrl } from "@/utils/Helper";
import { VerifiedBadge } from "@/components/icons";
import Modal from "../common/Modal";
import CollectionMoreMenu from "./CollectionMoreMenu";
import { useRouter } from "next/navigation";
import { TextShowOnProfile } from "../common/TextShowOnProfile";

interface Props {
  item: SavedPostItem;
  onRemove: (id: string) => void;
}

const SavedItemCard: React.FC<Props> = ({ item, onRemove }) => {
  const [showPickerModal, setShowPickerModal] = useState<boolean>(false);
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [localItem, setLocalItem] = useState<SavedPostItem>(item);

  const router = useRouter();
  const textRef = useRef<HTMLParagraphElement>(null);
  const measureRef = useRef<HTMLParagraphElement>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  // GraphQL Mutations
  const [createCollection] = useMutation<
    CreateCollectionResponse,
    CreateCollectionVariables
  >(CREATE_COLLECTION_MUTATION);

  const [saveToExistingCollection] = useMutation<
    SaveToExistingCollectionResponse,
    SaveToExistingCollectionVariables
  >(SAVE_POST_TO_EXISTING_COLLECTION_MUTATION);

  const [removeSavedPost] = useMutation<
    RemoveSavedPostResponse,
    RemoveSavedPostVariables
  >(REMOVE_SAVED_POST_MUTATION);

  const [removePostFromCollection] = useMutation<
    RemovePostFromCollectionResponse,
    RemovePostFromCollectionVariables
  >(REMOVE_POST_FROM_COLLECTION_MUTATION);

  const create = async () => {
    setCreateError(null);
    try {
      const res = await createCollection({
        variables: { name, description },
      });
      const newCollection = res.data?.createCollection;
      if (newCollection?.id) {
        // Add this saved post to the new collection (user came from "Add to collection" → "Create new")
        await savePostIntoCollection(newCollection.id);
      }
      setShowCreateModal(false);
      setCreateError(null);
    } catch (error: unknown) {
      const apolloError = error as {
        graphQLErrors?: Array<{ message?: string }>;
        message?: string;
      };
      const message =
        apolloError?.graphQLErrors?.[0]?.message ??
        apolloError?.message ??
        "Could not create collection";
      setCreateError(message);
    }
  };

  const savePostIntoCollection = async (collectionId: string) => {
    const res = await saveToExistingCollection({
      variables: {
        savedPostId: item.id,
        collectionId,
      },
    });
    const added = res.data?.addPostToCollection?.collection;
    if (added) {
      setLocalItem((prev) => ({
        ...prev,
        collection: {
          id: added.id,
          name: added.name,
          posts: added.posts ?? [],
        },
      }));
      setToastMessage(`Added to "${added.name}"`);
    }
    setShowPickerModal(false);
  };

  const handleRemoveCollection = async () => {
    try {
      const { data } = await removeSavedPost({
        variables: { savedPostId: item.id },
      });

      if (data?.removeSavedPost.success) {
        // Remove immediately from UI
        onRemove(item.id);
      } else {
        console.error("Remove failed:", data?.removeSavedPost.message);
      }
    } catch (err) {
      console.error("Error removing:", err);
    }
  };

  const handleRemoveFromCollection = async (
    collectionId: string,
    savedPostId: string,
  ) => {
    if (!collectionId) return;
    try {
      const { data } = await removePostFromCollection({
        variables: {
          savedPostId: savedPostId,
          collectionId: collectionId,
        },
      });
      console.log("data", data);
      if (data?.removePostFromCollection.status) {
        const collectionName = localItem.collection?.name ?? "collection";
        setLocalItem((prev) => ({
          ...prev,
          collection: null,
        }));
        setToastMessage(`Removed from "${collectionName}"`);
      } else {
        console.error("Remove from collection failed");
      }
    } catch (err) {
      console.error("Error removing from collection:", err);
    }
  };

  return (
    <div className="relative flex items-start gap-4 px-1 py-1 md:px-4 md:py-4 border rounded-2xl mb-4 overflow-hidden bg-white">
      {toastMessage && (
        <Toast
          message={toastMessage}
          onClose={() => setToastMessage(null)}
          duration={3000}
          position="fixed"
        />
      )}
      {/* Thumbnail */}
      <div className="relative w-[60px] h-[60px] md:w-[140px] md:h-[140px] flex-shrink-0 overflow-hidden rounded-xl">
        <Image
          src={
            item.post.images?.length
              ? getImageUrl(item.post.images[0].smallUrl)
              : "/images/emptyImage.png"
          }
          alt=""
          width={140}
          height={140}
          className="object-cover w-full h-full cursor-pointer"
          unoptimized
          onClick={() => {
            router.push(
              `/status/${item.post.slug}`,
            );
          }}
        />
      </div>

      {/* Right Column */}
      <div className="flex flex-col flex-1 min-w-0 min-h-28 md:min-h-36 ">
        {/* TOP CONTENT (takes all extra space) */}
        <div className="flex-1 min-h-0 ">
          {/* Hidden measuring element */}
          <p
            ref={measureRef}
            className="absolute opacity-0 pointer-events-none -z-10 top-0 left-0 whitespace-pre-wrap break-words"
          >
            {item.post.content ?? ""}
          </p>

          {/* Post Text */}
          <div className="mb-2">
            <p
              ref={textRef}
              className={`text-sm text-[#1C1C1C] leading-[1.5rem] line-clamp-2`}
            >
              {item.post.content ?? ""}
            </p>
          </div>

          {/* Saved By */}
          <div className="flex items-center gap-2 mb-2">
            {item.post.author.profileImage ? (
              <Image
                src={getImageUrl(item.post.author.profileImage)}
                alt={item.post.author.username}
                width={24}
                height={24}
                className="rounded-full"
                unoptimized
              />
            ) : (
              <TextShowOnProfile
                firstLetter={item.post.author.name.charAt(0).toUpperCase()}
                width={6}
                height={6}
              />
            )}

            <p className="text-sm text-gray-500 truncate flex items-center gap-1 ">
              saved from{" "}
              <span
                className="font-medium text-btnColor cursor-pointer hover:underline"
                onClick={() => {
                  router.push(`/profile/${item.post.author.username}`);
                }}
              >
                {item.post.author.name}
              </span>
              {item.post.author.verifiedBadge && <VerifiedBadge />}
            </p>
          </div>

          {/* Collection */}
          {localItem.collection && (
            <p className="text-sm text-gray-600 mb-2">
              saved to{" "}
              <span className="font-medium">
                {localItem.collection.name.length > 20
                  ? localItem.collection.name.slice(0, 20) + "..."
                  : localItem.collection.name}
              </span>
            </p>
          )}
        </div>

        {/* ⭐ BOTTOM ACTION ROW (always stays at bottom) */}
        <div className="flex items-center justify-between mt-1 md:mt-3 gap-2">
          <button
            onClick={
              localItem.collection
                ? () =>
                    handleRemoveFromCollection(
                      localItem?.collection?.id ?? "",
                      item.id,
                    )
                : () => setShowPickerModal(true)
            }
            className={`h-8 px-3 text-xs font-medium rounded-full transition-all
              ${
                localItem.collection
                  ? "text-gray-500 border border-gray-300 hover:bg-gray-100"
                  : "text-[#3F51B5] bg-[#EEF1FF] px-8 hover:bg-[#E0E6FF]"
              }
            `}
          >
            {localItem.collection
              ? "Remove from collection"
              : "Add to collection"}
          </button>

          <div className="flex items-center gap-3">
            <div className="relative overflow-visible">
              <button
                onClick={() =>
                  setOpenMenuId((prev) =>
                    prev === localItem.id ? null : localItem.id,
                  )
                }
                className="hover:text-blue-600 transition-colors p-1"
              >
                <MoreThreeDotIcon color="#3F51B5" />
              </button>

              {openMenuId === localItem.id && (
                <div className="absolute right-0 bottom-full mb-20 z-50 bg-red-500">
                  <CollectionMoreMenu
                    onClose={() => setOpenMenuId(null)}
                    onEdit={() => console.log("Edit")}
                    onDelete={() => {
                      handleRemoveCollection();
                      setOpenMenuId(null);
                    }}
                    from="saved"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
      {showPickerModal && (
        <CollectionPickerModal
          isOpen={showPickerModal}
          onClose={() => setShowPickerModal(false)}
          onSelect={(id) => {
            savePostIntoCollection(id);
          }}
          onCreateNew={() => {
            setShowPickerModal(false);
            setShowCreateModal(true);
          }}
        />
      )}

      {showCreateModal && (
        <Modal
          isOpen={showCreateModal}
          onClose={() => setShowCreateModal(false)}
        >
          <CollectionModal
            isOpen={showCreateModal}
            onClose={() => setShowCreateModal(false)}
            onSubmit={create}
            name={name}
            setName={setName}
            description={description}
            setDescription={setDescription}
            error={createError}
          />
        </Modal>
      )}
    </div>
  );
};

export default SavedItemCard;
