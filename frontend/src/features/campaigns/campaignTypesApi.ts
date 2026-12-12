import { request, type PageResponse } from "../../shared/api/client";

const CAMPAIGN_TYPES_PATH = "/campaign-types";
const DEFAULT_PAGE_SIZE = 10;
const DEFAULT_SORT = "name,asc";

export type CampaignType = {
  id: number;
  name: string;
};

export type CampaignTypePayload = {
  name: string;
};

export type CampaignTypeListParams = {
  name?: string;
  page?: number;
  size?: number;
  sort?: string;
};

function buildListPath(params: CampaignTypeListParams): string {
  const searchParams = new URLSearchParams();
  const trimmedName = params.name?.trim();
  if (trimmedName) {
    searchParams.set("name", trimmedName);
  }
  searchParams.set("page", String(params.page ?? 0));
  searchParams.set("size", String(params.size ?? DEFAULT_PAGE_SIZE));
  searchParams.set("sort", params.sort ?? DEFAULT_SORT);
  return `${CAMPAIGN_TYPES_PATH}?${searchParams.toString()}`;
}

export const campaignTypesApi = {
  list(params: CampaignTypeListParams = {}): Promise<PageResponse<CampaignType>> {
    return request<PageResponse<CampaignType>>(buildListPath(params));
  },

  create(payload: CampaignTypePayload): Promise<CampaignType> {
    return request<CampaignType>(CAMPAIGN_TYPES_PATH, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  update(campaignTypeId: number, payload: CampaignTypePayload): Promise<CampaignType> {
    return request<CampaignType>(`${CAMPAIGN_TYPES_PATH}/${campaignTypeId}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  delete(campaignTypeId: number): Promise<void> {
    return request<void>(`${CAMPAIGN_TYPES_PATH}/${campaignTypeId}`, {
      method: "DELETE",
    });
  },
};
