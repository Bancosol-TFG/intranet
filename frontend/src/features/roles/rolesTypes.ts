export type Role = {
  id: number;
  name: string;
  description: string | null;
  userCount: number;
};

export type Permission = {
  id: number;
  name: string;
  description: string;
};

export type RolePayload = {
  name: string;
  description: string | null;
};

export type RolesListParams = {
  page?: number;
};
