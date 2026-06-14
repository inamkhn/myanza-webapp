"use client";
import { useState } from "react";
import { SettingHeader } from "../SettingHeader";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import Modal from "@/components/common/Modal";
import { ChangeEmailModal } from "./ChangeEmailModal";
import { ChangeEmailCodeModal } from "./ChangeEmailCodeModal";
import { useMutation } from "@apollo/client/react";
import { UPDATE_PROFILE } from "@/lib/graphql/apis";
import Toast from "@/components/common/TostComponent";
import {
  UpdateProfileResponse,
  UpdateProfileVariables,
} from "@/utils/settingTypes";

const AccountInfo = () => {
  const user = useSelector((state: RootState) => state.auth.user);
  const [changeEmailModal, setChangeEmailModal] = useState<boolean>(false);
  const [changeEmailCodeModal, setChangeEmailCodeModal] =
    useState<boolean>(false);
  const [username, setUsername] = useState<string>(
    user?.profile?.username || ""
  );
  const [location, setLocation] = useState<string>(
    user?.profile?.location || ""
  );
  const [website, setWebsite] = useState<string>(user?.profile?.website || "");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [showToast, setShowToast] = useState<boolean>(false);

  const [updateProfile, { loading: saving }] = useMutation<
    UpdateProfileResponse,
    UpdateProfileVariables
  >(UPDATE_PROFILE);
  const handleSubmit = async () => {
    setErrorMsg("");

    try {
      const variables: UpdateProfileVariables = {
        location: location || "",
        website: website || "",
      };
      const { data } = await updateProfile({ variables });
      console.log(data);
      if (data?.updateUserProfile?.success) {
        setShowToast(true);
      } else {
        setErrorMsg(data?.updateUserProfile?.message || "Something went wrong");
        setShowToast(false);
      }
    } catch (error: any) {
      console.error(error);
      setErrorMsg(error?.message || "Something went wrong");
      setShowToast(false);
    }
  };
  const [newEmail, setNewEmail] = useState<string>("");

  return (
    <div>
      <SettingHeader
        headerName="Account information"
        buttonName="Save"
        onClick={handleSubmit}
      />
      <div className="flex items-center pt-8  w-full">
        <form className="space-y-4 w-full">
          <input
            type="text"
            placeholder="Username"
            className="w-full border border-[#AAAAAA] rounded-full px-4 py-2 outline-none text-[#1C1C1C]"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            disabled
          />
          <div className="flex items-center relative">
            <input
              type="email"
              placeholder="bradleyortiz@gmail.com"
              className="w-full border border-[#AAAAAA] rounded-full px-4 py-2 outline-none text-[#1C1C1C]"
              value={user?.profile?.email}
              disabled
            />
            <span
              onClick={() => setChangeEmailModal(true)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-btnColor border border-btnColor rounded-full px-4 py-0.5 text-sm cursor-pointer"
            >
              Change
            </span>
          </div>
          <input
            type="text"
            placeholder="Location"
            className="w-full border border-[#AAAAAA] rounded-full px-4 py-2 outline-none text-[#1C1C1C]"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
          <input
            type="text"
            placeholder="Website"
            className="w-full border border-[#AAAAAA] rounded-full px-4 py-2 outline-none text-[#1C1C1C]"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
          {errorMsg && <p className="text-sm text-red-500 mt-2">{errorMsg}</p>}
        </form>
      </div>
      <Modal
        isOpen={changeEmailModal}
        onClose={() => setChangeEmailModal(false)}
      >
        <ChangeEmailModal
          setChangeEmailModal={setChangeEmailModal}
          setChangeEmailCodeModal={setChangeEmailCodeModal}
          newEmail={newEmail}
          setNewEmail={setNewEmail}
        />
      </Modal>
      <Modal
        isOpen={changeEmailCodeModal}
        onClose={() => setChangeEmailCodeModal(false)}
      >
        <ChangeEmailCodeModal
          setChangeEmailCodeModal={setChangeEmailCodeModal}
          newEmail={newEmail}
        />
      </Modal>
      {showToast && (
        <Toast
          message={"Account info updated"}
          onClose={() => setShowToast(false)}
        />
      )}
    </div>
  );
};

export default AccountInfo;
