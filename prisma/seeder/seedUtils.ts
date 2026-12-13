import bcrypt from "bcryptjs";

export type LocaleCode = string;
export type MultiLangValue = Partial<Record<LocaleCode, string>>;

type ConsoleColor = "blue" | "yellow" | "red" | "green";

const colorCodes: Record<ConsoleColor, string> = {
    blue: "\x1b[34m",
    yellow: "\x1b[33m",
    red: "\x1b[31m",
    green: "\x1b[32m",
};

const formatPrefix = (color: ConsoleColor, text: string) => `${colorCodes[color]}${text}\x1b[0m`;

export const ConsoleUtils = {
    log: (message: unknown) => {
        console.log(message);
    },
    info: (message: unknown) => {
        console.info(formatPrefix("blue", "[INFO]"), message);
    },
    warn: (message: unknown) => {
        console.warn(formatPrefix("yellow", "[WARNING]"), message);
    },
    error: (message: unknown) => {
        console.error(formatPrefix("red", "[ERROR]"), message);
    },
    success: (message: unknown) => {
        console.log(formatPrefix("green", "[SUCCESS]"), message);
    },
};

export async function hashPassword(password: string): Promise<string> {
    const salt = await bcrypt.genSalt(10);
    return await bcrypt.hash(password, salt);
}
