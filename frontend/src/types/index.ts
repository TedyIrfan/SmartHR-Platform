export interface User {
  id: string;
  email: string;
  role: "Admin" | "HRD" | "Finance" | "Employee";
  is_active: boolean;
  created_at: string;
}

export interface LoginResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user: User;
}

export interface Employee {
  id: string;
  user_id: string;
  nip: string;
  full_name: string;
  department: string;
  position: string;
  join_date: string;
  phone: string;
  address: string;
  photo_url: string | null;
  contract_url: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}