"use client";
import {
  CREATE_COMPANY_SEARCH_MEMBER_QUERY,
  INVITE_MEMBER,
  SUBMIT_COMPANY_FOR_APPROVAL,
} from "@/lib/graphql/apis";
import {
  SearchMembersResponse,
  SearchMembersVariables,
  InviteMembersResponse,
  InviteMembersVariables,
  SubmitCompanyResponse,
  SubmitCompanyVariables,
} from "@/utils/companyRegisterationTypes";
import { Role } from "@/utils/enum";
import { debounce, getImageUrl } from "@/utils/Helper";
import { useMutation, useQuery } from "@apollo/client/react";
import { useParams, useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { IoIosArrowDown } from "react-icons/io";
import { TextShowOnProfile } from "../common/TextShowOnProfile";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import { addStep3Invite } from "@/redux/store/slices/companySlice";

export default function Step3() {
  const params = useParams<{ id: string }>();
  const companyId = params.id;
  const router = useRouter();
  const dispatch = useDispatch();

  // -----------------------------
  // Redux: get saved invites if any
  // -----------------------------
  const savedInvites = useSelector(
    (state: RootState) => state.companyRegistration.step3Invites
  );
  const isSubmitted = useSelector(
    (state: RootState) => state.companyRegistration.isSubmitted
  );

  // -----------------------------
  // Local state
  // -----------------------------
  const [roleOpen, setRoleOpen] = useState(false);
  const [invites, setInvites] = useState<
    { username: string; role: string; profile: string; userId: string }[]
  >([]);
  const [username, setUsername] = useState<string>("");
  const [role, setRole] = useState<string>("");
  const [profile, setProfile] = useState<string>("");
  const [userDropdown, setUserDropdown] = useState<boolean>(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string>("");

  // -----------------------------
  // Restore saved invites from Redux
  // -----------------------------
  // Restore saved invites from Redux but exclude owner
  useEffect(() => {
    if (savedInvites && savedInvites.length > 0) {
      const mapped = savedInvites
        .filter((i) => i.role !== "OWNER") // <-- skip owner
        .map((i) => ({
          username: i.email, // or i.user.name if you store object
          role: i.role,
          profile: (i as any).profile || "",
          userId: i.id,
        }));
      setInvites(mapped);
    }
  }, [savedInvites]);
  // -----------------------------
  // GraphQL: search members
  // -----------------------------
  const {
    data: searchData,
    loading,
    refetch,
  } = useQuery<SearchMembersResponse, SearchMembersVariables>(
    CREATE_COMPANY_SEARCH_MEMBER_QUERY,
    {
      variables: { companyId, query: "search", limit: 10 },
      skip: !companyId,
    }
  );

  const debouncedSearch = React.useMemo(
    () =>
      debounce((value: string) => {
        refetch({ companyId, query: value, limit: 10 });
      }, 500),
    [companyId, refetch]
  );

  useEffect(() => {
    if (username.trim().length > 1) {
      debouncedSearch(username);
      setUserDropdown(true);
    }
  }, [username]);

  // -----------------------------
  // GraphQL: invite member mutation
  // -----------------------------
  const [inviteMembers] = useMutation<
    InviteMembersResponse,
    InviteMembersVariables
  >(INVITE_MEMBER);

  const addInvite = async () => {
    setInviteError(null);
    if (!username || !role) {
      setInviteError("Username and role are required.");
      return;
    }

    try {
      const res = await inviteMembers({
        variables: {
          companyId,
          inviteMembers: [{ userId, role }],
        },
      });

      if (!res.data?.inviteMembers?.members?.length) {
        setInviteError("Failed to invite member.");
        return;
      }

      // -----------------------------
      // Save in local state
      // -----------------------------
      const newInvite = { username, role, profile, userId };
      setInvites((prev) => [...prev, newInvite]);

      // -----------------------------
      // Save in Redux
      // -----------------------------
      dispatch(
        addStep3Invite({
          id: userId,
          email: username,
          role,
          status: "PENDING", // or from API response
        })
      );

      // -----------------------------
      // Clear inputs
      // -----------------------------
      setUsername("");
      setRole("");
      setProfile("");
      setUserId("");
    } catch (err: any) {
      console.error("INVITE ERROR:", err);
      setInviteError(err.message ?? "Failed to invite member.");
    }
  };

  // -----------------------------
  // GraphQL: submit company
  // -----------------------------
  const [submitCompany] = useMutation<
    SubmitCompanyResponse,
    SubmitCompanyVariables
  >(SUBMIT_COMPANY_FOR_APPROVAL);

  const nonOwnerInvites = savedInvites?.filter((i) => i.role !== "OWNER") || [];

  const handleSubmit = async () => {
    // if (nonOwnerInvites.length > 0) {
    //   router.push("/company_register/company_status");
    //   return;
    // }

    try {
      const res = await submitCompany({ variables: { companyId } });
      if (res.data?.submitCompanyForApproval.success) {
        router.push("/company_register/company_status");
      }
    } catch (err) {
      console.error("SUBMIT ERROR:", err);
      setSubmitError("Failed to submit company.");
    }
  };

  return (
    <div className="min-h-screen bg-white flex flex-col items-center w-full">
      <div className="w-full max-w-3xl">
        {/* Header */}
        <div className="w-full flex justify-between items-center text-sm text-gray-600 mb-5">
          <span className="text-[#393939]">Step 3 of 3</span>
          <span className="text-[#393939]">Company Info</span>
        </div>
        <div className="w-full h-1 bg-gray-200 rounded-full mb-5">
          <div className="h-full w-full bg-[#3F51B5] rounded-full"></div>
        </div>

        {/* Title */}
        <h2 className="text-2xl font-semibold mb-2 text-black">
          Invite your team
        </h2>

        {/* Username & Role */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          {/* Username input */}
          <div className="relative">
            <input
              type="text"
              placeholder="Username/Name"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="text-gray-700 w-full rounded-lg border border-gray-300 p-2 focus:outline-none placeholder:text-[#8E8E8E]"
            />
            {/* Search dropdown */}
            {userDropdown &&
              searchData?.searchMembersToInvite.members.length! > 0 &&
              username.length > 1 && (
                <div className="absolute w-full mt-2 bg-white shadow-lg rounded-xl border border-gray-200 z-30 max-h-60 overflow-auto">
                  {searchData?.searchMembersToInvite.members.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center gap-3 p-3 hover:bg-gray-100 cursor-pointer"
                      onClick={() => {
                        setUsername(m.username);
                        setUserId(m.id);
                        setProfile(m.profileImage || "");
                        setUserDropdown(false);
                      }}
                    >
                      {m.profileImage ? (
                        <img
                          src={getImageUrl(m.profileImage)}
                          className="w-10 h-10 rounded-full object-cover"
                        />
                      ) : (
                        <TextShowOnProfile
                          firstLetter={m?.name?.charAt(0).toUpperCase() ?? "A"}
                        />
                      )}
                      <div>
                        <p className="font-semibold text-gray-700">{m.name}</p>
                        <p className="text-gray-500 text-xs">@{m.username}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
          </div>

          {/* Role selection */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setRoleOpen(!roleOpen)}
              className="text-gray-700 w-full flex justify-between items-center rounded-lg border border-gray-300 p-2 focus:outline-none"
            >
              <span className={`${role ? "text-gray-700" : "text-[#8E8E8E]"}`}>
                {role || "Select role"}
              </span>
              <IoIosArrowDown className="text-[#8E8E8E]" />
            </button>
            {roleOpen && (
              <div className="absolute mt-2 w-full bg-white shadow-lg rounded-lg border border-gray-200 z-20">
                {Role.map((r) => (
                  <div
                    key={r}
                    className="p-3 hover:bg-gray-100 cursor-pointer text-gray-600"
                    onClick={() => {
                      setRole(r);
                      setRoleOpen(false);
                    }}
                  >
                    {r}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <button
          onClick={addInvite}
          className="bg-[#3F51B5] text-white px-8 py-2 rounded-full hover:bg-blue-800 transition-all mb-8"
        >
          Add
        </button>

        {/* Invites List */}
        <h3 className="text-lg font-semibold mb-4 text-black">Invites</h3>
        <div className="space-y-4 mb-10">
          {invites.map((inv, index) => (
            <div key={index} className="flex items-center gap-3">
              {inv?.profile ? (
                <img
                  src={getImageUrl(inv.profile)}
                  className="w-10 h-10 rounded-full object-cover"
                />
              ) : (
                <TextShowOnProfile
                  firstLetter={inv?.username?.charAt(0).toUpperCase() ?? "A"}
                />
              )}
              <div>
                <p className="font-semibold text-gray-700">
                  {inv.username}{" "}
                  <span className="text-gray-300 ml-2 ">Germany</span>
                </p>
                <p className="text-gray-400 text-sm">{inv.role}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Description */}
        <h3 className="text-lg font-semibold mb-4 text-black">Description</h3>
        <textarea
          placeholder="Add Message to your invites"
          className="w-full h-40 text-gray-700 rounded-xl border border-gray-300 p-4 resize-none focus:outline-none focus:ring-2 focus:ring-blue-600 mb-10 placeholder:text-[#8E8E8E]"
        />

        {/* Bottom Buttons */}
        <div className="w-full flex items-center justify-between ">
          <div className="text-red-500">
            {inviteError ||
              (submitError && (
                <p className="text-red-500 text-sm">
                  {inviteError || submitError}
                </p>
              ))}
          </div>
          <button
            onClick={handleSubmit}
            className="bg-[#3F51B5] text-white px-10 py-2 rounded-full hover:bg-blue-700 transition-all cursor-pointer mt-6"
          >
            {isSubmitted ? "Submitted" : "Submit"}
          </button>
        </div>
      </div>
    </div>
  );
}
