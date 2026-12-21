import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { profileApi, type Profile, type UpdateProfilePayload } from '../api/profile';

export function useProfile() {
  return useQuery<Profile>({
    queryKey: ['profile'],
    queryFn: profileApi.get,
    staleTime: 60_000,
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation<Profile, Error, UpdateProfilePayload>({
    mutationFn: (payload) => profileApi.update(payload),
    onSuccess: (data) => {
      // Replace the cached profile — every page reading useProfile()
      // re-renders with the new business name immediately.
      queryClient.setQueryData(['profile'], data);
    },
  });
}