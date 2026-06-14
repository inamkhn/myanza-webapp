"use client";
import { SavedPostItem } from "@/utils/savedPageTypes";
import SavedItemCard from "./SavedItemsCards";
import { useEffect, useState } from "react";

interface Props {
  items: SavedPostItem[];
}

const SavedItemList: React.FC<Props> = ({ items }) => {
  const [savedItems, setSavedItems] = useState<SavedPostItem[]>([]);

  useEffect(() => {
    setSavedItems(items);
  }, [items]);

  const handleRemove = (id: string) => {
    setSavedItems((prev) => prev.filter((item) => item.id !== id));
  };
  return (
    <div>
      {savedItems.map((item) => (
        <SavedItemCard key={item.id} item={item} onRemove={handleRemove} />
      ))}
    </div>
  );
};

export default SavedItemList;
