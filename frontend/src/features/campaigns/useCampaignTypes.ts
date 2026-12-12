import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  campaignTypesApi,
  type CampaignTypeListParams,
  type CampaignTypePayload,
} from "./campaignTypesApi";

const CAMPAIGN_TYPES_QUERY_KEY = ["campaign-types"] as const;

type UpdateCampaignTypeVariables = {
  campaignTypeId: number;
  payload: CampaignTypePayload;
};

export function useCampaignTypes(params: CampaignTypeListParams, enabled = true) {
  return useQuery({
    queryKey: [...CAMPAIGN_TYPES_QUERY_KEY, params],
    queryFn: () => campaignTypesApi.list(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useCreateCampaignType() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CampaignTypePayload) => campaignTypesApi.create(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CAMPAIGN_TYPES_QUERY_KEY }),
  });
}

export function useUpdateCampaignType() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ campaignTypeId, payload }: UpdateCampaignTypeVariables) =>
      campaignTypesApi.update(campaignTypeId, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CAMPAIGN_TYPES_QUERY_KEY }),
  });
}

export function useDeleteCampaignType() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (campaignTypeId: number) => campaignTypesApi.delete(campaignTypeId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CAMPAIGN_TYPES_QUERY_KEY }),
  });
}
