import { apiClient } from "../../lib/api/api-client";
import type { CrmPerson, CrmCompany, ContactRecord, CrmAddressInput } from "../../lib/api/api-types";

export interface ListPeopleParams {
  search?: string;
  companyId?: string;
  source?: string;
  activity?: string;
  isArchived?: boolean;
  page?: number;
  limit?: number;
}

export interface PaginatedPeopleResponse {
  data: CrmPerson[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

export const listPeople = async (params?: ListPeopleParams) => {
  const response = await apiClient.get<{ success: boolean; data: CrmPerson[] }>("/api/crm/people", {
    params,
  });
  return response.data.data;
};

export const listPeoplePaginated = async (params?: ListPeopleParams): Promise<PaginatedPeopleResponse> => {
  const response = await apiClient.get<{
    success: boolean;
    data: CrmPerson[];
    pagination: PaginatedPeopleResponse["pagination"];
  }>("/api/crm/people", {
    params: { page: 1, limit: 24, ...params },
  });
  return {
    data: response.data.data,
    pagination: response.data.pagination,
  };
};

export const getPerson = async (id: string) => {
  const response = await apiClient.get<{ success: boolean; data: CrmPerson & { companies?: CrmCompany[]; contacts?: ContactRecord[] } }>(
    `/api/crm/people/${id}`,
  );
  return response.data.data;
};

export const createPerson = async (payload: Partial<CrmPerson>) => {
  const response = await apiClient.post<{ success: boolean; data: CrmPerson }>("/api/crm/people", payload);
  return response.data.data;
};

export const updatePerson = async (id: string, payload: Partial<CrmPerson>) => {
  const response = await apiClient.patch<{ success: boolean; data: CrmPerson }>(`/api/crm/people/${id}`, payload);
  return response.data.data;
};

export const archivePerson = async (id: string) => {
  const response = await apiClient.delete<{ success: boolean; data: CrmPerson }>(`/api/crm/people/${id}`);
  return response.data.data;
};

export const linkPersonCompany = async (personId: string, companyId: string) => {
  const response = await apiClient.post<{ success: boolean; data: CrmPerson }>(
    `/api/crm/people/${personId}/companies`,
    { companyId },
  );
  return response.data.data;
};

export const unlinkPersonCompany = async (personId: string, companyId: string) => {
  const response = await apiClient.delete<{ success: boolean; data: CrmPerson }>(
    `/api/crm/people/${personId}/companies/${companyId}`,
  );
  return response.data.data;
};

export const getPersonContacts = async (personId: string) => {
  const response = await apiClient.get<{ success: boolean; data: ContactRecord[] }>(
    `/api/crm/people/${personId}/contacts`,
  );
  return response.data.data;
};

export const addPersonAddress = async (personId: string, payload: CrmAddressInput) => {
  const response = await apiClient.post<{ success: boolean; data: CrmPerson }>(
    `/api/crm/people/${personId}/addresses`,
    payload,
  );
  return response.data.data;
};

export const updatePersonAddress = async (
  personId: string,
  addressId: string,
  payload: Partial<CrmAddressInput>,
) => {
  const response = await apiClient.patch<{ success: boolean; data: CrmPerson }>(
    `/api/crm/people/${personId}/addresses/${addressId}`,
    payload,
  );
  return response.data.data;
};

export const setDefaultPersonAddress = async (personId: string, addressId: string) => {
  const response = await apiClient.patch<{ success: boolean; data: CrmPerson }>(
    `/api/crm/people/${personId}/addresses/${addressId}/default`,
  );
  return response.data.data;
};

export const deletePersonAddress = async (personId: string, addressId: string) => {
  const response = await apiClient.delete<{ success: boolean; data: CrmPerson }>(
    `/api/crm/people/${personId}/addresses/${addressId}`,
  );
  return response.data.data;
};
