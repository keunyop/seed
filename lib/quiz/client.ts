"use client";

import { useCallback } from "react";
import { useTeacherAuth } from "@/components/domain/teacher-auth-provider";

export function useQuizRequest() {
  const { currentTeacherId } = useTeacherAuth();
  return useCallback(async <T,>(url: string, init?: RequestInit): Promise<T> => {
    if (!currentTeacherId) throw new Error("Seed에서 초등부 선생님을 선택해 주세요.");
    const headers = new Headers(init?.headers);
    headers.set("Content-Type", "application/json");
    headers.set("x-seed-teacher-id", currentTeacherId);
    const response = await fetch(url, { ...init, cache: "no-store", headers });
    const body = await response.json();
    if (!response.ok) throw new Error(body.message ?? "연결을 확인하고 다시 시도해 주세요.");
    return body as T;
  }, [currentTeacherId]);
}
