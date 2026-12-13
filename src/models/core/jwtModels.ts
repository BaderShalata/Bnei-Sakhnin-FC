/**
 * Interface representing the payload of a JSON Web Token (JWT)
 */
export interface JWTPayload {
    userId: string;
    // Add other fields as necessary
    exp?: number;  // Optional expiration field, used by many JWTs
    [key: string]: string | number | boolean | undefined;
}