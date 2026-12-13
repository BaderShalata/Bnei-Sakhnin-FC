export interface RouteConfigModel {
    apiUrl?: string;
    canPassMaintenanceMode?: boolean;
    requiresAuth?: boolean;
    requiresGuest?: boolean;
    requiredPermission?: string[];
    requiredRoles?: string[];
    bodyType?: "json" | "form" | "text";
}