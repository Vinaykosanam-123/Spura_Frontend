"use client";

import React, { Suspense } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { CodingWorkspace } from "@/app/coding/page";

function PracticeWorkspaceContent() {
  const { questionId } = useParams<{ questionId: string }>();
  const searchParams = useSearchParams();
  const initialLang = searchParams.get("lang");
  const initialTab = searchParams.get("tab");
  const initialTitle = searchParams.get("title");

  return (
    <CodingWorkspace
      key={`${questionId}:${initialLang ?? ""}:${initialTab ?? ""}`}
      initialSlug={questionId}
      initialTitle={initialTitle}
      initialLang={initialLang}
      initialTab={initialTab}
      backHref="/bank"
      backLabel="450+ Sheet"
      routeBase="practice"
    />
  );
}

export default function PracticeQuestionPage() {
  return (
    <Suspense
      fallback={
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            height: "calc(100vh - 64px)",
            backgroundColor: "var(--bg-main)",
            color: "var(--text-muted)",
            fontSize: "0.9rem",
          }}
        >
          Loading compiler workspace...
        </div>
      }
    >
      <PracticeWorkspaceContent />
    </Suspense>
  );
}
