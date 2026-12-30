import api from './api';

const toBase64Utf8 = (str) => {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
};

// Encode content fields to Base64 so Cloudflare WAF does not block technical articles (Linux/HTTP/SQL commands).
const encodePostPayload = (data) => {
  if (!data || typeof data !== 'object') return data;
  const payload = { ...data };
  if (typeof payload.content === 'string') {
    payload.content_b64 = toBase64Utf8(payload.content);
    delete payload.content;
  }
  if (typeof payload.content_en === 'string') {
    payload.content_en_b64 = toBase64Utf8(payload.content_en);
    delete payload.content_en;
  }
  return payload;
};

export const postService = {
  getPosts: (params) => api.get('/posts', { params }),
  getAdminPosts: () => api.get('/admin/posts'),
  getAdminPostById: (id) => api.get(`/admin/posts/${id}`),
  getPost: (slug, params) => api.get(`/posts/${slug}`, { params }),
  getPostPreview: (slug, token) => api.get(`/posts/${slug}/preview`, { params: { token } }),
  getRelatedPosts: (slug) => api.get(`/posts/${slug}/related`),
  reactPost: (slug, data) => api.post(`/posts/${slug}/reactions`, data),
  getTags: () => api.get('/tags'),
  getPreviewToken: (slug) => api.post(`/admin/posts/${slug}/preview-token`),
  createPost: (data) => api.post('/admin/posts', encodePostPayload(data)),
  updatePost: (id, data) => api.put(`/admin/posts/${id}`, encodePostPayload(data)),
  deletePost: (id) => api.delete(`/admin/posts/${id}`),
  togglePinPost: (id, isPinned) =>
    api.post(`/admin/posts/${id}/pin`, isPinned !== undefined ? { is_pinned: isPinned } : {}),
  createPostTranslation: (postId, targetLanguage) =>
    api.post(`/admin/posts/${postId}/create-translation`, targetLanguage ? { target_language: targetLanguage } : {}),
  // Comment APIs
  getComments: (slug) => api.get(`/posts/${slug}/comments`),
  addComment: (slug, content, parentId = null) => api.post(`/posts/${slug}/comments`, { content, parent_id: parentId }),
  editComment: (id, content) => api.put(`/comments/${id}`, { content }),
  deleteComment: (id) => api.delete(`/comments/${id}`),
};

export default postService;
