import {jwtVerify} from "jose";
import {createDecodeJwtUserId} from "@nextjs-shared/shared";

export const decodeJwtUserId = createDecodeJwtUserId({
    jose: {jwtVerify},
    getJwtSecret: () => process.env.JWT_SECRET,
});
