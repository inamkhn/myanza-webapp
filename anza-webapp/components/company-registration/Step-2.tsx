"use client";

import {
  COMPANY_REGISTRATION_REMOVE_MEDIA,
  CREATE_COMPANY_DOCUMENT_UPLOADE,
} from "@/lib/graphql/apis";
import { RootState } from "@/redux/store";
import { setStep2Documents } from "@/redux/store/slices/companySlice";
import {
  DocumentTypes,
  RemoveCompanyMediaResponse,
  RemoveCompanyMediaVariables,
  UploadDocumentsResponse,
  UploadDocumentsVariables,
} from "@/utils/companyRegisterationTypes";
import { getImageUrl } from "@/utils/Helper";
import { useMutation } from "@apollo/client/react";
import { useParams, useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

export default function Step2() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const dispatch = useDispatch();

  // LOCAL FILE STATES (used ONLY when uploading new files)
  const [regCert, setRegCert] = useState<File | null>(null);
  const [taxCert, setTaxCert] = useState<File | null>(null);
  const [addressProof, setAddressProof] = useState<File | null>(null);

  // PREVIEW URL STATE (always used to show previews)
  const [previewUrls, setPreviewUrls] = useState({
    reg: null as string | null,
    tax: null as string | null,
    address: null as string | null,
  });

  // GraphQL mutation hook
  const [removeMedia, { loading: removing }] = useMutation<
    RemoveCompanyMediaResponse,
    RemoveCompanyMediaVariables
  >(COMPANY_REGISTRATION_REMOVE_MEDIA);

  const [uploadingField, setUploadingField] = useState<
    "REG" | "TAX" | "ADDRESS" | null
  >(null);

  // REDUX DOCUMENTS
  const savedDocs = useSelector(
    (state: RootState) => state.companyRegistration.step2Documents
  );

  // Handle Remove Document
  const handleRemoveDocument = async (type: "REG" | "TAX" | "ADDRESS") => {
    const urlToRemove =
      type === "REG"
        ? previewUrls.reg
        : type === "TAX"
        ? previewUrls.tax
        : previewUrls.address;

    if (!urlToRemove) return;

    try {
      const docType =
        type === "REG"
          ? "REGISTRATION_CERTIFICATE"
          : type === "TAX"
          ? "TAX_REGISTRATION_CERTIFICATE"
          : "ADDRESS_PROOF_CERTIFICATE";

      const res = await removeMedia({
        variables: {
          companyId,
          url: urlToRemove,
          type: docType,
        },
      });

      const removedData = res.data?.removeMedia;
      if (!removedData) throw new Error("Remove failed");

      // Update Redux based on returned data
      dispatch(
        setStep2Documents({
          registrationCertificate: removedData.registrationCertificate || null,
          taxRegistration: removedData.taxRegistration || null,
          addressProof: removedData.addressProof || null,
        })
      );

      // Update local preview URLs
      setPreviewUrls({
        reg: removedData.registrationCertificate || null,
        tax: removedData.taxRegistration || null,
        address: removedData.addressProof || null,
      });
      // Clear local File state
      if (type === "REG") setRegCert(null);
      if (type === "TAX") setTaxCert(null);
      if (type === "ADDRESS") setAddressProof(null);
    } catch (err) {
      console.error("Remove document error:", err);
    }
  };

  // ⭐ Load URLs from Redux when coming back to this page
  useEffect(() => {
    if (!savedDocs) return;

    setPreviewUrls({
      reg: savedDocs.registrationCertificate || null,
      tax: savedDocs.taxRegistration || null,
      address: savedDocs.addressProof || null,
    });
  }, [savedDocs]);

  // GraphQL
  const [uploadDocument, { loading }] = useMutation<
    UploadDocumentsResponse,
    UploadDocumentsVariables
  >(CREATE_COMPANY_DOCUMENT_UPLOADE);

  const companyId = params.id;

  // -----------------------------------------
  // 📌 Upload Single Document
  // -----------------------------------------
  const handleUploadSingle = async (
    file: File,
    type: "REG" | "TAX" | "ADDRESS"
  ) => {
    setUploadingField(type);

    try {
      const res = await uploadDocument({
        variables: {
          companyId,
          input: {
            document: file,
            name:
              type === "REG"
                ? DocumentTypes.REGISTRATION_CERTIFICATE
                : type === "TAX"
                ? DocumentTypes.TAX_REGISTRATION_CERTIFICATE
                : DocumentTypes.ADDRESS_PROOF_CERTIFICATE,
          },
        },
      });

      const uploaded = res.data?.uploadDocuments;
      if (!uploaded) throw new Error("Upload failed");

      const uploadedUrl =
        type === "REG"
          ? uploaded.registrationCertificate
          : type === "TAX"
          ? uploaded.taxRegistration
          : uploaded.addressProof;

      // Store in Redux
      dispatch(
        setStep2Documents({
          registrationCertificate:
            type === "REG"
              ? uploadedUrl
              : savedDocs?.registrationCertificate || null,
          taxRegistration:
            type === "TAX" ? uploadedUrl : savedDocs?.taxRegistration || null,
          addressProof:
            type === "ADDRESS" ? uploadedUrl : savedDocs?.addressProof || null,
        })
      );

      // Update preview
      setPreviewUrls((prev) => ({
        ...prev,
        [type.toLowerCase()]: uploadedUrl,
      }));
    } finally {
      setUploadingField(null);
    }
  };

  // -----------------------------------------
  // 📌 PREVIEW COMPONENT
  // -----------------------------------------
  const Preview = ({
    file,
    url,
  }: {
    file: File | null;
    url: string | null;
  }) => {
    if (file) {
      return (
        <img
          src={URL.createObjectURL(file)}
          className="w-full h-full object-cover"
        />
      );
    }

    if (url) {
      return <img src={url} className="w-full h-full object-cover" />;
    }

    return (
      <div className="flex flex-col items-center justify-center text-gray-400">
        <div className="text-4xl text-[#3F51B5] mb-3">＋</div>
        <p>Add photos</p>
        <p className="text-sm">or drag & drop</p>
      </div>
    );
  };

  // Progress bar
  const filledDocs = ["reg", "address"].filter(
    (key) => previewUrls[key as keyof typeof previewUrls]
  ).length;
  const progress = (filledDocs / 3) * 100;

  return (
    <div className="min-h-screen w-full bg-white flex flex-col items-center">
      <div className="w-full max-w-3xl">
        {/* Progress */}
        <div className="w-full h-1 bg-gray-200 rounded-full my-4">
          <div
            className="h-full bg-[#3F51B5] rounded-full"
            style={{ width: `${progress}%` }}
          />
        </div>

        <h2 className="text-2xl font-semibold  text-gray-700">
          Upload Your Documents
        </h2>
        <p className="mb-6 text-gray-700 my-2">
          Please upload the following documents to verify your company. Ensure
          all documents are clear and legible.
        </p>

        {/* REGISTRATION CERTIFICATE */}
        <UploaderBox
          title="Incorporation/Registration Certificate"
          subTital="Upload Incorporation/Registration Certificate"
          file={regCert}
          url={previewUrls.reg}
          loading={uploadingField === "REG"}
          onSelect={(file) => {
            setRegCert(file);
            handleUploadSingle(file!, "REG");
          }}
          onRemove={() => handleRemoveDocument("REG")}
        />

        {/* TAX CERTIFICATE */}
        <UploaderBox
          title="Tax Registration (Optional)"
          subTital="Upload Tax Registration/NTN (Optional)"
          file={taxCert}
          url={previewUrls.tax}
          loading={uploadingField === "TAX"}
          onSelect={(file) => {
            setTaxCert(file);
            handleUploadSingle(file!, "TAX");
          }}
          onRemove={() => handleRemoveDocument("TAX")}
        />

        {/* ADDRESS PROOF */}
        <UploaderBox
          title="Proof of Address"
          subTital="Upload Proof of Company Address"
          file={addressProof}
          url={previewUrls.address}
          loading={uploadingField === "ADDRESS"}
          onSelect={(file) => {
            setAddressProof(file);
            handleUploadSingle(file!, "ADDRESS");
          }}
          onRemove={() => handleRemoveDocument("ADDRESS")}
        />

        {/* NEXT BUTTON */}
        <div className="w-full flex justify-end mt-10">
          <button
            disabled={!previewUrls.reg || !previewUrls.address}
            onClick={() => router.push(`/company_register/${companyId}/step-3`)}
            className="bg-[#3F51B5] text-white px-12 py-2 rounded-full disabled:bg-gray-300"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}

/* ⭐ Reusable upload component */
function UploaderBox({
  title,
  file,
  url,
  loading,
  onSelect,
  subTital,
  onRemove,
}: {
  title: string;
  file: File | null;
  url: string | null;
  loading: boolean;
  onSelect: (file: File | null) => void;
  subTital: string;
  onRemove?: () => void;
}) {
  return (
    <div className="text-center mb-10">
      <h3 className="text-lg font-semibold text-gray-700">{title}</h3>
      <p className="text-md  text-gray-700">{subTital}</p>

      <label className="relative mt-4 w-72 h-72 border-2 border-dashed rounded-xl flex items-center justify-center cursor-pointer mx-auto overflow-hidden">
        <input
          type="file"
          className="hidden"
          onChange={(e) => onSelect(e.target.files?.[0] || null)}
        />
        <img
          src={file ? URL.createObjectURL(file) : getImageUrl(url || null)}
          className={`w-full h-full object-cover ${
            file || url ? "" : "hidden"
          }`}
        />

        {(file || url) && (
          <button
            type="button"
            onClick={() => onRemove?.()}
            className="cursor-pointer absolute top-1 right-1 z-50 bg-white rounded-full w-8 h-8 flex items-center justify-center text-red-500 shadow-md hover:bg-red-100"
          >
            ×
          </button>
        )}
        {!file && !url && (
          <div className="flex flex-col items-center text-gray-400">
            <div className="text-4xl text-[#3F51B5] mb-3">＋</div>
            <p>Add photos</p>
          </div>
        )}

        {loading && (
          <div className="absolute inset-0 bg-white/70 flex items-center justify-center">
            <div className="animate-spin h-10 w-10 border-4 border-gray-300 border-t-[#3F51B5] rounded-full"></div>
          </div>
        )}
      </label>
    </div>
  );
}
