"use client";
import {
  CollectionAddedResponse,
  CollectionAddedVars,
  CollectionItem,
  CollectionUpdatedResponse,
  CollectionUpdatedVars,
  EditCollectionResponse,
  EditCollectionVariables,
  GetCollectionsResponse,
  RemoveCollectionResponse,
  RemoveCollectionVariables,
} from "@/utils/savedPageTypes";
import { MoreThreeDotIcon, SavedCollecctionPlusIcon } from "../icons";
import { useState, useEffect, useCallback } from "react";
import CollectionMoreMenu from "./CollectionMoreMenu";
import { useMutation, useSubscription } from "@apollo/client/react";
import {
  COLLECTION_ADDED_SUBSCRIPTION,
  COLLECTION_UPDATED_SUBSCRIPTION,
  EDIT_COLLECTION_MUTATION,
  REMOVE_COLLECTION_MUTATION,
} from "@/lib/graphql/apis";
import CollectionModal from "./CollectionModal";
import Modal from "../common/Modal";
import { useRouter, useSearchParams } from "next/navigation";
import { CREATE_COLLECTION_MUTATION } from "@/lib/graphql/apis";
import {
  CreateCollectionResponse,
  CreateCollectionVariables,
} from "@/utils/savedPageTypes";

/** Subscribes to post count updates for one collection and reports via callback */
function CollectionCountSubscriber({
  collectionId,
  onUpdate,
}: {
  collectionId: string;
  onUpdate: (id: string, posts: number) => void;
}) {
  const { data } = useSubscription<
    CollectionUpdatedResponse,
    CollectionUpdatedVars
  >(COLLECTION_UPDATED_SUBSCRIPTION, {
    variables: { collectionId },
    skip: !collectionId,
  });
  useEffect(() => {
    if (data?.collectionUpdated) {
      onUpdate(data.collectionUpdated.collectionId, data.collectionUpdated.posts);
    }
  }, [data, onUpdate]);
  return null;
}

const SavedPageRightSide = ({
  collectionData,
  userId = null,
}: {
  collectionData?: GetCollectionsResponse;
  userId?: string | null;
}) => {
  const router = useRouter();
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuTriggerEl, setMenuTriggerEl] = useState<HTMLElement | null>(null);
  const searchParams = useSearchParams();
  const collectionId = searchParams.get("collectionId");
  const [collections, setCollections] = useState<CollectionItem[]>([]);
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [showNewCollectionModal, setShowNewCollectionModal] =
    useState<boolean>(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);
  const [selectedCollectionId, setSelectedCollectionId] = useState<
    string | null
  >(null);

  // ✅ Sync state when query data arrives
  useEffect(() => {
    if (collectionData?.collections?.collections) {
      setCollections(collectionData.collections.collections);
    }
  }, [collectionData]);

  // ✅ Subscription: new collection created — append to list
  const { data: collectionAddedData } = useSubscription<
    CollectionAddedResponse,
    CollectionAddedVars
  >(COLLECTION_ADDED_SUBSCRIPTION, {
    variables: { entityId: userId ?? "", entityType: "USER" },
    skip: !userId,
  });
  useEffect(() => {
    if (!collectionAddedData?.collectionAdded) return;
    const added = collectionAddedData.collectionAdded;
    setCollections((prev) => {
      if (prev.some((c) => c.id === added.id)) return prev;
      const newItem: CollectionItem = {
        id: added.id,
        name: added.name,
        description: added.description ?? "",
        posts: added.posts as unknown as string[],
      };
      return [...prev, newItem];
    });
  }, [collectionAddedData]);

  // ✅ Callback for collectionUpdated: update only that collection's count
  const handleCollectionCountUpdate = useCallback((id: string, posts: number) => {
    setCollections((prev) =>
      prev.map((c) => (c.id === id ? { ...c, posts: posts as unknown as string[] } : c)),
    );
  }, []);

  // ✅ Lock body scroll when collection menu is open
  useEffect(() => {
    if (openMenuId) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prev;
      };
    }
  }, [openMenuId]);

  // DELETE MUTATION
  const [removeCollection] = useMutation<
    RemoveCollectionResponse,
    RemoveCollectionVariables
  >(REMOVE_COLLECTION_MUTATION);

  // EDIT MUTATION
  const [editCollection] = useMutation<
    EditCollectionResponse,
    EditCollectionVariables
  >(EDIT_COLLECTION_MUTATION);

  // CREATE MUTATION
  const [createCollection] = useMutation<
    CreateCollectionResponse,
    CreateCollectionVariables
  >(CREATE_COLLECTION_MUTATION);

  // if (!collections || collections.length === 0) {
  //   return null;
  // }

  // DELETE HANDLER
  const handleDeleteCollection = async (collectionId: string) => {
    try {
      const { data } = await removeCollection({
        variables: { collectionId },
      });

      if (data?.deleteCollection.success) {
        setCollections((prev) => prev.filter((c) => c.id !== collectionId));
      } else {
        console.error("Failed:", data?.deleteCollection.message);
      }
    } catch (error) {
      console.error("Delete Error:", error);
    }
  };

  // ===============================
  // EDIT HANDLER
  // ===============================
  const handleEditCollection = async () => {
    if (!selectedCollectionId) return;

    try {
      const { data } = await editCollection({
        variables: {
          collectionId: selectedCollectionId,
          name,
          description,
        },
      });

      if (data?.editCollection) {
        // Update frontend instantly
        setCollections((prev) =>
          prev.map((c) =>
            c.id === selectedCollectionId
              ? { ...c, name: data.editCollection.name }
              : c,
          ),
        );

        setShowCreateModal(false);
      }
    } catch (error) {
      console.error("Edit Error:", error);
    }
  };

  const handleCreateNewCollection = async () => {
    setCreateError(null);
    try {
      const { data } = await createCollection({
        variables: { name, description },
      });
      if (data?.createCollection) {
        const created: CollectionItem = {
          id: data.createCollection.id,
          name: data.createCollection.name,
          description: description ?? "",
          posts: (data.createCollection.posts ?? []) as unknown as string[],
        };
        setCollections((prev) => [...prev, created]);
        setShowNewCollectionModal(false);
      }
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

  return (
    <div className="my-4 relative">
      {/* Subscribe to post count updates per collection */}
      {collections.map((c) => (
        <CollectionCountSubscriber
          key={c.id}
          collectionId={c.id}
          onUpdate={handleCollectionCountUpdate}
        />
      ))}
      <div
        onClick={() => {
          router.push("/saved");
        }}
        className={`text-lg text-customTextColor py-2 border-b border-gray-200 cursor-pointer ${
          !collectionId ? "bg-[#FEF6FF]" : ""
        }`}
      >
        Saved items
      </div>

      <div className="py-4">
        <div className="flex items-center justify-between mb-2 border-b border-gray-200">
          <h1 className="text-lg font-bold text-customTextColor mb-2">
            My collection
          </h1>
          <button
            onClick={() => {
              setShowNewCollectionModal(true);
            }}
          >
            <SavedCollecctionPlusIcon />
          </button>
        </div>

        {collections.map((col) => {
          const postCount =
            typeof col.posts === "number"
              ? col.posts
              : Array.isArray(col.posts)
                ? col.posts.length
                : 0;
          return (
          <div
            key={col.id}
            className={`${
              collectionId === col.id
                ? "bg-[#FEF6FF] flex items-center justify-between relative rounded-md"
                : "flex items-center justify-between relative"
            }`}
          >
            <div
              className="flex-1 cursor-pointer"
              onClick={() => {
                if (postCount > 0) {
                  router.push(`/saved?collectionId=${col.id}`);
                }
              }}
            >
              <p className="text-md text-customTextColor">
                {col.name.length > 20
                  ? col.name.slice(0, 20) + "..."
                  : col.name}
              </p>
              <p className="text-sm text-gray-400">{postCount} items</p>
            </div>

            <div
              className="relative flex-shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={(e) => {
                  const next = openMenuId === col.id ? null : col.id;
                  setOpenMenuId(next);
                  setMenuTriggerEl(
                    next ? (e.currentTarget as HTMLElement) : null,
                  );
                }}
                className="p-2"
                aria-haspopup="true"
                aria-expanded={openMenuId === col.id}
              >
                <MoreThreeDotIcon color="#3F51B5" />
              </button>

              {openMenuId === col.id && (
                <CollectionMoreMenu
                  anchorEl={menuTriggerEl}
                  onClose={() => {
                    setOpenMenuId(null);
                    setMenuTriggerEl(null);
                  }}
                  onEdit={() => {
                    setOpenMenuId(null);
                    setMenuTriggerEl(null);
                    setSelectedCollectionId(col.id);
                    setName(col.name);
                    setDescription(col.description ?? "");
                    setShowCreateModal(true);
                  }}
                  onDelete={() => {
                    setOpenMenuId(null);
                    setMenuTriggerEl(null);
                    handleDeleteCollection(col.id);
                  }}
                />
              )}
            </div>
          </div>
          );
        })}

        {showCreateModal && (
          <Modal
            isOpen={showCreateModal}
            onClose={() => setShowCreateModal(false)}
          >
            <CollectionModal
              isOpen={showCreateModal}
              onClose={() => setShowCreateModal(false)}
              onSubmit={handleEditCollection}
              name={name}
              setName={setName}
              description={description}
              setDescription={setDescription}
              from="Edit"
            />
          </Modal>
        )}

        {showNewCollectionModal && (
          <Modal
            isOpen={showNewCollectionModal}
            onClose={() => {
              setShowNewCollectionModal(false);
              setCreateError(null);
            }}
          >
            <CollectionModal
              isOpen={showNewCollectionModal}
              onClose={() => {
                setShowNewCollectionModal(false);
                setCreateError(null);
              }}
              onSubmit={handleCreateNewCollection}
              name={name}
              setName={setName}
              description={description}
              setDescription={setDescription}
              error={createError}
            />
          </Modal>
        )}
      </div>
    </div>
  );
};

export default SavedPageRightSide;
