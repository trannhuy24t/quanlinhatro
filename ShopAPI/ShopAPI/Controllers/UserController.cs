using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ShopAPI.DTOs;
using ShopAPI.Interfaces;
using System.Security.Claims;

namespace ShopAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class UserController : ControllerBase
    {
        private readonly IUserService _userService;
        private readonly IStorageService _storageService;

        private const long MaxAvatarSize = 5 * 1024 * 1024; // 5MB
        private static readonly string[] AllowedAvatarExtensions = [".jpg", ".jpeg", ".png", ".webp", ".gif"];

        public UserController(IUserService userService, IStorageService storageService)
        {
            _userService = userService;
            _storageService = storageService;
        }

        [HttpGet]
        [Authorize(Roles = "Admin")]
        public IActionResult GetAll([FromQuery] string? role)
        {
            var users = _userService.GetAll(role);

            return Ok(users);
        }

        [HttpGet("staff-options")]
        [Authorize(Roles = "Admin,Staff")]
        public IActionResult GetStaffOptions()
        {
            return Ok(_userService.GetStaffOptions());
        }

        [HttpGet("{id}")]
        [Authorize(Roles = "Admin")]
        public IActionResult GetById(int id)
        {
            var user = _userService.GetById(id);

            if (user == null)
            {
                return NotFound(new { message = "Không tìm thấy người dùng." });
            }

            return Ok(user);
        }

        [HttpPost("staff")]
        [Authorize(Roles = "Admin")]
        public IActionResult CreateStaff(CreateStaffDto dto)
        {
            var user = _userService.CreateStaff(dto);

            if (user == null)
            {
                return BadRequest(new { message = "Email đã tồn tại." });
            }

            return Ok(user);
        }

        [HttpPost("tenant")]
        [Authorize(Roles = "Admin")]
        public IActionResult CreateTenantAccount(CreateTenantAccountDto dto)
        {
            var user = _userService.CreateTenantAccount(dto);

            if (user == null)
            {
                return BadRequest(new { message = "Email đã tồn tại." });
            }

            return Ok(user);
        }

        [HttpPut("profile")]
        [Authorize]
        public IActionResult UpdateProfile(UpdateProfileDto dto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (!int.TryParse(userIdClaim, out int userId))
                return Unauthorized();

            var result = _userService.UpdateProfile(userId, dto);
            if (result == null)
                return NotFound(new { message = "Không tìm thấy người dùng." });

            return Ok(result);
        }

        [HttpPost("avatar")]
        [Authorize]
        public async Task<IActionResult> UploadAvatar([FromForm] IFormFile? file)
        {
            var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (!int.TryParse(userIdClaim, out int userId))
                return Unauthorized();

            if (file == null || file.Length == 0)
                return BadRequest(new { message = "Vui lòng chọn ảnh đại diện." });

            var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
            if (!AllowedAvatarExtensions.Contains(ext))
                return BadRequest(new { message = $"Chỉ chấp nhận ảnh: {string.Join(", ", AllowedAvatarExtensions)}" });

            if (file.Length > MaxAvatarSize)
                return BadRequest(new { message = "Ảnh đại diện không được vượt quá 5MB." });

            string avatarUrl;
            try
            {
                avatarUrl = await _storageService.UploadFileAsync(file, "avatars");
            }
            catch (Exception ex)
            {
                return BadRequest(new { message = ex.Message });
            }

            var (updatedUser, oldAvatarUrl) = _userService.UpdateAvatar(userId, avatarUrl);
            if (updatedUser == null)
            {
                await _storageService.DeleteFileAsync(avatarUrl);
                return NotFound(new { message = "Không tìm thấy người dùng." });
            }

            if (!string.IsNullOrWhiteSpace(oldAvatarUrl) && !string.Equals(oldAvatarUrl, avatarUrl, StringComparison.OrdinalIgnoreCase))
            {
                await _storageService.DeleteFileAsync(oldAvatarUrl);
            }

            return Ok(updatedUser);
        }

        [HttpDelete("avatar")]
        [Authorize]
        public async Task<IActionResult> RemoveAvatar()
        {
            var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (!int.TryParse(userIdClaim, out int userId))
                return Unauthorized();

            var (updatedUser, oldAvatarUrl) = _userService.UpdateAvatar(userId, null);
            if (updatedUser == null)
                return NotFound(new { message = "Không tìm thấy người dùng." });

            if (!string.IsNullOrWhiteSpace(oldAvatarUrl))
            {
                await _storageService.DeleteFileAsync(oldAvatarUrl);
            }

            return Ok(updatedUser);
        }

        [HttpPut("{id}/role")]
        [Authorize(Roles = "Admin")]
        public IActionResult UpdateRole(int id, UpdateUserRoleDto dto)
        {
            var result = _userService.UpdateRole(id, dto);

            if (!result)
            {
                return NotFound(new { message = "Không tìm thấy người dùng." });
            }

            return Ok(new { message = "Cập nhật vai trò thành công." });
        }
    }
}
