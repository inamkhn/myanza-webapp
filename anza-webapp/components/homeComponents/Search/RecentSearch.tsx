"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useMutation } from "@apollo/client/react";
import {
  SEARCH_SUGGESTION_MUTATION,
  SEARCH_RESULT_MUTATION,
  SEARCH_SUGGESTION_CLEAR_MUTATION,
} from "@/lib/graphql/apis";
import {
  SearchSuggestionResponse,
  SearchSuggestionVars,
  SearchResultResponse,
  SearchResultVars,
  ClearSearchSuggestion,
  SearchSuggestedProfiles,
  SearchUser,
  Post,
  Topic,
} from "@/utils/searchSuggestionTypes";
import { getImageUrl } from "@/utils/Helper";
import { TextShowOnProfile } from "@/components/common/TextShowOnProfile";
import { VerifiedBadge } from "@/components/icons";
import { useRouter } from "next/navigation";

interface RecentSearchProps {
  setRecentSearch: React.Dispatch<React.SetStateAction<boolean>>;
  setSearchActive: React.Dispatch<React.SetStateAction<boolean>>;
  prefix?: string;
  onSearchComplete?: (query: string) => void;
  setSearchPeople: React.Dispatch<
    React.SetStateAction<SearchSuggestedProfiles[]>
  >;
  setTopics: React.Dispatch<React.SetStateAction<Topic[]>>;
  setNewPosts: React.Dispatch<React.SetStateAction<Post[]>>;
  setUsers: React.Dispatch<React.SetStateAction<SearchUser[]>>;
}

const RecentSearchComponent: React.FC<RecentSearchProps> = ({
  setRecentSearch,
  prefix = "",
  onSearchComplete,
  setSearchActive,
  setSearchPeople,
  setTopics,
  setNewPosts,
  setUsers,
}) => {
  const router = useRouter();
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [suggestedProfiles, setSuggestedProfiles] = useState<
    SearchSuggestedProfiles[]
  >([]);

  // Suggestion mutation
  const [fetchSuggestions, { loading: loadingSuggestions }] = useMutation<
    SearchSuggestionResponse,
    SearchSuggestionVars
  >(SEARCH_SUGGESTION_MUTATION);

  // Search mutation
  const [fetchResults, { loading: loadingResults }] = useMutation<
    SearchResultResponse,
    SearchResultVars
  >(SEARCH_RESULT_MUTATION);

  // Clear search mutation
  const [clearSearchSuggestion] = useMutation<ClearSearchSuggestion>(
    SEARCH_SUGGESTION_CLEAR_MUTATION,
  );

  // 🧭 Fetch suggestions when prefix changes
  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        const trimmed = prefix.trim();
        const { data } = await fetchSuggestions({
          variables: { prefix: trimmed, page: 1, limit: 10 },
        });
        setSuggestions(data?.searchSuggestions?.results || []);
        setSuggestedProfiles(data?.searchSuggestions?.profiles || []);
        setSearchPeople(data?.searchSuggestions?.profiles || []);
      } catch (error) {
        console.error("❌ Suggestion fetch error:", error);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [prefix, fetchSuggestions]);

  // 🔍 Handle clicking a suggestion or profile
  const handleSuggestionClick = async (
    query: string,
    type: "profile" | "suggestion",
  ) => {
    if (type === "profile") {
      router.push(`/profile/${query}`);
      return;
    } else {
      try {
        const { data } = await fetchResults({
          variables: {
            query,
            cursor: null,
            limit: 10,
          },
        });

        if (!data?.searchResults) return;

        const { topics, posts, users } = data.searchResults;
        // Save to state
        setTopics(topics);
        setNewPosts(posts.posts);
        setUsers(users);
        setRecentSearch(false);
        onSearchComplete?.(query);
        setSearchActive(true);
      } catch (error) {
        console.error("❌ Search error:", error);
      }
    }
  };

  // 🧹 Clear history
  const handleClearSuggestion = async () => {
    try {
      const { data } = await clearSearchSuggestion();
      if (data?.clearSearchHistory?.success) {
        setSuggestions([]);
        setSuggestedProfiles([]);
        setRecentSearch(false);
      }
    } catch (error) {
      console.error("❌ clearSearchSuggestion error:", error);
    }
  };

  // Filter duplicates
  const filteredSuggestions = suggestions.filter(
    (s) => s.toLowerCase().trim() !== prefix.toLowerCase().trim(),
  );

  return (
    <div className="w-full mx-auto bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-end px-4 pt-2">
        <button
          className="text-sm text-indigo-600 hover:underline font-medium cursor-pointer"
          onClick={(e) => {
            e.stopPropagation();
            handleClearSuggestion();
          }}
        >
          Clear all
        </button>
      </div>

      {/* Suggestions & Profiles */}
      <div className="flex flex-col gap-1 px-4 py-3">
        {loadingSuggestions || loadingResults ? (
          <p className="text-gray-500 text-sm px-2">Loading...</p>
        ) : (
          <>
            {/* 🆕 Always show typed prefix */}
            {prefix.trim() && (
              <div
                className="flex items-center justify-between bg-gray-50 hover:bg-gray-100 rounded-md px-3 py-2 transition cursor-pointer"
                onClick={() => handleSuggestionClick(prefix, "suggestion")}
              >
                <div className="flex items-center gap-2 text-gray-700">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-4 w-4 text-gray-500"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M21 21l-4.35-4.35M11 19a8 8 0 100-16 8 8 0 000 16z"
                    />
                  </svg>
                  <span className="text-sm font-medium">{prefix}</span>
                </div>
                <span className="text-xs text-gray-400">Search</span>
              </div>
            )}

            {/* 🟣 Suggestions */}
            {filteredSuggestions.length > 0 && (
              <div className="mt-2">
                {filteredSuggestions.map((item, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between hover:bg-gray-100 rounded-md px-3 py-2 transition cursor-pointer"
                    onClick={() => handleSuggestionClick(item, "suggestion")}
                  >
                    <div className="flex items-center gap-2 text-gray-700">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="h-4 w-4 text-gray-500"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={1.5}
                          d="M21 21l-4.35-4.35M11 19a8 8 0 100-16 8 8 0 000 16z"
                        />
                      </svg>
                      <span className="text-sm">{item}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* 👤 Profiles */}
            {suggestedProfiles.length > 0 && (
              <div className="mt-3 border-t border-gray-100 pt-2">
                {suggestedProfiles.map((profile, index) => (
                  <div
                    key={index}
                    onClick={() =>
                      handleSuggestionClick(profile.username, "profile")
                    }
                    className="flex items-center gap-3 px-2 py-2 hover:bg-gray-50 cursor-pointer rounded-md transition"
                  >
                    {profile?.profileImage ? (
                      <Image
                        src={getImageUrl(profile?.profileImage)}
                        alt={profile.name}
                        width={36}
                        height={36}
                        unoptimized
                        className="rounded-full object-cover cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          router.push(`/profile/${profile?.username}`);
                        }}
                      />
                    ) : (
                      <div
                        onClick={(e) => {
                          e.stopPropagation();
                          router.push(`/profile/${profile?.username}`);
                        }}
                        className="cursor-pointer"
                      >
                        <TextShowOnProfile
                          firstLetter={
                            profile?.name?.charAt(0).toUpperCase() ?? "A"
                          }
                        />
                      </div>
                    )}
                    <div className="flex flex-col">
                      <div className="flex items-center gap-1">
                        <span className="font-medium text-gray-900 text-sm">
                          {profile.name}
                        </span>
                        {profile.verifiedBadge && <VerifiedBadge />}
                      </div>
                      <span className="text-xs text-gray-500">
                        @{profile.username}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Empty message */}
            {!filteredSuggestions.length &&
              !suggestedProfiles.length &&
              !prefix.trim() && (
                <p className="text-gray-400 text-sm px-2">
                  Try searching for people, lists, or keywords
                </p>
              )}
          </>
        )}
      </div>
    </div>
  );
};

export default RecentSearchComponent;
