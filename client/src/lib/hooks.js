import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import api from './api';

export const useApi = (key, url, opts = {}) => useQuery({ queryKey: Array.isArray(key) ? key : [key], queryFn: () => api.get(url), ...opts });
export const useSettings = () => useApi('settings', '/settings', { staleTime: 60_000 });

/** Mutation helper: run fn, toast, invalidate query keys */
export function useAction(fn, { success, invalidate = [], onSuccess } = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (data, vars) => {
      if (success) toast.success(typeof success === 'function' ? success(data, vars) : success);
      invalidate.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      onSuccess?.(data, vars);
    },
    onError: (e) => toast.error(e.message),
  });
}
