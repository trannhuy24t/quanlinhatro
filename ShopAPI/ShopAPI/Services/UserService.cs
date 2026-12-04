using ShopAPI.Data;
using ShopAPI.DTOs;
using ShopAPI.Interfaces;
using ShopAPI.Models;

namespace ShopAPI.Services
{
    public class UserService : IUserService
    {
        private readonly AppDbContext _context;
        private readonly IActivityLogService _activityLogService;

        public UserService(AppDbContext context, IActivityLogService activityLogService)
        {
            _context = context;
            _activityLogService = activityLogService;
        }

        public List<UserDto> GetAll(string? role)
        {
            var query = _context.Users.AsQueryable();

            if (!string.IsNullOrWhiteSpace(role))
            {
                query = query.Where(u => u.Role == role);
            }

            return query
                .OrderByDescending(u => u.Id)
                .Select(u => MapToDto(u))
                .ToList();
        }

        public List<StaffOptionDto> GetStaffOptions()
        {
            return _context.Users
                .Where(user => user.Role == "Staff")
                .OrderBy(user => user.FullName)
                .Select(user => new StaffOptionDto
                {
                    Id = user.Id,
                    FullName = user.FullName,
                    PhoneNumber = user.PhoneNumber
                })
                .ToList();
        }

        public bool IsStaff(int id)
        {
            return _context.Users.Any(user => user.Id == id && user.Role == "Staff");
        }

        public UserDto? GetById(int id)
        {
            var user = _context.Users.Find(id);

            return user == null ? null : MapToDto(user);
        }

        public UserDto? CreateStaff(CreateStaffDto dto)
        {
            var exists = _context.Users.Any(u => u.Email == dto.Email);

            if (exists)
            {
                return null;
            }

            var user = new User
            {
                FullName = dto.FullName,
                Email = dto.Email,
                Password = BCrypt.Net.BCrypt.HashPassword(dto.Password),
                Role = "Staff",
                CreatedAt = DateTime.UtcNow
            };

            _context.Users.Add(user);
            _context.SaveChanges();

            _activityLogService.Log(null, "CreateStaff", "User", user.Id, $"Tạo tài khoản nhân viên {user.Email}");

            return MapToDto(user);
        }

        public UserDto? CreateTenantAccount(CreateTenantAccountDto dto)
        {
            var exists = _context.Users.Any(u => u.Email == dto.Email);

            if (exists)
            {
                return null;
            }

            var user = new User
            {
                FullName = dto.FullName,
                Email = dto.Email,
                Password = BCrypt.Net.BCrypt.HashPassword(dto.Password),
                Role = "Tenant",
                CreatedAt = DateTime.UtcNow
            };

            _context.Users.Add(user);
            _context.SaveChanges();

            if (!_context.Tenants.Any(t => t.UserId == user.Id))
            {
                _context.Tenants.Add(new Tenant
                {
                    UserId = user.Id,
                    FullName = user.FullName,
                    Email = user.Email,
                    CreatedAt = DateTime.UtcNow
                });
                _context.SaveChanges();
            }

            _activityLogService.Log(null, "CreateTenantAccount", "User", user.Id, $"Tạo tài khoản khách thuê {user.Email}");

            return MapToDto(user);
        }

        public bool UpdateRole(int id, UpdateUserRoleDto dto)
        {
            var user = _context.Users.Find(id);

            if (user == null)
            {
                return false;
            }

            user.Role = dto.Role;

            if (dto.Role == "Tenant" && !_context.Tenants.Any(t => t.UserId == user.Id))
            {
                _context.Tenants.Add(new Tenant
                {
                    UserId = user.Id,
                    FullName = user.FullName,
                    Email = user.Email,
                    CreatedAt = DateTime.UtcNow
                });
            }

            _context.SaveChanges();

            _activityLogService.Log(null, "UpdateUserRole", "User", user.Id, $"Đổi vai trò thành {dto.Role}");

            return true;
        }

        public UserDto? UpdateProfile(int userId, UpdateProfileDto dto)
        {
            var user = _context.Users.Find(userId);

            if (user == null) return null;

            user.FullName = dto.FullName;
            user.PhoneNumber = dto.PhoneNumber;
            user.TelegramChatId = string.IsNullOrWhiteSpace(dto.TelegramChatId) ? null : dto.TelegramChatId.Trim();

            var tenant = _context.Tenants.FirstOrDefault(t => t.UserId == userId);
            if (tenant != null)
            {
                tenant.FullName = dto.FullName;
                tenant.Phone = dto.PhoneNumber;
            }

            _context.SaveChanges();

            return MapToDto(user);
        }

        public (UserDto? User, string? OldAvatarUrl) UpdateAvatar(int userId, string? avatarUrl)
        {
            var user = _context.Users.Find(userId);
            if (user == null) return (null, null);

            var oldAvatarUrl = user.AvatarUrl;
            user.AvatarUrl = string.IsNullOrWhiteSpace(avatarUrl) ? null : avatarUrl.Trim();
            _context.SaveChanges();

            return (MapToDto(user), oldAvatarUrl);
        }

        private static UserDto MapToDto(User user)
        {
            return new UserDto
            {
                Id = user.Id,
                FullName = user.FullName,
                Email = user.Email,
                Role = user.Role,
                PhoneNumber = user.PhoneNumber,
                TelegramChatId = user.TelegramChatId,
                AvatarUrl = user.AvatarUrl,
                CreatedAt = user.CreatedAt
            };
        }
    }
}
