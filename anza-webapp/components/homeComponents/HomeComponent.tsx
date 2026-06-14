"use client";

import {
  useEffect,
  useRef,
  useState,
  useCallback,
  useLayoutEffect,
} from "react";
import SearchBar from "./Search/SearchBar";
import SearchResults from "./Search/SearchResults";
import FeedWelcome from "./Header/FeedWelcome";
import PostInputBox from "./PostInput/PostInputBox";
import PostCard from "./PostCard/PostCard";
import {
  Post,
  PostsData,
  PostsVars,
  RecordPostViewsResponse,
  RecordPostViewsVars,
  PostViewEvent,
} from "@/utils/types";
import { useApolloClient, useMutation } from "@apollo/client/react";
import { POSTS_QUERY } from "@/lib/graphql/apis";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import { setPosts } from "@/redux/store/slices/postsSlice";
import {
  POSTS_VIEWED_MUTATION,
  SEARCH_RESULT_MUTATION,
} from "@/lib/graphql/apis";
import RecentSearchComponent from "./Search/RecentSearch";
import {
  SearchSuggestedProfiles,
  SearchUser,
  Topic,
  Post as SearchPost,
  SearchResultResponse,
  SearchResultVars,
} from "@/utils/searchSuggestionTypes";
import RefreshingLogo from "../common/Refreshing";
import PostSkeleton from "../common/PostSkeleton";

export default function HomeComponent({
  initialPosts,
}: {
  initialPosts: Post[];
}) {
  const client = useApolloClient();
  const dispatch = useDispatch();

  const reduxPosts = useSelector((state: RootState) => state.posts.posts);
  // ✅ Use Redux posts if available, otherwise fallback to initialPosts from API
  const posts = reduxPosts.length > 0 ? reduxPosts : initialPosts;
  const user = useSelector((state: RootState) => state.auth.user);
  // ✅ If redux-persist exists, wait for rehydration; otherwise treat as ready
  const rehydrated =
    useSelector((state: RootState) => (state as any)._persist?.rehydrated) ??
    true;

  const isMobile =
    typeof navigator !== "undefined" &&
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  const [searchActive, setSearchActive] = useState<boolean>(false);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);

  const loaderRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [recentSearch, setRecentSearch] = useState<boolean>(false);
  const [searchValue, setSearchValue] = useState<string>("");
  const refreshingRef = useRef(false);
  const [refreshing, setRefreshing] = useState(false);
  const [homeRefreshing, setHomeRefreshing] = useState(false);

  const [searchPeople, setSearchPeople] = useState<SearchSuggestedProfiles[]>(
    [],
  );
  const [topics, setTopics] = useState<Topic[]>([]);
  const [newPosts, setNewPosts] = useState<SearchPost[]>([]);
  const [users, setUsers] = useState<SearchUser[]>([]);
  const [homePosts, setHomePosts] = useState<Post[]>([]);

  const searchRef = useRef<HTMLDivElement | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const removedCountRef = useRef(0);

  // ✅ New tracking system for 70% view with readMs
  const postViewStartTimes = useRef<Map<string, number>>(new Map()); // Track when post became visible
  const postViewEvents = useRef<PostViewEvent[]>([]); // Queue of events to send
  const sentPostIds = useRef<Set<string>>(new Set()); // Track which posts have been sent
  const postViewObservers = useRef<Map<string, IntersectionObserver>>(
    new Map(),
  );
  const sendDebounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null); // ✅ Debounce timer for API calls
  const postDwellTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  ); // ✅ Track dwell timers - only add post if user stays for minimum time
  const postsAt70Percent = useRef<Set<string>>(new Set()); // ✅ Track posts that reached 70%
  const loadingLock = useRef(false);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const hasLoadedInitial = useRef(false);
  const scrollPositionToRestore = useRef<number | null>(null);
  const lastLoadMoreTimeRef = useRef<number>(0);
  const LOAD_MORE_COOLDOWN_MS = 800;

  // ✅ Use refs to avoid stale closures in callbacks
  // These refs always have the latest values, preventing infinite loops
  const postsRef = useRef<Post[]>([]);
  const hasMoreRef = useRef<boolean>(true);
  const cursorRef = useRef<string | null>(null);

  // ✅ Track if we've initialized to prevent unnecessary updates
  const hasInitialized = useRef(false);

  // Seed Redux with the same feed as SSR/initial query so mergePostUpdate(edit) can find the post.
  // Otherwise state.posts is empty while the UI shows initialPosts — merge is a no-op.
  useEffect(() => {
    if (initialPosts.length > 0 && reduxPosts.length === 0) {
      dispatch(setPosts(initialPosts));
    }
  }, [dispatch, initialPosts, reduxPosts.length]);

  useEffect(() => {
    // Sync homePosts from Redux so subscription updates (e.g. post media processed) are reflected
    if (reduxPosts.length > 0) {
      setHomePosts(reduxPosts);
      hasInitialized.current = true;
    } else if (initialPosts.length > 0 && !hasInitialized.current) {
      setHomePosts(initialPosts);
      hasInitialized.current = true;
    }
  }, [reduxPosts, initialPosts]);

  const refreshFeed = useCallback(async () => {
    if (loadingLock.current) return;

    loadingLock.current = true;
    setHomeRefreshing(true);

    // ✅ Scroll to top smoothly
    scrollContainerRef.current?.scrollTo({
      top: 0,
      behavior: "smooth",
    });

    try {
      const { data } = await client.query<PostsData, PostsVars>({
        query: POSTS_QUERY,
        variables: { limit: 20, cursor: null },
        fetchPolicy: "no-cache",
      });
      const feed = data?.personalizedFeed;
      if (!feed) return;

      // ✅ Replace posts ONLY after new data is ready
      dispatch(setPosts(feed.posts));
      setHomePosts(feed.posts);

      // ✅ Reset pagination
      setCursor(feed.nextCursor);
      setHasMore(feed.hasMore);
      cursorRef.current = feed.nextCursor;
      hasMoreRef.current = feed.hasMore;

      // ✅ Reset analytics & observers
      postViewEvents.current = [];
      postViewStartTimes.current.clear();
      sentPostIds.current.clear();
      postsAt70Percent.current.clear();

      postViewObservers.current.forEach((obs) => obs.disconnect());
      postViewObservers.current.clear();
    } catch (err) {
      console.error("❌ Twitter-style refresh failed", err);
    } finally {
      setHomeRefreshing(false);
      loadingLock.current = false;
    }
  }, [client, dispatch]);

  useEffect(() => {
    const handler = () => refreshFeed();
    window.addEventListener("homeLogoClicked", handler);
    return () => window.removeEventListener("homeLogoClicked", handler);
  }, [refreshFeed]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    let startY = 0;
    let pullDistance = 0;
    const PULL_THRESHOLD = 70;

    const onTouchStart = (e: TouchEvent) => {
      if (el.scrollTop === 0 && !refreshingRef.current) {
        startY = e.touches[0].clientY;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (el.scrollTop !== 0 || refreshingRef.current) return;

      pullDistance = e.touches[0].clientY - startY;

      if (pullDistance > 0) {
        // optional: you can add transform animation here
      }
    };

    const onTouchEnd = () => {
      if (pullDistance > PULL_THRESHOLD && !refreshingRef.current) {
        refreshFeed();
      }
      pullDistance = 0;
      startY = 0;
    };

    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: true });
    el.addEventListener("touchend", onTouchEnd);

    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
    };
  }, [refreshFeed]);

  // Keep refs in sync with state
  useEffect(() => {
    postsRef.current = posts;
  }, [posts]);

  useEffect(() => {
    hasMoreRef.current = hasMore;
  }, [hasMore]);

  useEffect(() => {
    cursorRef.current = cursor;
  }, [cursor]);

  // ✅ Apollo mutation hooks (must be defined before useEffects that use them)
  const [recordPostViews] = useMutation<
    RecordPostViewsResponse,
    RecordPostViewsVars
  >(POSTS_VIEWED_MUTATION);

  /**
   * ✅ Send batched post view events to API
   */
  const sendPostViewEvents = useCallback(async () => {
    if (postViewEvents.current.length === 0) return;

    const eventsToSend = [...postViewEvents.current];
    postViewEvents.current = []; // Clear queue

    // ✅ Clear debounce timer since we're sending now
    if (sendDebounceTimer.current) {
      clearTimeout(sendDebounceTimer.current);
      sendDebounceTimer.current = null;
    }

    try {
      const result = await recordPostViews({
        variables: {
          input: {
            events: eventsToSend,
          },
        },
      });
    } catch (error) {
      console.error("❌ Error recording post views:", error);
      console.error("❌ Error details:", JSON.stringify(error, null, 2));
    }
  }, [recordPostViews]);

  /**
   * ✅ Schedule sending with debounce - only send after delay
   */
  const schedulePostViewSend = useCallback(() => {
    // ✅ Clear existing timer
    if (sendDebounceTimer.current) {
      clearTimeout(sendDebounceTimer.current);
    }

    // ✅ Schedule send after 5 seconds delay
    const delay = 5000; // ✅ 5 seconds delay

    sendDebounceTimer.current = setTimeout(() => {
      if (postViewEvents.current.length > 0) {
        sendPostViewEvents();
      } else {
        console.log("⚠️ No events to send");
      }
      sendDebounceTimer.current = null;
    }, delay);
  }, [sendPostViewEvents]);

  /**
   * ✅ Sync posts, cursor and hasMore with server props
   * Initialize Redux with initialPosts from API
   */
  // ✅ Initial load effect - runs when component mounts and there are no posts
  useEffect(() => {
    if (!rehydrated || hasLoadedInitial.current) return;

    // Coming back from status page: use cached posts, don't refetch; restore scroll
    if (
      typeof window !== "undefined" &&
      sessionStorage.getItem("skipHomeRefresh") === "1"
    ) {
      sessionStorage.removeItem("skipHomeRefresh");
      const saved = sessionStorage.getItem("homeFeedScrollTop");
      if (saved != null) {
        scrollPositionToRestore.current = parseFloat(saved);
        sessionStorage.removeItem("homeFeedScrollTop");
      }
      hasLoadedInitial.current = true;
      return;
    }

    // Only load if we have no posts and this is the first load
    // ✅ Check if we truly have no posts (both Redux and initial)
    if (
      reduxPosts.length === 0 &&
      initialPosts.length === 0 &&
      !loadingMore &&
      hasMore
    ) {
      hasLoadedInitial.current = true;
      loadMorePosts();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rehydrated]); // ✅ Only run when rehydrated changes (once on mount)

  const [fetchSearchResults] = useMutation<
    SearchResultResponse,
    SearchResultVars
  >(SEARCH_RESULT_MUTATION);

  const windowShiftingRef = useRef(false);

  const loadMorePosts = useCallback(async () => {
    // ❌ Prevent concurrent loads or trimming
    if (loadingLock.current || windowShiftingRef.current) return;

    // ❌ Throttle: prevent multiple API calls when observer re-fires right after a load
    const now = Date.now();
    if (now - lastLoadMoreTimeRef.current < LOAD_MORE_COOLDOWN_MS) return;

    loadingLock.current = true;
    setLoadingMore(true);

    try {
      const { data } = await client.query<PostsData, PostsVars>({
        query: POSTS_QUERY,
        variables: {
          limit: 20,
          cursor: cursorRef.current,
        },
        fetchPolicy: "no-cache",
      });

      const feed = data?.personalizedFeed;
      if (!feed || feed.posts.length === 0) {
        // ✅ No more posts - stop loading
        setHasMore(false);
        hasMoreRef.current = false;
        loadingLock.current = false;
        setLoadingMore(false);
        // ✅ Disconnect observer to prevent retries
        if (observerRef.current) {
          observerRef.current.disconnect();
        }
        return;
      }

      // 🛑 Stop if cursor doesn't move
      if (feed.nextCursor === cursorRef.current) {
        setHasMore(false);
        hasMoreRef.current = false;
        loadingLock.current = false;
        setLoadingMore(false);
        // ✅ Disconnect observer to prevent retries
        if (observerRef.current) {
          observerRef.current.disconnect();
        }
        return;
      }

      const container = scrollContainerRef.current;
      if (!container) {
        loadingLock.current = false;
        setLoadingMore(false);
        return;
      }

      lastLoadMoreTimeRef.current = Date.now();

      // ✅ Deduplicate by post id so the same post never appears multiple times
      setHomePosts((prevPosts) => {
        const existingIds = new Set(prevPosts.map((p) => p.id));
        const newPosts = feed.posts.filter((p) => !existingIds.has(p.id));
        let combined = [...prevPosts, ...newPosts];

        if (combined.length > 100) {
          removedCountRef.current = combined.length - 100;
          windowShiftingRef.current = true;
          combined = combined.slice(combined.length - 100);
        } else {
          removedCountRef.current = 0;
        }

        dispatch(setPosts(combined));
        return combined;
      });
      // ✅ Update cursors
      cursorRef.current = feed.nextCursor;
      setCursor(feed.nextCursor);
      setHasMore(feed.hasMore);
      hasMoreRef.current = feed.hasMore;
    } catch (err) {
      console.error("❌ loadMorePosts failed", err);
      // ✅ Stop loading more on error to prevent infinite retries
      setHasMore(false);
      hasMoreRef.current = false;
      loadingLock.current = false;
      windowShiftingRef.current = false;
      // ✅ Disconnect observer to prevent retries
      if (observerRef.current) {
        observerRef.current.disconnect();
      }
    } finally {
      setLoadingMore(false);
      loadingLock.current = false;
    }
  }, [client, dispatch]);

  useLayoutEffect(() => {
    if (!windowShiftingRef.current || removedCountRef.current === 0) return;

    const container = scrollContainerRef.current;
    if (!container) return;

    const averageItemHeight =
      container.scrollHeight / (homePosts.length + removedCountRef.current);

    const heightRemoved = averageItemHeight * removedCountRef.current;

    container.scrollTop -= heightRemoved;

    windowShiftingRef.current = false;
    removedCountRef.current = 0;
  }, [homePosts]);

  // useEffect(() => {
  //   if (homePosts.length === 100) {
  //     setHomePosts((prevPosts) => {
  //       if (prevPosts.length === 100) {
  //         // remove first 20 posts and add new ones at the end
  //         return [...prevPosts.slice(20)];
  //       }

  //       return [...prevPosts];
  //     });
  //   }
  // }, [windowShifted]);

  useEffect(() => {
    if (!loaderRef.current || !hasMore) return;

    observerRef.current?.disconnect();

    observerRef.current = new IntersectionObserver(
      ([entry]) => {
        if (
          entry.isIntersecting &&
          !loadingLock.current &&
          !windowShiftingRef.current &&
          hasMoreRef.current
        ) {
          loadMorePosts();
        }
      },
      {
        root: scrollContainerRef.current,
        rootMargin: "400px",
      },
    );

    observerRef.current.observe(loaderRef.current);

    return () => {
      observerRef.current?.disconnect();
    };
  }, [loadMorePosts, hasMore]);

  // Restore scroll position when returning from status page
  useLayoutEffect(() => {
    const container = scrollContainerRef.current;
    const toRestore = scrollPositionToRestore.current;
    if (container && toRestore != null && homePosts.length > 0) {
      scrollPositionToRestore.current = null;
      container.scrollTop = toRestore;
    }
  }, [homePosts.length]);

  /**
   * ✅ Track post views with 70% threshold and readMs
   *
   * NEW TRACKING LOGIC:
   * - Track when post reaches 70% visibility
   * - Track time spent (readMs) from when post becomes visible until 70% is reached
   * - Batch events and send after 3-4 posts have been viewed
   * - Each post is only tracked once (sentPostIds)
   */
  useEffect(() => {
    // ✅ Small delay to ensure DOM is ready
    const timer = setTimeout(() => {
      // ✅ Use homePosts instead of posts - homePosts is what's actually rendered
      const postsToTrack = homePosts.length > 0 ? homePosts : posts;
      postsToTrack.forEach((post) => {
        const el = document.getElementById(`post-${post.id}`);
        if (!el || sentPostIds.current.has(post.id)) return;

        // ✅ Disconnect existing observer if any
        const existingObserver = postViewObservers.current.get(post.id);
        if (existingObserver) {
          existingObserver.disconnect();
        }

        const observer = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              const postId = post.id;
              const intersectionRatio = entry.intersectionRatio;

              if (entry.isIntersecting && intersectionRatio >= 0.7) {
                // ✅ Post reached 70% visibility
                if (sentPostIds.current.has(postId)) {
                  return; // Already sent
                }

                // ✅ Track start time if not already tracking
                if (!postViewStartTimes.current.has(postId)) {
                  postViewStartTimes.current.set(postId, Date.now());
                }

                // ✅ Mark that this post reached 70%
                if (!postsAt70Percent.current.has(postId)) {
                  postsAt70Percent.current.add(postId);

                  // ✅ Start dwell timer - user must stay for minimum 2 seconds
                  // Only add to queue if user stays on post for at least 2 seconds
                  const dwellTimer = setTimeout(() => {
                    // ✅ User stayed on post for minimum time - add to queue
                    const startTime = postViewStartTimes.current.get(postId);
                    if (startTime) {
                      const readMs = Date.now() - startTime;

                      // ✅ Add event to queue
                      postViewEvents.current.push({
                        postId,
                        readMs,
                      });

                      // ✅ Mark as sent to prevent duplicates
                      sentPostIds.current.add(postId);
                      postViewStartTimes.current.delete(postId);
                      postDwellTimers.current.delete(postId);
                      postsAt70Percent.current.delete(postId);

                      // ✅ Disconnect observer for this post
                      observer.disconnect();
                      postViewObservers.current.delete(postId);

                      // ✅ Schedule send with debounce (don't send immediately)
                      schedulePostViewSend();
                    }
                  }, 2000); // ✅ Minimum 2 seconds dwell time

                  postDwellTimers.current.set(postId, dwellTimer);
                }
              } else if (entry.isIntersecting && intersectionRatio < 0.7) {
                // ✅ Post is visible but not yet at 70% - track start time
                if (!postViewStartTimes.current.has(postId)) {
                  postViewStartTimes.current.set(postId, Date.now());
                }
              } else if (!entry.isIntersecting) {
                // ✅ Post scrolled out of view - cancel dwell timer and clear tracking
                if (!sentPostIds.current.has(postId)) {
                  // ✅ Cancel dwell timer if user scrolled away before minimum time
                  const dwellTimer = postDwellTimers.current.get(postId);
                  if (dwellTimer) {
                    clearTimeout(dwellTimer);
                    postDwellTimers.current.delete(postId);
                  }
                  postViewStartTimes.current.delete(postId);
                  postsAt70Percent.current.delete(postId);
                }
              }
            });
          },
          {
            threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0], // ✅ Multiple thresholds to detect 70%
          },
        );

        observer.observe(el);
        postViewObservers.current.set(post.id, observer);
      });
    }, 200);

    return () => {
      clearTimeout(timer);
      // ✅ Cleanup all observers
      postViewObservers.current.forEach((obs) => obs.disconnect());
      postViewObservers.current.clear();
      // ✅ Cleanup all dwell timers
      postDwellTimers.current.forEach((timer) => clearTimeout(timer));
      postDwellTimers.current.clear();
    };
  }, [homePosts, posts, schedulePostViewSend]); // ✅ Watch both homePosts and posts

  /**
   * ✅ Periodic send: Send events every 30 seconds if we have any pending
   * This ensures events are sent even if debounce timer hasn't fired
   */
  useEffect(() => {
    const interval = setInterval(() => {
      if (postViewEvents.current.length > 0) {
        sendPostViewEvents(); // 🔥 API called every 5s
      }
    }, 5000); // ✅ 5 seconds

    return () => clearInterval(interval);
  }, [sendPostViewEvents]);

  /**
   * ✅ Send remaining events when component unmounts
   */
  useEffect(() => {
    return () => {
      // ✅ Clear debounce timer
      if (sendDebounceTimer.current) {
        clearTimeout(sendDebounceTimer.current);
        sendDebounceTimer.current = null;
      }
      // ✅ Cleanup all dwell timers
      postDwellTimers.current.forEach((timer) => clearTimeout(timer));
      postDwellTimers.current.clear();
      // ✅ Send any remaining events on cleanup
      if (postViewEvents.current.length > 0) {
        sendPostViewEvents();
      }
    };
  }, [sendPostViewEvents]);

  // Handle hashtag click - trigger search
  const handleHashtagSearch = useCallback(
    async (hashtag: string) => {
      setSearchValue(hashtag);
      setRecentSearch(true);

      try {
        const { data } = await fetchSearchResults({
          variables: { query: hashtag, cursor: null, limit: 10 },
        });

        if (!data?.searchResults) return;

        const { topics, posts, users } = data.searchResults;

        setTopics(topics || []);
        setNewPosts(posts?.posts || []);
        setUsers(users || []);

        setRecentSearch(false);
        setSearchActive(true);
      } catch (error) {
        console.error("❌ Search error:", error);
        setRecentSearch(true);
      }
    },
    [fetchSearchResults],
  );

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

        setTopics(topics || []);
        setNewPosts(posts?.posts || []);
        setUsers(users || []);

        setSearchActive(true);
      } catch (error) {
        console.error("❌ Search error:", error);
        setRecentSearch(true);
      }
    },
    [fetchSearchResults],
  );

  // Listen for search icon click event from SideBar
  useEffect(() => {
    const handleShowSearch = () => {
      // Scroll search bar into view and focus on mobile
      setTimeout(() => {
        const searchInput = document.querySelector(
          'input[type="text"][placeholder="Search..."]',
        ) as HTMLInputElement;

        if (searchInput && searchRef.current && scrollContainerRef.current) {
          // On mobile, scroll to top to show the search bar
          if (window.innerWidth < 768) {
            // Scroll container to top to show search bar
            scrollContainerRef.current.scrollTo({
              top: 0,
              behavior: "smooth",
            });

            // Focus after a delay to ensure scroll completes
            setTimeout(() => {
              searchInput.focus();
              // Additional scroll after keyboard appears (Android)
              setTimeout(() => {
                if (scrollContainerRef.current) {
                  scrollContainerRef.current.scrollTo({
                    top: 0,
                    behavior: "smooth",
                  });
                }
              }, 300);
            }, 200);
          } else {
            // Desktop: just focus
            searchInput.focus();
          }
        }
      }, 100);
    };

    window.addEventListener("showSearchBar", handleShowSearch);
    return () => window.removeEventListener("showSearchBar", handleShowSearch);
  }, []);

  // Listen for hide search bar event from SideBar (Home button)
  useEffect(() => {
    const handleHideSearch = () => {
      setRecentSearch(false);
      setSearchActive(false);
      setSearchValue("");
    };

    window.addEventListener("hideSearchBar", handleHideSearch);
    return () => window.removeEventListener("hideSearchBar", handleHideSearch);
  }, []);

  // Keep search bar visible when RecentSearchComponent opens on Android
  useEffect(() => {
    if (
      recentSearch &&
      isMobile &&
      searchRef.current &&
      scrollContainerRef.current
    ) {
      // Ensure search bar stays at top when dropdown opens
      setTimeout(() => {
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollTo({
            top: 0,
            behavior: "smooth",
          });
        }
        // Additional scroll after a delay to handle Android keyboard
        setTimeout(() => {
          if (scrollContainerRef.current && searchRef.current) {
            const searchBarTop = searchRef.current.offsetTop;
            scrollContainerRef.current.scrollTo({
              top: Math.max(0, searchBarTop - 10),
              behavior: "smooth",
            });
          }
        }, 300);
      }, 100);
    }
  }, [recentSearch, isMobile]);

  // Close RecentSearchComponent on outside click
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
    <div
      ref={scrollContainerRef}
      data-home-feed-scroll
      className="space-y-2 px-1 md:px-[3%]
             scrollbar-hidden h-screen overflow-y-auto overscroll-contain"
    >
      {/* Mobile Top Logo + Pull Area */}
      {refreshing && (
        <div className="sticky top-0 z-30  lg:hidden">
          <RefreshingLogo active={refreshing} />
        </div>
      )}

      {/* {!isMobile && ( */}
      <div
        ref={searchRef}
        className="sticky top-0 z-50 bg-green-500 -mx-1 md:-mx-[5%] px-1 md:px-[5%] pt-3 lg:pt-10 pb-2 hidden md:block"
        style={{ backgroundColor: "#ffffff" }}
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
        {recentSearch && (
          <div
            ref={dropdownRef}
            className="sticky mt-2 top-[60px] z-40 bg-white md:static md:z-auto -mx-1 md:-mx-[5%] px-1 md:px-[5%]"
            style={{
              position: isMobile ? "sticky" : "static",
              top: isMobile ? "60px" : "auto",
            }}
          >
            <RecentSearchComponent
              setRecentSearch={setRecentSearch}
              prefix={searchValue}
              onSearchComplete={(query) => setSearchValue(query)}
              setSearchActive={setSearchActive}
              setSearchPeople={setSearchPeople}
              setTopics={setTopics}
              setNewPosts={setNewPosts}
              setUsers={setUsers}
            />
          </div>
        )}
      </div>
      {/* )} */}

      {searchActive ? (
        <SearchResults
          newPosts={newPosts}
          searchPeople={searchPeople}
          topics={topics}
          users={users}
          searchValue={searchValue}
        />
      ) : (
        <>
          {user?.profile && (
            <>
              {user?.profile?.verifiedBadge && (
                <>
                  <div className="hidden lg:block">
                    <FeedWelcome />
                  </div>
                  <PostInputBox />
                </>
              )}
            </>
          )}
          <div
            className={`space-y-4 mb-10 lg:mb-0 ${
              !user?.profile ? "mt-10" : ""
            }`}
          >
            {/* Only show top skeletons on full refresh or initial load (no posts yet). Never when we already have posts (e.g. after creating a post or loading more). */}
            {(homeRefreshing || (loadingMore && homePosts.length === 0)) &&
              !windowShiftingRef.current && (
                <div className="flex flex-col gap-4">
                  <PostSkeleton />
                  <PostSkeleton />
                  <PostSkeleton />
                  <PostSkeleton />
                </div>
              )}
            {homePosts
              ?.filter(
                (post) =>
                  post.processed === true ||
                  post.author?.id === user?.profile?.id,
              )
              .map((post, index) => {
                return (
                  <div id={`post-${post.id}`} key={`${post.id}-${index}`}>
                    <PostCard
                      post={post}
                      setSearchValue={(value: string) => {
                        if (value.startsWith("#")) handleHashtagSearch(value);
                        else setSearchValue(value);
                      }}
                    />
                  </div>
                );
              })}

            {hasMore && (
              <div
                ref={loaderRef}
                className="h-10 w-full flex items-center justify-center"
              >
                {loadingMore && !windowShiftingRef.current && (
                  <div
                    role="status"
                    className="flex items-center justify-center"
                  >
                    <svg
                      aria-hidden="true"
                      className="w-8 h-8 text-neutral-tertiary animate-spin fill-brand"
                      viewBox="0 0 100 101"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M100 50.5908C100 78.2051 77.6142 100.591 50 100.591C22.3858 100.591 0 78.2051 0 50.5908C0 22.9766 22.3858 0.59082 50 0.59082C77.6142 0.59082 100 22.9766 100 50.5908ZM9.08144 50.5908C9.08144 73.1895 27.4013 91.5094 50 91.5094C72.5987 91.5094 90.9186 73.1895 90.9186 50.5908C90.9186 27.9921 72.5987 9.67226 50 9.67226C27.4013 9.67226 9.08144 27.9921 9.08144 50.5908Z"
                        fill="#8D52A1"
                      />
                      <path
                        d="M93.9676 39.0409C96.393 38.4038 97.8624 35.9116 97.0079 33.5539C95.2932 28.8227 92.871 24.3692 89.8167 20.348C85.8452 15.1192 80.8826 10.7238 75.2124 7.41289C69.5422 4.10194 63.2754 1.94025 56.7698 1.05124C51.7666 0.367541 46.6976 0.446843 41.7345 1.27873C39.2613 1.69328 37.813 4.19778 38.4501 6.62326C39.0873 9.04874 41.5694 10.4717 44.0505 10.1071C47.8511 9.54855 51.7191 9.52689 55.5402 10.0491C60.8642 10.7766 65.9928 12.5457 70.6331 15.2552C75.2735 17.9648 79.3347 21.5619 82.5849 25.841C84.9175 28.9121 86.7997 32.2913 88.1811 35.8758C89.083 38.2158 91.5421 39.6781 93.9676 39.0409Z"
                        fill="#48C4F2"
                      />
                    </svg>
                    <span className="sr-only">Loading...</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
