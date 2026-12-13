import {getCookies} from "@/actions/cookiesActions";
import {JWT_NAME, JWT_PASSWORD_NAME} from "@/constants";


/**
 * Get the user token
 */
export const getUserToken = async (): Promise<string | null> => {
    return await getCookies(JWT_NAME);
};

/**
 * Get the user refresh token
 */
export const getRefreshToken = async (): Promise<string | null> => {
    return await getCookies(JWT_PASSWORD_NAME);
};
