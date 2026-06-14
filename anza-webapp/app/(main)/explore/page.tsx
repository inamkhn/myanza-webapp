"use client";

import RecentSearchComponent from "@/components/homeComponents/Search/RecentSearch";
import SearchBar from "@/components/homeComponents/Search/SearchBar";
import SearchResults from "@/components/homeComponents/Search/SearchResults";
import PostCard from "@/components/homeComponents/PostCard/PostCard";
import {
  SearchSuggestedProfiles,
  SearchUser,
  Post as SearchPost,
  Topic,
  SearchResultResponse,
  SearchResultVars,
} from "@/utils/searchSuggestionTypes";
import { useEffect, useRef, useState, useCallback } from "react";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import { useMutation } from "@apollo/client/react";
import { SEARCH_RESULT_MUTATION } from "@/lib/graphql/apis";

export default function ExplorePage() {
  const reduxPosts = useSelector((state: RootState) => state.posts.posts);
  const posts = reduxPosts.length > 0 ? reduxPosts : [];
  const [recentSearch, setRecentSearch] = useState<boolean>(false);
  const [searchActive, setSearchActive] = useState<boolean>(false);
  const [searchValue, setSearchValue] = useState<string>("");
  const [searchPeople, setSearchPeople] = useState<SearchSuggestedProfiles[]>(
    [],
  );
  const [newPosts, setNewPosts] = useState<SearchPost[]>([]);
  const [users, setSearchUsers] = useState<SearchUser[]>([]);
  const [searchTopics, setSearchTopics] = useState<Topic[]>([]);

  const searchRef = useRef<HTMLDivElement | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const [fetchSearchResults] = useMutation<
    SearchResultResponse,
    SearchResultVars
  >(SEARCH_RESULT_MUTATION);

  // Handle Enter key press in search bar - trigger search
  const handleSearch = useCallback(
    async (query: string) => {
      if (!query.trim()) return;

      setSearchValue(query);
      setRecentSearch(false);

      try {
        const { data } = await fetchSearchResults({
          variables: { query: query.trim(), cursor: null, limit: 10 },
        });

        if (!data?.searchResults) return;

        const { topics, posts, users } = data.searchResults;

        setSearchTopics(topics || []);
        setNewPosts(posts?.posts || []);
        setSearchUsers(users || []);

        setSearchActive(true);
      } catch (error) {
        console.error("❌ Search error:", error);
        setRecentSearch(true);
      }
    },
    [fetchSearchResults],
  );

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        recentSearch &&
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        searchRef.current &&
        !searchRef.current.contains(event.target as Node)
      ) {
        setRecentSearch(false);
        setSearchActive(false);
        setSearchValue("");
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [recentSearch]);

  return (
    <div className="flex flex-col h-screen overflow-hidden mb-10">
      {/* Sticky Search Bar */}
      <div
        className="sticky top-0 z-50 bg-white pb-2 px-2 flex-shrink-0"
        ref={searchRef}
      >
        <SearchBar
          onFocus={() => setRecentSearch(true)}
          onClear={() => {
            setRecentSearch(false);
            setSearchActive(false);
          }}
          setSearchValue={setSearchValue}
          searchValue={searchValue}
          onSearch={handleSearch}
        />
      </div>

      {/* Scrollable Content Area */}
      <div className="flex-1 overflow-y-auto scrollbar-hidden px-4">
        {recentSearch && (
          <div ref={dropdownRef} className="pt-2">
            <RecentSearchComponent
              setRecentSearch={setRecentSearch}
              prefix={searchValue}
              onSearchComplete={(query) => setSearchValue(query)}
              setSearchActive={setSearchActive}
              setSearchPeople={setSearchPeople}
              setTopics={setSearchTopics}
              setNewPosts={setNewPosts}
              setUsers={setSearchUsers}
            />
          </div>
        )}
        {searchActive ? (
          <SearchResults
            newPosts={newPosts}
            searchPeople={searchPeople}
            topics={searchTopics}
            users={users}
            searchValue={searchValue}
          />
        ) : (
          <div className="space-y-4 pt-2">
            {posts.map((post, index) => (
              <div id={`post-${post.id}`} key={post.id + index.toString()}>
                <PostCard
                  post={post}
                  setSearchValue={(value: string) => {
                    setSearchValue(value);
                    setRecentSearch(true);
                  }}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
