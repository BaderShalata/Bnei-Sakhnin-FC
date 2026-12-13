type Level = "silent" | "error" | "warn" | "info" | "debug";

const order: Record<Level, number> = {
    silent: 0,
    error: 1,
    warn: 2,
    info: 3,
    debug: 4,
};

function envLevel(): Level {
    const raw =
        (process.env.LOG_LEVEL || "").toLowerCase().trim() ||
        (process.env.NODE_ENV === "production" ? "warn" : "info");
    if (["silent", "error", "warn", "info", "debug"].includes(raw)) {
        return raw as Level;
    }
    return "info";
}

class Logger {
    private level: Level = envLevel();
    // key -> last timestamp
    private lastHit = new Map<string, number>();

    private enabled(min: Level): boolean {
        return order[this.level] >= order[min];
    }

    setLevel(l: Level) {
        this.level = l;
    }

    error(msg: string, ...args: unknown[]) {
        if (this.enabled("error")) console.error(msg, ...args);
    }

    warn(msg: string, ...args: unknown[]) {
        if (this.enabled("warn")) console.warn(msg, ...args);
    }

    info(msg: string, ...args: unknown[]) {
        if (this.enabled("info")) console.info(msg, ...args);
    }

    debug(msg: string, ...args: unknown[]) {
        if (this.enabled("debug")) console.debug(msg, ...args);
    }

    /** Rate-limit a log line by key; prints at most once per intervalMs. */
    rateLimit(level: Level, key: string, intervalMs: number, msg: string, ...args: unknown[]) {
        if (!this.enabled(level)) return;
        const now = Date.now();
        const last = this.lastHit.get(key) ?? 0;
        if (now - last >= intervalMs) {
            this.lastHit.set(key, now);
            switch (level) {
                case "error":
                    console.error(msg, ...args);
                    break;
                case "warn":
                    console.warn(msg, ...args);
                    break;
                case "info":
                    console.info(msg, ...args);
                    break;
                case "debug":
                    console.debug(msg, ...args);
                    break;
            }
        }
    }
}

const logger = new Logger();
export default logger;
