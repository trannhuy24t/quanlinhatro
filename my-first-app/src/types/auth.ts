export type Role = 'Admin' | 'Staff' | 'Tenant' | 'User';

export interface AuthUser {
  id: number;
  fullName: string;
  email: string;
  role: Role;
  phoneNumber?: string | null;
  telegramChatId?: string | null;
  avatarUrl?: string | null;
}
