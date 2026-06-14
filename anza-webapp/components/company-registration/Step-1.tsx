"use client";

import { CREATE_COMPANY_INPUT } from "@/lib/graphql/apis";
import { RootState, useAppSelector } from "@/redux/store";
import { setStep1Data } from "@/redux/store/slices/companySlice";
import {
  CreateCompanyInput,
  CreateCompanyResponse,
} from "@/utils/companyRegisterationTypes";
import { createCompanySchema } from "@/utils/Helper";
import { useMutation } from "@apollo/client/react";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { IoIosArrowDown } from "react-icons/io";
import { useDispatch, useSelector } from "react-redux";

const errorKeyMap: Record<string, string> = {
  name: "Name",
  displayName: "DisplayName",
  email: "Email",
  type: "CompanyType",
  location: "Location",
  description: "Description",
};

export default function Step1() {
  const router = useRouter();
  const [companyTypeOpen, setCompanyTypeOpen] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorType, setErrorType] = useState<string>("");
  const step1Data = useSelector(
    (state: RootState) => state.companyRegistration.step1Data
  );

  const dispatch = useDispatch();

  // ---------- FORM STATE ----------
  const [form, setForm] = useState<CreateCompanyInput>({
    name: step1Data?.name || "",
    displayName: step1Data?.displayName || "",
    email: step1Data?.email || "",
    type: step1Data?.type || "",
    website: step1Data?.website || null,
    location: step1Data?.location || "",
    logo: step1Data?.logo || "",
    description: step1Data?.description || "",
  });

  // Detect the field changis with old one
  const isFormChanged = () => {
    if (!step1Data) return true; // new company

    const normalize = (v: string | null | undefined) =>
      v === null || v === undefined ? "" : v;

    return (
      normalize(form.name) !== normalize(step1Data.name) ||
      normalize(form.displayName) !== normalize(step1Data.displayName) ||
      normalize(form.email) !== normalize(step1Data.email) ||
      normalize(form.type) !== normalize(step1Data.type) ||
      normalize(form.website) !== normalize(step1Data.website) ||
      normalize(form.location) !== normalize(step1Data.location) ||
      normalize(form.logo) !== normalize(step1Data.logo) ||
      normalize(form.description) !== normalize(step1Data.description)
    );
  };

  // ---------- HANDLE CHANGE ----------
  const handleChange = (
    key: keyof CreateCompanyInput,
    value: string | null
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  // ------- GraphQL Mutation --------
  const [createCompany, { loading }] = useMutation<
    CreateCompanyResponse,
    { input: CreateCompanyInput }
  >(CREATE_COMPANY_INPUT);

  const handleNext = async () => {
    if (step1Data && !isFormChanged()) {
      console.log("Form unchanged, skipping API");
      return router.push(`/company_register/${step1Data.id}/step-2`);
    }

    const input: CreateCompanyInput = {
      ...form,
      logo: form.logo || null,
      website: form.website || null,
    };

    try {
      const res = await createCompany({ variables: { input } });

      if (res?.data?.createCompany) {
        dispatch(
          setStep1Data({
            ...res.data.createCompany,
            employees: (res.data.createCompany.employees || []).map((emp) => ({
              ...emp,
              user: {
                ...emp.user,
                verifiedBadge: emp.user.verified,
              },
            })),
            __typename: res.data.createCompany.__typename || "Company",
            type: res.data.createCompany.type,
          })
        );

        router.push(`/company_register/${res.data.createCompany.id}/step-2`);
      }
    } catch (error: any) {
      console.log("API error:", error);
      let message = "Something went wrong";
      if (error?.graphQLErrors?.[0]?.message)
        message = error.graphQLErrors[0].message;
      else if (error?.message) message = error.message;

      setErrorType("");
      setErrorMessage(message);
    }
  };

  // ---------- PROGRESS CALCULATION ----------
  const totalFields = 8;
  const filledFields = Object.values(form).filter(
    (v) => v && v.trim() !== ""
  ).length;

  const progress = (filledFields / totalFields) * 30;

  const progressWidth = `${progress}%`;

  return (
    <div className="min-h-screen w-full bg-white flex flex-col items-center">
      <div className="w-full max-w-3xl">
        {/* Progress */}
        <div className="w-full flex justify-between items-center text-sm text-gray-600 mb-6">
          <span className="text-[#393939]">Step 1 of 3</span>
          <span className="text-[#393939]">Company Info</span>
        </div>
        {/* Progress Bar */}
        <div className="w-full h-1 bg-[#D4D8EF] rounded-full mb-8">
          <div
            className="h-full bg-[#3F51B5] rounded-full transition-all duration-300"
            style={{ width: progressWidth }}
          ></div>
        </div>

        {/* Form */}
        <div className="space-y-3 ">
          <div className="w-full max-w-3xl flex flex-col">
            <input
              type="text"
              placeholder="Company name"
              onChange={(e) => {
                setErrorType("");
                setErrorMessage(null);
                handleChange("name", e.target.value);
              }}
              value={form.name}
              className="text-gray-700 w-full  rounded-full border border-gray-300 p-3 focus:outline-none focus:ring-none focus:ring-none placeholder:text-[#8E8E8E]"
            />
            {errorMessage && errorType === "Name" && (
              <p className="text-red-300 text-sm text-start">{errorMessage}</p>
            )}
          </div>
          <div className="w-full max-w-3xl flex flex-col">
            <input
              type="text"
              placeholder="@Display name"
              onChange={(e) => {
                setErrorType("");
                setErrorMessage(null);
                handleChange("displayName", e.target.value);
              }}
              value={form.displayName}
              className="text-gray-700 w-full rounded-full border border-gray-300 p-3 focus:outline-none focus:ring-none focus:ring-none placeholder:text-[#8E8E8E]"
            />
            {errorMessage && errorType === "DisplayName" && (
              <p className="text-red-300 text-sm text-start">{errorMessage}</p>
            )}
          </div>
          <div className="w-full max-w-3xl flex flex-col">
            <input
              type="email"
              placeholder="Email"
              onChange={(e) => {
                setErrorType("");
                setErrorMessage(null);
                handleChange("email", e.target.value);
              }}
              value={form.email}
              className="w-full rounded-full border border-gray-300 p-3 focus:outline-none focus:ring-none text-gray-700 focus:ring-none placeholder:text-[#8E8E8E]"
            />
            {errorMessage && errorType === "Email" && (
              <p className="text-red-300 text-sm text-start">{errorMessage}</p>
            )}
          </div>

          {/* Company Type Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setCompanyTypeOpen(!companyTypeOpen)}
              className="w-full flex justify-between items-center rounded-full border border-gray-300 p-3 focus:outline-none focus:ring-none focus:ring-none"
            >
              <span className={form.type ? "text-gray-700" : "text-[#8E8E8E]"}>
                {form.type || "Company Type"}
              </span>
              <IoIosArrowDown className="text-[#6e6d6d]" />
            </button>
            {companyTypeOpen && (
              <div className="absolute mt-2 w-full bg-white shadow-lg rounded-xl border border-gray-200 z-10">
                {["INDIVIDUAL", "PRIVATE", "PUBLIC"].map((t) => (
                  <div
                    key={t}
                    onClick={() => {
                      setErrorType("");
                      setErrorMessage(null);
                      handleChange("type", t);
                      setCompanyTypeOpen(false);
                    }}
                    className="p-3 hover:bg-gray-100 cursor-pointer text-[#8E8E8E]"
                  >
                    {t}
                  </div>
                ))}
              </div>
            )}
            {errorMessage && errorType === "CompanyType" && (
              <p className="text-red-300 text-sm text-start">{errorMessage}</p>
            )}
          </div>
          <div className="w-full max-w-3xl flex flex-col">
            <input
              type="text"
              placeholder="Website"
              onChange={(e) => handleChange("website", e.target.value)}
              value={form.website ?? ""}
              className="w-full rounded-full border border-gray-300 p-3 focus:outline-none focus:ring-none focus:ring-none text-gray-700 placeholder:text-[#8E8E8E]"
            />
          </div>

          <div className="w-full max-w-3xl flex flex-col">
            <input
              type="text"
              placeholder="Location"
              onChange={(e) => {
                setErrorType("");
                setErrorMessage(null);
                handleChange("location", e.target.value);
              }}
              value={form.location}
              className="w-full rounded-full border border-gray-300 p-3 focus:outline-none focus:ring-none text-gray-700 focus:ring-none placeholder:text-[#8E8E8E]"
            />
            {errorMessage && errorType === "Location" && (
              <p className="text-red-300 text-sm text-start">{errorMessage}</p>
            )}
          </div>

          {/* Logo Upload */}
          <label className="w-40 h-32 border border-dashed border-[#3F51B5] rounded-xl flex flex-col justify-center items-center cursor-pointer">
            <input
              type="file"
              className="hidden"
              accept="image/*"
              onChange={(e) =>
                handleChange("logo", e.target.files?.[0]?.name || null)
              }
            />
            <div className="text-3xl text-gray-400">🖼️</div>

            <p className="text-xs text-gray-500 mt-2 text-center">
              {form.logo || "Click to upload your logo"}
            </p>
            <p className="text-[10px] text-gray-400 mt-1">
              Recommended 512×512 px
            </p>
          </label>

          {/* Description */}
          <div>
            <textarea
              placeholder="Description"
              onChange={(e) => {
                setErrorType("");
                setErrorMessage(null);
                handleChange("description", e.target.value);
              }}
              value={form.description}
              className="w-full h-36 rounded-xl border border-gray-300 p-4 resize-none focus:outline-none focus:ring-none focus:ring-none text-gray-700 placeholder:text-[#8E8E8E]"
            />
            {errorMessage && errorType === "Description" && (
              <p className="text-red-300 text-sm text-start">{errorMessage}</p>
            )}
          </div>
        </div>
        {errorMessage && errorType === "" && (
          <p className="text-red-300 text-sm text-right">{errorMessage}</p>
        )}
        {/* Next Button */}
        <div className="w-full flex justify-end mt-8">
          <button
            type="button"
            onClick={handleNext}
            disabled={loading}
            className="bg-[#3F51B5] cursor-pointer text-white px-10 py-3 rounded-full hover:bg-[#2D3A90] transition-all disabled:opacity-50"
          >
            {loading ? "Saving…" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}
