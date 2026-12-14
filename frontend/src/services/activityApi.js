import axios from "axios";

const GATEWAY_URL = import.meta.env.VITE_GATEWAY_URL || "http://localhost:8087";
const ACTIVITY_SERVICE_URL = import.meta.env.VITE_ACTIVITY_SERVICE_URL || "http://localhost:8083";
const BACKOFFICE_URL = import.meta.env.VITE_BACKOFFICE_URL || "http://localhost:8086";

const isValidJwt = (token) => {
    if (typeof token !== "string") return false;
    const parts = token.split(".");
    if (parts.length !== 3 || parts[0].length < 8) return false;
    try {
        const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
        const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
        const payload = JSON.parse(atob(padded));
        if (payload && typeof payload.exp === "number") {
            return payload.exp * 1000 > Date.now() + 15000;
        }
        return true;
    } catch (_) {
        return false;
    }
};

const getAuthHeaders = () => {
    const token = localStorage.getItem("access_token") || localStorage.getItem("token");
    if (isValidJwt(token)) {
        return { Authorization: `Bearer ${token}` };
    }
    return {};
};

const unwrapAxiosResponse = (response) => {
    const body = response?.data;
    if (body && typeof body === "object" && !Array.isArray(body) && body.data !== undefined && "success" in body) {
        return { ...response, data: body.data };
    }
    return response;
};

async function requestActivity(method, path, data = undefined, params = undefined) {
    const headers = getAuthHeaders();

    try {
        const resp = await axios({
            method,
            url: `${GATEWAY_URL}/api/v1/activities${path}`,
            data,
            params,
            headers
        });
        return unwrapAxiosResponse(resp);
    } catch (err) {
        if (err.response?.status === 401 && headers.Authorization) {
            try {
                const retryResp = await axios({
                    method,
                    url: `${GATEWAY_URL}/api/v1/activities${path}`,
                    data,
                    params
                });
                return unwrapAxiosResponse(retryResp);
            } catch (_) {}
        }

        // Only fall back when Gateway itself is unreachable or the route is unavailable
        if (!err.response || err.response.status >= 500 || err.response.status === 404) {
            try {
                const directResp = await axios({
                    method,
                    url: `${ACTIVITY_SERVICE_URL}/api/v1/activities${path}`,
                    data,
                    params,
                    headers
                });
                return unwrapAxiosResponse(directResp);
            } catch (directErr) {
                if (!directErr.response || directErr.response.status >= 500) {
                    const bffResp = await axios({
                        method,
                        url: `${BACKOFFICE_URL}/api/v1/backoffice/activities${path}`,
                        data,
                        params,
                        headers
                    });
                    return unwrapAxiosResponse(bffResp);
                }
                throw directErr;
            }
        }

        throw err;
    }
}

export const getActivities = (moduleId = undefined) =>
    requestActivity("GET", "", undefined, moduleId ? { moduleId } : undefined);

export const getActivityById = (id) =>
    requestActivity("GET", `/${id}`);

export const createActivity = (payload) =>
    requestActivity("POST", "", { createdByRole: "CONTENT_CREATOR", ...payload });

export const updateActivity = (id, payload) =>
    requestActivity("PUT", `/${id}`, { createdByRole: "CONTENT_CREATOR", ...payload });

export const deleteActivity = (id) =>
    requestActivity("DELETE", `/${id}`);

export default {
    getActivities,
    getActivityById,
    createActivity,
    updateActivity,
    deleteActivity
};
