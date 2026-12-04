import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/useAuth';
import { changePassword } from '../../api/auth';
import { removeAvatar, updateProfile, uploadAvatar } from '../../api/user';
import { getApiErrorMessage, resolveImageUrl } from '../../api/client';
import { User, KeyRound, Send, CheckCircle, Camera, Trash2, Loader2 } from 'lucide-react';

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

const AccountPage = () => {
  const { user, updateUser } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber ?? '');
  const [telegramChatId, setTelegramChatId] = useState(user?.telegramChatId ?? '');

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState('');
  const [avatarSuccess, setAvatarSuccess] = useState('');
  const [avatarImgError, setAvatarImgError] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    setAvatarImgError(false);
  }, [user?.avatarUrl]);

  const resolvedAvatarUrl = resolveImageUrl(user?.avatarUrl);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setAvatarError('');
    setAvatarSuccess('');

    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      setAvatarError('Chỉ chấp nhận định dạng ảnh JPG, PNG, WEBP hoặc GIF.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarError('Ảnh đại diện không được vượt quá 5MB.');
      return;
    }

    try {
      setUploadingAvatar(true);
      const res = await uploadAvatar(file);
      updateUser({ avatarUrl: res.data.avatarUrl ?? null });
      setAvatarImgError(false);
      setAvatarSuccess('Đã cập nhật ảnh đại diện thành công.');
    } catch (err) {
      setAvatarError(getApiErrorMessage(err, 'Không tải lên được ảnh đại diện.'));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setAvatarError('');
    setAvatarSuccess('');
    try {
      setUploadingAvatar(true);
      await removeAvatar();
      updateUser({ avatarUrl: null });
      setAvatarSuccess('Đã xóa ảnh đại diện.');
    } catch (err) {
      setAvatarError(getApiErrorMessage(err, 'Không xóa được ảnh đại diện.'));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    setProfileSuccess(false);

    if (!fullName.trim()) {
      setProfileError('Họ tên không được để trống.');
      return;
    }

    try {
      setSavingProfile(true);
      const res = await updateProfile({
        fullName: fullName.trim(),
        phoneNumber: phoneNumber.trim() || null,
        telegramChatId: telegramChatId.trim() || null,
      });

      updateUser({
        fullName: res.data.fullName,
        phoneNumber: res.data.phoneNumber,
        telegramChatId: res.data.telegramChatId,
      });
      setProfileSuccess(true);
    } catch (err) {
      setProfileError(getApiErrorMessage(err, 'Không cập nhật được hồ sơ.'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess(false);

    if (newPassword.length < 6) {
      setError('Mật khẩu mới phải có ít nhất 6 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }

    try {
      setLoading(true);
      await changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccess(true);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Cập nhật thất bại.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mx-auto px-4 py-12 max-w-lg">
      <div className="mb-8">
        <h1 className="text-2xl font-black text-white tracking-tight">Tài khoản và bảo mật</h1>
        <p className="text-sm text-slate-400 mt-1">Quản lý thông tin cá nhân, liên kết Telegram và đổi mật khẩu.</p>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 space-y-6">
        {/* Ảnh đại diện & Thông tin tóm tắt */}
        <div className="space-y-3 pb-5 border-b border-slate-800">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="relative shrink-0">
                <div className="w-20 h-20 rounded-full bg-orange-500/20 border-2 border-orange-500/30 flex items-center justify-center overflow-hidden">
                  {resolvedAvatarUrl && !avatarImgError ? (
                    <img
                      src={resolvedAvatarUrl}
                      alt={user?.fullName || 'Avatar'}
                      onError={() => setAvatarImgError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User size={34} className="text-orange-400" />
                  )}
                  {uploadingAvatar && (
                    <div className="absolute inset-0 bg-black/55 rounded-full flex items-center justify-center">
                      <Loader2 size={22} className="text-white animate-spin" />
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => fileInputRef.current?.click()}
                  title="Đổi ảnh đại diện"
                  className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-orange-500 hover:bg-orange-600 text-white flex items-center justify-center shadow-md border-2 border-slate-900 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Camera size={13} />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleAvatarChange}
                  className="hidden"
                />
              </div>

              <div>
                <p className="font-bold text-white text-base">{user?.fullName}</p>
                <p className="text-xs text-slate-400">{user?.email}</p>
                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                  <span className="text-[10px] font-semibold text-orange-400 bg-orange-500/10 px-2 py-0.5 rounded-full border border-orange-500/20">
                    {user?.role}
                  </span>
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => fileInputRef.current?.click()}
                    className="text-xs font-semibold text-orange-400 hover:text-orange-300 cursor-pointer disabled:opacity-50"
                  >
                    {user?.avatarUrl ? 'Đổi ảnh' : 'Tải ảnh đại diện'}
                  </button>
                  {user?.avatarUrl && (
                    <button
                      type="button"
                      disabled={uploadingAvatar}
                      onClick={handleRemoveAvatar}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-red-400 hover:text-red-300 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 size={12} /> Xóa ảnh
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {avatarError && (
            <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 px-3 py-2 rounded-xl">{avatarError}</p>
          )}
          {avatarSuccess && (
            <p className="flex items-center gap-1.5 text-xs text-green-400 light:text-emerald-700 bg-green-500/10 light:bg-emerald-50 border border-green-500/20 light:border-emerald-200 px-3 py-2 rounded-xl">
              <CheckCircle size={14} /> {avatarSuccess}
            </p>
          )}
        </div>

        {/* Form cập nhật thông tin cá nhân & Telegram Chat ID */}
        <form onSubmit={handleProfileSubmit} className="space-y-4 border-b border-slate-800 pb-6">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <User size={16} className="text-orange-400" /> Thông tin cá nhân & Telegram
          </h2>

          <label className="block text-xs text-slate-400">
            Họ và tên *
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-3 text-sm text-white outline-none focus:border-orange-500"
            />
          </label>

          <label className="block text-xs text-slate-400">
            Số điện thoại
            <input
              type="tel"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="VD: 0983388132"
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-3 text-sm text-white outline-none focus:border-orange-500"
            />
          </label>

          {/* Ô nhập liệu Telegram Chat ID */}
          <div className="space-y-1.5 pt-1">
            <label className="text-xs font-semibold text-blue-400 flex items-center gap-1.5">
              <Send size={13} className="text-blue-400" /> Telegram Chat ID (Nhận thông báo đẩy 24/7)
            </label>
            <input
              type="text"
              value={telegramChatId}
              onChange={(e) => setTelegramChatId(e.target.value)}
              placeholder="VD: 123456789"
              className="w-full rounded-xl border border-blue-500/30 bg-blue-500/5 px-3 py-3 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-400 transition-colors"
            />
            <p className="text-[11px] text-slate-400 leading-relaxed bg-slate-950/70 p-3 rounded-xl border border-slate-800">
              💡 <strong>Hướng dẫn lấy Chat ID:</strong> Mở ứng dụng Telegram, tìm và chat <code className="text-blue-300 font-mono">/start</code> với bot <a href="https://t.me/userinfobot" target="_blank" rel="noopener noreferrer" className="text-blue-400 underline hover:text-blue-300">@userinfobot</a> để lấy số Id cá nhân, sau đó dán vào đây để nhận thông báo chuông điện thoại.
            </p>
          </div>

          {profileError && <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 p-3 rounded-xl">{profileError}</p>}
          {profileSuccess && (
            <p className="flex items-center gap-2 text-sm text-green-400 bg-green-500/10 border border-green-500/20 p-3 rounded-xl">
              <CheckCircle size={15} /> Đã cập nhật hồ sơ & Telegram Chat ID thành công.
            </p>
          )}

          <button
            type="submit"
            disabled={savingProfile}
            className="rounded-xl bg-orange-500 hover:bg-orange-600 active:scale-95 px-5 py-2.5 text-sm font-bold text-white transition-all disabled:opacity-50 cursor-pointer shadow-lg shadow-orange-500/20"
          >
            {savingProfile ? 'Đang lưu...' : 'Lưu thông tin'}
          </button>
        </form>

        {/* Đổi mật khẩu */}
        <form onSubmit={handleSubmit} className="space-y-5">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <KeyRound size={16} className="text-orange-400" /> Đổi mật khẩu
          </h2>

          {[
            { label: 'Mật khẩu hiện tại', value: currentPassword, setValue: setCurrentPassword },
            { label: 'Mật khẩu mới', value: newPassword, setValue: setNewPassword },
            { label: 'Xác nhận mật khẩu mới', value: confirmPassword, setValue: setConfirmPassword },
          ].map((field) => (
            <div className="space-y-1.5" key={field.label}>
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{field.label}</label>
              <div className="relative">
                <KeyRound size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="password"
                  required
                  value={field.value}
                  onChange={(e) => field.setValue(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 focus:border-orange-500 text-white placeholder-slate-500 rounded-xl pl-10 pr-4 py-3 text-sm outline-none transition-colors"
                />
              </div>
            </div>
          ))}

          {error && <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">{error}</p>}
          {success && (
            <p className="flex items-center gap-2 text-sm text-green-400 bg-green-500/10 border border-green-500/20 rounded-xl px-4 py-3">
              <CheckCircle size={16} /> Đổi mật khẩu thành công.
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-slate-800 hover:bg-slate-750 text-white font-bold py-3 px-4 rounded-xl text-sm transition-colors cursor-pointer border border-slate-700 disabled:opacity-50"
          >
            {loading ? 'Đang cập nhật...' : 'Đổi mật khẩu'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default AccountPage;
