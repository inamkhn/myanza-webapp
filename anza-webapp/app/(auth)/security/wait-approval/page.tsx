import { Suspense } from "react";
import WaitForApprovalClient from "./WaitForApprovalClient";

export default function WaitForApprovalPage() {
  return (
    <Suspense fallback={null}>
      <WaitForApprovalClient />
    </Suspense>
  );
}

