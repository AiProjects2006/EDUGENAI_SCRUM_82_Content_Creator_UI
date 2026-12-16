/**
 * creatorAuthService.js
 * Keycloak OIDC Authentication & EduGenAI Backoffice API -> User Service Integration for Content Creators
 * Architecture flow: Content Creator UI -> API Gateway (:8087) -> Backoffice API (:8086) -> User Service (:8081)
 */

const KEYCLOAK_URL = import.meta.env.VITE_KEYCLOAK_URL || 'http://localhost:8090';
const KEYCLOAK_REALM = import.meta.env.VITE_KEYCLOAK_REALM || 'ai-learning-platform';
const KEYCLOAK_CLIENT_ID = import.meta.env.VITE_KEYCLOAK_CLIENT_ID || 'edugenai-frontend';
const GATEWAY_URL = import.meta.env.VITE_GATEWAY_URL || 'http://localhost:8087';
const BACKOFFICE_URL = import.meta.env.VITE_BACKOFFICE_URL || 'http://localhost:8086';

/**
 * Safely parse a base64 encoded JWT payload
 */
export function parseJwtPayload(token) {
  if (!token || typeof token !== 'string') return null;
  try {
    const base64Url = token.split('.')[1];
    if (!base64Url) return null;
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

function getValidBearerHeaders(extra = {}) {
  const rawToken = localStorage.getItem('access_token');
  const decoded = parseJwtPayload(rawToken);
  const hasUnexpiredJwt =
    decoded && (!decoded.exp || decoded.exp * 1000 > Date.now() + 15000);
  if (!hasUnexpiredJwt && rawToken && rawToken.split('.').length === 3) {
    localStorage.setItem('access_token', 'session_active');
  }
  return {
    ...(hasUnexpiredJwt ? { Authorization: `Bearer ${rawToken}` } : {}),
    ...extra
  };
}

/**
 * Authenticate Content Creator via API Gateway -> Backoffice API -> User Service (+ Keycloak)
 */
export async function loginCreator({ usernameOrEmail, password }) {
  if (!usernameOrEmail || !password) {
    throw new Error('Please enter both your email/username and password.');
  }

  const cleanUser = usernameOrEmail.trim();
  let tokenData = null;
  let decodedToken = null;

  // 1. Direct Grant to Keycloak OIDC endpoint (:8090)
  try {
    const tokenUrl = `${KEYCLOAK_URL}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/token`;
    const params = new URLSearchParams();
    params.append('grant_type', 'password');
    params.append('client_id', KEYCLOAK_CLIENT_ID);
    params.append('username', cleanUser);
    params.append('password', password);
    params.append('scope', 'openid profile email');

    const kcResp = await fetch(tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString()
    });

    if (kcResp.ok) {
      tokenData = await kcResp.json();
      decodedToken = parseJwtPayload(tokenData.access_token);
    } else {
      const errBody = await kcResp.json().catch(() => ({}));
      if (errBody.error === 'invalid_grant') {
        // Fall through to User Service to get exact status message (e.g., PENDING_VERIFICATION vs wrong password)
        tokenData = null;
      }
    }
  } catch (kcErr) {
    console.warn('Keycloak direct grant unreachable from browser, falling back to Backoffice API:', kcErr.message);
  }

  // 2. If Keycloak Direct Grant succeeded, verify CONTENT_CREATOR role and sync profile
  if (tokenData && tokenData.access_token) {
    const roles = decodedToken?.realm_access?.roles || [];
    const isCreator = roles.includes('CONTENT_CREATOR');
    const isStudent = roles.includes('STUDENT');
    const isAdmin = roles.includes('ADMIN');

    if (!isCreator && (isStudent || isAdmin)) {
      const roleName = isStudent ? 'Student' : 'Administrator';
      throw new Error(`This account has the ${roleName} role. Please sign in through the ${roleName} portal.`);
    }

    const creatorUser = {
      username: decodedToken?.preferred_username || cleanUser,
      email: decodedToken?.email || (cleanUser.includes('@') ? cleanUser : `${cleanUser}@creator.edugenai.local`),
      fullName: decodedToken?.name || decodedToken?.preferred_username || cleanUser,
      role: 'CONTENT_CREATOR'
    };

    localStorage.setItem('access_token', tokenData.access_token);
    if (tokenData.refresh_token) {
      localStorage.setItem('refresh_token', tokenData.refresh_token);
    }
    localStorage.setItem('user_role', 'CONTENT_CREATOR');
    localStorage.setItem('current_user', JSON.stringify(creatorUser));

    const syncedProfile = await syncSessionWithBackend(tokenData.access_token, tokenData.refresh_token).catch(() => null);

    return {
      success: true,
      token: tokenData.access_token,
      user: syncedProfile || creatorUser,
      provider: 'keycloak'
    };
  }

  // 3. Authenticate via API Gateway (:8087) -> Backoffice API (:8086) -> User Service (:8081)
  const endpoints = [
    `${GATEWAY_URL}/api/v1/backoffice/auth/login`,
    `${BACKOFFICE_URL}/api/v1/backoffice/auth/login`
  ];

  let lastError = null;
  for (const url of endpoints) {
    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          emailOrUsername: cleanUser,
          password: password,
          expectedRole: 'CONTENT_CREATOR'
        })
      });

      if (resp.ok) {
        const body = await resp.json();
        const rawProfile = body.user || {
          username: cleanUser,
          email: cleanUser.includes('@') ? cleanUser : `${cleanUser}@creator.edugenai.com`,
          fullName: cleanUser.split('@')[0],
          role: 'CONTENT_CREATOR'
        };
        const fullName =
          rawProfile.fullName ||
          [rawProfile.firstName, rawProfile.lastName].filter(Boolean).join(' ').trim() ||
          rawProfile.username ||
          cleanUser.split('@')[0];
        const profile = {
          ...rawProfile,
          fullName,
          avatarUrl: rawProfile.avatarUrl || null
        };

        const token = body.accessToken || `session_${Date.now()}`;
        localStorage.setItem('access_token', token);
        if (body.refreshToken) {
          localStorage.setItem('refresh_token', body.refreshToken);
        }
        localStorage.setItem('user_role', 'CONTENT_CREATOR');
        localStorage.setItem('current_user', JSON.stringify(profile));

        return {
          success: true,
          token: token,
          user: profile,
          provider: body.authProvider || 'user-service'
        };
      } else {
        const contentType = resp.headers.get('content-type') || '';
        const errText = await resp.text().catch(() => '');

        if (resp.status === 404 || contentType.includes('text/html') || errText.includes('<html>')) {
          lastError = new Error('Invalid email or password.');
          continue;
        }

        let errMsg = 'Invalid email or password.';
        try {
          const parsed = JSON.parse(errText);
          errMsg = parsed.message || parsed.error || errMsg;
        } catch {
          if (errText && !errText.includes('<html>')) errMsg = errText;
        }
        lastError = new Error(errMsg);
        break;
      }
    } catch (netErr) {
      lastError = netErr;
    }
  }

  throw lastError || new Error('Invalid email or password. Please verify your credentials.');
}

/**
 * Register a new Content Creator (with verification documents: CV & Certificates)
 * Routed via API Gateway (:8087) -> Backoffice API (:8086) -> User Service (:8081)
 */
export async function registerCreator({
  firstName,
  lastName,
  username,
  email,
  password,
  contactNumber,
  skills,
  qualifications,
  experienceYears,
  preferredSubjects,
  portfolioUrl,
  bio,
  verificationDocuments
}) {
  const cleanEmail = email.trim().toLowerCase();
  const cleanUsername = username?.trim() || cleanEmail.split('@')[0].replace(/[^a-zA-Z0-9_]/g, '');

  const serializedDocs = Array.isArray(verificationDocuments)
    ? (verificationDocuments.length > 0 ? JSON.stringify(verificationDocuments) : null)
    : typeof verificationDocuments === 'string' && verificationDocuments.trim()
    ? verificationDocuments
    : null;

  const payload = {
    firstName: firstName?.trim() || 'Content',
    lastName: lastName?.trim() || 'Creator',
    username: cleanUsername,
    email: cleanEmail,
    password: password,
    contactNumber: contactNumber || '0770000000',
    role: 'CONTENT_CREATOR',
    skills: skills || '',
    qualifications: qualifications || '',
    experienceYears: experienceYears ? parseInt(experienceYears, 10) : null,
    preferredSubjects: preferredSubjects || '',
    portfolioUrl: portfolioUrl || '',
    bio: bio || '',
    verificationDocuments: serializedDocs
  };

  const endpoints = [
    `${GATEWAY_URL}/api/v1/backoffice/users/register`,
    `${BACKOFFICE_URL}/api/v1/backoffice/users/register`
  ];

  let lastError = null;
  for (const url of endpoints) {
    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (resp.ok) {
        const body = await resp.json().catch(() => ({}));

        const rawCreatorProfile = body.user || {
          username: cleanUsername,
          email: cleanEmail,
          fullName: `${payload.firstName} ${payload.lastName}`.trim(),
          role: 'CONTENT_CREATOR',
          accountStatus: body.accountStatus || 'PENDING_VERIFICATION'
        };
        const creatorProfile = {
          ...rawCreatorProfile,
          fullName:
            rawCreatorProfile.fullName ||
            [rawCreatorProfile.firstName, rawCreatorProfile.lastName].filter(Boolean).join(' ').trim() ||
            `${payload.firstName} ${payload.lastName}`.trim()
        };

        const isPending = body.accountStatus === 'PENDING_VERIFICATION' || !body.accessToken;

        if (body.accessToken && !isPending) {
          localStorage.setItem('access_token', body.accessToken);
          if (body.refreshToken) {
            localStorage.setItem('refresh_token', body.refreshToken);
          }
          localStorage.setItem('user_role', 'CONTENT_CREATOR');
          localStorage.setItem('current_user', JSON.stringify(creatorProfile));
        }

        return {
          success: true,
          isPendingApproval: isPending,
          accountStatus: body.accountStatus || 'PENDING_VERIFICATION',
          message: body.message || (isPending
            ? 'Content Creator application submitted successfully. Your account is pending administrator approval.'
            : 'Creator registration successful!'),
          user: creatorProfile,
          token: body.accessToken
        };
      } else {
        const contentType = resp.headers.get('content-type') || '';
        const errText = await resp.text().catch(() => '');

        if (resp.status === 404 || contentType.includes('text/html') || errText.includes('<html>')) {
          lastError = new Error('Registration endpoint not found on gateway.');
          continue;
        }

        let errMsg = 'Registration failed.';
        try {
          const parsed = JSON.parse(errText);
          errMsg = parsed.message || parsed.error || errMsg;
        } catch {
          if (errText && !errText.includes('<html>')) errMsg = errText;
        }
        lastError = new Error(errMsg);
        break;
      }
    } catch (netErr) {
      lastError = netErr;
    }
  }

  throw lastError || new Error('Unable to connect to registration service. Please verify the backend is running.');
}

/**
 * Sync Keycloak session with backend User DB via Backoffice API
 */
async function syncSessionWithBackend(accessToken, refreshToken) {
  const syncUrls = [
    `${GATEWAY_URL}/api/v1/backoffice/auth/keycloak-sync`,
    `${BACKOFFICE_URL}/api/v1/backoffice/auth/keycloak-sync`
  ];
  for (const url of syncUrls) {
    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessToken, refreshToken, expectedRole: 'CONTENT_CREATOR' })
      });
      if (resp.ok) {
        const body = await resp.json().catch(() => null);
        if (body && body.user) {
          const existing = getCurrentCreatorUser() || {};
          const mergedFullName =
            [body.user.firstName, body.user.lastName].filter(Boolean).join(' ').trim() ||
            existing.fullName ||
            body.user.username;
          const merged = {
            ...existing,
            ...body.user,
            fullName: mergedFullName,
            avatarUrl: body.user.avatarUrl || existing.avatarUrl || null
          };
          localStorage.setItem('current_user', JSON.stringify(merged));
          window.dispatchEvent(new Event('storage'));
          return merged;
        }
      }
    } catch {
      // Try next endpoint
    }
  }
  return null;
}

/**
 * Fetch latest Content Creator profile via API Gateway (:8087) -> Backoffice API (:8086) -> User Service (:8081)
 */
export async function fetchCreatorProfileFromBackoffice(userId) {
  const current = getCurrentCreatorUser() || {};
  const resolvedId = userId || current.id;
  if (!resolvedId) return null;

  const headers = getValidBearerHeaders({ Accept: 'application/json' });
  const endpoints = [
    `${GATEWAY_URL}/api/v1/backoffice/users/${resolvedId}`,
    `${BACKOFFICE_URL}/api/v1/backoffice/users/${resolvedId}`
  ];

  for (const url of endpoints) {
    try {
      let resp = await fetch(url, { headers });
      if (resp.status === 401 && headers.Authorization) {
        localStorage.setItem('access_token', 'session_active');
        resp = await fetch(url, { headers: { Accept: 'application/json' } });
      }
      if (resp.ok) {
        const json = await resp.json().catch(() => null);
        const data = json?.data !== undefined ? json.data : json;
        if (data && typeof data === 'object') {
          const fullName =
            data.fullName ||
            [data.firstName, data.lastName].filter(Boolean).join(' ').trim() ||
            data.username ||
            current.fullName ||
            'Content Creator';
          const merged = { ...current, ...data, fullName };
          localStorage.setItem('current_user', JSON.stringify(merged));
          return merged;
        }
      }
    } catch {
      // Try next route
    }
  }
  return null;
}

/**
 * Update Content Creator profile in User Service via API Gateway -> Backoffice API
 */
export async function updateCreatorProfile(updates = {}) {
  const current = getCurrentCreatorUser() || {};
  const fullName = (updates.fullName ?? current.fullName ?? '').trim();
  const parts = fullName.split(/\s+/).filter(Boolean);
  const firstName = updates.firstName || parts[0] || current.firstName || 'Content';
  const lastName = updates.lastName || (parts.length > 1 ? parts.slice(1).join(' ') : current.lastName || 'Creator');
  const email = (updates.email ?? current.email ?? '').trim();
  const avatarUrl = updates.avatarUrl !== undefined ? updates.avatarUrl : (current.avatarUrl || null);
  const bio = updates.bio !== undefined ? updates.bio : (current.bio || '');
  const qualifications = updates.qualifications !== undefined ? updates.qualifications : (current.qualifications || '');
  const preferredSubjects = updates.preferredSubjects !== undefined ? updates.preferredSubjects : (current.preferredSubjects || '');
  const skills = updates.skills !== undefined ? updates.skills : (current.skills || '');
  const portfolioUrl = updates.portfolioUrl !== undefined ? updates.portfolioUrl : (current.portfolioUrl || '');
  const contactNumber = updates.contactNumber !== undefined ? updates.contactNumber : (current.contactNumber || '0770000000');

  const payload = {
    firstName,
    lastName,
    email,
    contactNumber,
    avatarUrl,
    bio,
    qualifications,
    preferredSubjects,
    skills,
    portfolioUrl
  };

  let savedBackendUser = null;
  let serverSynced = false;
  let lastError = null;
  const userId = updates.id || current.id;

  if (userId) {
    const headers = getValidBearerHeaders({ 'Content-Type': 'application/json' });
    const updateEndpoints = [
      `${GATEWAY_URL}/api/v1/backoffice/users/${userId}`,
      `${BACKOFFICE_URL}/api/v1/backoffice/users/${userId}`
    ];

    for (const url of updateEndpoints) {
      try {
        let resp = await fetch(url, {
          method: 'PUT',
          headers,
          body: JSON.stringify(payload)
        });
        if (resp.status === 401 && headers.Authorization) {
          localStorage.setItem('access_token', 'session_active');
          resp = await fetch(url, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
        }
        if (resp.ok) {
          const json = await resp.json().catch(() => null);
          savedBackendUser = json?.data !== undefined ? json.data : json;
          serverSynced = true;
          break;
        }
        if (resp.status < 500) {
          const errJson = await resp.json().catch(() => null);
          throw new Error(errJson?.message || `Failed to update profile (${resp.status})`);
        }
      } catch (err) {
        lastError = err;
        if (err.message && !err.message.includes('Failed to fetch') && !err.message.includes('NetworkError')) {
          throw err;
        }
      }
    }
  }

  const mergedUser = {
    ...current,
    ...(savedBackendUser || {}),
    firstName,
    lastName,
    fullName: `${firstName} ${lastName}`.trim(),
    email,
    contactNumber,
    avatarUrl,
    bio,
    qualifications,
    preferredSubjects,
    skills,
    portfolioUrl,
    userServiceSynced: serverSynced
  };

  localStorage.setItem('current_user', JSON.stringify(mergedUser));
  window.dispatchEvent(new Event('storage'));
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('edugenai_channel');
      ch.postMessage({ type: 'CREATOR_PROFILE_UPDATED', payload: mergedUser, timestamp: Date.now() });
      ch.close();
    }
  } catch {
    // ignore broadcast errors
  }

  if (userId && !serverSynced && lastError) {
    throw new Error(lastError.message || 'Could not reach Backoffice API to save profile.');
  }

  return mergedUser;
}

/**
 * Change Content Creator password via API Gateway -> Backoffice API -> User Service (+ Keycloak)
 */
export async function changeCreatorPassword({ currentPassword, newPassword }) {
  const current = getCurrentCreatorUser();
  const userId = current?.id;
  if (!userId) {
    throw new Error('Unable to identify your user account. Please sign in again.');
  }

  const headers = getValidBearerHeaders({ 'Content-Type': 'application/json' });
  const endpoints = [
    `${GATEWAY_URL}/api/v1/backoffice/users/${userId}`,
    `${BACKOFFICE_URL}/api/v1/backoffice/users/${userId}`
  ];

  let lastError = null;
  for (const url of endpoints) {
    try {
      let resp = await fetch(url, {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          currentPassword,
          password: newPassword
        })
      });
      if (resp.status === 401 && headers.Authorization) {
        localStorage.setItem('access_token', 'session_active');
        resp = await fetch(url, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            currentPassword,
            password: newPassword
          })
        });
      }
      if (resp.ok) {
        return { success: true };
      }
      const errJson = await resp.json().catch(() => null);
      const errMsg = errJson?.message || `Password update failed (${resp.status})`;
      if (resp.status < 500) {
        throw new Error(errMsg);
      }
      lastError = new Error(errMsg);
    } catch (err) {
      if (err.message && !err.message.includes('Failed to fetch') && !err.message.includes('NetworkError')) {
        throw err;
      }
      lastError = err;
    }
  }

  throw lastError || new Error('Could not reach User Service via Backoffice API to update password.');
}

/**
 * Deactivate Content Creator account via API Gateway -> Backoffice API -> User Service (+ Keycloak)
 */
export async function deactivateCreatorAccount() {
  const current = getCurrentCreatorUser();
  const userId = current?.id;
  if (!userId) {
    throw new Error('Unable to identify your user account.');
  }

  const headers = getValidBearerHeaders({ 'Content-Type': 'application/json' });
  const endpoints = [
    `${GATEWAY_URL}/api/v1/backoffice/users/${userId}/status`,
    `${BACKOFFICE_URL}/api/v1/backoffice/users/${userId}/status`
  ];

  let updated = false;
  let lastError = null;

  for (const url of endpoints) {
    try {
      let resp = await fetch(url, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status: 'INACTIVE' })
      });
      if (resp.status === 401 && headers.Authorization) {
        localStorage.setItem('access_token', 'session_active');
        resp = await fetch(url, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'INACTIVE' })
        });
      }
      if (resp.ok) {
        updated = true;
        break;
      }
      const errJson = await resp.json().catch(() => null);
      lastError = new Error(errJson?.message || `Failed to deactivate account (${resp.status})`);
    } catch (err) {
      lastError = err;
    }
  }

  if (!updated) {
    throw lastError || new Error('Unable to reach Backoffice API to deactivate account.');
  }

  await logoutCreator();
  return { success: true };
}

/**
 * Log out Content Creator from Keycloak and local storage
 */
export async function logoutCreator() {
  const refreshToken = localStorage.getItem('refresh_token');

  if (refreshToken) {
    try {
      const logoutUrl = `${KEYCLOAK_URL}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/logout`;
      const params = new URLSearchParams();
      params.append('client_id', KEYCLOAK_CLIENT_ID);
      params.append('refresh_token', refreshToken);

      await fetch(logoutUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString()
      });
    } catch (e) {
      console.debug('Background Keycloak logout note:', e.message);
    }
  }

  localStorage.removeItem('access_token');
  localStorage.removeItem('refresh_token');
  localStorage.removeItem('user_role');
  localStorage.removeItem('current_user');
  sessionStorage.clear();
}

/**
 * Check if a Content Creator is authenticated
 */
export function isCreatorAuthenticated() {
  const token = localStorage.getItem('access_token');
  const role = localStorage.getItem('user_role');
  if (!token) return false;
  return role === 'CONTENT_CREATOR' || role === 'ADMIN';
}

/**
 * Retrieve current logged-in creator user object
 */
export function getCurrentCreatorUser() {
  try {
    const raw = localStorage.getItem('current_user');
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore storage errors
  }
  return null;
}

/**
 * Return authorization headers for calling backend microservices
 */
export function getCreatorAuthHeaders() {
  const token = localStorage.getItem('access_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export default {
  loginCreator,
  registerCreator,
  logoutCreator,
  updateCreatorProfile,
  fetchCreatorProfileFromBackoffice,
  changeCreatorPassword,
  deactivateCreatorAccount,
  isCreatorAuthenticated,
  getCurrentCreatorUser,
  getCreatorAuthHeaders,
  parseJwtPayload
};
