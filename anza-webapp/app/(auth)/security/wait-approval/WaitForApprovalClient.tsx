"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useSubscription } from "@apollo/client/react";
import client from "@/lib/apollo-client";
import {
  FINALIZE_LOGIN_MUTATION,
  LOGIN_APPROVAL_SUBSCRIPTION,
  PROFILE_QUERY,
} from "@/lib/graphql/apis";
import { useDispatch } from "react-redux";
import { setUser } from "@/redux/store/slices/authSlices";
import type { ProfileData } from "@/utils/types";

type LoginApprovalSubData = {
  loginApproval: {
    approvalToken: string;
    status: "APPROVED" | "DENIED";
  };
};

type LoginApprovalSubVars = {
  approvalToken: string;
};

export default function WaitForApprovalClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const approvalToken = searchParams?.get("approvalToken") ?? "";
  const deviceNameParam = searchParams?.get("deviceName") ?? "";
  const trustedDeviceName = deviceNameParam.trim() || "Unknown Device";
  const requestedAtParam = searchParams?.get("requestedAt") ?? "";
  const expiresAtParam = searchParams?.get("expiresAt") ?? "";
  const dispatch = useDispatch();

  const [statusText, setStatusText] = useState<string>("Waiting for approval");
  const [errorText, setErrorText] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [showHelp, setShowHelp] = useState<boolean>(false);

  const { data: subData } = useSubscription<LoginApprovalSubData, LoginApprovalSubVars>(
    LOGIN_APPROVAL_SUBSCRIPTION,
    {
      variables: { approvalToken },
      skip: !approvalToken,
    },
  );

  const [finalizeLogin, { loading: finalizing }] = useMutation(FINALIZE_LOGIN_MUTATION);

  const approvalStatus = useMemo(() => {
    return subData?.loginApproval?.status as "APPROVED" | "DENIED" | undefined;
  }, [subData]);

  const timing = useMemo(() => {
    const requestedMs = requestedAtParam ? Date.parse(requestedAtParam) : NaN;
    const expiresMs = expiresAtParam ? Date.parse(expiresAtParam) : NaN;
    const fallbackRequestedMs = nowMs;
    const fallbackExpiresMs = nowMs + 5 * 60 * 1000;

    const start = Number.isFinite(requestedMs) ? requestedMs : fallbackRequestedMs;
    const end = Number.isFinite(expiresMs) ? expiresMs : fallbackExpiresMs;
    const total = Math.max(1, end - start);
    const elapsed = Math.min(Math.max(0, nowMs - start), total);
    const remaining = Math.max(0, end - nowMs);
    const progress = Math.min(1, elapsed / total);

    return { remaining, progress };
  }, [expiresAtParam, requestedAtParam, nowMs]);

  useEffect(() => {
    if (approvalStatus === "APPROVED" || approvalStatus === "DENIED") return;
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [approvalStatus]);

  useEffect(() => {
    // If we're still waiting after a few seconds, show helpful guidance.
    if (approvalStatus) return;
    if (errorText) return;
    const t = window.setTimeout(() => setShowHelp(true), 6000);
    return () => window.clearTimeout(t);
  }, [approvalStatus, errorText]);

  useEffect(() => {
    if (approvalStatus) return;
    if (timing.remaining <= 0) {
      setErrorText("This approval request expired. Please try signing in again.");
      setStatusText("Expired");
      window.setTimeout(() => {
        router.replace("/login");
      }, 800);
    }
  }, [approvalStatus, router, timing.remaining]);

  useEffect(() => {
    if (!approvalStatus) return;
    if (approvalStatus === "DENIED") {
      router.replace("/login");
      return;
    }
    if (approvalStatus === "APPROVED") {
      setStatusText("Approved. Signing you in…");
      (async () => {
        try {
          await finalizeLogin({ variables: { approvalToken } });

          const { data } = await client.query<ProfileData>({
            query: PROFILE_QUERY,
            fetchPolicy: "no-cache",
          });
          if (data) dispatch(setUser(data));

          setTimeout(() => {
            window.location.href = "/";
          }, 50);
        } catch (e: any) {
          setErrorText(e?.message ?? "Unable to finalize login.");
        }
      })();
    }
  }, [approvalStatus, approvalToken, dispatch, finalizeLogin, router]);

  return (
    <div className="w-full flex flex-col items-center text-center gap-4 md:gap-6">
      <div>
        <div className="text-xl font-semibold text-[#111827]">
          Check notification on another device
        </div>
        <div className="mt-2 text-sm md:text-base text-gray-600">
          We sent a sign-in request to your {trustedDeviceName}. Approve it to continue.
        </div>
      </div>

      <div className="w-full rounded-xl border border-gray-200 bg-[#FAFAFF] px-4 py-4 md:px-6">
        <div className="text-sm md:text-md font-semibold text-gray-900">{statusText}</div>
        {errorText ? (
          <div className="mt-2 text-sm text-red-600">{errorText}</div>
        ) : (
          <div className="mt-1 text-xs md:text-base text-gray-600 mt-2">
            Check the notification to your {trustedDeviceName} and confirm it’s you. This page
            will continue automatically once approved.
          </div>
        )}

        {!errorText && approvalStatus !== "APPROVED" ? (
          <div className="mt-4">
            <div className="h-2 w-full rounded-full bg-gray-200 overflow-hidden">
              <div
                className="h-full bg-btnColor transition-[width] duration-1000 ease-linear"
                style={{ width: `${Math.round(timing.progress * 100)}%` }}
              />
            </div>
            <div className="mt-2 text-[11px] md:text-sm text-gray-500">
              Expires in {Math.ceil(timing.remaining / 1000)}s
            </div>
          </div>
        ) : null}

        {approvalStatus === "APPROVED" ? (
          <div className="mt-4 flex justify-center">
            <div className="h-6 w-6 rounded-full border-2 border-gray-300 border-t-btnColor animate-spin" />
            {finalizing ? null : null}
          </div>
        ) : null}
      </div>

      {!errorText && approvalStatus !== "APPROVED" && showHelp ? (
        <div className="w-full rounded-xl border border-gray-200 bg-white px-4 py-4 md:px-6 text-left">
          <div className="text-sm font-semibold text-gray-900">
            Not receiving the approval notification?
          </div>
          <div className="mt-1 text-xs md:text-sm text-gray-600">
            - Make sure push notifications are enabled on your trusted device.
            <br />
            - On iPhone/iPad: you must add My Anza to your Home Screen (installed web app) to receive push.
            <br />
          </div>
        </div>
      ) : null}

      <div className="flex flex-col gap-3 w-full">
        <button
          onClick={() => router.back()}
          className="w-full rounded-[999px] cursor-pointer border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-900 hover:bg-gray-50"
        >
          Cancel sign-in
        </button>
      </div>

      <div className="text-[11px] md:text-sm text-gray-500">
        It may take a few minutes to get the notification on your other device.
      </div>
    </div>
  );
}

