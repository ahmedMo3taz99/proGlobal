// Account endpoints used only by the dashboard (routes/api/v1/user.php). Kept out of
// api.ts so they ship with the lazy dashboard chunk instead of the home entry.
import { request, requestEnvelope } from './api';
import type { ApiNotification, ApiUser, AvatarResult, FilesResponse, ProfileUpdate, Subscription } from './types';

export const accountApi = {
  updateProfile: (body: ProfileUpdate) => request<{ user: ApiUser }>('user/profile', { method: 'PUT', body }),
  updateUsername: (username: string) => request<{ user: ApiUser }>('user/username', { method: 'PUT', body: { username } }),
  updatePassword: (old_password: string, new_password: string) =>
    request<unknown>('user/profile/password', {
      method: 'POST', body: { old_password, new_password, new_password_confirmation: new_password },
    }),
  updateAvatar: (file: File) => {
    const form = new FormData();
    form.append('avatar', file);
    return request<AvatarResult>('user/profile/avatar', { method: 'POST', form });
  },
  /** Only package_subscriptions rows (not user_packages) can be fetched one by one. */
  subscription: (id: string | number) => request<Subscription>(`user/subscriptions/${encodeURIComponent(String(id))}`),
  files: () => request<FilesResponse>('user/files', { query: { per_page: 50 } }),

  // Notifications: data is the array itself, pagination is in the sibling `meta`.
  notifications: (page = 1, perPage = 20) =>
    requestEnvelope<ApiNotification[]>('user/notifications', { query: { page, per_page: perPage } }),
  unreadCount: () => request<{ unread_count: number }>('user/notifications/unread-count'),
  markRead: (id: string) => request<unknown>(`user/notifications/${encodeURIComponent(id)}/read`, { method: 'PUT' }),
  markAllRead: () => request<{ updated_count: number }>('user/notifications/mark-all-read', { method: 'PUT' }),
  deleteNotification: (id: string) => request<unknown>(`user/notifications/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
