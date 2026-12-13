"use server";
import {cookies} from "next/headers";
import {ReadonlyRequestCookies} from "next/dist/server/web/spec-extension/adapters/request-cookies";

export async function setCookies(path: string, key: string, value: string, expires?: Date): Promise<void> {
    const dateOfExpiration = new Date();
    dateOfExpiration.setMonth(dateOfExpiration.getMonth() + 3); // Add 3 month to the current date
    const cookieStore: ReadonlyRequestCookies = await cookies();
    cookieStore.set(key, value, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        expires: expires ?? dateOfExpiration,
        path: path
    });
}

export async function getCookies(key: string): Promise<string | null> {
    const cookieStore: ReadonlyRequestCookies = await cookies();
    return cookieStore.get(key)?.value ?? null;
}

export async function deleteCookies(key: string): Promise<void> {
    const cookieStore: ReadonlyRequestCookies = await cookies();
    cookieStore.delete(key);
}

