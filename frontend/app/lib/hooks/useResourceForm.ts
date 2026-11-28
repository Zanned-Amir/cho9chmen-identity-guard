import { useNavigate } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "~/lib/axios";
import type { FormMode } from "../../types/form.types";

type UseResourceFormOptions<T, TForm> = {
  queryKey: string;
  mode: FormMode;
  id?: number | string;
  transform?: (data: T) => TForm;
  endpoints: {
    detail?: string;
    create?: string;
    update?: string;
  };
  params?: Record<string, string | number | boolean>;
  onCreateSuccess?: (data: T) => void;
  onUpdateSuccess?: (data: T) => void;
  onCreateError?: (error: Error) => void;
  onUpdateError?: (error: Error) => void;
};

export function useResourceForm<T, TForm>({
  queryKey,
  mode,
  id,
  transform,
  endpoints,
  params,
  onCreateSuccess,
  onUpdateSuccess,
  onCreateError,
  onUpdateError,
}: UseResourceFormOptions<T, TForm>) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: [queryKey, id, params],
    queryFn: async () => {
      const res = await api.get(endpoints.detail!, { params });
      const record = res.data?.data?.data ?? res.data?.data ?? res.data;
      return record as T;
    },
    enabled: !!endpoints.detail && !!id && mode !== "create",
  });

  const defaultValues = query.data
    ? transform
      ? transform(query.data)
      : (query.data as unknown as TForm)
    : undefined;

  const createMutation = useMutation({
    mutationFn: async (data: TForm) => {
      const res = await api.post(endpoints.create!, data);
      return (res.data?.data ?? res.data) as T;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: [queryKey] });
      if (onCreateSuccess) {
        onCreateSuccess(data);
      } else {
        navigate(-1);
      }
    },
    onError: (error: Error) => {
      onCreateError?.(error);
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: Partial<TForm>) => {
      const res = await api.patch(endpoints.update!, data);
      return (res.data?.data ?? res.data) as T;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: [queryKey] });
      queryClient.invalidateQueries({ queryKey: [queryKey, id] });
      if (onUpdateSuccess) {
        onUpdateSuccess(data);
      } else {
        navigate(-1);
      }
    },
    onError: (error: Error) => {
      onUpdateError?.(error);
    },
  });

  const submit = (data: TForm | Partial<TForm>) => {
    if (mode === "create") createMutation.mutate(data as TForm);
    if (mode === "edit") updateMutation.mutate(data as Partial<TForm>);
  };

  return {
    query,
    defaultValues,
    submit,
    isPending: createMutation.isPending || updateMutation.isPending,
    error: createMutation.error || updateMutation.error || query.error,
    isLoading: query.isLoading,
  };
}
