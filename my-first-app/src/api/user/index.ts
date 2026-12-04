import api from "../client";
import type { UserDto, StaffOptionDto, CreateStaffPayload, CreateTenantAccountPayload, UpdateUserRolePayload, UpdateProfilePayload, UpdateUserPayload } from "../../types/user";
import type { ApiMessageResponse } from "../../types/common";

// Admin — danh sách người dùng, lọc theo role
export const getUsers = (role?: string) => {
    return api.get<UserDto[]>("/User", { params: role ? { role } : undefined });
};

export const getStaffOptions = () => api.get<StaffOptionDto[]>("/User/staff-options");

export const getUser = (id: number) => {
    return api.get<UserDto>(`/User/${id}`);
};

// Admin — tạo tài khoản nhân viên mới
export const createStaff = (data: CreateStaffPayload) => {
    return api.post<UserDto>("/User/staff", data);
};

// Admin — tạo tài khoản khách thuê mới (role mặc định Tenant, chưa có hồ sơ Tenant —
// khách tự điền hồ sơ ở /ho-so hoặc khi đăng ký thuê phòng)
export const createTenantAccount = (data: CreateTenantAccountPayload) => {
    return api.post<UserDto>("/User/tenant", data);
};

// Admin — đổi role người dùng (VD: User -> Tenant/Staff)
export const updateUserRole = (id: number, data: UpdateUserRolePayload) => {
    return api.put<ApiMessageResponse>(`/User/${id}/role`, data);
};

// Admin — xóa tài khoản người dùng
export const deleteUser = (id: number) => {
    return api.delete<ApiMessageResponse>(`/User/${id}`);
};

// Admin — sửa thông tin người dùng (fullName, phoneNumber, role)
export const updateUser = (id: number, data: UpdateUserPayload) => {
    return api.put<UserDto>(`/User/${id}`, data);
};


// Mọi user đã đăng nhập — cập nhật thông tin cá nhân
export const updateProfile = (data: UpdateProfilePayload) => {
    return api.put<UserDto>("/User/profile", data);
};

// Mọi user đã đăng nhập — tải lên ảnh đại diện
export const uploadAvatar = (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return api.post<UserDto>("/User/avatar", formData, {
        headers: { "Content-Type": "multipart/form-data" },
    });
};

// Mọi user đã đăng nhập — xóa ảnh đại diện
export const removeAvatar = () => {
    return api.delete<UserDto>("/User/avatar");
};
