import * as jose from "jose";
import {createJWTUtils} from "@nextjs-shared/shared";
import type {JWTPayload} from "@/models/core/jwtModels";
import {BASE_URL, JWT_SECRET} from "@/constants";

const JWTUtils = createJWTUtils<JWTPayload>({
    jose,
    config: {
        issuer: BASE_URL,
        audience: BASE_URL,
        secret: JWT_SECRET ?? "",
    },
});

export default JWTUtils;
