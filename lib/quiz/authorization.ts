import "server-only";

// Owner-approved family-open access: a declared operator, NOT authentication.
// Every RPC checks its active elementary/default-org scope.
export function selectedQuizTeacher(request: Request): string {
  const teacher = request.headers.get("x-seed-teacher-id");
  if (!teacher || teacher.length > 200 || !/^[A-Za-z0-9_-]+$/.test(teacher)) {
    throw new Error("QUIZ_TEACHER_REQUIRED");
  }
  return teacher;
}
