import {
  useQuery, useMutation, useQueryClient, keepPreviousData,
} from '@tanstack/react-query';
import {
  getProgramsConfig,
  getPrograms,
  getProgramsPage,
  getProgramDetail,
  createProgram,
  updateProgram,
  getCourses,
  addCourseToProgram,
  getPlatformUsers,
  enrollLearnerInProgram,
  bulkEnrollProgram,
  cancelProgramInvite,
  removeCourseFromProgram,
  getCourseTeam,
  getProgramEnrollments,
  type GetCoursesParams,
  type GetLearnersParams,
} from './api';
import type { Program } from './types';

export const useProgramsConfig = () => useQuery({
  queryKey: ['programsConfig'],
  queryFn: getProgramsConfig,
});

// Every program across all pages, for callers that need the whole list.
export const usePrograms = () => useQuery({
  queryKey: ['programs'],
  queryFn: getPrograms,
});

// One page, with search, sort and status filtering applied server-side. The
// params are part of the query key so each combination is cached separately and
// paging back and forth doesn't refetch.
export const useProgramsPage = (
  params: {
    page?: number; search?: string; ordering?: string; status?: string; pricing?: string;
  } = {},
) => useQuery({
  queryKey: [
    'programs', 'page', params.page ?? 1, params.search ?? '', params.ordering ?? '', params.status ?? '',
    params.pricing ?? '',
  ],
  queryFn: () => getProgramsPage(params),
  // Keeps the previous page visible while the next one loads, instead of
  // flashing the loading spinner on every page change.
  placeholderData: (previous) => previous,
});

export const useProgramDetail = (programId: string) => useQuery({
  queryKey: ['program', programId],
  queryFn: () => getProgramDetail(programId),
  enabled: !!programId,
});

export const useCreateProgram = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createProgram,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['programs'] });
    },
  });
};

export const useUpdateProgram = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      programId,
      data,
      imageFile,
    }: { programId: string; data: Partial<Program>; imageFile?: File | null }) => (
      updateProgram(programId, data, imageFile)
    ),
    onSuccess: (_, { programId }) => {
      queryClient.invalidateQueries({ queryKey: ['programs'] });
      queryClient.invalidateQueries({ queryKey: ['program', programId] });
    },
  });
};

export const useCourses = (params: GetCoursesParams = {}) => useQuery({
  queryKey: ['courses', params.page ?? 1, params.search ?? '', params.org ?? '', !!params.linkable],
  queryFn: () => getCourses(params),
  placeholderData: keepPreviousData,
});

export const useAddCourseToProgram = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ programId, courseId }: { programId: string; courseId: string }) => (
      addCourseToProgram(programId, courseId)
    ),
    onSuccess: (_, { programId }) => {
      queryClient.invalidateQueries({ queryKey: ['program', programId] });
      queryClient.invalidateQueries({ queryKey: ['courses'] });
    },
  });
};

export const useLearners = (params: GetLearnersParams = {}, enabled = true) => useQuery({
  queryKey: ['learners', params.page ?? 1, params.search ?? '', params.program ?? ''],
  queryFn: () => getPlatformUsers({ role: 'learner', ...params }),
  placeholderData: keepPreviousData,
  staleTime: 0,
  enabled,
});

export const useEnrollLearner = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ programId, username, reason }: { programId: string; username: string; reason?: string }) => (
      enrollLearnerInProgram(programId, username, reason)
    ),
    onSuccess: (_, { programId }) => {
      queryClient.invalidateQueries({ queryKey: ['programEnrollments', programId] });
    },
  });
};

export const useBulkEnrollProgram = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      programId, emails, reason, autoEnroll, notify,
    }: {
      programId: string; emails: string; reason: string; autoEnroll: boolean; notify: boolean;
    }) => bulkEnrollProgram(programId, emails, reason, autoEnroll, notify),
    onSuccess: (_, { programId }) => {
      queryClient.invalidateQueries({ queryKey: ['programEnrollments', programId] });
    },
  });
};

export const useCancelProgramInvite = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ programId, inviteId }: { programId: string; inviteId: number }) => (
      cancelProgramInvite(programId, inviteId)
    ),
    onSuccess: (_, { programId }) => {
      queryClient.invalidateQueries({ queryKey: ['programEnrollments', programId] });
    },
  });
};

export const useRemoveCourseFromProgram = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ programId, courseId }: { programId: string; courseId: string }) => (
      removeCourseFromProgram(programId, courseId)
    ),
    onSuccess: (_, { programId }) => {
      queryClient.invalidateQueries({ queryKey: ['program', programId] });
      queryClient.invalidateQueries({ queryKey: ['courses'] });
    },
  });
};

export const useCourseTeam = (courseKey: string, enabled = true) => useQuery({
  queryKey: ['courseTeam', courseKey],
  queryFn: () => getCourseTeam(courseKey),
  staleTime: 0,
  enabled,
});

export const useProgramEnrollments = (programId: string, params: GetLearnersParams = {}) => useQuery({
  queryKey: ['programEnrollments', programId, params.page ?? 1, params.search ?? ''],
  queryFn: () => getProgramEnrollments(programId, params),
  placeholderData: keepPreviousData,
  staleTime: 0,
});
