"use client";

import TabPage from "@/components/ProfileComponent/tabsComponent/TabePage";
import { useParams } from "next/navigation";
import { useSelector } from "react-redux";
import { useQuery } from "@apollo/client/react";
import { GET_ENTITY } from "@/lib/graphql/apis";
import {
  GetEntityResponse,
  GetEntityVars,
  PublicUser,
  PublicCompany,
} from "@/utils/types";
import { RootState } from "@/redux/store";
import { useMemo } from "react";

const ProfileTabPage = () => {
  const params = useParams();
  const routeUsername = params?.id as string | undefined;
  const currentUser = useSelector((state: RootState) => state.auth.user);

  // Detect if logged-in user owns this username
  const isOwnUserProfile = useMemo(
    () =>
    !!currentUser?.profile &&
    (currentUser.profile.username === routeUsername ||
        currentUser.profile.displayName === routeUsername),
    [currentUser?.profile, routeUsername]
  );

  const isOwnCompanyProfile = useMemo(
    () =>
    !!currentUser?.profile &&
      !!currentUser.companies?.find((c) => c.displayName === routeUsername),
    [currentUser?.profile, currentUser?.companies, routeUsername]
  );

  // Fetch entity if not own profile
  const isValidRouteUsername = routeUsername && typeof routeUsername === "string" && routeUsername.trim() !== "";
  const { data } = useQuery<GetEntityResponse, GetEntityVars>(GET_ENTITY, {
    variables: {
      searchKey: isValidRouteUsername ? routeUsername : "",
      entityType: "USER",
    },
    skip: !isValidRouteUsername || isOwnUserProfile || isOwnCompanyProfile,
    fetchPolicy: "cache-first", // Use cache-first to prevent refetch on tab change
  });

  // Get userId: own profile -> undefined (API expects undefined for self), else -> fetched entity id
  const userId = useMemo(() => {
  if (isOwnUserProfile || isOwnCompanyProfile) {
      return undefined; // For own profile, pass undefined so API knows it's the current user
  } else {
      return data?.getEntity?.id;
  }
  }, [isOwnUserProfile, isOwnCompanyProfile, data?.getEntity?.id]);

  // Same as ProfilePage: when viewing another profile, pass blockedByMe so tab content (posts/replies/media) is read-only
  const blockedByMe = useMemo(() => {
    const entity = data?.getEntity;
    if (!entity || isOwnUserProfile || isOwnCompanyProfile) return false;
    return "isBlockedByMe" in entity
      ? (entity as PublicUser | PublicCompany).isBlockedByMe
      : false;
  }, [data?.getEntity, isOwnUserProfile, isOwnCompanyProfile]);

  return (
    <div className="max-w-2xl mx-auto p-1 md:px-4 md:py-0">
      <TabPage userId={userId} blockedByMe={blockedByMe} />
    </div>
  );
};

export default ProfileTabPage;
