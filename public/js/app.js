// 检查登录状态
async function checkAuth() {
  try {
    const res = await fetch('/api/me');
    if (res.ok) return await res.json();
    return null;
  } catch {
    return null;
  }
}

// 登出
async function logout() {
  await fetch('/api/logout', { method: 'POST' });
  window.location.href = '/';
}
