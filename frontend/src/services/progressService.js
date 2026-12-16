import {
    fetchBackofficeCreatorProgressEngagement,
    fetchBackofficeCreatorProgressReports
} from "./backofficeService";

/**
 * Progress analytics routed strictly through API Gateway (:8087) -> Backoffice API (:8086) -> Progress Service (:8088)
 * in accordance with the system architecture diagram.
 */
export const fetchCreatorEngagement = async () => {
    const data = await fetchBackofficeCreatorProgressEngagement();
    return {
        data: data || {},
        source: "backoffice"
    };
};

export const fetchCreatorReports = async () => {
    const data = await fetchBackofficeCreatorProgressReports();
    return {
        data: data || {},
        source: "backoffice"
    };
};
